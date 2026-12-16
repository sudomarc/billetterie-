/**
 * Utilitaires partagés - calculs monétaires, formatage, helpers
 * Tous les calculs financiers utilisent decimal.js pour éviter les erreurs de floating point
 */

import { Decimal } from 'decimal.js';

// Configuration decimal.js pour la précision monétaire
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

// ============================================
// Conversions centimes ↔ unités
// ============================================

/** Convertit centimes → unités (ex: 1500 → 15.00) */
export function centsToUnits(cents: number): Decimal {
  return new Decimal(cents).dividedBy(100);
}

/** Convertit unités → centimes (ex: 15.50 → 1550) */
export function unitsToCents(units: number | string | Decimal): number {
  return new Decimal(units).times(100).toDecimalPlaces(0).toNumber();
}

/** Formate centimes en chaîne lisible (ex: 1550 → "15,50 XOF") */
export function formatCents(cents: number, currency = 'XOF', locale = 'fr-FR'): string {
  const units = centsToUnits(cents);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(units.toNumber());
}

/** Formate centimes avec décimales (ex: 1550 → "15,50") */
export function formatCentsWithDecimals(cents: number, locale = 'fr-FR'): string {
  const units = centsToUnits(cents);
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(units.toNumber());
}

// ============================================
// Calculs de commission et frais
// ============================================

/** Calcule la commission sur un montant (basis points) */
export function calculateCommission(amountCents: number, rateBps: number): number {
  return new Decimal(amountCents).times(rateBps).dividedBy(10000).toDecimalPlaces(0).toNumber();
}

/** Calcule le partage entre deux bénéficiaires (basis points) */
export function calculateSplit(amountCents: number, beneficiaryBps: number): number {
  return new Decimal(amountCents).times(beneficiaryBps).dividedBy(10000).toDecimalPlaces(0).toNumber();
}

/**
 * Calcule le détail financier d'une commande
 * Règles métier :
 * - Commission calculée UNIQUEMENT sur le sous-total des billets (hors frais fixes)
 * - Frais fixes facturés une seule fois par commande
 * - Taux de commission client global
 */
export interface OrderFinancialBreakdown {
  subtotalTickets: number;       // somme(qté × prix unitaire) en centimes
  feesFixed: number;             // frais fixes par commande en centimes
  commissionRateBps: number;     // taux commission client en basis points
  commissionAmount: number;      // commission calculée sur subtotalTickets
  totalAmount: number;           // total à payer en centimes
  // Répartition
  ticketPriceShare: {
    billetterie: number;
    organizer: number;
  };
  feesShare: {
    carbone: number;
    billetterie: number;
  };
}

export function computeOrderBreakdown(
  lines: Array<{ quantity: number; unitPriceCents: number }>,
  fixedFeesCents: number,
  clientCommissionRateBps: number,
  ticketPriceShareBilletterieBps: number,
  ticketPriceShareOrganizerBps: number,
  feesShareCarboneBps: number,
  feesShareBilletterieBps: number
): OrderFinancialBreakdown {
  // Sous-total billets
  const subtotalTickets = lines.reduce(
    (sum, line) => sum + new Decimal(line.quantity).times(line.unitPriceCents).toNumber(),
    0
  );

  // Commission sur sous-total SEULEMENT
  const commissionAmount = calculateCommission(subtotalTickets, clientCommissionRateBps);

  // Total
  const totalAmount = subtotalTickets + fixedFeesCents + commissionAmount;

  // Partage prix billets (sur subtotalTickets)
  const ticketPriceShare = {
    billetterie: calculateSplit(subtotalTickets, ticketPriceShareBilletterieBps),
    organizer: calculateSplit(subtotalTickets, ticketPriceShareOrganizerBps),
  };

  // Partage frais + commission (sur fixedFeesCents + commissionAmount)
  const feesTotal = fixedFeesCents + commissionAmount;
  const feesShare = {
    carbone: calculateSplit(feesTotal, feesShareCarboneBps),
    billetterie: calculateSplit(feesTotal, feesShareBilletterieBps),
  };

  return {
    subtotalTickets,
    feesFixed: fixedFeesCents,
    commissionRateBps: clientCommissionRateBps,
    commissionAmount,
    totalAmount,
    ticketPriceShare,
    feesShare,
  };
}

/** Vérifie que les parts totalisent 100% (10000 bps) */
export function validateSharesSumTo100(
  shares: Record<string, number>,
  context: string
): { valid: boolean; error?: string } {
  const sum = Object.values(shares).reduce((a, b) => a + b, 0);
  if (sum !== 10000) {
    return { valid: false, error: `${context}: la somme des parts doit être 10000 bps (100%), reçue ${sum}` };
  }
  return { valid: true };
}

// ============================================
// Génération d'identifiants
// ============================================

/** Génère un code unique court pour billet (ex: "EVT-A1B2C3") */
export function generateTicketCode(eventPrefix: string): string {
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${eventPrefix}-${randomPart}`;
}

/** Génère une clé d'idempotence */
export function generateIdempotencyKey(prefix = 'ord'): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 12);
  return `${prefix}_${timestamp}_${random}`;
}

// ============================================
// Validation et helpers
// ============================================

/** Vérifie qu'un montant en centimes est valide */
export function isValidAmount(cents: unknown): cents is number {
  return typeof cents === 'number' && Number.isInteger(cents) && cents >= 0 && cents <= 999999999;
}

/** Vérifie qu'un taux en basis points est valide */
export function isValidBps(bps: unknown): bps is number {
  return typeof bps === 'number' && Number.isInteger(bps) && bps >= 0 && bps <= 10000;
}

/** Arrondit au centime supérieur (pour éviter la sous-facturation) */
export function roundUpCents(cents: number): number {
  return Math.ceil(cents);
}

/** Compare deux montants en centimes avec tolérance */
export function centsEqual(a: number, b: number, tolerance = 0): boolean {
  return Math.abs(a - b) <= tolerance;
}

// ============================================
// Date helpers
// ============================================

/** Vérifie si une date est dans le passé */
export function isPast(date: string | Date): boolean {
  return new Date(date).getTime() < Date.now();
}

/** Vérifie si une date est dans le futur */
export function isFuture(date: string | Date): boolean {
  return new Date(date).getTime() > Date.now();
}

/** Vérifie si maintenant est entre deux dates */
export function isBetween(now: Date, start: string | Date, end: string | Date): boolean {
  const nowMs = now.getTime();
  return nowMs >= new Date(start).getTime() && nowMs <= new Date(end).getTime();
}

// ============================================
// QR Code payload
// ============================================

export interface QRPayload {
  v: number;        // version
  t: string;        // ticket unique_code
  e: string;        // event_id
  c: string;        // category_id
  i: number;        // issued_at timestamp
  s: string;        // signature (HMAC)
}

/** Crée le payload QR (sans signature - à signer côté serveur) */
export function createQRPayloadBase(ticketCode: string, eventId: string, categoryId: string): Omit<QRPayload, 's'> {
  return {
    v: 1,
    t: ticketCode,
    e: eventId,
    c: categoryId,
    i: Date.now(),
  };
}

/** Sérialise le payload QR pour le code-barres */
export function serializeQRPayload(payload: QRPayload): string {
  return JSON.stringify(payload);
}

/** Désérialise et valide basiquement un payload QR */
export function parseQRPayload(raw: string): QRPayload | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    const record = parsed as Record<string, unknown> | null;
    if (
      record !== null &&
      typeof record['v'] === 'number' &&
      typeof record['t'] === 'string' &&
      typeof record['e'] === 'string' &&
      typeof record['c'] === 'string' &&
      typeof record['i'] === 'number' &&
      typeof record['s'] === 'string'
    ) {
      return parsed as QRPayload;
    }
    return null;
  } catch {
    return null;
  }
}
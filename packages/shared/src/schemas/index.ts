/**
 * Schémas Zod pour validation partagée web/mobile/backend
 * Source de vérité unique pour la validation d'entrée
 */

import { z } from 'zod';

// ============================================
// Primitives et helpers
// ============================================

/** UUID v4 */
export const uuidSchema = z.string().uuid({ message: 'Identifiant invalide (UUID v4 requis)' });

/** Montant en centimes (entier positif) */
export const amountCentsSchema = z.number().int().nonnegative({ message: 'Montant en centimes invalide' });

/** Taux en basis points (entier, ex: 500 = 5%) */
export const basisPointsSchema = z.number().int().min(0).max(10000, { message: 'Taux en basis points invalide (0-10000)' });

/** Code devise ISO 4217 */
export const currencySchema = z.string().length(3, { message: 'Code devise ISO 4217 requis (ex: XOF)' }).toUpperCase();

/** Timestamp ISO 8601 */
export const isoTimestampSchema = z.string().datetime({ offset: true, message: 'Timestamp ISO 8601 requis' });

/** Email */
export const emailSchema = z.string().email({ message: 'Email invalide' });

/** Téléphone (format international E.164) */
export const phoneSchema = z.string().regex(/^\+[1-9]\d{1,14}$/, { message: 'Téléphone au format E.164 requis (ex: +22507xxxxxxxx)' });

/** Clé d'idempotence */
export const idempotencyKeySchema = z.string().min(16).max(64, { message: 'Clé d\'idempotence invalide (16-64 caractères)' });

// ============================================
// Enums
// ============================================

export const userRoleSchema = z.enum(['owner', 'associate', 'controller', 'customer'] as const);
export const eventStatusSchema = z.enum(['draft', 'published', 'sales_open', 'sales_closed', 'ongoing', 'completed', 'cancelled'] as const);
export const ticketTypeSchema = z.enum(['free', 'paid', 'donation'] as const);
export const orderStatusSchema = z.enum(['pending', 'confirmed', 'cancelled', 'refunded', 'partially_refunded'] as const);
export const paymentStatusSchema = z.enum(['pending', 'processing', 'succeeded', 'failed', 'cancelled', 'refunded'] as const);
export const paymentProviderSchema = z.enum(['orange_money', 'mtn_momo'] as const);
export const ticketScanStatusSchema = z.enum(['valid', 'already_used', 'invalid', 'expired', 'event_not_started', 'event_ended'] as const);
export const commissionTypeSchema = z.enum(['ticket_price_share', 'fees_share'] as const);
export const ticketPriceBeneficiarySchema = z.enum(['billetterie', 'organizer'] as const);
export const feesBeneficiarySchema = z.enum(['carbone', 'billetterie'] as const);

// ============================================
// Schémas d'entrée (Input) - pour API/forms
// ============================================

/** Création événement */
export const createEventSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  category: z.string().min(1).max(100),
  venue_name: z.string().max(200).optional(),
  venue_address: z.string().max(500).optional(),
  start_at: isoTimestampSchema,
  end_at: isoTimestampSchema,
  sales_start_at: isoTimestampSchema.optional(),
  sales_end_at: isoTimestampSchema.optional(),
  is_public: z.boolean().default(true),
  cover_image_url: z.string().url().optional().or(z.literal('')),
  max_tickets_per_order: z.number().int().positive().max(50).optional(),
});

/** Mise à jour événement */
export const updateEventSchema = createEventSchema.partial().extend({
  status: eventStatusSchema.optional(),
});

/** Création catégorie de billet */
export const createTicketCategorySchema = z.object({
  event_id: uuidSchema,
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  type: ticketTypeSchema,
  price: amountCentsSchema,
  currency: currencySchema.default('XOF'),
  stock_total: z.number().int().positive().nullable().optional(),
  max_per_order: z.number().int().positive().max(20).optional(),
  sales_start_at: isoTimestampSchema.optional(),
  sales_end_at: isoTimestampSchema.optional(),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().nonnegative().default(0),
});

/** Mise à jour catégorie */
export const updateTicketCategorySchema = createTicketCategorySchema.partial().omit({ event_id: true });

/** Checkout - création commande */
export const createOrderSchema = z.object({
  event_id: uuidSchema,
  customer_email: emailSchema,
  customer_phone: phoneSchema.optional(),
  customer_name: z.string().min(1).max(200).optional(),
  lines: z.array(z.object({
    ticket_category_id: uuidSchema,
    quantity: z.number().int().positive().max(20),
  })).min(1).max(20),
  idempotency_key: idempotencyKeySchema,
  metadata: z.record(z.string(), z.unknown()).optional(),
});

/** Confirmation paiement (webhook) */
export const paymentWebhookSchema = z.object({
  provider: paymentProviderSchema,
  provider_transaction_id: z.string().min(1).max(128),
  provider_reference: z.string().max(128).optional(),
  amount: amountCentsSchema,
  currency: currencySchema,
  status: paymentStatusSchema,
  raw_payload: z.record(z.string(), z.unknown()).optional(),
});

/** Scan billet */
export const scanTicketSchema = z.object({
  qr_payload: z.string().min(1),
  scanner_id: uuidSchema,
  idempotency_key: idempotencyKeySchema.optional(),
});

/** Configuration commission événement */
export const eventCommissionSchema = z.object({
  event_id: uuidSchema,
  ticket_price_share_billetterie_bps: basisPointsSchema,
  ticket_price_share_organizer_bps: basisPointsSchema,
  fees_share_carbone_bps: basisPointsSchema,
  fees_share_billetterie_bps: basisPointsSchema,
  client_commission_rate_bps: basisPointsSchema,
  fixed_fees_per_order: amountCentsSchema,
  currency: currencySchema.default('XOF'),
}).refine(
  (data) => data.ticket_price_share_billetterie_bps + data.ticket_price_share_organizer_bps === 10000,
  { message: 'Le partage prix billets doit totaliser 100% (10000 bps)', path: ['ticket_price_share_organizer_bps'] }
).refine(
  (data) => data.fees_share_carbone_bps + data.fees_share_billetterie_bps === 10000,
  { message: 'Le partage frais doit totaliser 100% (10000 bps)', path: ['fees_share_billetterie_bps'] }
);

/** Permission associé */
export const associatePermissionSchema = z.object({
  associate_id: uuidSchema,
  can_manage_events: z.boolean().default(false),
  can_manage_tickets: z.boolean().default(false),
  can_view_finances: z.boolean().default(false),
  can_manage_refunds: z.boolean().default(false),
  can_manage_associates: z.boolean().default(false),
  can_view_analytics: z.boolean().default(false),
});

// ============================================
// Schémas de sortie (Output) - pour réponses API
// ============================================

/** Utilisateur (sortie) */
export const userOutputSchema = z.object({
  id: uuidSchema,
  email: emailSchema,
  role: userRoleSchema,
  full_name: z.string().nullable().optional(),
  phone: phoneSchema.nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
});

/** Événement (sortie) */
export const eventOutputSchema = z.object({
  id: uuidSchema,
  organizer_id: uuidSchema,
  name: z.string(),
  description: z.string().nullable().optional(),
  category: z.string(),
  venue_name: z.string().nullable().optional(),
  venue_address: z.string().nullable().optional(),
  start_at: isoTimestampSchema,
  end_at: isoTimestampSchema,
  sales_start_at: isoTimestampSchema.nullable().optional(),
  sales_end_at: isoTimestampSchema.nullable().optional(),
  status: eventStatusSchema,
  is_public: z.boolean(),
  cover_image_url: z.string().url().nullable().optional(),
  max_tickets_per_order: z.number().int().positive().nullable().optional(),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
});

/** Catégorie billet (sortie) */
export const ticketCategoryOutputSchema = z.object({
  id: uuidSchema,
  event_id: uuidSchema,
  name: z.string(),
  description: z.string().nullable().optional(),
  type: ticketTypeSchema,
  price: amountCentsSchema,
  currency: currencySchema,
  stock_total: z.number().int().positive().nullable(),
  stock_sold: z.number().int().nonnegative(),
  max_per_order: z.number().int().positive().nullable().optional(),
  sales_start_at: isoTimestampSchema.nullable().optional(),
  sales_end_at: isoTimestampSchema.nullable().optional(),
  is_active: z.boolean(),
  sort_order: z.number().int().nonnegative(),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
});

/** Commande (sortie) */
export const orderOutputSchema = z.object({
  id: uuidSchema,
  event_id: uuidSchema,
  user_id: uuidSchema,
  customer_email: emailSchema,
  customer_phone: phoneSchema.nullable().optional(),
  customer_name: z.string().nullable().optional(),
  status: orderStatusSchema,
  subtotal_tickets: amountCentsSchema,
  fees_fixed: amountCentsSchema,
  commission_rate_bps: basisPointsSchema,
  commission_amount: amountCentsSchema,
  total_amount: amountCentsSchema,
  currency: currencySchema,
  idempotency_key: z.string(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  confirmed_at: isoTimestampSchema.nullable().optional(),
  cancelled_at: isoTimestampSchema.nullable().optional(),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
});

/** Ligne commande (sortie) */
export const orderLineOutputSchema = z.object({
  id: uuidSchema,
  order_id: uuidSchema,
  ticket_category_id: uuidSchema,
  quantity: z.number().int().positive(),
  unit_price: amountCentsSchema,
  total_price: amountCentsSchema,
  created_at: isoTimestampSchema,
});

/** Paiement (sortie) */
export const paymentOutputSchema = z.object({
  id: uuidSchema,
  order_id: uuidSchema,
  provider: paymentProviderSchema,
  provider_transaction_id: z.string(),
  provider_reference: z.string().nullable().optional(),
  amount: amountCentsSchema,
  currency: currencySchema,
  status: paymentStatusSchema,
  raw_webhook_payload: z.record(z.string(), z.unknown()).nullable().optional(),
  processed_at: isoTimestampSchema.nullable().optional(),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
});

/** Billet (sortie) */
export const ticketOutputSchema = z.object({
  id: uuidSchema,
  order_id: uuidSchema,
  order_line_id: uuidSchema,
  ticket_category_id: uuidSchema,
  event_id: uuidSchema,
  unique_code: z.string(),
  qr_code_payload: z.string(),
  qr_code_image_url: z.string().url().nullable().optional(),
  status: z.enum(['valid', 'used', 'cancelled', 'refunded']),
  used_at: isoTimestampSchema.nullable().optional(),
  scanned_by: uuidSchema.nullable().optional(),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
});

/** Résultat scan (sortie) */
export const scanResultOutputSchema = z.object({
  status: ticketScanStatusSchema,
  ticket: z.object({
    id: uuidSchema,
    unique_code: z.string(),
    event_id: uuidSchema,
    ticket_category_id: uuidSchema,
  }).nullable().optional(),
  event_name: z.string().nullable().optional(),
  category_name: z.string().nullable().optional(),
  scanned_at: isoTimestampSchema,
});

/** Commission événement (sortie) */
export const eventCommissionOutputSchema = z.object({
  event_id: uuidSchema,
  ticket_price_share_billetterie_bps: basisPointsSchema,
  ticket_price_share_organizer_bps: basisPointsSchema,
  fees_share_carbone_bps: basisPointsSchema,
  fees_share_billetterie_bps: basisPointsSchema,
  client_commission_rate_bps: basisPointsSchema,
  fixed_fees_per_order: amountCentsSchema,
  currency: currencySchema,
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
});

/** Permission associé (sortie) */
export const associatePermissionOutputSchema = z.object({
  id: uuidSchema,
  associate_id: uuidSchema,
  can_manage_events: z.boolean(),
  can_manage_tickets: z.boolean(),
  can_view_finances: z.boolean(),
  can_manage_refunds: z.boolean(),
  can_manage_associates: z.boolean(),
  can_view_analytics: z.boolean(),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
});

/** Entrée ledger (sortie) */
export const ledgerEntryOutputSchema = z.object({
  id: uuidSchema,
  event_id: uuidSchema,
  order_id: uuidSchema.nullable().optional(),
  payment_id: uuidSchema.nullable().optional(),
  entry_type: z.enum(['ticket_sale', 'fee_collection', 'commission_collection', 'refund', 'payout', 'adjustment']),
  beneficiary: z.union([ticketPriceBeneficiarySchema, feesBeneficiarySchema, z.literal('carbone')]),
  amount: z.number().int(),
  currency: currencySchema,
  description: z.string(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  created_at: isoTimestampSchema,
});

/** Notification (sortie) */
export const notificationOutputSchema = z.object({
  id: uuidSchema,
  user_id: uuidSchema,
  type: z.enum(['ticket_purchase', 'ticket_refund', 'event_reminder', 'payment_failed', 'scan_alert', 'system']),
  channel: z.enum(['email', 'whatsapp', 'push', 'in_app']),
  subject: z.string().nullable().optional(),
  content: z.string(),
  status: z.enum(['pending', 'sent', 'failed', 'delivered']),
  sent_at: isoTimestampSchema.nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  created_at: isoTimestampSchema,
});

// ============================================
// Types inférés
// ============================================

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type CreateTicketCategoryInput = z.infer<typeof createTicketCategorySchema>;
export type UpdateTicketCategoryInput = z.infer<typeof updateTicketCategorySchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type PaymentWebhookInput = z.infer<typeof paymentWebhookSchema>;
export type ScanTicketInput = z.infer<typeof scanTicketSchema>;
export type EventCommissionInput = z.infer<typeof eventCommissionSchema>;
export type AssociatePermissionInput = z.infer<typeof associatePermissionSchema>;

export type UserOutput = z.infer<typeof userOutputSchema>;
export type EventOutput = z.infer<typeof eventOutputSchema>;
export type TicketCategoryOutput = z.infer<typeof ticketCategoryOutputSchema>;
export type OrderOutput = z.infer<typeof orderOutputSchema>;
export type OrderLineOutput = z.infer<typeof orderLineOutputSchema>;
export type PaymentOutput = z.infer<typeof paymentOutputSchema>;
export type TicketOutput = z.infer<typeof ticketOutputSchema>;
export type ScanResultOutput = z.infer<typeof scanResultOutputSchema>;
export type EventCommissionOutput = z.infer<typeof eventCommissionOutputSchema>;
export type AssociatePermissionOutput = z.infer<typeof associatePermissionOutputSchema>;
export type LedgerEntryOutput = z.infer<typeof ledgerEntryOutputSchema>;
export type NotificationOutput = z.infer<typeof notificationOutputSchema>;
import { EVENT_STATUS_TRANSITIONS } from '../constants';
import { isBetween } from '../utils';
import type { EventStatus } from '../types';

/** Statuts publics visibles par les clients. */
const PUBLICLY_VISIBLE_STATUSES: ReadonlySet<EventStatus> = new Set([
  'published',
  'sales_open',
  'ongoing',
]);

/** Indique si un événement est visible publiquement. */
export function isEventPubliclyVisible(status: EventStatus, isPublic: boolean): boolean {
  return isPublic && PUBLICLY_VISIBLE_STATUSES.has(status);
}

/** Indique si une transition de statut est autorisée. */
export function canTransitionEventStatus(from: EventStatus, to: EventStatus): boolean {
  if (from === to) {
    return true;
  }
  const allowed = EVENT_STATUS_TRANSITIONS[from];
  return Array.isArray(allowed) && allowed.includes(to);
}

/** Lève une erreur si la transition est interdite. */
export function assertEventStatusTransition(from: EventStatus, to: EventStatus): void {
  if (!canTransitionEventStatus(from, to)) {
    throw new Error(`Transition de statut interdite : ${from} -> ${to}`);
  }
}

export interface EventSalesWindowInput {
  startAt: string;
  endAt: string;
  salesStartAt?: string | null;
  salesEndAt?: string | null;
}

/** Valide la fenêtre de vente d'un événement. */
export function validateEventSalesWindow(input: EventSalesWindowInput): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (new Date(input.endAt).getTime() <= new Date(input.startAt).getTime()) {
    errors.push('La date de fin doit être postérieure à la date de début.');
  }

  if (input.salesStartAt && input.salesEndAt) {
    if (new Date(input.salesEndAt).getTime() < new Date(input.salesStartAt).getTime()) {
      errors.push('La fin de vente doit être postérieure ou égale au début de vente.');
    }
  }

  if (input.salesStartAt && new Date(input.salesStartAt).getTime() > new Date(input.endAt).getTime()) {
    errors.push('Le début de vente ne peut pas être après la fin de l événement.');
  }

  if (input.salesEndAt && new Date(input.salesEndAt).getTime() > new Date(input.endAt).getTime()) {
    errors.push('La fin de vente ne peut pas dépasser la fin de l événement.');
  }

  return { valid: errors.length === 0, errors };
}

/** Indique si les billets peuvent être vendus maintenant. */
export function canSellTickets(
  status: EventStatus,
  now: Date,
  salesStartAt?: string | null,
  salesEndAt?: string | null
): boolean {
  if (status !== 'sales_open' && status !== 'published') {
    return false;
  }
  const start = salesStartAt ? new Date(salesStartAt) : new Date(0);
  const end = salesEndAt ? new Date(salesEndAt) : new Date(Number.MAX_SAFE_INTEGER);
  return isBetween(now, start, end);
}

import type { TicketCategory } from '../types';

type TicketSalesWindow = Pick<TicketCategory, 'is_active' | 'stock_total' | 'stock_sold'> & {
  sales_start_at?: string | null;
  sales_end_at?: string | null;
};

/** Calcule le stock restant (null = illimité). */
export function remainingStock(category: Pick<TicketCategory, 'stock_total' | 'stock_sold'>): number | null {
  if (category.stock_total === null) {
    return null;
  }
  return Math.max(0, category.stock_total - category.stock_sold);
}

/** Indique si la catégorie est disponible à l'achat à un instant donné. */
export function isTicketCategoryAvailable(
  category: TicketSalesWindow,
  now: Date
): boolean {
  if (!category.is_active) {
    return false;
  }

  if (category.sales_start_at && new Date(category.sales_start_at).getTime() > now.getTime()) {
    return false;
  }

  if (category.sales_end_at && new Date(category.sales_end_at).getTime() < now.getTime()) {
    return false;
  }

  const remaining = remainingStock(category);
  if (remaining !== null && remaining <= 0) {
    return false;
  }

  return true;
}

/** Indique si une quantité peut être réservée. */
export function canReserveStock(
  category: TicketSalesWindow,
  quantity: number,
  now: Date
): boolean {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return false;
  }

  if (!isTicketCategoryAvailable(category, now)) {
    return false;
  }

  const remaining = remainingStock(category);
  if (remaining !== null && quantity > remaining) {
    return false;
  }

  return true;
}

/** Calcule le prix total d'une ligne. */
export function computeTicketLineTotal(unitPriceCents: number, quantity: number): number {
  return unitPriceCents * quantity;
}

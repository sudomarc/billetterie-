import { describe, it, expect } from 'vitest';
import {
  remainingStock,
  isTicketCategoryAvailable,
  canReserveStock,
  computeTicketLineTotal,
} from './tickets';

describe('tickets domain', () => {
  it('returns null for unlimited stock', () => {
    expect(remainingStock({ stock_total: null, stock_sold: 5 })).toBeNull();
  });

  it('computes remaining limited stock', () => {
    expect(remainingStock({ stock_total: 10, stock_sold: 3 })).toBe(7);
  });

  it('marks inactive category unavailable', () => {
    const now = new Date('2025-12-15T00:00:00.000Z');
    expect(
      isTicketCategoryAvailable(
        { is_active: false, stock_total: 10, stock_sold: 0, sales_start_at: null, sales_end_at: null },
        now
      )
    ).toBe(false);
  });

  it('respects sales window', () => {
    const now = new Date('2025-12-15T00:00:00.000Z');
    expect(
      isTicketCategoryAvailable(
        {
          is_active: true,
          stock_total: 10,
          stock_sold: 0,
          sales_start_at: '2025-12-20T00:00:00.000Z',
          sales_end_at: '2025-12-31T00:00:00.000Z',
        },
        now
      )
    ).toBe(false);
  });

  it('blocks over-reservation', () => {
    const now = new Date('2025-12-15T00:00:00.000Z');
    expect(
      canReserveStock(
        { is_active: true, stock_total: 5, stock_sold: 3, sales_start_at: null, sales_end_at: null },
        3,
        now
      )
    ).toBe(false);
  });

  it('allows unlimited reservation', () => {
    const now = new Date('2025-12-15T00:00:00.000Z');
    expect(
      canReserveStock(
        { is_active: true, stock_total: null, stock_sold: 1000, sales_start_at: null, sales_end_at: null },
        50,
        now
      )
    ).toBe(true);
  });

  it('computes line total', () => {
    expect(computeTicketLineTotal(1500, 3)).toBe(4500);
  });
});
import { describe, it, expect } from 'vitest';
import { computeOrderBreakdown } from './index';

describe('pricing', () => {
  it('computes totals with fixed fees once', () => {
    const result = computeOrderBreakdown(
      [{ quantity: 2, unitPriceCents: 1000 }],
      500,
      500,
      5000,
      5000,
      5000,
      5000
    );
    expect(result.subtotalTickets).toBe(2000);
    expect(result.feesFixed).toBe(500);
    expect(result.commissionAmount).toBe(100); // 5% of 2000
    expect(result.totalAmount).toBe(2600);
  });

  it('does not include fixed fees in commission', () => {
    const result = computeOrderBreakdown(
      [{ quantity: 1, unitPriceCents: 1000 }],
      1000,
      1000,
      0,
      10000,
      0,
      10000
    );
    expect(result.commissionAmount).toBe(100); // 10% of 1000
    expect(result.totalAmount).toBe(2100);
  });

  it('handles unlimited quantity lines', () => {
    const result = computeOrderBreakdown(
      [
        { quantity: 1, unitPriceCents: 1000 },
        { quantity: 3, unitPriceCents: 500 },
      ],
      0,
      0,
      0,
      10000,
      0,
      10000
    );
    expect(result.subtotalTickets).toBe(2500);
    expect(result.totalAmount).toBe(2500);
  });
});

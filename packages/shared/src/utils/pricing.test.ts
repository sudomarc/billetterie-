import { describe, it, expect } from 'vitest';
import { computeOrderBreakdown, formatCents } from './index';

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


describe('pricing — régressions review 2026-12-29', () => {
  it('frais fixes une seule fois même avec plusieurs lignes et quantités', () => {
    const result = computeOrderBreakdown(
      [
        { quantity: 5, unitPriceCents: 1000 },
        { quantity: 3, unitPriceCents: 2000 },
      ],
      700,
      0,
      0,
      10000,
      0,
      10000
    );
    expect(result.subtotalTickets).toBe(11000);
    expect(result.feesFixed).toBe(700);
    expect(result.totalAmount).toBe(11700);
  });

  it('les parts totalisent toujours le montant partagé (reste, pas double arrondi)', () => {
    const result = computeOrderBreakdown(
      [{ quantity: 1, unitPriceCents: 1 }],
      1,
      0,
      5000,
      5000,
      5000,
      5000
    );
    expect(result.ticketPriceShare.billetterie + result.ticketPriceShare.organizer).toBe(1);
    expect(result.feesShare.carbone + result.feesShare.billetterie).toBe(1);
  });

  it('commission arrondie half-up comme le SQL (5 % de 3998 = 200)', () => {
    const result = computeOrderBreakdown(
      [{ quantity: 2, unitPriceCents: 1999 }],
      1000,
      500,
      0,
      10000,
      10000,
      0
    );
    expect(result.commissionAmount).toBe(200);
    expect(result.totalAmount).toBe(5198);
  });

  it('rejette quantités/prix négatifs et parts ne totalisant pas 100 %', () => {
    expect(() =>
      computeOrderBreakdown([{ quantity: -1, unitPriceCents: 1000 }], 0, 0, 0, 10000, 0, 10000)
    ).toThrow(RangeError);
    expect(() =>
      computeOrderBreakdown([{ quantity: 1, unitPriceCents: 1000 }], 0, 0, 6000, 6000, 0, 10000)
    ).toThrow(RangeError);
  });

  it('formatCents ne masque pas les centimes (1550 != 16)', () => {
    expect(formatCents(1550, 'XOF')).toContain('15,50');
    expect(formatCents(1500, 'XOF')).toContain('15');
    expect(formatCents(1500, 'XOF')).not.toContain('15,');
  });
});

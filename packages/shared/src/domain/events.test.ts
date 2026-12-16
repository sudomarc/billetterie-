import { describe, it, expect } from 'vitest';
import {
  canTransitionEventStatus,
  assertEventStatusTransition,
  isEventPubliclyVisible,
  validateEventSalesWindow,
  canSellTickets,
} from './events';

describe('events domain', () => {
  it('should allow draft to published transition', () => {
    expect(canTransitionEventStatus('draft', 'published')).toBe(true);
  });

  it('should reject completed to sales_open transition', () => {
    expect(canTransitionEventStatus('completed', 'sales_open')).toBe(false);
  });

  it('should throw on invalid transition', () => {
    expect(() => assertEventStatusTransition('completed', 'sales_open')).toThrow();
  });

  it('should allow same status', () => {
    expect(canTransitionEventStatus('draft', 'draft')).toBe(true);
  });

  it('should mark published public event as visible', () => {
    expect(isEventPubliclyVisible('published', true)).toBe(true);
  });

  it('should hide draft event', () => {
    expect(isEventPubliclyVisible('draft', true)).toBe(false);
  });

  it('should hide non-public event', () => {
    expect(isEventPubliclyVisible('published', false)).toBe(false);
  });

  it('should validate a valid sales window', () => {
    const result = validateEventSalesWindow({
      startAt: '2026-01-01T10:00:00.000Z',
      endAt: '2026-01-01T12:00:00.000Z',
      salesStartAt: '2025-12-01T00:00:00.000Z',
      salesEndAt: '2025-12-31T23:59:59.000Z',
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should reject sales end before sales start', () => {
    const result = validateEventSalesWindow({
      startAt: '2026-01-01T10:00:00.000Z',
      endAt: '2026-01-01T12:00:00.000Z',
      salesStartAt: '2025-12-31T23:59:59.000Z',
      salesEndAt: '2025-12-01T00:00:00.000Z',
    });
    expect(result.valid).toBe(false);
  });

  it('should allow ticket sales during open window', () => {
    const now = new Date('2025-12-15T00:00:00.000Z');
    expect(canSellTickets('sales_open', now, '2025-12-01T00:00:00.000Z', '2025-12-31T23:59:59.000Z')).toBe(true);
  });

  it('should block ticket sales when closed', () => {
    const now = new Date('2025-12-15T00:00:00.000Z');
    expect(canSellTickets('completed', now, '2025-12-01T00:00:00.000Z', '2025-12-31T23:59:59.000Z')).toBe(false);
  });
});
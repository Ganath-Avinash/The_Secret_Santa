import { describe, expect, it } from 'vitest';
import { DAY_MS, poolReady, timeline } from './timeline.js';

const t0 = Date.parse('2026-12-01T10:00:00Z');
describe('timeline', () => {
  it('computes day and deadlines', () => {
    const a = timeline(t0, t0 + 1000);
    expect(a.day).toBe(1); expect(a.phase).toBe('buying');
    expect(a.buyBy).toBe(t0 + 5 * DAY_MS); expect(a.deliverBy).toBe(t0 + 7 * DAY_MS);
    expect(timeline(t0, t0 + 5 * DAY_MS).phase).toBe('delivery');
    expect(timeline(t0, t0 + 7 * DAY_MS).phase).toBe('ended');
    expect(timeline(t0, t0 + 30 * DAY_MS).day).toBe(7);
  });
});
describe('poolReady', () => {
  const base = { min: 10, max: 20, fillDeadline: new Date(t0).toISOString() };
  it('draws when full and everyone is ready', () => {
    expect(poolReady({ ...base, joined: 20, eligible: 20 }, t0 - DAY_MS)).toBe(true);
    expect(poolReady({ ...base, joined: 20, eligible: 18 }, t0 - DAY_MS)).toBe(false);
  });
  it('draws after the window only with enough eligible people', () => {
    expect(poolReady({ ...base, joined: 12, eligible: 10 }, t0 + 1)).toBe(true);
    expect(poolReady({ ...base, joined: 12, eligible: 9 }, t0 + 1)).toBe(false);
    expect(poolReady({ ...base, joined: 12, eligible: 12 }, t0 - 1)).toBe(false);
  });
});

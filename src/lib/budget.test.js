import { describe, it, expect } from 'vitest';
import { BUDGET_TIERS, isWithinBudget } from './budget.js';

describe('budget', () => {
  it('has five ascending tiers', () => {
    expect(BUDGET_TIERS).toHaveLength(5);
    expect([...BUDGET_TIERS].sort((a, b) => a - b)).toEqual(BUDGET_TIERS);
  });
  it('accepts prices up to the tier and rejects the rest', () => {
    expect(isWithinBudget(100, 100)).toBe(true);
    expect(isWithinBudget(101, 100)).toBe(false);
    expect(isWithinBudget(0, 100)).toBe(false);
    expect(isWithinBudget(NaN, 100)).toBe(false);
  });
});

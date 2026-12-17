// Public budget tiers (INR). Single source of truth; the API imports this too in Phase 3.
export const BUDGET_TIERS = [100, 250, 500, 1000, 2000];

export function isWithinBudget(price, tier) {
  return Number.isFinite(price) && price > 0 && price <= tier;
}

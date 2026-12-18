// The exchange runs for 7 days from the draw: buy by day 5, delivered by day 7.
export const DAY_MS = 86400000;
export const BUY_DAYS = 5;
export const DELIVER_DAYS = 7;

export function timeline(startsAt, now = Date.now()) {
  const start = new Date(startsAt).getTime();
  const buyBy = start + BUY_DAYS * DAY_MS;
  const deliverBy = start + DELIVER_DAYS * DAY_MS;
  const day = Math.min(DELIVER_DAYS, Math.max(1, Math.floor((now - start) / DAY_MS) + 1));
  const phase = now < buyBy ? 'buying' : now < deliverBy ? 'delivery' : 'ended';
  return { day, buyBy, deliverBy, phase, msToBuy: Math.max(0, buyBy - now), msToDeliver: Math.max(0, deliverBy - now) };
}

// Public pools: draw at capacity, or after the fill window with enough people.
export function poolReady({ joined, eligible, min, max, fillDeadline }, now = Date.now()) {
  if (joined >= max && eligible === joined) return true;
  return now >= new Date(fillDeadline).getTime() && eligible >= min;
}

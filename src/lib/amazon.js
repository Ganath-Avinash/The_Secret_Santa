// Where the Santa goes to buy. If the receiver already pasted an Amazon product link we use it as is;
// otherwise we search amazon.in for the item's name, so there is always a one-tap way to buy.
const AMAZON_HOST = /(^|\.)(amazon\.(in|com)|amzn\.(in|to|com))$/i;

export function isAmazonLink(url) {
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) && AMAZON_HOST.test(u.hostname); } catch { return false; }
}
export function amazonSearchUrl(title) {
  return `https://www.amazon.in/s?k=${encodeURIComponent(String(title || '').trim().slice(0, 100))}`;
}
export const amazonUrlFor = (item) => (item?.url && isAmazonLink(item.url) ? item.url : amazonSearchUrl(item?.title));

// Gift search on amazon.in limited to the group's budget (Amazon's price filter is in paise).
export const amazonBudgetUrl = (budget) => `https://www.amazon.in/s?k=gifts&rh=${encodeURIComponent(`p_36:-${Math.round(Number(budget) || 0) * 100}`)}`;

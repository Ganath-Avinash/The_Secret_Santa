import { describe, expect, it } from 'vitest';
import { hasErrors, isComplete, validateWishlist } from './wishlist.js';

const ok = { title: 'Notebook', price: 300 };
describe('validateWishlist', () => {
  it('accepts valid items and trims', () => {
    const v = validateWishlist([{ ...ok, title: '  Notebook ', url: 'https://a.co/x' }], 500);
    expect(hasErrors(v)).toBe(false);
    expect(v.items[0].title).toBe('Notebook');
  });
  it('rejects over-budget, bad url, bad price', () => {
    const v = validateWishlist([{ ...ok, price: 900 }, { ...ok, url: 'javascript:alert(1)' }, { ...ok, price: 1.5 }], 500);
    expect(v.errors[0].price).toMatch(/500/);
    expect(v.errors[1].url).toBeTruthy();
    expect(v.errors[2].price).toBeTruthy();
  });
  it('rejects more than 10', () => {
    expect(validateWishlist(Array(11).fill(ok), 500).list).toBeTruthy();
  });
  it('completeness is 3 to 10', () => {
    expect([2, 3, 10, 11].map(isComplete)).toEqual([false, true, true, false]);
  });
});

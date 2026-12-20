import { describe, expect, it } from 'vitest';
import { hasErrors, isComplete, tidyUrl, validateWishlist } from './wishlist.js';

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

  it('shortens long Amazon product links to the product itself and accepts them', () => {
    const long = 'https://www.amazon.com/Fisher-Price-Imaginext-Friends-Batgirl-Accessories/dp/B0CSDZF74G/ref=sr_1_2_sspa?_encoding=UTF8&content-id=amzn1.sym.' + 'x'.repeat(600);
    const v = validateWishlist([{ ...ok, url: long }], 500);
    expect(v.errors[0]).toBeNull();
    expect(v.items[0].url).toBe('https://www.amazon.com/dp/B0CSDZF74G');
  });
  it('leaves other links alone and rejects absurdly long ones with a clear message', () => {
    expect(tidyUrl('https://shop.example/p?id=1&ref=a')).toBe('https://shop.example/p?id=1&ref=a');
    expect(tidyUrl('https://www.amazon.in/s?k=gifts')).toBe('https://www.amazon.in/s?k=gifts');
    const v = validateWishlist([{ ...ok, url: 'https://shop.example/' + 'a'.repeat(2100) }], 500);
    expect(v.errors[0].url).toMatch(/too long/);
  });
});

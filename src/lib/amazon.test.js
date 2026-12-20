import { describe, expect, it } from 'vitest';
import { amazonBudgetUrl, amazonSearchUrl, amazonUrlFor, isAmazonLink } from './amazon.js';

describe('amazon links', () => {
  it('searches amazon.in by the item name, safely encoded', () => {
    expect(amazonSearchUrl('Noise & Silence earphones')).toBe('https://www.amazon.in/s?k=Noise%20%26%20Silence%20earphones');
  });
  it('recognises real Amazon hosts only', () => {
    expect(isAmazonLink('https://www.amazon.in/dp/B0123')).toBe(true);
    expect(isAmazonLink('https://amzn.in/d/abc')).toBe(true);
    expect(isAmazonLink('https://amazon.in.evil.example/dp/1')).toBe(false);
    expect(isAmazonLink('https://notamazon.in/')).toBe(false);
    expect(isAmazonLink('javascript:alert(1)')).toBe(false);
  });
  it('uses the receiver\u2019s own Amazon link when there is one, else a search', () => {
    expect(amazonUrlFor({ title: 'Mug', url: 'https://www.amazon.in/dp/B0123' })).toBe('https://www.amazon.in/dp/B0123');
    expect(amazonUrlFor({ title: 'Mug', url: 'https://shop.example/mug' })).toBe('https://www.amazon.in/s?k=Mug');
    expect(amazonUrlFor({ title: 'Mug' })).toBe('https://www.amazon.in/s?k=Mug');
  });
  it('builds a gift search capped at the budget, in paise', () => {
    expect(amazonBudgetUrl(300)).toBe('https://www.amazon.in/s?k=gifts&rh=p_36%3A-30000');
  });
});

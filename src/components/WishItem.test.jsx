import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import WishItem, { WishCard } from './WishItem.jsx';

const html = (item, n = 1) => renderToStaticMarkup(<ul><WishItem item={item} n={n} /></ul>);

describe('WishItem', () => {
  it('shows the card and both buy links, opening in a new tab without leaking the opener', () => {
    const out = html({ title: 'Earphones', price: 300, url: 'https://shop.example/e', note: 'black', preview: { title: 'Great earphones', site: 'ShopCo', image: 'data:image/png;base64,AAAA' } });
    expect(out).toContain('Great earphones');
    expect(out).toContain('data:image/png;base64,AAAA');
    expect(out).toContain('https://www.amazon.in/s?k=Earphones');
    expect(out).toContain('Find on Amazon');
    expect(out).toContain('https://shop.example/e');
    expect((out.match(/rel="noopener noreferrer"/g) || []).length).toBe(2);
    expect((out.match(/target="_blank"/g) || []).length).toBe(2);
  });
  it('works with no link and no card, and uses an Amazon product link directly', () => {
    const bare = html({ title: 'Mug', price: 100 }, 2);
    expect(bare).toContain('gift-ph');
    expect(bare).toContain('No link added yet');
    expect(bare).not.toContain('<img');
    const a = html({ title: 'Mug', price: 100, url: 'https://www.amazon.in/dp/B0123' });
    expect(a).toContain('Buy on Amazon');
    expect(a).toContain('https://www.amazon.in/dp/B0123');
    expect(a).not.toContain('Open link');
  });

  it('owner card shows the product image, or a placeholder when there is none', () => {
    const wc = (item) => renderToStaticMarkup(<ul><WishCard item={item} /></ul>);
    const withImg = wc({ title: 'Pods', price: 90, url: 'https://shop.example/p', preview: { title: 'x', image: 'data:image/png;base64,AAAA' } });
    expect(withImg).toContain('data:image/png;base64,AAAA');
    expect(withImg).toContain('₹90');
    const bare = wc({ title: 'Mug', price: 50 });
    expect(bare).toContain('wish-card-ph');
    expect(bare).toContain('Gift 1');
    expect(bare).not.toContain('<img');
    expect(bare).not.toContain('<a ');
  });
});

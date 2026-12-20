import Icon from './Icon.jsx';
import { amazonUrlFor, isAmazonLink } from '../lib/amazon.js';

// A simple Amazon-style mark drawn as shapes (so it never depends on a font): a lowercase "a" with the smile arrow beneath it.
export function AmazonIcon() {
  return (
    <svg className="icon icon-amazon" viewBox="3.5 4.5 17 15.5" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="10" r="3.3" stroke="currentColor" strokeWidth="2" />
      <path d="M14.3 6.9v6.4" stroke="currentColor" strokeWidth="2" />
      <path d="M4.5 16.6c4.2 2.7 10.2 2.7 14.6 0" stroke="#ff9900" strokeWidth="1.9" />
      <path d="M16.9 14.9l2.4 1.6-1.4 2.6" stroke="#ff9900" strokeWidth="1.9" />
    </svg>
  );
}

const WHISPERS = ['Wrapped with care', 'A thoughtful pick', 'Small and well chosen', 'Saved for the right moment', 'Worth unwrapping'];

// Stand-in for a product picture: a drawn gift box with a softly moving ribbon and a slow shimmer,
// labelled "Gift 1", "Gift 2" and so on. The picture replaces it as soon as a link gives us one.
export function GiftPlaceholder({ n = 1, compact = false, className = '' }) {
  const cls = `gift-ph${compact ? ' gift-ph-compact' : ''} ${className}`.trim();
  return (
    <span className={cls} role="img" aria-label={`Gift ${n}, no picture yet`}>
      <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g className="gift-ph-box" stroke="currentColor" strokeWidth="2.4">
          <rect x="12" y="27" width="40" height="27" rx="3.5" />
          <rect x="9" y="20" width="46" height="9" rx="3" />
          <path d="M32 20v34" />
        </g>
        <g className="gift-ph-bow" stroke="currentColor" strokeWidth="2.4">
          <path d="M32 20c-3-9-13-10-13-4.5S28 20 32 20Z" />
          <path d="M32 20c3-9 13-10 13-4.5S36 20 32 20Z" />
        </g>
      </svg>
      {!compact && <span className="gift-ph-text"><strong>Gift {n}</strong><em>{WHISPERS[(n - 1) % WHISPERS.length]}</em></span>}
    </span>
  );
}

// The "social card" for a link: picture, title and site, built on our server when the list was saved,
// so the viewer's browser never contacts the shop. Renders nothing when there is no card.
export function LinkCard({ item, n = 1, always = false }) {
  const p = item.preview;
  const has = p && (p.title || p.image);
  if (!has && !always) return null;
  let host = p?.site;
  if (!host && item.url) { try { host = new URL(item.url).hostname.replace(/^www\./, ''); } catch { host = ''; } }
  return (
    <div className="link-card">
      {p?.image ? <img src={p.image} alt="" loading="lazy" /> : <GiftPlaceholder n={n} compact />}
      <div className="link-card-body"><strong>{p?.title || item.title}</strong><span>{host || 'No link added yet'}</span></div>
    </div>
  );
}

// The owner's own saved wishlist: a product card with the picture on top, or a clean placeholder when there is none.
export function WishCard({ item, n = 1 }) {
  const p = item.preview;
  let host = p?.site;
  if (!host && item.url) { try { host = new URL(item.url).hostname.replace(/^www\./, ''); } catch { host = ''; } }
  return (
    <li className="wish-card">
      {p?.image ? <img className="wish-card-img" src={p.image} alt="" loading="lazy" /> : <GiftPlaceholder n={n} className="wish-card-img wish-card-ph" />}
      <div className="wish-card-body">
        <div className="wish-card-top"><strong>{item.title}</strong><span className="gtag">₹{item.price}</span></div>
        {item.note && <p className="wish-card-note">{item.note}</p>}
        {item.url && <a className="wish-card-link" href={item.url} target="_blank" rel="noopener noreferrer">{host || 'Open link'} <Icon name="arrow" /></a>}
      </div>
    </li>
  );
}

// One wishlist item as a Santa sees it: the card, the price, and ways to go and buy it.
export default function WishItem({ item, n = 1 }) {
  const amazon = isAmazonLink(item.url);
  return (
    <li className="wish-item">
      <div className="wish-item-top">
        <div className="m-who"><strong>{item.title}</strong><span>{item.note || ''}</span></div>
        <span className="gtag">₹{item.price}</span>
      </div>
      <LinkCard item={item} n={n} always />
      <div className="wish-item-actions">
        {item.url && !amazon && <a className="btn btn-ghost btn-sm" href={item.url} target="_blank" rel="noopener noreferrer">Open link <Icon name="arrow" /></a>}
        <a className="btn btn-amazon btn-sm" href={amazonUrlFor(item)} target="_blank" rel="noopener noreferrer">
          <AmazonIcon /> {amazon ? 'Buy on Amazon' : 'Find on Amazon'}
        </a>
      </div>
    </li>
  );
}

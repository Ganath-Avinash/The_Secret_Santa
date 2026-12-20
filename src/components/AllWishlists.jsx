import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import WishItem from './WishItem.jsx';

// Shown when the organizer chose "everyone can see wishlists".
export default function AllWishlists({ groupId }) {
  const [d, setD] = useState(null);
  useEffect(() => { api(`/wishlists?groupId=${groupId}`).then(setD).catch(() => setD({ people: [] })); }, [groupId]);
  if (!d) return null;
  return (
    <div className="card panel">
      <h2>Everyone’s wishlists</h2>
      {d.people.length === 0 ? <p className="onb-sub">Nobody else has joined yet.</p> : d.people.map((p) => (
        <details key={p.name} className="wl-person">
          <summary>{p.name} <span className="gtag">{p.items.length} {p.items.length === 1 ? 'item' : 'items'}</span></summary>
          {p.items.length === 0 ? <p className="onb-sub">Nothing added yet.</p> : (
            <ul className="mlist">{p.items.map((i, k) => <WishItem key={k} item={i} n={k + 1} />)}</ul>
          )}
        </details>
      ))}
    </div>
  );
}

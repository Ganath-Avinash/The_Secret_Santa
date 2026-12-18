import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

// Shown once the group is revealed: who gave to whom. Your own pairs are highlighted.
export default function RevealCard({ groupId }) {
  const [pairs, setPairs] = useState(null);
  useEffect(() => { api(`/reveal?groupId=${groupId}`).then((d) => setPairs(d.pairs)).catch(() => setPairs([])); }, [groupId]);
  if (!pairs) return null;
  return (
    <div className="card panel spotlight">
      <h2>The big reveal</h2>
      <p className="onb-sub">Everyone said thank you. Here is who was whose Secret Santa.</p>
      <ul className="mlist reveal-list">
        {pairs.map((p, i) => (
          <li key={i} style={{ '--i': i }} className={p.mineAsSanta || p.mineAsReceiver ? 'mine' : ''}>
            <div className="m-who wrap"><strong>{p.santa}</strong><span>gave a gift to {p.receiver}</span></div>
            {p.mineAsSanta && <span className="gtag">You gave</span>}
            {p.mineAsReceiver && <span className="gtag">You received</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

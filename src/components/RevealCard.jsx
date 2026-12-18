import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

// Shown once the group is revealed: who gave to whom. Your own pairs are highlighted.
export default function RevealCard({ groupId }) {
  const [pairs, setPairs] = useState(null);
  const [revealed, setRevealed] = useState(true);
  useEffect(() => { api(`/reveal?groupId=${groupId}`).then((d) => { setPairs(d.pairs); setRevealed(d.revealed); }).catch(() => setPairs(null)); }, [groupId]);
  if (!pairs) return null;
  return (
    <div className="card panel spotlight">
      <h2>{revealed ? 'The big reveal' : 'Pairings (organizer only)'}</h2>
      <p className="onb-sub">{revealed ? 'Everyone said thank you. Here is who was whose Secret Santa.' : 'You are not playing, so you can see who gives to whom. Players only find out at the reveal, so keep it to yourself.'}</p>
      <ul className="mlist reveal-list">
        {pairs.map((p, i) => (
          <li key={i} style={{ '--i': i }} className={p.mineAsSanta || p.mineAsReceiver ? 'mine' : ''}>
            <div className="m-who wrap"><strong>{p.santa}</strong><span>{revealed ? 'gave' : 'gives'} a gift to {p.receiver}</span></div>
            {p.mineAsSanta && <span className="gtag">You gave</span>}
            {p.mineAsReceiver && <span className="gtag">You received</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

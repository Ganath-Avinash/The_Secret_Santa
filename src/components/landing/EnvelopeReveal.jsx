import { useRef, useState } from 'react';
import Icon from '../Icon.jsx';
import Reveal from '../Reveal.jsx';

const sample = ['Emma Brown', 'Arjun Rao', 'Mia Chen', 'Leo Park'];
const colors = ['var(--confetti-1)', 'var(--confetti-2)', 'var(--confetti-3)'];

function makeConfetti() {
  return Array.from({ length: 34 }, (_, i) => {
    const ang = (Math.PI * 2 * i) / 34 + Math.random() * 0.4;
    const dist = 90 + Math.random() * 130;
    return { id: i, c: colors[i % 3], x: Math.cos(ang) * dist, y: Math.sin(ang) * dist * 0.8 - 60, r: Math.random() * 540 - 270, dl: Math.random() * 0.15 };
  });
}

export default function EnvelopeReveal() {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [bits, setBits] = useState([]);
  const timer = useRef();
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const openIt = () => {
    if (open) return;
    setOpen(true);
    if (!reduce) {
      setBits(makeConfetti());
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setBits([]), 2000);
    }
  };
  const reseal = () => { setOpen(false); setBits([]); setIdx((i) => (i + 1) % sample.length); };

  return (
    <section id="match" className="section" aria-labelledby="match-title">
      <div className="container match">
        <Reveal className="match-copy">
          <span className="eyebrow">The fun part</span>
          <h2 id="match-title">Find your <span className="script">match</span></h2>
          <p>When the draw runs, each person gets their own sealed envelope. Nobody else can see it, not even the organizer if they are playing too.</p>
          <p>Try the demo. This is sample data, not a real draw.</p>
          <button type="button" className="btn btn-ghost" onClick={reseal} disabled={!open}>Seal it again</button>
        </Reveal>
        <Reveal className="env-stage" delay={0.1}>
          <button type="button" className={`env${open ? ' open' : ''}`} onClick={openIt} aria-label={open ? `Envelope open. Your sample match is ${sample[idx]}` : 'Open the sealed envelope to reveal a sample match'} aria-disabled={open}>
            <span className="env-back" />
            <span className="env-card" aria-hidden={!open}>
              <small>Your Secret Santa match</small>
              <strong>{sample[idx]}</strong>
              <em>Budget · ₹1,000 · Keep it secret</em>
            </span>
            <span className="env-front" />
            <span className="env-flap" />
            <span className="env-seal"><Icon name="leaf" /></span>
          </button>
          <div className="confetti" aria-hidden="true">
            {bits.map((b) => <i key={b.id} style={{ '--c': b.c, '--x': `${b.x}px`, '--y': `${b.y}px`, '--r': `${b.r}deg`, '--dl': `${b.dl}s` }} />)}
          </div>
          <p className="env-hint" role="status" aria-live="polite">{open ? `Sample match: ${sample[idx]}` : 'Tap the wax seal to open'}</p>
        </Reveal>
      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import useSeason from '../../hooks/useSeason.js';
import { seasons } from '../../data/seasons.js';
import Reveal from '../Reveal.jsx';

const KEY = 'ss-contrast';

// Palette plus contrast. Both are applied to <html>, so the whole app restyles at once and the choice is remembered on this device.
export default function Seasons() {
  const [season, setSeason] = useSeason();
  const [contrast, setContrast] = useState(() => document.documentElement.dataset.contrast === 'high' ? 'high' : 'standard');
  useEffect(() => {
    if (contrast === 'high') document.documentElement.dataset.contrast = 'high';
    else delete document.documentElement.dataset.contrast;
    try { localStorage.setItem(KEY, contrast); } catch { /* private mode */ }
  }, [contrast]);
  const cur = seasons.find((s) => s.id === season);
  return (
    <section id="colours" className="section" aria-labelledby="colours-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Make it yours</span>
          <h2 id="colours-title">Your app, your <span className="script">colours</span></h2>
          <p>Pick a palette and a contrast level. The whole app restyles the moment you choose, and we remember it on this device.</p>
        </Reveal>
        <Reveal>
          <div className="palette-grid">
            <div>
              <div className="pal-list" role="group" aria-label="Choose a colour palette">
                {seasons.map((s) => (
                  <button key={s.id} type="button" className="pal-btn" aria-pressed={s.id === season} onClick={() => setSeason(s.id)}>
                    <span className="pal-sw" aria-hidden="true">{s.swatch.map((c) => <i key={c} style={{ background: c }} />)}</span>
                    <span><strong>{s.label}</strong><span className="n">{s.note}</span></span>
                  </button>
                ))}
              </div>
              <div className="contrast" role="group" aria-label="Choose contrast">
                <span>Contrast</span>
                <div className="contrast-opts">
                  <button type="button" className={'chip' + (contrast === 'standard' ? ' is-on' : '')} aria-pressed={contrast === 'standard'} onClick={() => setContrast('standard')}>Standard</button>
                  <button type="button" className={'chip' + (contrast === 'high' ? ' is-on' : '')} aria-pressed={contrast === 'high'} onClick={() => setContrast('high')}>High contrast</button>
                </div>
              </div>
            </div>
            <div className="pal-preview" aria-hidden="true">
              <div className="pal-bar"><span>The Secret Santa</span><span>{cur.label}</span></div>
              <div className="pal-body">
                <small>Your Secret Santa match</small>
                <strong>Emma Brown</strong>
                <div className="pal-row"><span className="pal-tag">Budget ₹1,000</span><span className="pal-tag acc">Keep it secret</span></div>
                <span className="btn btn-primary pal-btn-demo">Open my match</span>
              </div>
            </div>
          </div>
          <p className="season-note" role="status" aria-live="polite">{cur.label}: {cur.note}{contrast === 'high' ? ' High contrast on.' : ''}</p>
        </Reveal>
      </div>
    </section>
  );
}

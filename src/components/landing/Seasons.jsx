import useSeason from '../../hooks/useSeason.js';
import { seasons } from '../../data/seasons.js';
import Reveal from '../Reveal.jsx';

export default function Seasons() {
  const [season, setSeason] = useSeason();
  const cur = seasons.find((s) => s.id === season);
  return (
    <section id="seasons" className="section" aria-labelledby="seasons-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Dressed for the moment</span>
          <h2 id="seasons-title">One app, four seasons</h2>
          <p>The whole experience changes colour with the season. Try one now. We remember your pick.</p>
        </Reveal>
        <Reveal>
          <div className="seasons" role="group" aria-label="Choose a seasonal theme">
            {seasons.map((s) => (
              <button key={s.id} type="button" data-theme={s.id} className="season-btn" aria-pressed={s.id === season} onClick={() => setSeason(s.id)}>
                <span className="sw" aria-hidden="true" />{s.label}
              </button>
            ))}
          </div>
          <p className="season-note" role="status" aria-live="polite">{cur.label}: {cur.note}</p>
        </Reveal>
      </div>
    </section>
  );
}

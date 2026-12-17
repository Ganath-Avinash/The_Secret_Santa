import { Link } from 'react-router-dom';
import Icon from '../Icon.jsx';

const trust = [
  ['shield', 'Private by design', 'Only your circle sees it'],
  ['shuffle', 'Fair random draw', 'Handled by our backend'],
  ['repair', 'Quiet dropout repair', 'Re-draw without spoilers'],
  ['wallet', 'Budget matched', 'Set the amount, we respect it'],
];

export default function Hero() {
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <img
          className="hero-img"
          src="/assets/hero.webp"
          srcSet="/assets/hero-sm.webp 900w, /assets/hero.webp 1920w"
          sizes="100vw"
          width="1920" height="1080"
          alt="Kraft-wrapped gifts tied with sage green ribbon beside a lit candle and eucalyptus on a wooden table"
          fetchPriority="high"
        />
        <div className="hero-copy">
          <span className="eyebrow">Private gift draws</span>
          <h1 id="hero-title">Make every gift exchange <span className="script">quietly magical</span></h1>
          <p className="lede">Create a Secret Santa in minutes. Invite your circle, set a budget, and let us draw the names. If someone drops out, we repair the draw quietly, so nobody's surprise is spoiled.</p>
          <div className="hero-cta">
            <Link to="/auth?mode=signup" className="btn btn-primary">Start a draw <Icon name="arrow" /></Link>
            <a href="#how" className="btn btn-ghost">See how it works</a>
          </div>
        </div>
      </section>
      <div className="trust">
        <ul className="container" aria-label="Why people trust The Secret Santa">
          {trust.map(([i, t, s]) => (
            <li key={t}><Icon name={i} /><div><b>{t}</b><span>{s}</span></div></li>
          ))}
        </ul>
      </div>
    </>
  );
}

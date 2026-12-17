import Icon from '../Icon.jsx';
import Reveal from '../Reveal.jsx';

const feats = [
  ['repair', 'Quiet dropout repair', 'If someone cannot take part, the draw is repaired in the background and affected givers get a gentle update, without revealing who drew whom.'],
  ['ban', 'Pairing restrictions', 'Keep partners, housemates or last year\'s match from drawing each other.'],
  ['wallet', 'Budget-tier pools', 'No group? Join a random pool matched by budget. Each pool holds 10 to 20 people.'],
  ['list', 'Wishlists of 3 to 10', 'Everyone shares a short list so gift-givers have real ideas.'],
  ['bell', 'Anonymous nudge', 'Linger on a wishlist item for 15 seconds and you can send a subtle, anonymous hint.'],
  ['receipt', 'Order proof & dates', 'Givers attach proof of purchase and track buy and delivery dates in one place.'],
];

export default function Features() {
  return (
    <section id="features" className="section alt-bg" aria-labelledby="features-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Built for real life</span>
          <h2 id="features-title">Everything a good exchange needs</h2>
          <p>Thoughtful details that keep the surprise and drop the stress.</p>
        </Reveal>
        <div className="grid c3">
          {feats.map(([i, t, d], n) => (
            <Reveal key={t} delay={(n % 3) * 0.08} className="card feat">
              <div className="ico"><Icon name={i} /></div>
              <h3>{t}</h3>
              <p>{d}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

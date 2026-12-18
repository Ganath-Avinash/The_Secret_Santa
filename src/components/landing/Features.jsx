import Icon from '../Icon.jsx';
import Reveal from '../Reveal.jsx';

const feats = [
  ['repair', 'Quiet dropout repair', 'If someone cannot take part, the draw is repaired in the background and affected givers get a gentle update, without revealing who drew whom.'],
  ['mail', 'Anonymous chat', 'Santa and receiver talk in a private thread. The receiver only ever sees “Your Santa” until the reveal.'],
  ['wallet', 'Budget-tier pools', 'No group? Join a public pool at ₹100 to ₹2,000. Pools draw at 20 people, or at 10 after two days.'],
  ['list', 'Wishlists of 3 to 10', 'Everyone shares a short list so gift-givers have real ideas.'],
  ['eye', 'Ten-second peek', 'Your Santa can glance at your wishlist for ten seconds. You get an anonymous “someone peeked” alert.'],
  ['gift', 'Mini-tasks and clues', 'Santas send small, playful tasks by email. Answer in 24 hours to unlock a clue about who they are.'],
  ['receipt', 'Proof and a 7-day plan', 'Buy by day 5 with a photo of the receipt, deliver by day 7. Everyone is revealed once the last thank-you arrives.'],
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

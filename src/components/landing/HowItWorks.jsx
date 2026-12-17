import Icon from '../Icon.jsx';
import Reveal from '../Reveal.jsx';

const steps = [
  ['users', 'Create a group', 'Pick a role, set the budget and add any pairing rules, like couples who should not draw each other.'],
  ['mail', 'Invite friends', 'Send email invites or open a public pool. Everyone confirms with a one-time code.'],
  ['list', 'Add wishlists', 'Each person adds 3 to 10 ideas so the gift lands well without guessing.'],
  ['gift', 'Draw & reveal', 'Names are drawn on our backend. Each person sees only who they are gifting.'],
];

export default function HowItWorks() {
  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Simple by design</span>
          <h2 id="how-title">How it works</h2>
          <p>Four calm steps from invite to reveal.</p>
        </Reveal>
        <ol className="grid c4" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {steps.map(([icon, t, d], i) => (
            <Reveal as="li" key={t} delay={i * 0.08} className="card step">
              <div className="num" aria-hidden="true">{String(i + 1).padStart(2, '0')}<Icon name={icon} /></div>
              <h3>{t}</h3>
              <p>{d}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

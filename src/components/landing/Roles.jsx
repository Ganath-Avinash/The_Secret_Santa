import { Link } from 'react-router-dom';
import Icon from '../Icon.jsx';
import Reveal from '../Reveal.jsx';

const roles = [
  { tag: 'O', title: 'Organizer', desc: 'Run a private group without joining the exchange.', pts: ['Set the gift budget', 'Add names and emails', 'Track purchases and thank-yous'], sees: ['eye', 'See every pairing, since you are not playing'] },
  { tag: 'O + P', title: 'Organizer + Participant', desc: 'Run the group and take part in it.', pts: ['Everything an organizer does', 'You are included in the draw', 'Your own match stays secret'], sees: ['eyeoff', 'Pairings stay hidden from you'] },
  { tag: 'P', title: 'Participant', desc: 'Join a friend\'s circle or a public pool.', pts: ['Join with an emailed invite link', 'Or enter a random budget-tier pool', 'Pools hold 10 to 20 people'], sees: ['eyeoff', 'You only see your own match'] },
];

export default function Roles() {
  return (
    <section id="roles" className="section alt-bg" aria-labelledby="roles-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Your part in it</span>
          <h2 id="roles-title">Pick your role</h2>
          <p>Choose how you want to take part. You decide before committing to anything.</p>
        </Reveal>
        <div className="grid c3">
          {roles.map((r, i) => (
            <Reveal key={r.tag} delay={i * 0.08} className="card role">
              <span className="tag">{r.tag}</span>
              <h3>{r.title}</h3>
              <p>{r.desc}</p>
              <ul>{r.pts.map((p) => <li key={p}><Icon name="check" />{p}</li>)}</ul>
              <div className="sees"><Icon name={r.sees[0]} />{r.sees[1]}</div>
              <Link to="/options" className="btn btn-ghost">Choose {r.tag}</Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

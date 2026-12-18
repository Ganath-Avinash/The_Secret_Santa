import { Link } from 'react-router-dom';
import Icon from '../Icon.jsx';
import Reveal from '../Reveal.jsx';

const steps = [
  ['users', 'Create a group', 'Name your circle and set one budget everyone shops to. Or skip this and join a public pool by budget.'],
  ['mail', 'Invite friends', 'Share one invite link or send email invites. Everyone signs in with a one-time code, no passwords.'],
  ['list', 'Add wishlists', 'Each person adds 3 to 10 ideas so the gift lands well without guessing.'],
  ['gift', 'Draw, gift & reveal', 'Names are drawn on our servers. You see only who you gift, then buy, chat anonymously and say thanks.'],
];

export default function HowItWorks() {
  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Private gift draws, made simple</span>
          <h2 id="how-title">How it works</h2>
          <p>Four calm steps from invite to reveal. <Link className="linkish" to="/how-it-works">Read the full guide</Link></p>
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

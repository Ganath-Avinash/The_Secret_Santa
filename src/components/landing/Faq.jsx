import Reveal from '../Reveal.jsx';

const items = [
  ['Is it free?', 'Organising a draw is free while we are getting started. We will always say clearly if that changes.'],
  ['Can the organizer see who drew whom?', 'Only if they are not playing. An organizer who is not in the pool sees the pairings. An organizer who is also a participant does not, so their own surprise stays intact.'],
  ['What happens if someone drops out?', 'Use emergency cancellation. The draw is repaired quietly and only the affected givers get a gentle message. No one learns who had drawn whom.'],
  ['What if I do not have a group?', 'Join a random pool. Pools are matched by budget tier and hold 10 to 20 people.'],
  ['Do I need to share my address up front?', 'No. Sign-up only needs your name, email and a password. Your delivery address is collected later, in the details step.'],
  ['How is my email verified?', 'We send a one-time code (OTP) to confirm your email, and again when you create or join a group.'],
];

export default function Faq() {
  return (
    <section id="faq" className="section alt-bg" aria-labelledby="faq-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Good to know</span>
          <h2 id="faq-title">Questions, answered</h2>
        </Reveal>
        <Reveal className="faq">
          {items.map(([q, a]) => (
            <details key={q}><summary>{q}</summary><p>{a}</p></details>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

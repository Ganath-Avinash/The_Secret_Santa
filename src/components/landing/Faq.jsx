import Reveal from '../Reveal.jsx';

const items = [
  ['When does everyone find out who their Santa was?', 'When every receiver has confirmed their gift and said thank you. Then the whole group is revealed at once, and the chat switches to real names.'],
  ['Is it free?', 'Organising a draw is free while we are getting started. We will always say clearly if that changes.'],
  ['Can the organizer see who drew whom?', 'It depends on your role. An organizer who is not playing can see every pairing, since they have no match of their own to spoil, and can also see who has bought and who has said thank you. An organizer who also plays sees pairings only at the reveal, like everyone else.'],
  ['What happens if someone drops out?', 'The organizer removes them, or they leave from the group page. Their Santa simply gets their receiver instead, and only those two people get a gentle note. If the whole thing has to stop, the organizer can cancel the group.'],
  ['What if I do not have a group?', 'Join a public pool by budget, from ₹100 to ₹2,000. A pool is drawn when it reaches 20 people, or after two days if it has at least 10.'],
  ['Do I need to share my address up front?', 'Sign-up only needs your name and email. Before you join a group you add a delivery address. Only your own Santa sees it, and only while gifts are being sent.'],
  ['How is my email verified?', 'We email you a 6-digit code each time you sign in. There are no passwords to remember or leak.'],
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

import { useRef } from 'react';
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

// Smooth open and close. The browser's own <details> toggles instantly, so we animate the answer's height
// with the Web Animations API and only flip `open` at the right moment. Interrupting mid-way reverses from where it is.
function Item({ q, a }) {
  const ref = useRef(null);
  const anim = useRef(null);
  const toggle = (e) => {
    e.preventDefault();
    const d = ref.current;
    const panel = d.querySelector('.faq-a');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const closing = d.open && d.dataset.closing !== '1';
    const from = d.open ? panel.getBoundingClientRect().height : 0;
    anim.current?.cancel();
    if (closing) {
      d.dataset.closing = '1';
      if (reduce) { d.open = false; delete d.dataset.closing; return; }
      anim.current = panel.animate([{ height: from + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      anim.current.onfinish = () => { d.open = false; delete d.dataset.closing; anim.current = null; };
    } else {
      delete d.dataset.closing;
      d.open = true;
      if (reduce) return;
      const to = panel.scrollHeight;
      anim.current = panel.animate([{ height: from + 'px', opacity: from ? 1 : 0 }, { height: to + 'px', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      anim.current.onfinish = () => { anim.current = null; };
    }
  };
  return (
    <details ref={ref}>
      <summary onClick={toggle}>{q}</summary>
      <div className="faq-a"><p>{a}</p></div>
    </details>
  );
}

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
            <Item key={q} q={q} a={a} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}

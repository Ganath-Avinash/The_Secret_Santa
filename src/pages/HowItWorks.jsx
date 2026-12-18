import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Reveal from '../components/Reveal.jsx';

const ROLES = [
  { tag: 'O', name: 'Organizer', who: 'You run the group but do not swap gifts.', can: ['Create private groups and set one budget', 'Invite people by link or email', 'Draw names once everyone’s wishlist is ready', 'See every pairing, plus who has bought and who has said thank you', 'Remove someone mid-game, or cancel the group'], cannot: 'Receive a gift, or be matched with anyone' },
  { tag: 'O + P', name: 'Organizer + Participant', who: 'You run the group and play in it.', can: ['Everything an organizer can do', 'Get your own Secret Santa match', 'Keep a wishlist, chat, buy and say thanks'], cannot: 'See any pairing but your own, so your surprise stays safe' },
  { tag: 'P', name: 'Participant', who: 'You play in a friend’s circle or a public pool.', can: ['Join with an invite link', 'Or join a public pool by budget', 'Keep a wishlist, chat, buy and say thanks'], cannot: 'Create groups (switch role any time from your profile)' },
];

const DAYS = [
  ['Day 0', 'The draw', 'Everyone gets one person to gift, and only that name. You also see their delivery address, but only you.'],
  ['Days 1–5', 'Shop', 'Peek at their wishlist, chat anonymously, send mini-tasks. Buy within budget and mark it bought with a photo of the receipt. On day 4 we remind anyone who hasn’t.'],
  ['Days 5–7', 'Deliver', 'Send the gift to the address on your group page. A purchase after day 5 still counts, marked as late.'],
  ['When it arrives', 'Say thanks', 'The receiver taps “I received my gift” and writes a short thank-you. It lands in their Santa’s chat.'],
  ['Last thank-you', 'The reveal', 'When every receiver has confirmed, the whole group is revealed at once and everyone is emailed. Chats switch to real names.'],
];

const STEPS = {
  organizer: [
    ['Sign in with a code', 'Enter your email and we send a 6-digit code. No passwords. New here? Add your name and you are signed up.'],
    ['Choose your role and add your details', 'Pick Organizer or Organizer + Participant. Players add a delivery address once; it is only ever shown to their own Santa.'],
    ['Create the group', 'Give it a name and a budget in rupees. Private groups need at least 3 players.'],
    ['Invite people', 'Copy the invite link, or paste up to 20 emails at a time (30 people per group). You can remove people while the group is open.'],
    ['Wait for wishlists', 'The draw button unlocks once everyone has 3 to 10 wishlist items within budget. The page tells you who is missing.'],
    ['Draw names', 'One tap. The pairing is a single loop, so nobody draws themselves and nobody is left out. After this, nobody can join.'],
    ['Watch progress', 'You see a day-by-day timeline, who has bought, and how many thank-yous are in. Proof photos are visible to you for private groups.'],
  ],
  participant: [
    ['Sign in and pick Participant', 'Add your delivery address when asked. It stays hidden until you are someone’s receiver.'],
    ['Join a group', 'Open the invite link from your organizer, or join a public pool at ₹100, ₹250, ₹500, ₹1,000 or ₹2,000.'],
    ['Build your wishlist', '3 to 10 ideas, each priced within the budget. Links are optional. You can edit it until the draw.'],
    ['Meet your match', 'After the draw your group page shows who you are gifting, their address and a Peek button.'],
    ['Play, buy and deliver', 'Chat anonymously, send mini-tasks, then mark your purchase with a receipt photo and send the gift.'],
    ['Say thank you', 'When your own gift arrives, confirm it with a short thank-you. The reveal happens when everyone has.'],
  ],
};

const GAME = [
  ['eye', 'Ten-second peek', 'A Santa can open their receiver’s wishlist for ten seconds at a time. The receiver gets an anonymous “someone peeked” alert, at most once every ten minutes.'],
  ['mail', 'Anonymous chat', 'Each Santa and receiver share one private thread. The receiver only sees “Your Santa”. No message ever carries the Santa’s identity until the reveal.'],
  ['gift', 'Mini-tasks', 'A Santa can send up to 3 small, friendly tasks by email (favourite song, dream trip…). One at a time, each with 24 hours to answer.'],
  ['list', 'Clues', 'Every answered task unlocks a clue built only from what the Santa shared about themselves: the first letter of their city, the month they joined, the length of their first name.'],
  ['bell', 'Dares', 'Miss a task and you simply get no clue. Your Santa gets a harmless, playful dare in their own chat instead.'],
  ['receipt', 'Proof of purchase', 'A photo of the receipt (JPG, PNG or WebP, up to 2.5 MB) marks the gift as bought. The receiver can never see it.'],
];

const SAFETY = [
  ['Who sees what', 'Your address goes only to your own Santa, only while gifts are being sent. Pairings stay hidden from players until the reveal. Only an organizer who is not playing can see them, since they have no match of their own to spoil.'],
  ['Sign-in', 'One-time codes that expire in 10 minutes, five tries each. Your session lives in a secure, HttpOnly cookie for 14 days.'],
  ['Connections', 'Everything runs over HTTPS with strict security headers. Writes from other websites are refused, and every request is checked against your account.'],
  ['Your data', 'We keep your name, email, role, address, wishlists, chats, task answers and receipt photos. A cancelled group stops at once: no more chats, tasks or reminders.'],
];

const EDGE = [
  ['Someone drops out mid-game', 'The organizer removes them, or they leave from the group page. Their Santa simply takes over their receiver, and only those two people are told. If fewer than two players remain, the group is cancelled.'],
  ['The group has to stop', 'The organizer can cancel any unfinished group. Everyone is notified and no gifts are expected.'],
  ['Someone never says thanks', 'The group reveals itself 14 days after the draw, so nobody waits forever.'],
  ['A public pool does not fill', 'Pools draw at 20 people, or after 48 hours if they have at least 10. Otherwise they wait another day.'],
];

export default function HowItWorks() {
  return (
    <div className="hiw">
      <section className="hiw-hero">
        <div className="container hiw-hero-in">
          <div>
          <span className="eyebrow">The full guide</span>
          <h1>How The Secret Santa works</h1>
          <p className="lede">From the first invite to the big reveal: who does what, what happens each day, and how we keep the secret.</p>
          <nav className="hiw-toc" aria-label="On this page">
            {[['roles', 'Roles'], ['timeline', 'The 7 days'], ['steps', 'Step by step'], ['game', 'The game'], ['edge', 'When plans change'], ['privacy', 'Privacy and security']].map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}
          </nav>
          </div>
          <div className="hiw-hero-img"><img src="/assets/invites.webp" alt="Cream envelopes sealed with green wax beside a kraft-wrapped gift" width="1200" height="900" /></div>
        </div>
      </section>

      <section id="roles" className="section" aria-labelledby="roles-h">
        <div className="container">
          <Reveal className="section-head"><span className="eyebrow">Three ways to take part</span><h2 id="roles-h">Pick the role that fits</h2><p>You choose once and can change it later from your profile.</p></Reveal>
          <div className="grid c3">
            {ROLES.map((r, n) => (
              <Reveal key={r.tag} delay={n * 0.06} className="card hiw-role">
                <span className="role-tag">{r.tag}</span>
                <h3>{r.name}</h3>
                <p>{r.who}</p>
                <ul className="ticks">{r.can.map((c) => <li key={c}><Icon name="check" />{c}</li>)}</ul>
                <p className="hiw-not"><Icon name="eyeoff" /> Cannot: {r.cannot}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="timeline" className="section alt-bg" aria-labelledby="tl-h">
        <div className="container hiw-narrow">
          <Reveal className="section-head"><span className="eyebrow">One week, start to finish</span><h2 id="tl-h">The 7 days after the draw</h2></Reveal>
          <ol className="timeline">
            {DAYS.map(([when, t, d]) => (
              <li key={t}><span className="tl-when">{when}</span><h3>{t}</h3><p>{d}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section id="steps" className="section" aria-labelledby="steps-h">
        <div className="container">
          <Reveal className="section-head"><span className="eyebrow">Step by step</span><h2 id="steps-h">What you actually do</h2></Reveal>
          <div className="hiw-cols">
            {[['organizer', 'If you organize'], ['participant', 'If you play']].map(([k, t]) => (
              <div key={k}>
                <h3 className="hiw-col-h">{t}</h3>
                <ol className="hiw-steps">{STEPS[k].map(([h, d]) => <li key={h}><strong>{h}</strong><span>{d}</span></li>)}</ol>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="game" className="section alt-bg" aria-labelledby="game-h">
        <div className="container">
          <Reveal className="section-head"><span className="eyebrow">The fun part</span><h2 id="game-h">Peeks, chats, tasks and clues</h2><p>Small games that make the week feel like a story, without giving the secret away.</p></Reveal>
          <div className="grid c3">
            {GAME.map(([i, t, d]) => (
              <div key={t} className="card feat"><div className="ico"><Icon name={i} /></div><h3>{t}</h3><p>{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section id="edge" className="section" aria-labelledby="edge-h">
        <div className="container hiw-narrow">
          <Reveal className="section-head"><span className="eyebrow">Plans change</span><h2 id="edge-h">When plans change</h2></Reveal>
          <dl className="hiw-dl">{EDGE.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
        </div>
      </section>

      <section id="privacy" className="section alt-bg" aria-labelledby="priv-h">
        <div className="container">
          <Reveal className="section-head"><span className="eyebrow">Trust</span><h2 id="priv-h">Privacy and security</h2></Reveal>
          <div className="grid c4">
            {SAFETY.map(([t, d]) => <div key={t} className="card"><Icon name="shield" /><h3>{t}</h3><p>{d}</p></div>)}
          </div>
        </div>
      </section>

      <section className="news" aria-labelledby="hiw-cta">
        <div className="container news-in">
          <div><span className="eyebrow">Ready?</span><h2 id="hiw-cta">Start your circle in two minutes</h2><p>No passwords and no card details. Just a code in your inbox.</p></div>
          <div className="news-cta"><Link className="btn btn-primary btn-lg" to="/auth?mode=signup">Start a draw <Icon name="arrow" /></Link><Link className="btn btn-ghost btn-lg" to="/#faq">Read the FAQ</Link></div>
        </div>
      </section>
    </div>
  );
}

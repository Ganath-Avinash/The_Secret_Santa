import { useState } from 'react';
import Icon from '../Icon.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Newsletter() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ kind: '', text: '' });

  const submit = (e) => {
    e.preventDefault();
    const v = email.trim();
    if (!v) return setState({ kind: 'err', text: 'Please enter your email address.' });
    if (!EMAIL.test(v)) return setState({ kind: 'err', text: 'That email does not look right. Try name@example.com.' });
    // Placeholder: wire to a real mailing-list endpoint later. Nothing is stored or sent yet.
    setState({ kind: 'ok', text: 'Thanks! You are on the list for launch news.' });
    setEmail('');
  };

  return (
    <section id="newsletter" className="news" aria-labelledby="news-title">
      <div className="container news-in">
        <div>
          <span className="eyebrow">Stay in the loop</span>
          <h2 id="news-title">Get launch news and gifting ideas</h2>
          <p>A short note when The Secret Santa opens, plus the odd seasonal gift idea. No spam.</p>
        </div>
        <form className="news-form" onSubmit={submit} noValidate>
          <label className="sr-only" htmlFor="news-email">Email address</label>
          <input id="news-email" type="email" inputMode="email" autoComplete="email" placeholder="Enter your email address" value={email}
            onChange={(e) => { setEmail(e.target.value); if (state.kind) setState({ kind: '', text: '' }); }}
            aria-invalid={state.kind === 'err'} aria-describedby="news-msg" />
          <button type="submit" className="btn btn-primary">Subscribe <Icon name="arrow" /></button>
          <p id="news-msg" className={`news-msg ${state.kind}`} role="status" aria-live="polite">{state.text}</p>
        </form>
      </div>
    </section>
  );
}

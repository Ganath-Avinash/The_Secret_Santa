import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { ROLES, ROLE_INFO, profileComplete } from '../lib/roles.js';

const HOW = [
  ['Pick a role', 'Run the draw, join it, or both.'],
  ['Join or create a group', 'A private circle by invite, or a public budget group.'],
  ['Add a wishlist', '3 to 10 items inside the group budget.'],
  ['Draw, gift, reveal', 'One week to buy and deliver, then everyone is revealed.'],
];

export default function Options() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState(user.role || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setBusy(true); setError('');
    try {
      const d = await api('/me', { method: 'PATCH', body: { role } });
      setUser(d.user);
      navigate(profileComplete(d.user) ? '/group' : '/details');
    } catch { setError('Could not save your role. Please try again.'); setBusy(false); }
  }

  return (
    <section className="onb">
      <div className="onb-in">
        <span className="pill">Step 1 of 3 · Your role</span>
        <h1>How would you like to play, {user.name.split(' ')[0]}?</h1>
        <p className="onb-sub">Read how it works, then choose a role. You can change it later.</p>

        <ol className="how-card" aria-label="How it works">
          {HOW.map(([t, d], i) => (
            <li key={t}><span className="how-n">{i + 1}</span><div><strong>{t}</strong><span>{d}</span></div></li>
          ))}
        </ol>

        <div className="role-grid" role="radiogroup" aria-label="Choose your role">
          {ROLES.map((r) => {
            const info = ROLE_INFO[r];
            const on = role === r;
            return (
              <button key={r} type="button" role="radio" aria-checked={on} className={'role-card' + (on ? ' is-on' : '')} onClick={() => setRole(r)}>
                <span className="role-ic"><Icon name={info.icon} /></span>
                <span className="role-tag">{info.tag}</span>
                <strong>{info.title}</strong>
                <span className="role-blurb">{info.blurb}</span>
                <span className="role-check" aria-hidden="true"><Icon name="check" /></span>
              </button>
            );
          })}
        </div>

        {error && <p className="auth-err" role="alert">{error}</p>}
        <div className="onb-actions">
          <button className="btn btn-primary" disabled={!role || busy} onClick={save}>{busy ? 'Saving…' : 'Continue'} <Icon name="arrow" /></button>
        </div>
      </div>
    </section>
  );
}

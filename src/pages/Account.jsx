import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, ApiError } from '../lib/api.js';

export default function Account() {
  const { user, setUser } = useAuth();
  const nav = useNavigate();
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  async function remove(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      // Deleting walks through every running group, so on a slow connection the server may time out part-way. It is safe to repeat: each try carries on where the last one stopped.
      for (let i = 0; ; i++) {
        try { await api('/account', { method: 'POST', body: { confirmEmail: confirm } }); break; }
        catch (err) { if (!(err instanceof ApiError && err.status === 503) || i >= 2) throw err; }
      }
      setUser(null);
      nav('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'organizes_active') setError(`You still organise unfinished groups (${err.data.groups.join(', ')}). Cancel or finish them first.`);
      else if (err instanceof ApiError && err.code === 'email_mismatch') setError('That email does not match your account.');
      else setError('Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }

  return (
    <section className="onb"><div className="onb-in onb-narrow">
      <span className="pill">Your account</span>
      <h1>{user.name}</h1>
      <p className="onb-sub">{user.email}</p>

      <div className="acct-card">
        <h2>Your details</h2>
        <p>Name, role, delivery address and phone.</p>
        <Link className="btn btn-ghost btn-sm" to="/details">Edit details</Link>
      </div>

      <div className="acct-card">
        <h2>Download your data</h2>
        <p>A file with your profile, groups, wishlists, purchases and notifications.</p>
        <a className="btn btn-ghost btn-sm" href="/api/account" download>Download as JSON</a>
      </div>

      <div className="acct-card acct-danger">
        <h2>Delete your account</h2>
        <p>This removes your profile, wishlists, receipts, chat messages and notifications for good. If you are playing in a running group, your Santa and receiver are reconnected so nobody is left out. You cannot delete while you organise a group that has not finished.</p>
        {!open ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>Delete my account…</button> : (
          <form onSubmit={remove} className="acct-confirm">
            <div className="field">
              <label htmlFor="ce">Type your email to confirm</label>
              <input id="ce" type="email" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={user.email} />
            </div>
            {error && <p className="field-err" role="alert">{error}</p>}
            <div className="onb-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setOpen(false); setError(''); setConfirm(''); }}>Keep my account</button>
              <button className="btn btn-danger btn-sm" disabled={busy || !confirm}>{busy ? 'Deleting…' : 'Delete everything'}</button>
            </div>
          </form>
        )}
      </div>
    </div></section>
  );
}

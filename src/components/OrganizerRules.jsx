import { useState } from 'react';
import { api } from '../lib/api.js';
import { groupMsg } from '../lib/groupErrors.js';

// Organizer-only: who can see wishlists, late joiners, and "these two must not draw each other". Players never see any of this.
export default function OrganizerRules({ group, members, exclusions, onChange }) {
  const open = group.status === 'open';
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState(false); // the last rule made a valid draw impossible with the people so far
  const players = members.filter((m) => m.isParticipant && m.status !== 'removed');
  const label = (id) => { const m = members.find((x) => x.id === id); return m ? (m.name || m.email) : 'Someone'; };

  async function run(fn) {
    setErr(''); setBusy(true);
    try { await fn(); await onChange(); } catch (e) { setErr(groupMsg(e)); } finally { setBusy(false); }
  }
  const save = (patch) => run(() => api('/settings', { method: 'POST', body: { groupId: group.id, ...patch } }));
  const add = (e) => { e.preventDefault(); run(async () => { const r = await api('/exclusions', { method: 'POST', body: { groupId: group.id, memberA: a, memberB: b } }); setA(''); setB(''); setWarn(r.warning === 'no_valid_draw'); }); };
  const drop = (x, y) => run(async () => { await api(`/exclusions?groupId=${group.id}&memberA=${x}&memberB=${y}`, { method: 'DELETE' }); setWarn(false); });

  return (
    <div className="card panel">
      <h2>Group rules</h2>
      <p className="onb-sub">Only you can see and change these.</p>

      <fieldset className="rule-set" disabled={busy}>
        <legend>Who can see wishlists</legend>
        <label className="radio"><input type="radio" name="wv" checked={group.wishlistVisibility === 'santa'} onChange={() => save({ wishlistVisibility: 'santa' })} /> Only a person’s Secret Santa (default, keeps the surprise)</label>
        <label className="radio"><input type="radio" name="wv" checked={group.wishlistVisibility === 'everyone'} onChange={() => save({ wishlistVisibility: 'everyone' })} /> Everyone in the group, handy for casual groups</label>
      </fieldset>

      <label className="radio rule-set"><input type="checkbox" checked={group.lateJoin} disabled={busy} onChange={(e) => save({ lateJoin: e.target.checked })} /> Let someone join after the draw. They’re slipped in between two people; nobody else’s match changes.</label>

      {open && (
        <div className="rule-set">
          <h3>Must not draw each other</h3>
          {exclusions.length === 0 && <p className="onb-sub">No rules yet. Useful for couples or housemates.</p>}
          <ul className="mlist">
            {exclusions.map((x) => (
              <li key={x.a + x.b}><div className="m-who wrap"><strong>{label(x.a)} and {label(x.b)}</strong></div>
                <button type="button" className="linkish" disabled={busy} onClick={() => drop(x.a, x.b)}>Remove</button></li>
            ))}
          </ul>
          <form onSubmit={add} className="rule-add">
            <div className="field"><label htmlFor="exa">First person</label>
              <select id="exa" value={a} onChange={(e) => setA(e.target.value)}><option value="">Choose…</option>{players.map((m) => <option key={m.id} value={m.id} disabled={m.id === b}>{m.name || m.email}</option>)}</select></div>
            <div className="field"><label htmlFor="exb">Second person</label>
              <select id="exb" value={b} onChange={(e) => setB(e.target.value)}><option value="">Choose…</option>{players.map((m) => <option key={m.id} value={m.id} disabled={m.id === a}>{m.name || m.email}</option>)}</select></div>
            <button className="btn btn-ghost btn-sm" disabled={busy || !a || !b} aria-busy={busy}>{busy ? <><span className="spinner" aria-hidden="true" /> Adding…</> : 'Add rule'}</button>
          </form>
        </div>
      )}
      {warn && <p className="auth-err" role="alert">With the people who have joined so far, these rules leave no valid draw. Remove a rule, or invite more people.</p>}
      {err && <p className="auth-err" role="alert">{err}</p>}
    </div>
  );
}

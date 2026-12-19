import { ROLE_INFO } from '../lib/roles.js';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, ApiError } from '../lib/api.js';
import { BUDGET_TIERS, canOrganize, canParticipate, codeFromInput } from '../lib/groups.js';
import { groupMsg } from '../lib/groupErrors.js';

const STATUS = { open: 'Open', drawn: 'Drawn', running: 'In play', revealed: 'Revealed', cancelled: 'Cancelled' };

export function GroupCard({ g }) {
  return (
    <Link to={`/group/${g.id}`} className="card gcard">
      <div className="gcard-top">
        <span className="gtag">{g.kind === 'public' ? 'Public' : 'Private'}</span>
        {g.isOrganizer && <span className="gtag gtag-org">Organizer</span>}
        <span className={`gtag gtag-st st-${g.status}`}>{STATUS[g.status]}</span>
      </div>
      <h3>{g.name}</h3>
      <p>{g.participants} {g.participants === 1 ? 'participant' : 'participants'} · up to ₹{g.budget}</p>
      <span className="gcard-go">Open <Icon name="arrow" /></span>
    </Link>
  );
}

export default function Groups() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const org = canOrganize(user.role);
  const part = canParticipate(user.role);

  const [groups, setGroups] = useState(null);
  const [tiers, setTiers] = useState([]);
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('500');
  const [description, setDescription] = useState('');
  const [link, setLink] = useState('');
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const [g, p] = await Promise.all([api('/groups'), part ? api('/pools') : Promise.resolve({ tiers: [] })]);
    setGroups(g.groups); setTiers(p.tiers);
  }, [part]);
  useEffect(() => { load().catch(() => setGroups([])); }, [load]);

  const fail = (key, e) => setErr({ [key]: e instanceof ApiError ? (e.fields ? Object.values(e.fields).join(' ') : groupMsg(e)) : 'Something went wrong.', code: e?.code });

  async function create(e) {
    e.preventDefault(); setErr({}); setBusy('create');
    try { const d = await api('/groups', { method: 'POST', body: { name, budget: Number(budget), description } }); navigate(`/group/${d.group.id}`); }
    catch (x) { fail('create', x); setBusy(''); }
  }
  async function joinPool(tier) {
    setErr({}); setBusy('pool' + tier);
    try { const d = await api('/pools', { method: 'POST', body: { tier } }); navigate(`/group/${d.groupId}`); }
    catch (x) { fail('pool', x); setBusy(''); }
  }
  async function joinLink(e) {
    e.preventDefault(); setErr({});
    const code = codeFromInput(link);
    if (!code) return setErr({ link: 'Paste the full invite link or the invite code.' });
    navigate(`/join/${code}`);
  }

  return (
    <section className="onb">
      <div className="onb-in">
        <span className="pill">Groups</span>
        <h1>Your groups</h1>
        <p className="onb-sub">{org && part ? 'Create a private group, or join one.' : org ? 'Create private groups and invite people by email.' : 'Join a private group with an invite link, or a public group in your budget.'}</p>

        <p className="profile-line">You are signed in as <strong>{ROLE_INFO[user.role]?.title}</strong>. <Link className="linkish" to="/options">Change role</Link> · <Link className="linkish" to="/details">Edit address</Link> · <Link className="linkish" to="/how-it-works">How it works</Link></p>
        {err.code === 'profile_incomplete' && <p className="auth-err" role="alert">{groupMsg({ code: 'profile_incomplete' })} <Link to="/details"><u>Add it now</u></Link></p>}

        {groups?.length > 0 && (
          <div className="panel-plain">
          <h2>My groups</h2>
          {groups === null ? <p className="onb-sub" role="status">Loading…</p>
            : groups.length === 0 ? <p className="onb-sub">You aren’t in any group yet.</p>
            : <div className="gcards">{groups.map((g) => <GroupCard key={g.id} g={g} />)}</div>}
        </div>
        )}

        {org && (
          <form className="card panel" onSubmit={create} noValidate>
            <h2>Create a private group</h2>
            <div className="form-grid">
              <div className="field"><label htmlFor="gname">Group name</label>
                <input id="gname" value={name} onChange={(e) => setName(e.target.value)} placeholder="Office Secret Santa" maxLength={60} /></div>
              <div className="field"><label htmlFor="gbudget">Budget per gift (₹)</label>
                <input id="gbudget" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ''))} /></div>
              <div className="field"><label htmlFor="gdesc">Description (optional)</label>
                <textarea id="gdesc" rows={2} value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} placeholder="Office party on 24 Dec, gifts at the pantry" /></div>
            </div>
            <div className="chips" aria-label="Suggested budgets">
              {BUDGET_TIERS.map((t) => <button key={t} type="button" className={'chip' + (String(t) === budget ? ' is-on' : '')} onClick={() => setBudget(String(t))}>₹{t.toLocaleString('en-IN')}</button>)}
            </div>
            {err.create && <p className="auth-err" role="alert">{err.create}</p>}
            <div className="onb-actions"><button className="btn btn-primary" disabled={busy === 'create'}>{busy === 'create' ? 'Creating…' : 'Create group'} <Icon name="arrow" /></button></div>
          </form>
        )}

        {groups?.length === 0 && <p className="empty-note">You aren’t in any group yet. {org && part ? 'Create one below, join a public pool, or paste an invite link.' : org ? 'Create your first one below.' : 'Join a public pool or paste an invite link below.'}</p>}

        {part && (
          <div className="panel-plain">
            <h2>Join a public group</h2>
            <p className="onb-sub">We match you with others at the same budget. A group is drawn when it reaches 20 people, or after 48 hours with 10 or more.</p>
            <div className="tier-grid">
              {tiers.map((t) => (
                <div key={t.tier} className="card tier">
                  <strong className="tier-amt">₹{t.tier.toLocaleString('en-IN')}</strong>
                  <span className="tier-meta">{t.participants} of {t.capacity} joined</span>
                  <div className="meter" role="img" aria-label={`${t.participants} of ${t.capacity} joined`}><span style={{ width: `${(t.participants / t.capacity) * 100}%` }} /></div>
                  {t.joinedGroupId
                    ? <Link className="btn btn-ghost" to={`/group/${t.joinedGroupId}`}>Open my group</Link>
                    : <button className="btn btn-primary" disabled={busy === 'pool' + t.tier} onClick={() => joinPool(t.tier)}>{busy === 'pool' + t.tier ? 'Joining…' : 'Join'}</button>}
                </div>
              ))}
            </div>
            {err.pool && <p className="auth-err" role="alert">{err.pool}</p>}
            <form className="linkbar" onSubmit={joinLink} noValidate>
              <div className="field"><label htmlFor="ilink">Have an invite link?</label>
                <input id="ilink" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste the link or code" /></div>
              <button className="btn btn-ghost">Continue</button>
            </form>
            {err.link && <p className="field-err" role="alert">{err.link}</p>}
          </div>
        )}

      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { api, ApiError } from '../lib/api.js';
import { ideasFor } from '../lib/giftIdeas.js';
import { WISH_MAX, WISH_MIN, hasErrors, validateWishlist } from '../lib/wishlist.js';

const blank = () => ({ title: '', url: '', price: '', note: '' });

function Picker() {
  const [groups, setGroups] = useState(null);
  useEffect(() => { api('/groups').then((d) => setGroups(d.groups.filter((g) => g.status === 'open'))).catch(() => setGroups([])); }, []);
  return (
    <section className="onb"><div className="onb-in">
      <span className="pill">Wishlist</span>
      <h1>Pick a group</h1>
      <p className="onb-sub">Your wishlist is per group, because each group has its own budget.</p>
      {groups === null ? <p className="onb-sub" role="status">Loading…</p>
        : groups.length === 0 ? <p className="onb-sub">You aren’t in a group yet. <Link to="/group"><u>Find or create one</u></Link>.</p>
        : <div className="gcards">{groups.map((g) => (
          <Link key={g.id} to={`/wishlist?group=${g.id}`} className="card gcard"><h3>{g.name}</h3><p>Budget up to ₹{g.budget}</p><span className="gcard-go">Edit wishlist <Icon name="arrow" /></span></Link>
        ))}</div>}
    </div></section>
  );
}

function Editor({ groupId }) {
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [errs, setErrs] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [about, setAbout] = useState('');
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    api(`/wishlist?groupId=${groupId}`).then((d) => {
      setData(d);
      setAbout(d.about || '');
      setRows(d.items.length ? d.items.map((i) => ({ title: i.title, url: i.url || '', price: String(i.price), note: i.note || '' })) : [blank(), blank(), blank()]);
    }).catch(() => setMissing(true));
  }, [groupId]);

  if (missing) return <section className="onb"><div className="onb-in onb-narrow"><h1>Wishlist not available</h1><p className="onb-sub">You need to be a participant in this group.</p><Link className="btn btn-primary" to="/wishlist">Back</Link></div></section>;
  if (!data) return <p className="auth-loading" role="status">Loading…</p>;

  const budget = data.group.budget;
  const set = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const filled = rows.filter((r) => r.title.trim() || r.price || r.url.trim());

  async function save(e) {
    e.preventDefault(); setMsg(null);
    const v = validateWishlist(filled, budget);
    if (hasErrors(v)) { setErrs(v.errors); setMsg({ ok: false, text: v.list || 'Fix the highlighted items.' }); return; }
    setErrs([]); setBusy(true);
    try {
      const d = await api('/wishlist', { method: 'PUT', body: { groupId, items: filled, about } });
      setData(d);
      setRows(d.items.map((i) => ({ title: i.title, url: i.url || '', price: String(i.price), note: i.note || '' })));
      setMsg(d.complete ? { ok: true, text: 'Saved. Your wishlist is complete.' } : { ok: true, text: `Saved. Add at least ${WISH_MIN} items to complete it (${d.items.length} so far).` });
    } catch (x) { setMsg({ ok: false, text: x instanceof ApiError && x.code === 'group_closed' ? 'This group has started, so the wishlist is locked.' : 'Could not save. Try again.' }); }
    finally { setBusy(false); }
  }

  // Shown errors align to `filled`, so map them back to row indexes.
  let k = -1;
  const errFor = rows.map((r) => (r.title.trim() || r.price || r.url.trim() ? errs[++k] : null));

  return (
    <section className="onb"><div className="onb-in">
      <Link to={`/group/${groupId}`} className="crumb"><Icon name="arrow" /> {data.group.name}</Link>
      <h1>Your wishlist</h1>
      <p className="onb-sub">{WISH_MIN} to {WISH_MAX} ideas, each ₹{budget} or less. Your Santa picks from these, so add things you’d truly enjoy.</p>
      <details className="card panel ideas">
        <summary>Need ideas? {ideasFor(budget).label}</summary>
        <ul className="ticks">{ideasFor(budget).ideas.map((i) => <li key={i}><Icon name="gift" /> {i}</li>)}</ul>
      </details>
      <p className={'status-note' + (data.complete ? ' is-ok' : '')} role="status">{data.complete ? `Complete: ${data.items.length} items saved.` : `${data.items.length} saved, ${WISH_MIN} needed.`}</p>
      <form onSubmit={save} noValidate className="wish-form">
        {rows.map((r, i) => (
          <div key={i} className="card panel wish-row">
            <div className="wish-head"><strong>Item {i + 1}</strong>
              {rows.length > 1 && <button type="button" className="linkish" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>Remove</button>}</div>
            <div className="form-grid">
              <div className="field"><label htmlFor={`t${i}`}>Name</label><input id={`t${i}`} value={r.title} maxLength={100} onChange={(e) => set(i, 'title', e.target.value)} aria-invalid={Boolean(errFor[i]?.title)} />{errFor[i]?.title && <span className="field-err">{errFor[i].title}</span>}</div>
              <div className="field"><label htmlFor={`p${i}`}>Price (₹)</label><input id={`p${i}`} inputMode="numeric" value={r.price} onChange={(e) => set(i, 'price', e.target.value.replace(/\D/g, ''))} aria-invalid={Boolean(errFor[i]?.price)} />{errFor[i]?.price && <span className="field-err">{errFor[i].price}</span>}</div>
            </div>
            <div className="field"><label htmlFor={`u${i}`}>Link (optional)</label><input id={`u${i}`} value={r.url} placeholder="https://" onChange={(e) => set(i, 'url', e.target.value)} aria-invalid={Boolean(errFor[i]?.url)} />{errFor[i]?.url && <span className="field-err">{errFor[i].url}</span>}</div>
            <div className="field"><label htmlFor={`n${i}`}>Note (optional)</label><input id={`n${i}`} value={r.note} maxLength={200} placeholder="Size, colour, why you like it" onChange={(e) => set(i, 'note', e.target.value)} /></div>
          </div>
        ))}
        <div className="card panel"><div className="field"><label htmlFor="about">About me (optional)</label>
          <textarea id="about" rows={3} maxLength={500} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Interests, sizes, favourite colours, allergies, things you do not want" />
          <span className="hint">Only your Secret Santa sees this, when they peek.</span></div></div>
        {rows.length < WISH_MAX && <button type="button" className="btn btn-ghost" onClick={() => setRows((x) => [...x, blank()])}>Add another item</button>}
        {msg && <p className={msg.ok ? 'ok-note' : 'auth-err'} role="status">{msg.text}</p>}
        <div className="onb-actions"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save wishlist'} <Icon name="arrow" /></button></div>
      </form>
    </div></section>
  );
}

export default function Wishlist() {
  const [sp] = useSearchParams();
  const g = sp.get('group');
  return g ? <Editor key={g} groupId={g} /> : <Picker />;
}

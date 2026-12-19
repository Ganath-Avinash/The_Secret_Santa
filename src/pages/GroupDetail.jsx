import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { api, ApiError } from '../lib/api.js';
import { cognitoEnabled } from '../lib/cognito.js';
import { inviteLink } from '../lib/groups.js';
import { PEEK_SECONDS } from '../lib/peek.js';
import DeliveryCard from '../components/DeliveryCard.jsx';
import RevealCard from '../components/RevealCard.jsx';
import ChatCard from '../components/ChatCard.jsx';
import TaskPanel from '../components/TaskPanel.jsx';
import PurchaseCard from '../components/PurchaseCard.jsx';
import OrganizerRules from '../components/OrganizerRules.jsx';
import AllWishlists from '../components/AllWishlists.jsx';
import { timeline } from '../lib/timeline.js';
import { calendarDates, googleLink, icsFor } from '../lib/calendar.js';
import { ideasFor } from '../lib/giftIdeas.js';
import { groupMsg } from '../lib/groupErrors.js';

function downloadIcs(name, startsAt) {
  const url = URL.createObjectURL(new Blob([icsFor(name, startsAt)], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'secret-santa-dates.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STATUS = { open: 'Open', drawn: 'Drawn', running: 'In play', revealed: 'Revealed', cancelled: 'Cancelled' };

export default function GroupDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [missing, setMissing] = useState(false);
  const [emails, setEmails] = useState('');
  const [note, setNote] = useState(null); // { ok, text }
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState('');
  const [target, setTarget] = useState(null);
  const [peek, setPeek] = useState(null); // { items, left }
  const [drawErr, setDrawErr] = useState('');

  const load = useCallback(() => api(`/group?id=${id}`).then(setData).catch(() => setMissing(true)), [id]);
  useEffect(() => { load(); }, [load]);
  const drawn = data && data.group.status !== 'open' && data.group.status !== 'cancelled' && data.me.isParticipant;
  useEffect(() => { if (drawn) api(`/receiver?groupId=${id}`).then(setTarget).catch(() => setTarget(null)); }, [drawn, id]);

  // All hooks must stay above the early returns below (React error #310 otherwise).
  useEffect(() => {
    if (!peek) return undefined;
    if (peek.left <= 0) { setPeek(null); return undefined; }
    const t = setTimeout(() => setPeek((p) => (p ? { ...p, left: p.left - 1 } : p)), 1000);
    return () => clearTimeout(t);
  }, [peek]);

  if (missing) return <section className="onb"><div className="onb-in onb-narrow"><h1>Group not found</h1><p className="onb-sub">It may have been cancelled, or you aren’t a member.</p><Link className="btn btn-primary" to="/group">Back to my groups</Link></div></section>;
  if (!data) return <p className="auth-loading" role="status">Loading…</p>;

  const { group: g, members, me } = data;
  const open = g.status === 'open';
  const link = g.inviteCode ? inviteLink(window.location.origin, g.inviteCode) : '';

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setNote({ ok: false, text: 'Copy failed. Select the link and copy it manually.' }); }
  }
  async function invite(e) {
    e.preventDefault(); setNote(null); setBusy('invite');
    try {
      const d = await api('/group-members', { method: 'POST', body: { groupId: id, emails } });
      const bits = [`${d.added} invited`];
      if (d.alreadyInvited) bits.push(`${d.alreadyInvited} already on the list`);
      if (d.invalid.length) bits.push(`ignored: ${d.invalid.join(', ')}`);
      if (d.emailFailed.length) bits.push(`email could not be sent to: ${d.emailFailed.join(', ')} (share the link instead)`);
      setNote({ ok: !d.emailFailed.length, text: bits.join(' · ') }); setEmails(''); await load();
    } catch (x) { setNote({ ok: false, text: groupMsg(x) }); } finally { setBusy(''); }
  }
  async function remove(m, self) {
    if (!window.confirm(g.status === 'running' ? (self ? 'Leave now? Your Santa and your receiver will be re-matched quietly, and your gift progress is lost.' : `Remove ${m.name || m.email}? Their Santa and receiver will be re-matched quietly.`) : self ? 'Leave this group?' : `Remove ${m.name || m.email} from the group?`)) return;
    setBusy('remove'); setNote({ ok: true, text: 'Updating the group…' });
    try {
      // after the draw, only the draw function may re-match people (AWS); before it, a plain removal
      if (cognitoEnabled && g.status === 'running') await api(`/groups/${id}/repair`, { method: 'POST', body: { userId: m.id } });
      else await api(`/group-members?groupId=${id}&memberId=${m.id}`, { method: 'DELETE' }); setNote(null); if (self) navigate('/group'); else await load(); }
    catch (x) { setNote({ ok: false, text: groupMsg(x) }); } finally { setBusy(''); }
  }
  async function cancelGroup() {
    if (!window.confirm('Cancel this group for everyone? This can’t be undone.')) return;
    setBusy('cancel'); setNote(null);
    try { await api('/cancel', { method: 'POST', body: { groupId: id } }); await load(); }
    catch (x) { setNote({ ok: false, text: groupMsg(x) }); } finally { setBusy(''); }
  }
  async function doPeek() {
    setBusy('peek'); setNote(null);
    try { const d = await api('/peek', { method: 'POST', body: { groupId: id } }); setPeek({ items: d.items, about: d.about, left: d.seconds }); }
    catch (x) { setNote({ ok: false, text: groupMsg(x) }); } finally { setBusy(''); }
  }
  async function draw() {
    if (!window.confirm('Draw names now? Nobody can join or leave afterwards, and this can’t be undone.')) return;
    setBusy('draw'); setNote(null); setDrawErr('');
    try { await api('/draw', { method: 'POST', body: { groupId: id } }); await load(); }
    catch (x) {
      const text = x.code === 'wishlists_incomplete' ? 'Waiting on wishlists from: ' + (x.data?.names || []).join(', ') : x.code === 'not_enough_members' ? 'Not enough members yet.' : groupMsg(x);
      setDrawErr(text);
    } finally { setBusy(''); }
  }
  async function rerun() {
    setBusy('rerun'); setNote(null);
    try { const d = await api('/rerun', { method: 'POST', body: { groupId: id } }); navigate(`/group/${d.group.id}`); }
    catch (x) { setNote({ ok: false, text: groupMsg(x) }); setBusy(''); }
  }

  const enough = g.participants >= g.minSize;
  return (
    <section className="onb">
      <div className="onb-in">
        <Link to="/group" className="crumb"><Icon name="arrow" /> My groups</Link>
        <div className="gd-head">
          <div>
            <div className="gcard-top">
              <span className="gtag">{g.kind === 'public' ? 'Public' : 'Private'}</span>
              <span className={`gtag gtag-st st-${g.status}`}>{STATUS[g.status]}</span>
              {me.isOrganizer && <span className="gtag gtag-org">Organizer</span>}
            </div>
            <h1>{g.name}</h1>
            {g.description && <p className="onb-sub">{g.description}</p>}
            <p className="onb-sub">Budget up to ₹{g.budget} per gift · {g.participants} {g.participants === 1 ? 'participant' : 'participants'}{g.kind === 'public' ? ` of ${g.maxSize}` : ''}</p>
          </div>
        </div>

        {g.status === 'running' && g.startsAt && (() => {
          const t = timeline(g.startsAt);
          const fmt = (ms) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
          const steps = [['Day 1', 'Names drawn', t.day >= 1], ['Day 5', `Buy by ${fmt(t.buyBy)}`, t.phase !== 'buying'], ['Day 7', `Delivered by ${fmt(t.deliverBy)}`, t.phase === 'ended']];
          return (
            <div className="card panel">
              <h2>Day {t.day} of 7</h2>
              <p className="onb-sub">{t.phase === 'buying' ? 'Time to choose and buy a gift from their wishlist.' : t.phase === 'delivery' ? 'Purchase window is over. Gifts should be on their way.' : 'The week is up. Delivery should be complete.'}</p>
              <ol className="tline">{steps.map(([d, label, done]) => <li key={d} className={done ? 'is-done' : ''}><strong>{d}</strong><span>{label}</span></li>)}</ol>
              <div className="cal-row">
                <span>Add to calendar:</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadIcs(g.name, g.startsAt)}>Apple / Outlook (.ics)</button>
                {calendarDates(g.startsAt).map((d) => <a key={d.key} className="btn btn-ghost btn-sm" href={googleLink(g.name, d)} target="_blank" rel="noreferrer noopener">Google: {d.key === 'buy' ? 'buy-by day' : 'delivery day'}</a>)}
              </div>
            </div>
          );
        })()}

        {(g.status === 'revealed' || (g.status === 'running' && me.isOrganizer && !me.isParticipant)) && <RevealCard groupId={id} />}

        {(g.status === 'running' || g.status === 'revealed') && data.sides.santa && <h2 className="zone-h"><Icon name="gift" /> You are giving</h2>}
        {drawn && target && (
          <div className="card panel spotlight">
            <span className="pill">You are the Secret Santa for</span>
            <h2 className="reveal-name">{target.receiver.name}</h2>
            {target.receiver.ship && (
              <address className="ship-box">
                <strong>Send the gift to</strong>
                <span>{target.receiver.name}</span>
                <span>{target.receiver.ship.addressLine}</span>
                <span>{target.receiver.ship.city}, {target.receiver.ship.state} {target.receiver.ship.pincode}</span>
                {target.receiver.ship.phone && <span>Phone: {target.receiver.ship.phone}</span>}
                <small>Only you can see this. It disappears when the group ends.</small>
              </address>
            )}
            {!peek ? (
              <>
                <p className="onb-sub">Want a look at their wishlist? You get {PEEK_SECONDS} seconds, and they’ll get an anonymous “someone peeked” alert.</p>
                <div className="onb-actions"><button className="btn btn-primary" disabled={busy === 'peek' || g.status !== 'running'} onClick={doPeek}>{busy === 'peek' ? 'Opening…' : 'Peek at wishlist'} <Icon name="eye" /></button></div>
              </>
            ) : (
              <>
                <p className="peek-timer" role="timer">Hiding in {peek.left}s</p>
                <div className="meter" aria-hidden="true"><span style={{ width: `${(peek.left / PEEK_SECONDS) * 100}%` }} /></div>
                {peek.about && <p className="onb-sub"><strong>About them:</strong> {peek.about}</p>}
                <ul className="mlist">
                  {peek.items.length === 0 && <li><div className="m-who"><strong>No items yet</strong></div></li>}
                  {peek.items.map((i) => (
                    <li key={i.id}><div className="m-who"><strong>{i.title}</strong><span>{i.note || ''}</span></div>
                      <span className="gtag">₹{i.price}</span>{i.url && <a className="linkish" href={i.url} target="_blank" rel="noreferrer noopener">Open link</a>}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {g.status === 'running' && me.isParticipant && target && (
          <details className="card panel ideas">
            <summary>Stuck for ideas? {ideasFor(g.budget).label}</summary>
            <ul className="ticks">{ideasFor(g.budget).ideas.map((i) => <li key={i}><Icon name="gift" /> {i}</li>)}</ul>
          </details>
        )}
        {g.status === 'running' && me.isParticipant && target && <PurchaseCard groupId={id} budget={g.budget} onChange={load} />}
        {(g.status === 'running' || g.status === 'revealed') && data.sides.santa && <>{g.status === 'running' && <TaskPanel groupId={id} side="santa" />}<ChatCard groupId={id} side="santa" /></>}

        {(g.status === 'running' || g.status === 'revealed') && data.sides.receiver && <h2 className="zone-h"><Icon name="heart" /> You are receiving</h2>}
        {(g.status === 'running' || g.status === 'revealed') && data.sides.receiver && <>{g.status === 'running' && <TaskPanel groupId={id} side="receiver" />}<ChatCard groupId={id} side="receiver" /></>}

        {(g.status === 'running' || g.status === 'revealed') && (data.sides.receiver || me.isOrganizer) && <h2 className="zone-h"><Icon name="users" /> The whole group</h2>}
        {g.status === 'running' && <p className="onb-sub">{data.purchases.count} of {g.participants} gifts bought so far{me.isOrganizer && data.purchases.total != null ? `, ₹${data.purchases.total} spent in total (limit ₹${g.budget} each)` : ''}.</p>}
        {(g.status === 'running' || g.status === 'revealed') && (data.sides.receiver || me.isOrganizer) && <DeliveryCard groupId={id} isReceiver={data.sides.receiver} isOrganizer={me.isOrganizer} onRevealed={load} />}

        {open && me.isParticipant && g.kind === 'public' && !data.readiness.meComplete && <p className="auth-err" role="status">Add at least 3 wishlist items before the draw. People without a complete wishlist are left out of it.</p>}
        {open && me.isParticipant && <div><Link className="btn btn-ghost" to={`/wishlist?group=${id}`}>Edit my wishlist</Link></div>}
        {g.status === 'running' && me.isParticipant && data.lateJoiner && <div><Link className="btn btn-ghost" to={`/wishlist?group=${id}`}>Add your wishlist</Link></div>}

        {open && (
          <p className={'status-note' + (enough ? ' is-ok' : '')} role="status">
            {enough ? `You have enough people (${g.minSize} needed) for the draw.` : `Waiting for members: at least ${g.minSize} participants are needed before the draw.`}
            {g.kind === 'public' && g.fillDeadline && ` This group is drawn at ${g.maxSize} people, or after ${new Date(g.fillDeadline).toLocaleString()} if it has ${g.minSize} or more.`}
          </p>
        )}

        {me.isOrganizer && g.kind === 'private' && ['revealed', 'cancelled'].includes(g.status) && (
          <div className="card panel">
            <h2>Play again?</h2>
            <p className="onb-sub">Start a new round with the same people, budget and rules. They get an invite to join, their old wishlists come along, and the draw avoids last round’s pairs.</p>
            <div className="onb-actions"><button className="btn btn-primary" disabled={busy === 'rerun'} onClick={rerun}>{busy === 'rerun' ? 'Setting up…' : 'Run it again'} <Icon name="shuffle" /></button></div>
          </div>
        )}

        {g.wishlistVisibility === 'everyone' && g.status !== 'cancelled' && (me.isParticipant || me.isOrganizer) && <AllWishlists groupId={id} />}

        {me.isOrganizer && g.kind === 'private' && open && (
          <div className="card panel">
            <h2>Draw names</h2>
            <p className="onb-sub">{data.readiness.lacking === 0 && enough ? 'Everyone has a complete wishlist. You can draw now.' : !enough ? `Need at least ${g.minSize} participants first.` : `Waiting on wishlists from: ${data.readiness.names.join(', ')}`}</p>
            <div className="onb-actions"><button className="btn btn-primary" disabled={busy === 'draw' || !enough || data.readiness.lacking > 0} onClick={draw} aria-busy={busy === 'draw'}>{busy === 'draw' ? <><span className="spinner" aria-hidden="true" /> Drawing…</> : <>Draw names <Icon name="shuffle" /></>}</button></div>
            {drawErr && <p className="auth-err" role="alert">{drawErr}</p>}
          </div>
        )}

        {me.isOrganizer && g.kind === 'private' && open && (
          <div className="card panel">
            <h2>Invite people</h2>
            <label className="lbl" htmlFor="ilink">Invite link</label>
            <div className="copybar">
              <input id="ilink" readOnly value={link} onFocus={(e) => e.target.select()} />
              <button type="button" className="btn btn-ghost" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
            </div>
            <form onSubmit={invite} noValidate>
              <div className="field"><label htmlFor="emails">Or invite by email (one per line, or separated by commas)</label>
                <textarea id="emails" rows={3} value={emails} onChange={(e) => setEmails(e.target.value)} placeholder={'sam@example.com\nriya@example.com'} /></div>
              <div className="onb-actions"><button className="btn btn-primary" disabled={busy === 'invite' || !emails.trim()}>{busy === 'invite' ? 'Sending…' : 'Send invites'} <Icon name="mail" /></button></div>
            </form>
          </div>
        )}
        {me.isOrganizer && g.kind === 'private' && ['open', 'running'].includes(g.status) && <OrganizerRules group={g} members={members} exclusions={data.exclusions || []} onChange={load} />}

        {me.isOrganizer && g.kind === 'private' && ['open', 'drawn', 'running'].includes(g.status) && (
          <div className="card panel">
            <h2>Organizer tools</h2>
            <p className="onb-sub">{g.status === 'running' ? 'If someone drops out, remove them and the ring is repaired quietly. If the whole thing has to stop, you can cancel it for everyone.' : 'You can cancel this group for everyone.'}</p>
            <div className="onb-actions"><button className="btn btn-ghost" disabled={busy === 'cancel'} onClick={cancelGroup}>{busy === 'cancel' ? 'Cancelling…' : 'Cancel group'}</button></div>
          </div>
        )}

        {note && <p className={note.ok ? 'ok-note' : 'auth-err'} role="status">{note.text}</p>}

        <div className="panel-plain">
          <h2>Members ({members.filter((m) => m.status === 'joined').length} joined{me.isOrganizer && members.some((m) => m.status === 'invited') ? `, ${members.filter((m) => m.status === 'invited').length} invited` : ''})</h2>
          <ul className="mlist">
            {members.map((m) => (
              <li key={m.id}>
                <span className="avatar" aria-hidden="true">{(m.name || m.email || '?')[0].toUpperCase()}</span>
                <div className="m-who wrap"><strong>{m.name || m.email}{m.isMe ? ' (you)' : ''}</strong>
                  <span>{m.email && m.name ? m.email : ''}</span></div>
                <span className="m-tags">
                  {m.isOrganizer && <span className="gtag gtag-org">{m.isParticipant ? 'Organizer + player' : 'Organizer'}</span>}
                  {m.status === 'invited' && <span className="gtag">Invited</span>}
                  {m.purchased && <span className="gtag gtag-org">Bought{m.spent != null ? ` ₹${m.spent}` : ''}</span>}{m.spent > g.budget && <span className="gtag" style={{ color: '#8a2d16' }}>Over budget</span>}
                  {m.purchased && g.kind === 'private' && <a className="linkish" href={`/api/proof?groupId=${id}&memberId=${m.id}`} target="_blank" rel="noreferrer noopener">View proof</a>}
                </span>
                {(open || g.status === 'running') && !m.isOrganizer && m.status === 'joined' && (me.isOrganizer || m.isMe) && (
                  <button className="linkish" disabled={busy === 'remove'} onClick={() => remove(m, m.isMe)}>{m.isMe ? 'Leave' : 'Remove'}</button>
                )}
              </li>
            ))}
          </ul>
        </div>

      </div>
    </section>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { api, ApiError } from '../lib/api.js';
import { inviteLink } from '../lib/groups.js';
import { groupMsg } from '../lib/groupErrors.js';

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

  const load = useCallback(() => api(`/group?id=${id}`).then(setData).catch(() => setMissing(true)), [id]);
  useEffect(() => { load(); }, [load]);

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
    if (!window.confirm(self ? 'Leave this group?' : `Remove ${m.name || m.email} from the group?`)) return;
    try { await api(`/group-members?groupId=${id}&memberId=${m.id}`, { method: 'DELETE' }); if (self) navigate('/group'); else await load(); }
    catch (x) { setNote({ ok: false, text: groupMsg(x) }); }
  }
  async function cancel() {
    if (!window.confirm('Cancel this group? This can’t be undone.')) return;
    try { await api(`/group?id=${id}`, { method: 'DELETE' }); navigate('/group'); } catch (x) { setNote({ ok: false, text: groupMsg(x) }); }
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
            <p className="onb-sub">Budget up to ₹{g.budget} per gift · {g.participants} {g.participants === 1 ? 'participant' : 'participants'}{g.kind === 'public' ? ` of ${g.maxSize}` : ''}</p>
          </div>
        </div>

        {open && me.isParticipant && <div><Link className="btn btn-ghost" to={`/wishlist?group=${id}`}>Edit my wishlist</Link></div>}

        {open && (
          <p className={'status-note' + (enough ? ' is-ok' : '')} role="status">
            {enough ? `You have enough people (${g.minSize} needed) for the draw. The draw arrives in the next update.` : `Waiting for members: at least ${g.minSize} participants are needed before the draw.`}
            {g.kind === 'public' && g.fillDeadline && ` This group is drawn at ${g.maxSize} people, or after ${new Date(g.fillDeadline).toLocaleString()} if it has ${g.minSize} or more.`}
          </p>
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
        {note && <p className={note.ok ? 'ok-note' : 'auth-err'} role="status">{note.text}</p>}

        <div className="panel-plain">
          <h2>Members ({members.filter((m) => m.status === 'joined').length} joined{me.isOrganizer && members.some((m) => m.status === 'invited') ? `, ${members.filter((m) => m.status === 'invited').length} invited` : ''})</h2>
          <ul className="mlist">
            {members.map((m) => (
              <li key={m.id}>
                <span className="avatar" aria-hidden="true">{(m.name || m.email || '?')[0].toUpperCase()}</span>
                <div className="m-who"><strong>{m.name || m.email}{m.isMe ? ' (you)' : ''}</strong>
                  <span>{m.email && m.name ? m.email : ''}</span></div>
                <span className="m-tags">
                  {m.isOrganizer && <span className="gtag gtag-org">{m.isParticipant ? 'Organizer + player' : 'Organizer'}</span>}
                  {m.status === 'invited' && <span className="gtag">Invited</span>}
                </span>
                {open && !m.isOrganizer && (me.isOrganizer || m.isMe) && (
                  <button className="linkish" onClick={() => remove(m, m.isMe)}>{m.isMe ? 'Leave' : 'Remove'}</button>
                )}
              </li>
            ))}
          </ul>
        </div>

        {me.isOrganizer && open && <div className="onb-actions" style={{ justifyContent: 'flex-start' }}><button className="btn btn-ghost danger" onClick={cancel}>Cancel group</button></div>}
      </div>
    </section>
  );
}

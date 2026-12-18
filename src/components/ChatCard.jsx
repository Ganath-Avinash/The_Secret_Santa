import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import Icon from './Icon.jsx';
import { HINTS, MAX_HINTS } from '../lib/hints.js';

const ERR = { too_many_messages: 'That’s a lot of messages. Try again in a bit.', group_closed: 'The chat is closed.' };

// Anonymous chat until the reveal; afterwards names are shown and the anonymous switch turns off.
export default function ChatCard({ groupId, side }) {
  const [d, setD] = useState(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  const end = useRef(null);

  const load = useCallback(() => api(`/messages?groupId=${groupId}&side=${side}`).then(setD).catch(() => setD({ peer: '', messages: [] })), [groupId, side]);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [d?.messages.length]);
  if (!d) return null;

  async function sendHint() {
    setBusy(true); setErr('');
    try { await api('/hint', { method: 'POST', body: { groupId, hint } }); setHint(''); await load(); }
    catch (x) { setErr(x.code === 'too_many_hints' ? `You’ve used all ${MAX_HINTS} hints.` : 'Could not send the hint. Try again.'); } finally { setBusy(false); }
  }
  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setErr('');
    try { setD(await api('/messages', { method: 'POST', body: { groupId, side, body: text } })); setText(''); }
    catch (x) { setErr(ERR[x.code] || 'Could not send. Try again.'); } finally { setBusy(false); }
  }
  return (
    <div className="card panel">
      <h2>{side === 'santa' || d.revealed ? `Chat with ${d.peer}` : 'Chat with your Santa'}</h2>
      <p className="onb-sub">{d.revealed ? 'The reveal happened, so names are showing and the chat is normal now.' : side === 'santa' ? 'They only see “Your Santa”, so keep it playful and don’t give yourself away.' : 'You don’t know who they are yet. Messages stay anonymous until the reveal.'}</p>
      <div className="chat" role="log" aria-live="polite">
        {d.messages.length === 0 && <p className="chat-empty">No messages yet. Say hello.</p>}
        {d.messages.map((m, i) => (
          <div key={i} className={'bubble' + (m.mine ? ' mine' : '') + (m.system ? ' system' : '')}>{m.body}</div>
        ))}
        <span ref={end} />
      </div>
      <form className="chat-form" onSubmit={send}>
        <label className="sr-only" htmlFor={`chat-${side}`}>Message</label>
        <input id={`chat-${side}`} value={text} maxLength={500} placeholder="Write a message" onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary" disabled={busy || !text.trim()}>Send <Icon name="arrow" /></button>
      </form>
      {side === 'receiver' && !d.revealed && (
        <div className="hint-row">
          <label htmlFor="hint-pick">Nudge your Santa</label>
          <select id="hint-pick" value={hint} onChange={(e) => setHint(e.target.value)}>
            <option value="">Pick a hint…</option>
            {Object.entries(HINTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy || !hint} onClick={sendHint}>Send hint</button>
          <small>Up to {MAX_HINTS} hints. Your Santa won’t know it’s you.</small>
        </div>
      )}
      <label className="toggle-row"><input type="checkbox" checked={!d.revealed} disabled readOnly /> Anonymous <span>{d.revealed ? '(off after the reveal)' : '(on until the reveal)'}</span></label>
      {err && <p className="auth-err" role="alert">{err}</p>}
    </div>
  );
}

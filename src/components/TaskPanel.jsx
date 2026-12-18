import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { TASK_BANK } from '../lib/tasks.js';

const ERR = { task_open: 'Wait for the current task to be answered or expire.', task_limit: 'You have used all your tasks.', group_closed: 'The group is closed.' };
const LABEL = { sent: 'Waiting', done: 'Done', missed: 'Missed' };

export default function TaskPanel({ groupId, side }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(() => api(`/tasks?groupId=${groupId}&side=${side}`).then(setD).catch(() => setD({ tasks: [], max: 3 })), [groupId, side]);
  useEffect(() => { load(); }, [load]);
  if (!d) return null;

  async function send(kind) {
    setBusy(kind); setErr('');
    try { setD(await api('/tasks', { method: 'POST', body: { groupId, side, kind } })); }
    catch (x) { setErr(ERR[x.code] || 'Could not send the task.'); } finally { setBusy(''); }
  }
  if (side === 'receiver' && d.tasks.length === 0) return null;
  return (
    <div className="card panel">
      <h2>{side === 'santa' ? 'Mini-tasks' : 'Clues from your Santa'}</h2>
      {side === 'santa' ? (
        <>
          <p className="onb-sub">Send a small task by email. If they answer within 24 hours they unlock a clue about you. If not, you get a dare. {d.tasks.length} of {d.max} used.</p>
          <div className="chips">{TASK_BANK.map((t) => <button key={t.id} type="button" className="chip" disabled={Boolean(busy)} onClick={() => send(t.id)}>{t.title}</button>)}</div>
        </>
      ) : <p className="onb-sub">Each task you finish unlocks a clue. Check your email or notifications for the link.</p>}
      {err && <p className="auth-err" role="alert">{err}</p>}
      <ul className="mlist">
        {d.tasks.map((t, i) => (
          <li key={i}><div className="m-who wrap"><strong>{t.title}</strong>
            <span>{side === 'santa' ? (t.answer ? `Answer: ${t.answer}` : t.status === 'sent' ? `Due ${new Date(t.dueAt).toLocaleString()}` : '') : (t.clue || (t.status === 'sent' ? `Due ${new Date(t.dueAt).toLocaleString()}` : 'No clue this time.'))}</span></div>
            <span className="gtag">{LABEL[t.status]}</span></li>
        ))}
      </ul>
      {side === 'receiver' && <Link className="linkish" to="/notifications">Open notifications</Link>}
    </div>
  );
}

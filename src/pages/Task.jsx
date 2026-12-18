import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';

const ERR = { already_done: 'You already answered this one.', task_missed: 'This task has expired, so no clue this time.', invalid_answer: 'Write a short answer (up to 200 characters).' };

export default function Task() {
  const { token } = useParams();
  const [t, setT] = useState(null);
  const [missing, setMissing] = useState(false);
  const [answer, setAnswer] = useState('');
  const [clue, setClue] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`/tasks?token=${encodeURIComponent(token)}`).then((d) => setT(d.task)).catch(() => setMissing(true)); }, [token]);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try { const d = await api('/tasks', { method: 'PUT', body: { token, answer } }); setClue(d.clue); }
    catch (x) { setErr(ERR[x.code] || 'Could not send your answer.'); } finally { setBusy(false); }
  }
  if (missing) return <section className="onb"><div className="onb-in onb-narrow"><h1>Task not found</h1><p className="onb-sub">This link is for another account, or it no longer exists. Sign in with the email it was sent to.</p><Link className="btn btn-primary" to="/group">My groups</Link></div></section>;
  if (!t) return <p className="auth-loading" role="status">Loading…</p>;
  const closed = t.status !== 'sent' || new Date(t.dueAt) < new Date();
  return (
    <section className="onb"><div className="onb-in onb-narrow">
      <span className="pill">A task from your Secret Santa</span>
      <h1>{t.title}</h1>
      {clue ? (
        <div className="card panel spotlight"><h2>Clue unlocked</h2><p className="onb-sub">{clue}</p><Link className="btn btn-primary" to="/group">Back to my groups</Link></div>
      ) : closed ? <p className="auth-err" role="status">{t.status === 'done' ? ERR.already_done : ERR.task_missed}</p> : (
        <form className="card panel" onSubmit={submit} noValidate>
          <p className="onb-sub">Answer before {new Date(t.dueAt).toLocaleString()} to unlock a clue about who your Santa is.</p>
          <div className="field"><label htmlFor="ans">Your answer</label><input id="ans" value={answer} maxLength={200} onChange={(e) => setAnswer(e.target.value)} /></div>
          {err && <p className="auth-err" role="alert">{err}</p>}
          <div className="onb-actions"><button className="btn btn-primary" disabled={busy || !answer.trim()}>{busy ? 'Sending…' : 'Send answer'} <Icon name="arrow" /></button></div>
        </form>
      )}
    </div></section>
  );
}

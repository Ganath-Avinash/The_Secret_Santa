import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import Icon from './Icon.jsx';

const ERR = { already_confirmed: 'You already confirmed this gift.', group_closed: 'The group is closed.', invalid_thanks: 'Write a short thank-you (2 to 300 characters).' };

// Receiver confirms the gift arrived; everyone sees the group's thank-you progress. The last confirmation reveals everyone.
export default function DeliveryCard({ groupId, isReceiver, isOrganizer, onRevealed }) {
  const [d, setD] = useState(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api(`/delivery?groupId=${groupId}`).then(setD).catch(() => {}), [groupId]);
  useEffect(() => { load(); }, [load]);
  if (!d) return null;

  async function confirm(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await api('/delivery', { method: 'POST', body: { groupId, thanks: text } }); setD(r); if (r.status === 'revealed') onRevealed?.(); }
    catch (x) { setErr(ERR[x.code] || 'Could not confirm. Try again.'); } finally { setBusy(false); }
  }
  const pct = d.total ? Math.round((d.confirmed / d.total) * 100) : 0;
  return (
    <div className="card panel">
      <h2>Thank-yous</h2>
      <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={d.total} aria-valuenow={d.confirmed} aria-label="Thank-yous received"><span style={{ width: pct + '%' }} /></div>
      <p className="onb-sub">{d.confirmed} of {d.total} gifts confirmed. Everyone is revealed once the last thank-you arrives.</p>
      {isOrganizer && d.pending.length > 0 && <p className="onb-sub">Still waiting on: {d.pending.join(', ')}.</p>}
      {isReceiver && (d.mine ? <p className="onb-sub"><strong>You confirmed your gift.</strong> Your thank-you: “{d.mine.thanks}”</p> : (
        <form onSubmit={confirm} noValidate>
          <div className="field"><label htmlFor="thanks">I received my gift. Say thank you to your Santa</label>
            <input id="thanks" value={text} maxLength={300} placeholder="Thank you, it was perfect!" onChange={(e) => setText(e.target.value)} /></div>
          {err && <p className="auth-err" role="alert">{err}</p>}
          <div className="onb-actions"><button className="btn btn-primary" disabled={busy || text.trim().length < 2}>{busy ? 'Sending…' : 'I received my gift'} <Icon name="arrow" /></button></div>
        </form>
      ))}
    </div>
  );
}

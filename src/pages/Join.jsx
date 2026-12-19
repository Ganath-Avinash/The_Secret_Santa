import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { api, ApiError } from '../lib/api.js';
import { groupMsg } from '../lib/groupErrors.js';

export default function Join() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [errCode, setErrCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/join?code=${encodeURIComponent(code)}`).then(setData).catch((e) => { setError(groupMsg(e)); setErrCode(e.code); });
  }, [code]);

  async function join() {
    setBusy(true); setError('');
    try { const d = await api('/join', { method: 'POST', body: { code } }); navigate(d.late ? `/wishlist?group=${d.groupId}` : `/group/${d.groupId}`); }
    catch (e) { setError(groupMsg(e)); setErrCode(e instanceof ApiError ? e.code : ''); setBusy(false); }
  }

  const g = data?.group;
  return (
    <section className="onb">
      <div className="onb-in onb-narrow">
        <span className="pill">You’re invited</span>
        {!g && !error && <p className="onb-sub" role="status">Loading…</p>}
        {g && (
          <>
            <h1>Join “{g.name}”</h1>
            {g.description && <p className="onb-sub">{g.description}</p>}
            <p className="onb-sub">{g.organizerName ? `${g.organizerName} invited you. ` : ''}Budget up to ₹{g.budget} per gift · {g.participants} {g.participants === 1 ? 'person has' : 'people have'} joined.</p>
            <div className="card panel">
              {g.status === 'running' && <p className="onb-sub">The draw already happened, but the organizer lets people join late. You’ll be slipped in between two people and add your wishlist next.</p>}
              <ul className="ticks">
                <li><Icon name="shield" /> Your Santa stays secret until everyone has said thanks.</li>
                <li><Icon name="wallet" /> You’ll add 3 to 10 wishlist items under ₹{g.budget}.</li>
              </ul>
              {data.myStatus === 'joined'
                ? <Link className="btn btn-primary" to={`/group/${g.id}`}>Open group <Icon name="arrow" /></Link>
                : g.status !== 'open' && !(g.status === 'running' && g.lateJoin)
                  ? <p className="auth-err" role="alert">{groupMsg({ code: 'group_closed' })}</p>
                  : <button className="btn btn-primary" disabled={busy} onClick={join}>{busy ? 'Joining…' : 'Join this group'} <Icon name="arrow" /></button>}
            </div>
          </>
        )}
        {error && (
          <p className="auth-err" role="alert">
            {error} {errCode === 'profile_incomplete' && <Link to="/details"><u>Add it now</u></Link>}
            {errCode === 'role_cannot_participate' && <Link to="/options"><u>Change role</u></Link>}
          </p>
        )}
        <Link to="/group" className="btn btn-ghost" style={{ justifySelf: 'start' }}>Back to my groups</Link>
      </div>
    </section>
  );
}

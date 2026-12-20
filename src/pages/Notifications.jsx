import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { sameSite } from '../lib/links.js';

// Turns links in a notification into real links (task links arrive this way). Only links to this site become clickable: a
// notification can contain words other people typed (a group name, a person's name), and those must never become a link elsewhere.
const linkify = (s) => s.split(/(https?:\/\/\S+)/).map((p, i) => (/^https?:\/\//.test(p) ? (sameSite(p) ? <a key={i} href={p}>Open the link</a> : p) : p));

export default function Notifications() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/notifications').then(setD).catch(() => setD({ items: [], unread: 0 })); }, []);
  async function readAll() { setD(await api('/notifications', { method: 'POST', body: {} })); }
  async function read(id) { setD(await api('/notifications', { method: 'POST', body: { id } })); }
  return (
    <section className="onb"><div className="onb-in">
      <span className="pill">Notifications</span>
      <h1>What’s new</h1>
      {!d ? <p className="onb-sub" role="status">Loading…</p> : (
        <>
          {d.unread > 0 && <div><button className="btn btn-ghost" onClick={readAll}>Mark all as read</button></div>}
          {d.items.length === 0 ? <p className="onb-sub">Nothing yet. Draws, reminders and peeks will show up here.</p> : (
            <ul className="mlist">
              {d.items.map((n) => (
                <li key={n.id} className={n.read ? '' : 'is-unread'}>
                  <div className="m-who wrap"><strong>{n.title}</strong><span>{linkify(n.body)}</span>
                    <span>{new Date(n.createdAt).toLocaleString()}</span></div>
                  {n.groupId && <Link className="linkish" aria-label={`Open: ${n.title}`} to={`/group/${n.groupId}`} onClick={() => !n.read && read(n.id)}>Open</Link>}
                  {!n.read && <button className="linkish" aria-label={`Mark as read: ${n.title}`} onClick={() => read(n.id)}>Mark read</button>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div></section>
  );
}

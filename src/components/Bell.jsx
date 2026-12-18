import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';
import { api } from '../lib/api.js';

// Header bell with an unread count. Refreshes on navigation and once a minute.
export default function Bell() {
  const [n, setN] = useState(0);
  const loc = useLocation();
  useEffect(() => {
    let live = true;
    const load = () => api('/notifications').then((d) => live && setN(d.unread)).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => { live = false; clearInterval(t); };
  }, [loc.pathname]);
  return (
    <Link to="/notifications" className="bell" aria-label={n ? `${n} unread notifications` : 'Notifications'}>
      <Icon name="bell" />{n > 0 && <span className="bell-dot">{n > 9 ? '9+' : n}</span>}
    </Link>
  );
}

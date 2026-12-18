import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import Icon from './Icon.jsx';
import { navLinks } from '../data/routes.js';
import Bell from './Bell.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Header() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const { user, signOut } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => { setOpen(false); }, [loc.pathname, loc.hash]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onResize = () => window.innerWidth >= 1100 && setOpen(false);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <div className="announce" role="note">
        <span>Free to organise</span><span>Private by design</span>
      </div>
      <header className={`header${scrolled ? ' scrolled' : ''}`}>
        <div className="container header-in">
          <Logo />
          <nav className="nav" aria-label="Primary">
            {navLinks.map((l) => {
              const [path, h = ''] = l.to.split('#');
              const active = loc.pathname === (path || '/') && (loc.hash === (h ? '#' + h : ''));
              return <Link key={l.label} to={l.to} className={active ? 'active' : ''} aria-current={active ? 'true' : undefined}>{l.label}</Link>;
            })}
          </nav>
          <div className="header-actions">
            {user ? (
              <>
                <Link to="/group" className="btn btn-primary btn-sm">My groups</Link>
                <Bell />
                <span className="signin"><Icon name="user" /> {user.name.split(' ')[0]}</span>
                <button type="button" className="signout" onClick={signOut}>Sign out</button>
              </>
            ) : (
              <>
                <Link to="/auth?mode=signin" className="signin"><Icon name="user" /> Sign in</Link>
                <Link to="/auth?mode=signup" className="btn btn-primary">Start a draw</Link>
              </>
            )}
            <button type="button" className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
              <Icon name={open ? 'x' : 'menu'} />
            </button>
          </div>
        </div>
        {open && (
          <div className="drawer" id="mobile-menu">
            <nav aria-label="Mobile">
              {navLinks.map((l) => <Link key={l.label} to={l.to}>{l.label}</Link>)}
              {user ? <button type="button" className="signout" onClick={signOut}>Sign out</button> : <Link to="/auth?mode=signin">Sign in</Link>}
            </nav>
            {user ? <Link to="/group" className="btn btn-primary">My groups</Link> : <Link to="/auth?mode=signup" className="btn btn-primary">Start a draw</Link>}
          </div>
        )}
      </header>
    </>
  );
}

import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import useSeason from '../hooks/useSeason.js';

export default function Layout() {
  const { pathname, hash } = useLocation();
  useSeason(); // applies the saved season to <html data-theme>

  // Anchor + route scrolling (BrowserRouter doesn't do it for us).
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) { el.scrollIntoView(); el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); return; }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main"><div key={pathname} className="page-enter"><Outlet /></div></main>
      <Footer />
    </>
  );
}

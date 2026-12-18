import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import Icon from './Icon.jsx';

const cols = [
  { h: 'Product', items: [['How it works', '/#how'], ['Roles', '/#roles'], ['Features', '/#features'], ['Colours', '/#colours']] },
  { h: 'Get started', items: [['Sign up', '/auth?mode=signup'], ['Sign in', '/auth?mode=signin'], ['Choose a role', '/options'], ['Join a group', '/group']] },
  { h: 'More', items: [['Full guide', '/how-it-works'], ['FAQ', '/#faq'], ['Privacy policy', '/privacy'], ['Terms of use', '/terms'], ['Wishlists', '/wishlist']] },
];

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="foot-grid">
          <div>
            <Logo />
            <p>Private gift draws for friends, families and teams, with quiet dropout repair when plans change.</p>
            <ul className="foot-promise" aria-label="Our promises">
              <li><Icon name="gift" /> Free to organise</li>
              <li><Icon name="shield" /> Private by design</li>
            </ul>
          </div>
          {cols.map((c) => (
            <nav key={c.h} aria-label={c.h}>
              <h2 className="foot-h">{c.h}</h2>
              <ul>{c.items.map(([t, to]) => <li key={t}><Link to={to}>{t}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <div className="foot-bar">
          <span>© {new Date().getFullYear()} The Secret Santa. All rights reserved.</span>
          <span>Made with care for quiet surprises.</span>
        </div>
      </div>
    </footer>
  );
}

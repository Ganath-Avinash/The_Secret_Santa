import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';

export default function PlaceholderPage({ title, eyebrow, blurb, points = [], path }) {
  const [params] = useSearchParams();
  const mode = path === 'auth' ? params.get('mode') : null;
  const heading = mode === 'signup' ? 'Create your account' : mode === 'signin' ? 'Welcome back' : title;
  return (
    <section className="ph">
      <div className="card">
        <span className="pill">{eyebrow} · Coming soon</span>
        <h1 style={{ fontSize: 'clamp(1.8rem,4vw,2.4rem)' }}>{heading}</h1>
        <p>{blurb}</p>
        <ul>{points.map((p) => <li key={p}>{p}</li>)}</ul>
        <Link to="/" className="btn btn-primary"><Icon name="gift" /> Back to home</Link>
      </div>
    </section>
  );
}

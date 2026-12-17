import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="ph">
      <div className="card">
        <span className="pill">404</span>
        <h1 style={{ fontSize: 'clamp(1.8rem,4vw,2.4rem)' }}>This gift is not under the tree</h1>
        <p>We could not find that page.</p>
        <Link to="/" className="btn btn-primary">Back to home</Link>
      </div>
    </section>
  );
}

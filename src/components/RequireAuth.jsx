import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Wrap any page that needs a signed-in user. Sends guests to /auth and back afterwards.
export default function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <p className="auth-loading" role="status">Loading…</p>;
  if (!user) return <Navigate to={`/auth?mode=signin&next=${encodeURIComponent(loc.pathname)}`} replace />;
  return children;
}

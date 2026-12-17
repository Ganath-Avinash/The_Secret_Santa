import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import Auth from './pages/Auth.jsx';
import Options from './pages/Options.jsx';
import Details from './pages/Details.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import NotFound from './pages/NotFound.jsx';
import { placeholderRoutes } from './data/routes.js';

export default function App() {
  return (
    <Routes>
      <Route path="auth" element={<Auth />} />
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="options" element={<RequireAuth><Options /></RequireAuth>} />
        <Route path="details" element={<RequireAuth><Details /></RequireAuth>} />
        {placeholderRoutes.filter((r) => !["auth", "options", "details"].includes(r.path)).map((r) => (
          <Route key={r.path} path={r.path} element={<RequireAuth><PlaceholderPage {...r} /></RequireAuth>} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

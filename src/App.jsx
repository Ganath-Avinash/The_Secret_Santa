import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import NotFound from './pages/NotFound.jsx';
import { placeholderRoutes } from './data/routes.js';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        {placeholderRoutes.map((r) => (
          <Route key={r.path} path={r.path} element={<PlaceholderPage {...r} />} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

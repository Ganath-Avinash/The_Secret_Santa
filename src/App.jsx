import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import Auth from './pages/Auth.jsx';
import Options from './pages/Options.jsx';
import Details from './pages/Details.jsx';
import Groups from './pages/Groups.jsx';
import GroupDetail from './pages/GroupDetail.jsx';
import Join from './pages/Join.jsx';
import Wishlist from './pages/Wishlist.jsx';
import Notifications from './pages/Notifications.jsx';
import HowItWorksPage from './pages/HowItWorks.jsx';
import Account from './pages/Account.jsx';
import { Privacy, Terms } from './pages/Legal.jsx';
import Task from './pages/Task.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import NotFound from './pages/NotFound.jsx';
import { placeholderRoutes } from './data/routes.js';

export default function App() {
  return (
    <Routes>
      <Route path="auth" element={<Auth />} />
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="terms" element={<Terms />} />
        <Route path="account" element={<RequireAuth><Account /></RequireAuth>} />
        <Route path="options" element={<RequireAuth><Options /></RequireAuth>} />
        <Route path="details" element={<RequireAuth><Details /></RequireAuth>} />
        <Route path="group" element={<RequireAuth needRole><Groups /></RequireAuth>} />
        <Route path="group/:id" element={<RequireAuth needRole><GroupDetail /></RequireAuth>} />
        <Route path="join/:code" element={<RequireAuth needRole><Join /></RequireAuth>} />
        <Route path="wishlist" element={<RequireAuth needRole><Wishlist /></RequireAuth>} />
        <Route path="notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
        <Route path="task/:token" element={<RequireAuth><Task /></RequireAuth>} />
        {placeholderRoutes.filter((r) => !["auth", "options", "details", "group", "wishlist", "notifications", "task", "account", "privacy", "terms"].includes(r.path)).map((r) => (
          <Route key={r.path} path={r.path} element={<RequireAuth><PlaceholderPage {...r} /></RequireAuth>} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

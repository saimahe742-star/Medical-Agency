import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { homeFor } from '../lib/format';

function SessionLoading() {
  return (
    <div className="container-x py-24" role="status" aria-live="polite">
      <p className="text-sm text-ink-3">Checking your session…</p>
    </div>
  );
}

/**
 * Route guard.
 * - Waits for the stored session to be checked before deciding.
 * - Sends signed-out visitors to /login, remembering where they were going.
 * - Sends signed-in users without the right role to their own home page.
 */
export default function ProtectedRoute({ roles, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <SessionLoading />;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homeFor(user)} replace />;
  }

  return children;
}

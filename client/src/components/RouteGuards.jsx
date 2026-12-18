import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/auth';
import { PageLoader } from './Spinner';
import Button from './Button';

function FullScreen({ children }) {
  return <div className="flex min-h-screen items-center justify-center px-4">{children}</div>;
}

/** Only for logged-in users. Keeps the token if the server is just unreachable. */
export function ProtectedRoute({ children }) {
  const { user, status, bootError, retry, logout } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <FullScreen>
        <PageLoader />
      </FullScreen>
    );
  }

  if (status === 'error') {
    return (
      <FullScreen>
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Can't load your journal</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{bootError?.message}</p>
          <div className="mt-2 flex gap-3">
            <Button variant="secondary" onClick={logout}>
              Log out
            </Button>
            <Button onClick={retry}>Try again</Button>
          </div>
        </div>
      </FullScreen>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

/** Login and sign-up pages: a logged-in user goes straight to the app. */
export function GuestRoute({ children }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <PageLoader />;
  }
  if (user) {
    const from = location.state?.from;
    const to = from ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}` : '/dashboard';
    return <Navigate to={to} replace />;
  }
  return children;
}

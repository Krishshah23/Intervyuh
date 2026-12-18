import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthContext } from './auth';
import { fetchMe, loginUser, registerUser } from '../services/authService';
import { TOKEN_KEY, getToken, setToken, setUnauthorizedHandler } from '../services/api';
import { clearAllDrafts } from '../hooks/useDraft';

/**
 * status: 'loading' while checking a stored token, 'ready' once we know who
 * the user is (or that nobody is logged in), 'error' if the check failed for a
 * reason other than an invalid session (server down, no network). In that
 * case the token is kept so a retry can succeed.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState(() => ({ status: getToken() ? 'loading' : 'ready', user: null, error: null }));
  const [sessionExpired, setSessionExpired] = useState(false);

  const endSession = useCallback(
    ({ expired = false } = {}) => {
      setToken(null);
      queryClient.clear();
      setState({ status: 'ready', user: null, error: null });
      setSessionExpired(expired);
    },
    [queryClient]
  );

  const startSession = useCallback(
    ({ token, user }) => {
      setToken(token);
      queryClient.clear();
      setSessionExpired(false);
      setState({ status: 'ready', user, error: null });
    },
    [queryClient]
  );

  // Who does the stored token belong to? A 401 ends the session; any other
  // failure (server down, offline) keeps the token so a retry can succeed.
  const resolveUser = useCallback(
    () =>
      fetchMe().then(
        (user) => setState({ status: 'ready', user, error: null }),
        (error) => {
          if (error.status === 401) endSession({ expired: true });
          else setState({ status: 'error', user: null, error });
        }
      ),
    [endSession]
  );

  // The initial state is already 'loading' when a token is stored.
  useEffect(() => {
    if (getToken()) resolveUser();
  }, [resolveUser]);

  const retry = useCallback(() => {
    if (!getToken()) {
      setState({ status: 'ready', user: null, error: null });
      return;
    }
    setState((s) => ({ ...s, status: 'loading', error: null }));
    resolveUser();
  }, [resolveUser]);

  // Any request that comes back 401 means the session is gone.
  useEffect(() => {
    setUnauthorizedHandler(() => endSession({ expired: true }));
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  // Logging out (or in) in another tab applies here too.
  useEffect(() => {
    function onStorage(event) {
      if (event.key !== TOKEN_KEY) return;
      if (!event.newValue) endSession();
      else retry();
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [endSession, retry]);

  const login = useCallback(async (credentials) => startSession(await loginUser(credentials)), [startSession]);
  const register = useCallback(async (payload) => startSession(await registerUser(payload)), [startSession]);

  const logout = useCallback(() => {
    // Drafts survive an expired session (so nothing typed is lost) but not an
    // explicit logout, which may be on a shared computer.
    clearAllDrafts();
    endSession();
  }, [endSession]);

  const updateUser = useCallback((user) => setState((s) => ({ ...s, user })), []);

  const value = useMemo(
    () => ({
      user: state.user,
      status: state.status,
      bootError: state.error,
      sessionExpired,
      login,
      register,
      logout,
      startSession,
      updateUser,
      retry,
    }),
    [state, sessionExpired, login, register, logout, startSession, updateUser, retry]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

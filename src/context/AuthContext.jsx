import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../lib/api.js';
import { cognitoEnabled, signOutLocal } from '../lib/cognito.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api('/me')
      .then((d) => alive && setUser(d.user))
      .catch((e) => { if (!(e instanceof ApiError) || e.status !== 401) console.error(e); })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const signOut = useCallback(async () => {
    if (cognitoEnabled) signOutLocal();
    else await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, setUser, signOut }), [user, loading, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

import { createContext, useContext } from 'react';

// Stub for Phase 0. Phase 1 loads /api/me here and exposes sign in/out.
const AuthContext = createContext({ user: null, loading: false });

export function AuthProvider({ children }) {
  return <AuthContext.Provider value={{ user: null, loading: false }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

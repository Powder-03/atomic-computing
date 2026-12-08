import { useCallback, useEffect, useState } from 'react';
import { authApi, getStoredToken, setStoredToken } from '../api/client';
import { AuthContext } from './useAuth';

const DEMO_ACCOUNTS = {
  owner: 'owner@demo.com',
  member: 'member@demo.com',
  viewer: 'viewer@demo.com',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [authLoading, setAuthLoading] = useState(true);

  const applySession = useCallback((authPayload) => {
    setStoredToken(authPayload.access_token);
    setToken(authPayload.access_token);
    setUser(authPayload.user);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const existingToken = getStoredToken();
      if (!existingToken) {
        if (active) setAuthLoading(false);
        return;
      }
      try {
        const profile = await authApi.me();
        if (active) {
          setUser(profile);
        }
      } catch {
        if (active) {
          logout();
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [logout]);

  const login = useCallback(
    async (email, password) => {
      const res = await authApi.login({ email, password });
      applySession(res);
      return res;
    },
    [applySession],
  );

  const register = useCallback(
    async (name, email, password) => {
      const res = await authApi.register({ name, email, password });
      applySession(res);
      return res;
    },
    [applySession],
  );

  const loginAsDemo = useCallback(
    async (role) => {
      const email = DEMO_ACCOUNTS[role];
      if (!email) {
        throw new Error(`Unknown demo role: ${role}`);
      }
      return login(email, 'demo1234');
    },
    [login],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        authLoading,
        login,
        register,
        logout,
        loginAsDemo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

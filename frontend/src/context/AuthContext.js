import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, {
  refreshClient,
  registerAuthClearedHandler,
  setAccessToken,
} from '../services/api';

const AuthContext = createContext(null);

export function getHomePathForRole(role) {
  switch (role) {
    case 'DEV':
      return '/dev/studio';
    case 'ADMIN':
      return '/admin/overview';
    case 'FACULTY':
      return '/faculty/overview';
    default:
      return '/student/overview';
  }
}

// Module-level deduplication prevents React StrictMode double-mounts or rapid remounts
// from firing two concurrent refresh calls with the same rotating token (which would trigger reuse revocation).
let activeRestorePromise = null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setTokenState] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setTokenState(null);
    setUser(null);
  }, []);

  const establishSession = useCallback((payload) => {
    if (payload?.accessToken && payload?.user) {
      setAccessToken(payload.accessToken);
      setTokenState(payload.accessToken);
      setUser(payload.user);
    }
  }, []);

  useEffect(() => {
    registerAuthClearedHandler(clearSession);
  }, [clearSession]);

  // Silent session restore using first-party HttpOnly refresh cookie (no localStorage)
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        if (!activeRestorePromise) {
          activeRestorePromise = refreshClient.post('/auth/refresh')
            .finally(() => {
              // Allow future full-page reloads or retries after this call settles
              setTimeout(() => { activeRestorePromise = null; }, 500);
            });
        }
        const res = await activeRestorePromise;
        const payload = res.data?.data;
        if (active && payload?.accessToken && payload?.user) {
          establishSession(payload);
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setInitializing(false);
      }
    }
    restore();
    return () => {
      active = false;
    };
  }, [clearSession, establishSession]);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const payload = res.data?.data;
    setAccessToken(payload.accessToken);
    setTokenState(payload.accessToken);
    setUser(payload.user);
    return payload.user;
  }, []);

  const register = useCallback(async (formData) => {
    const res = await api.post('/auth/register', formData);
    const payload = res.data?.data;
    setAccessToken(payload.accessToken);
    setTokenState(payload.accessToken);
    setUser(payload.user);
    return payload.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const res = await api.get('/auth/me');
    if (res.data?.data) {
      setUser(res.data.data);
    }
    return res.data?.data;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        initializing,
        isAuthenticated: Boolean(user && accessToken),
        login,
        register,
        logout,
        refreshProfile,
        establishSession,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

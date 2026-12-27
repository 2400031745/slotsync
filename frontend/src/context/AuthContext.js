import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api, {
  refreshClient,
  registerAuthClearedHandler,
  setAccessToken,
} from '../services/api';
import { SessionTimeoutModal } from '../components/common/SessionTimeoutModal';

const AuthContext = createContext(null);

const LAST_ACTIVITY_KEY = 'slotsync_last_activity';
const SESSION_EVENT_KEY = 'slotsync_session_event';
const DEFAULT_IDLE_MS = 15 * 60 * 1000; // 15 minutes fallback (overridden by server)
const WARNING_WINDOW_MS = 60 * 1000; // warn 60s before expiry
const HEARTBEAT_INTERVAL_MS = 4 * 60 * 1000; // sync activity with backend every 4m while active
const ACTIVITY_THROTTLE_MS = 15 * 1000;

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

export function mapSessionCodeToReason(code) {
  switch (code) {
    case 'SESSION_IDLE_EXPIRED':
      return 'idle';
    case 'SESSION_ABSOLUTE_EXPIRED':
      return 'max';
    case 'SESSION_REVOKED':
      return 'revoked';
    case 'ACCOUNT_DEACTIVATED':
      return 'deactivated';
    case 'USER_LOGOUT':
      return 'logout';
    case 'SESSION_EXPIRED':
      return 'expired';
    default:
      return null;
  }
}

function writeLastActivity(ts) {
  try {
    window.localStorage.setItem(LAST_ACTIVITY_KEY, String(ts));
  } catch {
    // ignore storage errors
  }
}

function readLastActivity(fallbackTs) {
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackTs;
  } catch {
    return fallbackTs;
  }
}

function broadcastSessionEvent(reason) {
  try {
    window.localStorage.setItem(
      SESSION_EVENT_KEY,
      JSON.stringify({ reason, at: Date.now(), nonce: Math.random() })
    );
  } catch {
    // ignore storage errors
  }
}

// Module-level deduplication prevents React StrictMode double-mounts or rapid remounts
// from firing two concurrent refresh calls with the same rotating token (which would trigger reuse revocation).
let activeRestorePromise = null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setTokenState] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [sessionEndReason, setSessionEndReason] = useState(null);

  const [idleTimeoutMs, setIdleTimeoutMs] = useState(DEFAULT_IDLE_MS);
  const [absoluteExpiresAtMs, setAbsoluteExpiresAtMs] = useState(null);

  const [warningState, setWarningState] = useState({ open: false, kind: 'idle', remainingSeconds: 60 });
  const [extending, setExtending] = useState(false);

  const lastActivityRef = useRef(Date.now());
  const lastWriteRef = useRef(0);
  const lastHeartbeatRef = useRef(Date.now());
  const expiryInFlightRef = useRef(false);

  const clearSession = useCallback((reasonCode = null) => {
    setAccessToken(null);
    setTokenState(null);
    setUser(null);
    setAbsoluteExpiresAtMs(null);
    setWarningState({ open: false, kind: 'idle', remainingSeconds: 60 });
    expiryInFlightRef.current = false;
    const mapped = mapSessionCodeToReason(reasonCode);
    if (mapped) {
      setSessionEndReason(mapped);
    }
    try {
      window.localStorage.removeItem(LAST_ACTIVITY_KEY);
    } catch {
      // ignore
    }
  }, []);

  const establishSession = useCallback((payload) => {
    if (payload?.accessToken && payload?.user) {
      const now = Date.now();
      setAccessToken(payload.accessToken);
      setTokenState(payload.accessToken);
      setUser(payload.user);
      setSessionEndReason(null);
      expiryInFlightRef.current = false;
      setWarningState({ open: false, kind: 'idle', remainingSeconds: 60 });

      const srvIdleMs = payload.idleTimeoutSeconds ? Number(payload.idleTimeoutSeconds) * 1000 : DEFAULT_IDLE_MS;
      setIdleTimeoutMs(Math.max(60_000, srvIdleMs));

      const absMs = payload.absoluteExpiresAt ? Date.parse(payload.absoluteExpiresAt) : null;
      setAbsoluteExpiresAtMs(absMs && !Number.isNaN(absMs) ? absMs : now + 8 * 60 * 60 * 1000);

      lastActivityRef.current = now;
      lastHeartbeatRef.current = now;
      writeLastActivity(now);
    }
  }, []);

  const endSessionWithReason = useCallback(async (reasonCode, callServerLogout = true) => {
    if (expiryInFlightRef.current) return;
    expiryInFlightRef.current = true;
    const mapped = mapSessionCodeToReason(reasonCode) || 'expired';
    broadcastSessionEvent(mapped);
    if (callServerLogout) {
      try {
        await api.post('/auth/logout');
      } catch {
        // Ignore network/401 errors; local state must always clear
      }
    }
    clearSession(reasonCode);
  }, [clearSession]);

  useEffect(() => {
    registerAuthClearedHandler((code) => {
      const mapped = mapSessionCodeToReason(code) || 'expired';
      broadcastSessionEvent(mapped);
      clearSession(code);
    });
  }, [clearSession]);

  // Silent session restore using first-party HttpOnly refresh cookie (no JWT in localStorage)
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        if (!activeRestorePromise) {
          activeRestorePromise = refreshClient.post('/auth/refresh')
            .finally(() => {
              setTimeout(() => { activeRestorePromise = null; }, 500);
            });
        }
        const res = await activeRestorePromise;
        const payload = res.data?.data;
        if (active && payload?.accessToken && payload?.user) {
          establishSession(payload);
        }
      } catch (err) {
        if (active) {
          const code = err?.response?.data?.error?.code || null;
          // Only record an expiry notice if the server flagged an actual dead/expired session cookie
          clearSession(code);
        }
      } finally {
        if (active) setInitializing(false);
      }
    }
    restore();
    return () => {
      active = false;
    };
  }, [clearSession, establishSession]);

  const isAuthenticated = Boolean(user && accessToken);

  // Activity tracker + idle/absolute timeout watcher + visibility wake-up + cross-tab sync
  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const markActive = () => {
      const now = Date.now();
      if (now - lastWriteRef.current >= ACTIVITY_THROTTLE_MS) {
        lastWriteRef.current = now;
        lastActivityRef.current = now;
        writeLastActivity(now);
      } else {
        lastActivityRef.current = now;
      }
    };

    const sendHeartbeat = async () => {
      const now = Date.now();
      if (now - lastHeartbeatRef.current < HEARTBEAT_INTERVAL_MS) return;
      lastHeartbeatRef.current = now;
      try {
        const res = await api.post('/auth/heartbeat');
        const abs = res.data?.data?.absoluteExpiresAt;
        if (abs) {
          const parsed = Date.parse(abs);
          if (!Number.isNaN(parsed)) setAbsoluteExpiresAtMs(parsed);
        }
      } catch (err) {
        const code = err?.response?.data?.error?.code;
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          endSessionWithReason(code || 'SESSION_EXPIRED', false);
        }
      }
    };

    const evaluateTimers = () => {
      const now = Date.now();
      const syncedActivity = Math.max(lastActivityRef.current, readLastActivity(lastActivityRef.current));
      lastActivityRef.current = syncedActivity;

      const idleRemaining = idleTimeoutMs - (now - syncedActivity);
      const absRemaining = absoluteExpiresAtMs ? absoluteExpiresAtMs - now : Number.POSITIVE_INFINITY;

      if (absRemaining <= 0) {
        endSessionWithReason('SESSION_ABSOLUTE_EXPIRED', true);
        return;
      }
      if (idleRemaining <= 0) {
        endSessionWithReason('SESSION_IDLE_EXPIRED', true);
        return;
      }

      if (absRemaining <= WARNING_WINDOW_MS) {
        setWarningState({
          open: true,
          kind: 'absolute',
          remainingSeconds: Math.ceil(absRemaining / 1000),
        });
      } else if (idleRemaining <= WARNING_WINDOW_MS) {
        setWarningState({
          open: true,
          kind: 'idle',
          remainingSeconds: Math.ceil(idleRemaining / 1000),
        });
      } else {
        setWarningState((prev) => (prev.open ? { ...prev, open: false } : prev));
        // If user has been active recently, periodically refresh server last_activity_at
        if (now - syncedActivity < HEARTBEAT_INTERVAL_MS) {
          sendHeartbeat();
        }
      }
    };

    const onStorage = (e) => {
      if (e.key === LAST_ACTIVITY_KEY && e.newValue) {
        const ts = Number(e.newValue);
        if (Number.isFinite(ts) && ts > lastActivityRef.current) {
          lastActivityRef.current = ts;
        }
      }
      if (e.key === SESSION_EVENT_KEY && e.newValue) {
        try {
          const evt = JSON.parse(e.newValue);
          const codeMap = {
            idle: 'SESSION_IDLE_EXPIRED',
            max: 'SESSION_ABSOLUTE_EXPIRED',
            revoked: 'SESSION_REVOKED',
            deactivated: 'ACCOUNT_DEACTIVATED',
            logout: 'USER_LOGOUT',
            expired: 'SESSION_EXPIRED',
          };
          clearSession(codeMap[evt?.reason] || 'USER_LOGOUT');
        } catch {
          clearSession('USER_LOGOUT');
        }
      }
    };

    const onVisibility = () => {
      if (!document.hidden) {
        evaluateTimers();
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', evaluateTimers);
    document.addEventListener('visibilitychange', onVisibility);

    const ticker = setInterval(evaluateTimers, 1000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', evaluateTimers);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(ticker);
    };
  }, [isAuthenticated, idleTimeoutMs, absoluteExpiresAtMs, endSessionWithReason, clearSession]);

  const extendSession = useCallback(async () => {
    setExtending(true);
    try {
      const res = await api.post('/auth/heartbeat');
      const now = Date.now();
      lastActivityRef.current = now;
      lastHeartbeatRef.current = now;
      writeLastActivity(now);
      const abs = res.data?.data?.absoluteExpiresAt;
      if (abs) {
        const parsed = Date.parse(abs);
        if (!Number.isNaN(parsed)) setAbsoluteExpiresAtMs(parsed);
      }
      setWarningState({ open: false, kind: 'idle', remainingSeconds: 60 });
    } catch (err) {
      const code = err?.response?.data?.error?.code || 'SESSION_EXPIRED';
      endSessionWithReason(code, false);
    } finally {
      setExtending(false);
    }
  }, [endSessionWithReason]);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const payload = res.data?.data;
    establishSession(payload);
    return payload.user;
  }, [establishSession]);

  const register = useCallback(async (formData) => {
    const res = await api.post('/auth/register', formData);
    const payload = res.data?.data;
    establishSession(payload);
    return payload.user;
  }, [establishSession]);

  const logout = useCallback(async () => {
    await endSessionWithReason('USER_LOGOUT', true);
  }, [endSessionWithReason]);

  const refreshProfile = useCallback(async () => {
    const res = await api.get('/auth/me');
    if (res.data?.data) {
      setUser(res.data.data);
    }
    return res.data?.data;
  }, []);

  const clearSessionEndReason = useCallback(() => setSessionEndReason(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        initializing,
        isAuthenticated,
        sessionEndReason,
        clearSessionEndReason,
        idleTimeoutMs,
        absoluteExpiresAtMs,
        login,
        register,
        logout,
        refreshProfile,
        establishSession,
        setUser,
      }}
    >
      {children}
      <SessionTimeoutModal
        open={isAuthenticated && warningState.open}
        kind={warningState.kind}
        remainingSeconds={warningState.remainingSeconds}
        extending={extending}
        onExtend={extendSession}
        onLogout={logout}
      />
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

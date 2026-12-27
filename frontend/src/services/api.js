import axios from 'axios';
import { beginTask, endTask, shouldTrackRequest } from '../utils/taskActivity';

// In production builds (Docker / Railway), ALWAYS route through the same-origin Nginx /api proxy
// so HttpOnly refresh cookies are 1st-party and NEVER blocked by Safari/Chrome/Brave/Incognito on reload.
// Set REACT_APP_DIRECT_API=true only if intentionally bypassing the reverse proxy.
const API_BASE_URL =
  process.env.REACT_APP_ENVIRONMENT === 'production' && process.env.REACT_APP_DIRECT_API !== 'true'
    ? '/api'
    : (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8080/api');

// In-memory access token storage (NEVER localStorage or sessionStorage)
let inMemoryAccessToken = null;
let onAuthClearedCallback = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function registerAuthClearedHandler(fn) {
  onAuthClearedCallback = fn;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'SlotSync',
  },
});

// Separate bare client to avoid recursive refresh loops
export const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'SlotSync',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  if (shouldTrackRequest(config) && !config._taskTracked) {
    config._taskTracked = true;
    beginTask(config);
  }
  return config;
});

let isRefreshing = false;
let failedQueue = [];

function processQueue(error, newToken = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(newToken);
    }
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => {
    if (response.config?._taskTracked) {
      response.config._taskTracked = false;
      endTask();
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    if (originalRequest?._taskTracked) {
      originalRequest._taskTracked = false;
      endTask();
    }
    const status = error.response?.status;
    const isAuthRoute = originalRequest?.url?.includes('/auth/login')
      || originalRequest?.url?.includes('/auth/register')
      || originalRequest?.url?.includes('/auth/refresh');

    if (status === 401 && !originalRequest?._retry && !isAuthRoute && inMemoryAccessToken) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await refreshClient.post('/auth/refresh');
        const newToken = res.data?.data?.accessToken;
        if (newToken) {
          setAccessToken(newToken);
          processQueue(null, newToken);
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        }
        throw new Error('Refresh failed');
      } catch (refreshError) {
        setAccessToken(null);
        processQueue(refreshError, null);
        const code = refreshError?.response?.data?.error?.code || 'SESSION_EXPIRED';
        if (onAuthClearedCallback) onAuthClearedCallback(code);
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const data = error.response?.data;
  if (data?.message) return data.message;
  if (typeof data?.error === 'string') return data.error;
  if (error.message === 'Network Error') return 'Cannot connect to SlotSync API server.';
  return fallback;
}

export function resolveAssetUrl(path) {
  if (!path) return '/images/meeting-space.jpg';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/api/uploads/')) {
    const origin = API_BASE_URL.replace(/\/api\/?$/, '');
    return `${origin}${path}`;
  }
  return path;
}

export default api;

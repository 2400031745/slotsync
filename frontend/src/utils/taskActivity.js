/**
 * Lightweight pub/sub tracker for active user-initiated API requests.
 * Drives the global rotating KL coin-into-box activity indicator without
 * coupling Axios to React context or introducing circular imports.
 */
const SILENT_PATTERNS = [
  '/auth/heartbeat',
  '/meta/site-config',
  'size=1',
];

const listeners = new Set();
let activeCount = 0;
let currentLabel = 'Syncing with campus…';
let completedTick = 0;

function labelForUrl(url = '', method = 'get') {
  const u = String(url).toLowerCase();
  const m = String(method).toLowerCase();
  if (u.includes('/auth/login')) return 'Signing you in…';
  if (u.includes('/auth/register')) return 'Creating account…';
  if (u.includes('/auth/verify-otp')) return 'Verifying code…';
  if (u.includes('/auth/reset-password') || u.includes('/auth/forgot-password')) return 'Updating access…';
  if (u.includes('/bookings/recurring')) return 'Scheduling series…';
  if (u.includes('/bookings') && m === 'post') return 'Confirming reservation…';
  if (u.includes('/bookings') && u.includes('/cancel')) return 'Cancelling booking…';
  if (u.includes('/waiting-list')) return 'Updating waiting list…';
  if (u.includes('/scanner/')) return 'Verifying QR pass…';
  if (u.includes('/upload-image')) return 'Uploading photograph…';
  if (u.includes('/feedback')) return 'Sending feedback…';
  if (u.includes('/analytics')) return 'Crunching analytics…';
  if (u.includes('/resources')) return 'Loading campus spaces…';
  if (u.includes('/campus/')) return 'Loading campus hub…';
  if (u.includes('/admin/')) return 'Updating records…';
  if (u.includes('/dev/')) return 'Publishing changes…';
  if (u.includes('/notifications')) return 'Checking alerts…';
  return 'Syncing with campus…';
}

export function shouldTrackRequest(config) {
  if (!config || config.silent) return false;
  const full = `${config.url || ''}`;
  // Skip silent background polling (unread badge check, heartbeat, public config)
  if (SILENT_PATTERNS.some((pat) => full.includes(pat))) return false;
  if (config.params?.size === 1 && full.includes('/notifications')) return false;
  return true;
}

function notify() {
  const snapshot = { activeCount, currentLabel, completedTick };
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

export function beginTask(config) {
  activeCount += 1;
  currentLabel = labelForUrl(config?.url, config?.method);
  notify();
}

export function endTask() {
  activeCount = Math.max(0, activeCount - 1);
  if (activeCount === 0) {
    completedTick += 1;
  }
  notify();
}

export function subscribeTaskActivity(cb) {
  listeners.add(cb);
  cb({ activeCount, currentLabel, completedTick });
  return () => listeners.delete(cb);
}

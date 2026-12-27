import React from 'react';
import { Clock, LogOut, ShieldAlert } from 'lucide-react';
import { Modal } from './Modal';

function formatCountdown(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function SessionTimeoutModal({
  open,
  kind = 'idle', // 'idle' | 'absolute'
  remainingSeconds = 60,
  extending = false,
  onExtend,
  onLogout,
}) {
  const isIdle = kind === 'idle';
  return (
    <Modal
      open={open}
      onClose={isIdle ? onExtend : () => {}}
      title={isIdle ? 'Are you still there?' : 'Maximum Session Time Reached'}
      subtitle={
        isIdle
          ? 'For your account security, inactive sessions automatically sign out.'
          : 'You have been signed in for the maximum allowed session duration.'
      }
      maxWidth="max-w-md"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-3">
            {isIdle ? (
              <Clock className="h-6 w-6 shrink-0 text-amber-600" />
            ) : (
              <ShieldAlert className="h-6 w-6 shrink-0 text-amber-600" />
            )}
            <div className="text-xs text-amber-900">
              <p className="font-bold">
                {isIdle ? 'Auto sign-out in' : 'Session closes in'}
              </p>
              <p className="opacity-80">
                {isIdle ? 'Any unsaved booking draft may be lost.' : 'Please sign in again to continue.'}
              </p>
            </div>
          </div>
          <span className="font-mono text-2xl font-extrabold text-amber-700">
            {formatCountdown(remainingSeconds)}
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          {isIdle && (
            <button
              type="button"
              disabled={extending}
              onClick={onExtend}
              className="ss-btn-primary flex-1"
            >
              {extending ? 'Extending...' : 'Stay Signed In'}
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="ss-btn-secondary flex-1"
          >
            <LogOut className="h-4 w-4" />
            Sign Out Now
          </button>
        </div>
      </div>
    </Modal>
  );
}

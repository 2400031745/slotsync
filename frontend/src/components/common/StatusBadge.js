import React from 'react';

const MAP = {
  CONFIRMED: 'bg-radium/20 text-cobalt-deep border-radium/60',
  ACTIVE: 'bg-radium/20 text-cobalt-deep border-radium/60',
  CHECKED_IN: 'bg-cobalt-ice text-cobalt border-cobalt/30',
  COMPLETED: 'bg-cobalt/10 text-cobalt-deep border-cobalt/20',
  PENDING_APPROVAL: 'bg-amber-50/90 text-amber-800 border-amber-200',
  WAITING: 'bg-cobalt-ice/80 text-cobalt border-cobalt/25',
  OFFERED: 'bg-radium/30 text-cobalt-deep border-radium',
  ACCEPTED: 'bg-radium/25 text-cobalt-deep border-radium/70',
  CANCELLED: 'bg-slate-100/90 text-slate-500 border-slate-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  EXPIRED: 'bg-slate-100/90 text-slate-500 border-slate-200',
  NO_SHOW: 'bg-rose-50 text-rose-700 border-rose-200',
  MAINTENANCE: 'bg-amber-50 text-amber-700 border-amber-200',
  INACTIVE: 'bg-slate-100 text-slate-500 border-slate-200',
  HIGH: 'bg-cobalt/15 text-cobalt border-cobalt/30',
  CRITICAL: 'bg-rose-50 text-rose-700 border-rose-200',
  NORMAL: 'bg-snow-frost text-cobalt-deep border-cobalt/15',
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
  DEV: 'bg-cobalt text-radium border-radium/70 shadow-sm',
  ADMIN: 'bg-cobalt-deep text-white border-cobalt',
  FACULTY: 'bg-cobalt-ice text-cobalt border-cobalt/30',
  STUDENT: 'bg-radium/20 text-cobalt-deep border-radium/60',
  EXCLUSIVE: 'bg-cobalt-ice/70 text-cobalt-deep border-cobalt/20',
  SHARED_CAPACITY: 'bg-radium/20 text-cobalt-deep border-radium/60',
};

export function StatusBadge({ value, className = '' }) {
  if (!value) return null;
  const styles = MAP[value] || 'bg-snow-frost text-cobalt-deep border-cobalt/15';
  const label = value === 'DEV' ? 'DEV · ROOT' : value.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap backdrop-blur-md ${styles} ${className}`}
    >
      {(value === 'DEV' || value === 'ACTIVE' || value === 'OFFERED') && (
        <span className="h-1.5 w-1.5 rounded-full bg-radium shadow-[0_0_6px_#24F08E]" />
      )}
      {label}
    </span>
  );
}

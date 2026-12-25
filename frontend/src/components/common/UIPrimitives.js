import React from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-cobalt/20 bg-white/55 px-6 py-12 text-center backdrop-blur-md">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-cobalt-ice text-cobalt shadow-inner">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-base font-extrabold text-cobalt-ink">{title}</h4>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function CardSkeleton({ rows = 3 }) {
  return (
    <div className="ss-glass space-y-3 p-6">
      <div className="ss-skeleton h-5 w-1/3" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="ss-skeleton h-4 w-full" />
      ))}
    </div>
  );
}

export function StatCard({ label, value, subtext, icon: Icon, accent = 'cobalt' }) {
  const accents = {
    cobalt: 'from-cobalt to-cobalt-bright text-white shadow-cobalt-glow',
    indigo: 'from-cobalt to-cobalt-bright text-white shadow-cobalt-glow',
    blue: 'from-cobalt-bright to-cobalt-sky text-white shadow-cobalt-glow',
    cyan: 'from-radium to-radium-vivid text-cobalt-deep shadow-radium-glow',
    radium: 'from-radium to-radium-vivid text-cobalt-deep shadow-radium-glow',
    emerald: 'from-radium to-emerald-400 text-cobalt-deep shadow-radium-glow',
    amber: 'from-amber-400 to-amber-500 text-white',
    rose: 'from-rose-500 to-pink-500 text-white',
  };
  return (
    <div className="ss-card-hover relative overflow-hidden p-5">
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-cobalt/5 blur-2xl" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-cobalt-deep/60">{label}</p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-cobalt-ink">{value}</p>
          {subtext && <p className="mt-1 text-xs font-medium text-slate-500">{subtext}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${accents[accent] || accents.cobalt}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

import React from 'react';
import { Inbox } from 'lucide-react';
import { KLCoinLoader, KLInlineCoin } from './KLCoinLoader';

export function PageLoader({ label = 'Loading campus view…', sublabel }) {
  return (
    <div className="flex min-h-[280px] items-center justify-center py-10">
      <KLCoinLoader size="lg" label={label} sublabel={sublabel} />
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-dashed border-cobalt/20 bg-white/60 px-6 py-12 text-center backdrop-blur-md dark:border-blue-400/25 dark:bg-[#0B1730]/60">
      {/* Subtle concentric animated orbital rings */}
      <div className="relative mb-4 flex h-16 w-16 items-center justify-center">
        <span className="ss-ripple-ring absolute inset-0 rounded-full border border-cobalt/25 dark:border-radium/30" aria-hidden="true" />
        <span className="ss-orbit absolute -inset-2 rounded-full border border-dashed border-cobalt/20 dark:border-blue-400/25" style={{ animationDuration: '18s' }} aria-hidden="true" />
        <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cobalt/15 to-radium/20 text-cobalt shadow-inner dark:from-blue-500/20 dark:to-radium/20 dark:text-radium">
          <Icon className="h-6 w-6" />
        </div>
      </div>
      <h4 className="text-base font-extrabold text-cobalt-ink dark:text-white">{title}</h4>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-300">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function CardSkeleton({ rows = 3, label }) {
  return (
    <div className="ss-glass relative space-y-3 overflow-hidden p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="ss-skeleton h-5 w-1/3" />
        <div className="inline-flex items-center gap-1.5 rounded-full bg-cobalt/5 px-2 py-0.5 dark:bg-blue-500/15">
          <KLInlineCoin size={14} />
          {label && <span className="text-[10px] font-bold text-cobalt/70 dark:text-blue-200/80">{label}</span>}
        </div>
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className={`ss-skeleton h-4 ${i === rows - 1 ? 'w-3/4' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function StatCard({ label, value, subtext, icon: Icon, accent = 'cobalt' }) {
  const accents = {
    cobalt: 'from-cobalt to-cobalt-bright text-white shadow-cobalt-glow',
    indigo: 'from-cobalt to-cobalt-bright text-white shadow-cobalt-glow',
    blue: 'from-cobalt-bright to-cobalt-sky text-white shadow-cobalt-glow',
    cyan: 'from-radium to-radium-vivid ss-on-radium shadow-radium-glow',
    radium: 'from-radium to-radium-vivid ss-on-radium shadow-radium-glow',
    emerald: 'from-radium to-emerald-400 ss-on-radium shadow-radium-glow',
    amber: 'from-amber-400 to-amber-500 text-white',
    rose: 'from-rose-500 to-pink-500 text-white',
  };
  return (
    <div className="ss-card-hover group relative overflow-hidden p-5">
      {/* Subtle breathing orbital glow & hover sweep */}
      <div
        className="ss-pulse-soft pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br from-cobalt/15 to-radium/15 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left scale-x-0 bg-gradient-to-r from-cobalt via-cobalt-bright to-radium transition-transform duration-500 group-hover:scale-x-100"
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-cobalt-deep/65 dark:text-blue-200/75">
            <span className="h-1.5 w-1.5 rounded-full bg-radium/80" />
            {label}
          </p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-cobalt-ink dark:text-white">{value}</p>
          {subtext && <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-300">{subtext}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 ${accents[accent] || accents.cobalt}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

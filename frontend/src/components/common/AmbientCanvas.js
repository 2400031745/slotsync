import React from 'react';

/**
 * Animated ambient canvas with drifting Cobalt Blue & Radium light orbs
 * (Snow White base in light mode, Deep Obsidian Midnight in dark mode)
 * so Apple-style frosted glass panels visibly refract luminous motion underneath.
 */
export function AmbientCanvas({ children, className = '' }) {
  return (
    <div className={`relative min-h-screen overflow-x-clip bg-snow text-cobalt-ink transition-colors duration-300 dark:bg-[#050C1B] dark:text-[#EEF4FF] ${className}`}>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="ss-grid-pattern absolute inset-0 opacity-75 dark:opacity-50" />
        <div
          className="ss-orb-1 absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full blur-[95px]"
          style={{ background: 'radial-gradient(circle, rgba(0,71,171,0.28) 0%, rgba(20,98,232,0.08) 65%, transparent 100%)' }}
        />
        <div
          className="ss-orb-2 absolute right-[-120px] top-[12%] h-[420px] w-[420px] rounded-full blur-[90px]"
          style={{ background: 'radial-gradient(circle, rgba(36,240,142,0.24) 0%, rgba(57,255,20,0.06) 68%, transparent 100%)' }}
        />
        <div
          className="ss-orb-3 absolute bottom-[-140px] left-[32%] h-[480px] w-[480px] rounded-full blur-[110px]"
          style={{ background: 'radial-gradient(circle, rgba(20,98,232,0.22) 0%, rgba(36,240,142,0.12) 60%, transparent 100%)' }}
        />
        {/* Subtle ambient architectural orbital arcs visible across every page */}
        <svg
          className="ss-orbit absolute -right-40 -top-40 h-[560px] w-[560px] opacity-[0.18] dark:opacity-[0.22]"
          style={{ animationDuration: '90s' }}
          viewBox="0 0 400 400"
          fill="none"
        >
          <circle cx="200" cy="200" r="180" stroke="currentColor" className="text-cobalt dark:text-blue-400" strokeWidth="0.9" strokeDasharray="6 10" />
          <circle cx="200" cy="200" r="132" stroke="currentColor" className="text-radium-deep dark:text-radium" strokeWidth="0.8" strokeDasharray="3 8" />
          <circle cx="380" cy="200" r="4" fill="#24F08E" />
        </svg>
        <svg
          className="ss-spin-reverse absolute -bottom-48 -left-40 h-[520px] w-[520px] opacity-[0.15] dark:opacity-[0.2]"
          style={{ animationDuration: '110s' }}
          viewBox="0 0 400 400"
          fill="none"
        >
          <circle cx="200" cy="200" r="170" stroke="currentColor" className="text-cobalt dark:text-blue-400" strokeWidth="0.9" strokeDasharray="8 12" />
          <circle cx="30" cy="200" r="4" fill="#1462E8" />
        </svg>
      </div>
      {children}
    </div>
  );
}

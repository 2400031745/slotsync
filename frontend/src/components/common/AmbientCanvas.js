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
      </div>
      {children}
    </div>
  );
}

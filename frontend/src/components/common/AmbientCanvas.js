import React from 'react';

/**
 * Animated ambient snow-white canvas with drifting Cobalt Blue & Radium light orbs
 * so Apple-style frosted glass panels visibly refract luminous motion underneath.
 */
export function AmbientCanvas({ children, className = '' }) {
  return (
    <div className={`relative min-h-screen overflow-x-clip bg-snow text-cobalt-ink ${className}`}>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="ss-grid-pattern absolute inset-0 opacity-75" />
        <div
          className="ss-orb-1 absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full blur-[95px]"
          style={{ background: 'radial-gradient(circle, rgba(0,71,171,0.22) 0%, rgba(20,98,232,0.06) 65%, transparent 100%)' }}
        />
        <div
          className="ss-orb-2 absolute right-[-120px] top-[12%] h-[420px] w-[420px] rounded-full blur-[90px]"
          style={{ background: 'radial-gradient(circle, rgba(36,240,142,0.26) 0%, rgba(57,255,20,0.05) 68%, transparent 100%)' }}
        />
        <div
          className="ss-orb-3 absolute bottom-[-140px] left-[32%] h-[480px] w-[480px] rounded-full blur-[110px]"
          style={{ background: 'radial-gradient(circle, rgba(20,98,232,0.18) 0%, rgba(36,240,142,0.12) 60%, transparent 100%)' }}
        />
      </div>
      {children}
    </div>
  );
}

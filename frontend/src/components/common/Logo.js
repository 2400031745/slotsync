import React from 'react';

export function Logo({ light = false, size = 'md', siteName = 'SlotSync' }) {
  const iconDim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconDim} relative flex items-center justify-center rounded-2xl bg-gradient-to-br from-cobalt via-cobalt-bright to-cobalt-deep shadow-cobalt-glow`}
      >
        <span className="ss-radium-dot absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full" />
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.3">
          <rect x="3" y="4" width="18" height="17" rx="4" />
          <path d="M8 2v4M16 2v4M3 10h18" />
          <path d="M8.5 15.2l2.3 2.3 4.8-4.8" stroke="#24F08E" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${textSize} font-extrabold tracking-tight ${light ? 'text-white' : 'text-cobalt-ink'}`}>
          {siteName === 'SlotSync' ? (
            <>
              Slot<span className={light ? 'text-radium' : 'text-cobalt'}>Sync</span>
            </>
          ) : (
            siteName
          )}
        </span>
      </div>
    </div>
  );
}

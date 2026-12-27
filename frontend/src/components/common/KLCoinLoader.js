import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { subscribeTaskActivity } from '../../utils/taskActivity';

/**
 * Signature SlotSync Loading Graphic:
 * Glossy 3D rotating metallic "KL" coins drop into a translucent isometric glass vault box,
 * progressively filling the box with cobalt-to-radium light as the task completes.
 */
export function KLCoinLoader({
  size = 'md',
  label = 'Processing your request…',
  sublabel,
  fullPage = false,
  className = '',
}) {
  const { isDark } = useTheme();
  const uid = useId().replace(/:/g, '');
  const dims =
    size === 'lg'
      ? { box: 112, coin: 38 }
      : size === 'sm'
      ? { box: 48, coin: 18 }
      : { box: 78, coin: 28 };

  const primary = isDark ? '#63A4FF' : '#0047AB';
  const bright = isDark ? '#93C5FD' : '#1462E8';
  const radium = '#24F08E';
  const boxWall = isDark ? 'rgba(13, 30, 62, 0.80)' : 'rgba(255, 255, 255, 0.82)';
  const boxStroke = isDark ? 'rgba(99, 164, 255, 0.55)' : 'rgba(0, 71, 171, 0.35)';

  const visual = (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`} role="status" aria-live="polite">
      <div
        className="relative flex items-center justify-center"
        style={{ width: dims.box + 20, height: dims.box + dims.coin + 14 }}
      >
        {/* Soft aura behind vault box */}
        <div
          className="pointer-events-none absolute bottom-1 h-16 w-20 rounded-full blur-2xl opacity-45"
          style={{
            background: isDark
              ? 'radial-gradient(circle, #24F08E 0%, #1462E8 55%, transparent 80%)'
              : 'radial-gradient(circle, #24F08E 0%, #0047AB 60%, transparent 80%)',
          }}
          aria-hidden="true"
        />

        {/* Dropping & 3D-Rotating KL Coins (staggered loop resembling tasks completing into the vault) */}
        <div
          className="ss-coin-perspective pointer-events-none absolute left-1/2 top-0 -translate-x-1/2"
          style={{ width: dims.coin, height: dims.box + dims.coin - 16 }}
          aria-hidden="true"
        >
          {[0, 0.72, 1.44].map((delay, idx) => (
            <div
              key={idx}
              className="ss-kl-coin-drop absolute left-0 top-0"
              style={{
                width: dims.coin,
                height: dims.coin,
                animationDelay: `${delay}s`,
              }}
            >
              <div
                className="ss-kl-coin-spin flex h-full w-full items-center justify-center rounded-full border-2 font-black tracking-tighter shadow-md"
                style={{
                  borderColor: idx === 1 ? radium : bright,
                  background:
                    idx === 1
                      ? 'linear-gradient(135deg, #24F08E 0%, #00C972 55%, #007E4A 100%)'
                      : 'linear-gradient(135deg, #1E70FF 0%, #0047AB 55%, #002966 100%)',
                  color: idx === 1 ? '#032049' : '#FFFFFF',
                  fontSize: Math.max(8, Math.round(dims.coin * 0.34)),
                  boxShadow:
                    idx === 1
                      ? '0 0 14px rgba(36, 240, 142, 0.65), inset 0 1px 2px rgba(255,255,255,0.8)'
                      : '0 0 14px rgba(20, 98, 232, 0.5), inset 0 1px 2px rgba(255,255,255,0.55)',
                }}
              >
                KL
              </div>
            </div>
          ))}
        </div>

        {/* Isometric Translucent Glass Vault Box with Rising Fill */}
        <svg
          viewBox="0 0 120 96"
          className="relative z-10 mt-auto overflow-visible"
          style={{ width: dims.box, height: Math.round(dims.box * 0.8) }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`vaultFill-${uid}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor={primary} stopOpacity="0.92" />
              <stop offset="55%" stopColor={bright} stopOpacity="0.82" />
              <stop offset="100%" stopColor={radium} stopOpacity="0.95" />
            </linearGradient>
            <clipPath id={`vaultClip-${uid}`}>
              <polygon points="18,34 60,54 102,34 102,72 60,92 18,72" />
            </clipPath>
          </defs>

          {/* Back inner walls */}
          <polygon points="18,34 60,14 102,34 60,54" fill={isDark ? 'rgba(99,164,255,0.12)' : 'rgba(0,71,171,0.08)'} stroke={boxStroke} strokeWidth="1.2" />
          {/* Open glowing lid rim */}
          <line x1="18" y1="34" x2="60" y2="14" stroke={radium} strokeWidth="1.6" strokeOpacity="0.8" />
          <line x1="60" y1="14" x2="102" y2="34" stroke={radium} strokeWidth="1.6" strokeOpacity="0.8" />

          {/* Glass lower chamber shell */}
          <polygon points="18,34 60,54 102,34 102,72 60,92 18,72" fill={boxWall} stroke={boxStroke} strokeWidth="1.5" />

          {/* Animated Rising Progress Fill inside the clipped vault */}
          <g clipPath={`url(#vaultClip-${uid})`}>
            <g className="ss-vault-fill">
              <rect x="14" y="34" width="92" height="62" fill={`url(#vaultFill-${uid})`} opacity="0.88" />
              <ellipse cx="60" cy="36" rx="44" ry="8" fill={radium} opacity="0.72" />
            </g>
            {/* Subtle coin stack marks inside chamber */}
            <ellipse cx="60" cy="78" rx="18" ry="5" fill="rgba(255,255,255,0.22)" />
            <ellipse cx="60" cy="70" rx="18" ry="5" fill="rgba(36,240,142,0.28)" />
          </g>

          {/* Crisp front glass edges & center ridge */}
          <polyline points="18,34 60,54 102,34" fill="none" stroke={radium} strokeWidth="1.8" strokeOpacity="0.9" />
          <line x1="60" y1="54" x2="60" y2="92" stroke={boxStroke} strokeWidth="1.2" />
          <polygon points="18,34 60,54 102,34 102,72 60,92 18,72" fill="none" stroke={boxStroke} strokeWidth="1.5" />

          {/* Tiny embossed "KL" crest on front left face */}
          <text
            x="38"
            y="68"
            fontSize="10"
            fontWeight="900"
            fill={isDark ? '#DCEBFF' : '#0047AB'}
            fillOpacity="0.72"
            transform="skewY(25) translate(0, -18)"
            textAnchor="middle"
          >
            KL
          </text>
        </svg>
      </div>

      {size !== 'sm' && (
        <div className="flex flex-col items-center gap-1.5 text-center">
          {label && (
            <p className="text-sm font-extrabold tracking-tight text-cobalt-ink dark:text-white">
              {label}
            </p>
          )}
          {sublabel && (
            <p className="max-w-xs text-xs font-medium text-slate-500 dark:text-blue-200/75">
              {sublabel}
            </p>
          )}
          {/* Shimmer progress rail */}
          <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-cobalt/10 dark:bg-blue-400/20">
            <div className="ss-progress-shimmer h-full w-1/2 rounded-full bg-gradient-to-r from-cobalt via-cobalt-bright to-radium" />
          </div>
        </div>
      )}
    </div>
  );

  if (!fullPage) return visual;

  return (
    <div className="ss-blueprint-paper flex min-h-screen flex-col items-center justify-center px-6">
      <div className="ss-glass-strong flex flex-col items-center rounded-[32px] px-10 py-10">
        {visual}
      </div>
    </div>
  );
}

/**
 * Compact spinning KL coin badge for inline buttons, headers, or slow card refreshes.
 */
export function KLInlineCoin({ size = 18, className = '' }) {
  return (
    <span
      className={`ss-coin-perspective inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span
        className="ss-kl-coin-spin flex h-full w-full items-center justify-center rounded-full border border-radium bg-gradient-to-br from-cobalt-bright to-cobalt-deep font-black text-white shadow-sm"
        style={{ fontSize: Math.max(7, Math.round(size * 0.42)) }}
      >
        K
      </span>
    </span>
  );
}

/**
 * Floating global frosted pill indicator that slides in whenever ANY user-triggered API
 * request takes longer than 220ms, displaying the spinning KL coin filling into a mini vault box.
 */
export function GlobalTaskCoinIndicator() {
  const [state, setState] = useState({ activeCount: 0, currentLabel: '', completedTick: 0 });
  const [visible, setVisible] = useState(false);
  const [justDone, setJustDone] = useState(false);

  useEffect(() => {
    let showTimer = null;
    let doneTimer = null;
    let shownAt = 0;

    const unsubscribe = subscribeTaskActivity((next) => {
      setState(next);
      if (next.activeCount > 0) {
        clearTimeout(doneTimer);
        setJustDone(false);
        if (!showTimer) {
          showTimer = setTimeout(() => {
            shownAt = Date.now();
            setVisible(true);
            showTimer = null;
          }, 220);
        }
      } else {
        if (showTimer) {
          clearTimeout(showTimer);
          showTimer = null;
        }
        if (shownAt > 0) {
          setJustDone(true);
          const elapsed = Date.now() - shownAt;
          const wait = Math.max(450, 900 - elapsed);
          doneTimer = setTimeout(() => {
            setVisible(false);
            setJustDone(false);
            shownAt = 0;
          }, wait);
        }
      }
    });

    return () => {
      unsubscribe();
      clearTimeout(showTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -14, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="ss-glass-strong pointer-events-none fixed right-4 top-20 z-[60] flex items-center gap-2.5 rounded-2xl px-3.5 py-2 shadow-glass sm:right-6"
          role="status"
          aria-live="polite"
        >
          {justDone ? (
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-radium ss-on-radium shadow-sm">
              <Check className="h-4 w-4 stroke-[3]" />
            </span>
          ) : (
            <KLCoinLoader size="sm" />
          )}
          <div className="pr-1">
            <p className="text-[11px] font-extrabold leading-tight text-cobalt-ink dark:text-white">
              {justDone ? 'Done' : state.currentLabel || 'Working…'}
            </p>
            <p className="text-[10px] font-semibold leading-tight text-slate-500 dark:text-blue-200/75">
              {justDone ? 'Synced cleanly' : 'KL SlotSync'}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

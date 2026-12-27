import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';

function scenePalette(isDark) {
  if (isDark) {
    return {
      primary: '#63A4FF',
      secondary: '#93C5FD',
      accent: '#24F08E',
      muted: 'rgba(99, 164, 255, 0.25)',
      fillBlue: 'rgba(20, 98, 232, 0.22)',
      fillAccent: 'rgba(36, 240, 142, 0.14)',
      surface: 'rgba(8, 20, 44, 0.72)',
    };
  }
  return {
    primary: '#0047AB',
    secondary: '#1462E8',
    accent: '#00A85E',
    muted: 'rgba(0, 71, 171, 0.18)',
    fillBlue: 'rgba(0, 71, 171, 0.09)',
    fillAccent: 'rgba(36, 240, 142, 0.18)',
    surface: 'rgba(255, 255, 255, 0.78)',
  };
}

/**
 * Tailored kinetic SVG artwork uniquely composed for every page in SlotSync.
 * Seamlessly adapts to both Light (Cobalt on Snow) and Dark (Electric Blue + Radium on Obsidian).
 */
export function PageSceneGraphic({ scene = 'dashboard-student', className = '' }) {
  const { isDark } = useTheme();
  const uid = useId().replace(/:/g, '');
  const p = scenePalette(isDark);

  const renderScene = () => {
    switch (scene) {
      case 'dashboard-student':
        // Orbiting semester dial with pulsing reservation markers
        return (
          <g>
            <circle cx="110" cy="60" r="44" fill={p.fillBlue} stroke={p.muted} strokeWidth="1" strokeDasharray="4 4" />
            <circle cx="110" cy="60" r="30" fill="none" stroke={p.primary} strokeWidth="1.2" strokeOpacity="0.65" />
            <g transform="translate(110, 60)">
              <g className="ss-orbit" style={{ animationDuration: '18s' }}>
                <circle cx="44" cy="0" r="5" fill={p.accent} />
                <circle cx="-31" cy="31" r="4" fill={p.primary} />
              </g>
              <g className="ss-spin-reverse" style={{ animationDuration: '14s' }}>
                <circle cx="0" cy="-30" r="3.5" fill={p.secondary} />
              </g>
            </g>
            <rect x="92" y="45" width="36" height="30" rx="7" fill={p.surface} stroke={p.primary} strokeWidth="1.4" />
            <line x1="100" y1="56" x2="120" y2="56" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" className="ss-dash-flow" strokeDasharray="6 3" />
            <line x1="100" y1="64" x2="114" y2="64" stroke={p.primary} strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.7" />
            {/* Side metric float bars */}
            <rect x="26" y="40" width="22" height="6" rx="3" fill={p.fillAccent} stroke={p.accent} strokeWidth="1" className="ss-float-node" />
            <rect x="20" y="54" width="30" height="6" rx="3" fill={p.fillBlue} stroke={p.primary} strokeWidth="1" className="ss-float-node" style={{ animationDelay: '-1s' }} />
            <rect x="166" y="46" width="26" height="6" rx="3" fill={p.fillBlue} stroke={p.secondary} strokeWidth="1" className="ss-float-node" style={{ animationDelay: '-0.6s' }} />
            <circle cx="176" cy="70" r="5" fill={p.accent} className="ss-pulse-soft" />
          </g>
        );

      case 'dashboard-faculty':
        // Multi-week synchronized lecture schedule waves & beacon
        return (
          <g>
            {[0, 1, 2, 3].map((row) => (
              <line key={row} x1="34" y1={32 + row * 18} x2="186" y2={32 + row * 18} stroke={p.muted} strokeWidth="0.9" />
            ))}
            <path d="M34 78 Q62 32 92 54 T152 38 T186 58" fill="none" stroke={p.primary} strokeWidth="2" strokeLinecap="round" />
            <path d="M34 62 Q68 88 106 46 T186 68" fill="none" stroke={p.accent} strokeWidth="1.8" strokeDasharray="6 4" className="ss-dash-flow" strokeLinecap="round" />
            {[[92, 54], [152, 38], [106, 46]].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="4.5" fill={i === 1 ? p.accent : p.primary} className="ss-pulse-soft" style={{ animationDelay: `${i * 0.5}s` }} />
            ))}
            <rect x="34" y="24" width="14" height="72" rx="4" fill={p.fillBlue} stroke={p.primary} strokeWidth="1" />
          </g>
        );

      case 'bookings':
        // Ticket pass emitter with sliding laser check-in beam
        return (
          <g>
            <g className="ss-float-node">
              <rect x="52" y="24" width="116" height="72" rx="12" fill={p.surface} stroke={p.primary} strokeWidth="1.5" />
              <line x1="130" y1="24" x2="130" y2="96" stroke={p.muted} strokeWidth="1.2" strokeDasharray="4 4" />
              {/* Mini QR grid on right stub */}
              {[0, 1, 2].map((r) =>
                [0, 1, 2].map((c) => (
                  <rect
                    key={`${r}-${c}`}
                    x={140 + c * 6.5}
                    y={44 + r * 6.5}
                    width="4.5"
                    height="4.5"
                    rx="1"
                    fill={(r + c) % 2 === 0 ? p.primary : p.accent}
                  />
                ))
              )}
              <line x1="66" y1="44" x2="114" y2="44" stroke={p.primary} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="66" y1="58" x2="104" y2="58" stroke={p.secondary} strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.65" />
              <rect x="66" y="70" width="38" height="10" rx="5" fill={p.fillAccent} stroke={p.accent} strokeWidth="1" />
              {/* Animated scan beam sweeping pass */}
              <line x1="136" y1="36" x2="162" y2="36" stroke={p.accent} strokeWidth="2" strokeLinecap="round" className="ss-scan-line" />
            </g>
            <circle cx="34" cy="40" r="3.5" fill={p.accent} className="ss-pulse-soft" />
            <circle cx="188" cy="78" r="4" fill={p.primary} className="ss-pulse-soft" style={{ animationDelay: '-0.8s' }} />
          </g>
        );

      case 'waitlist':
        // Priority queue flowing cleanly into an open radium slot gate
        return (
          <g>
            <path d="M26 60 L156 60" stroke={p.muted} strokeWidth="1.4" strokeDasharray="5 4" className="ss-dash-flow" />
            {[
              { x: 34, w: 22, h: 22, op: 0.55 },
              { x: 64, w: 24, h: 28, op: 0.72 },
              { x: 96, w: 26, h: 36, op: 0.88 },
            ].map((b, i) => (
              <rect
                key={i}
                x={b.x}
                y={60 - b.h / 2}
                width={b.w}
                height={b.h}
                rx="6"
                fill={i === 2 ? p.fillAccent : p.fillBlue}
                stroke={i === 2 ? p.accent : p.primary}
                strokeWidth="1.4"
                opacity={b.op}
                className="ss-float-node"
                style={{ animationDelay: `${i * 0.35}s` }}
              />
            ))}
            {/* Open release gate arch */}
            <path d="M148 26 L176 26 Q186 26 186 36 L186 84 Q186 94 176 94 L148 94" fill="none" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="162" cy="60" r="10" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.6" className="ss-pulse-soft" />
            <circle cx="162" cy="60" r="4" fill={p.accent} />
          </g>
        );

      case 'calendar':
        // Cascading isometric schedule grid with highlighted live dates
        return (
          <g>
            <rect x="46" y="24" width="128" height="76" rx="12" fill={p.surface} stroke={p.primary} strokeWidth="1.4" />
            <line x1="46" y1="42" x2="174" y2="42" stroke={p.muted} strokeWidth="1" />
            <line x1="74" y1="18" x2="74" y2="30" stroke={p.primary} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="146" y1="18" x2="146" y2="30" stroke={p.primary} strokeWidth="2.8" strokeLinecap="round" />
            {[0, 1, 2].map((r) =>
              [0, 1, 2, 3, 4].map((c) => {
                const highlight = (r === 1 && c === 2) || (r === 0 && c === 4) || (r === 2 && c === 1);
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={58 + c * 22}
                    y={50 + r * 15}
                    width="14"
                    height="9"
                    rx="2.5"
                    fill={highlight ? p.accent : p.fillBlue}
                    fillOpacity={highlight ? 0.9 : 0.85}
                    className={highlight ? 'ss-pulse-soft' : ''}
                    style={highlight ? { animationDelay: `${c * 0.3}s` } : undefined}
                  />
                );
              })
            )}
          </g>
        );

      case 'notifications':
        // Concentric signal ripples radiating from a pulsing alert core
        return (
          <g>
            {[22, 36, 50].map((r, i) => (
              <circle
                key={r}
                cx="110"
                cy="60"
                r={r}
                fill="none"
                stroke={i === 0 ? p.accent : p.primary}
                strokeWidth={i === 0 ? '1.8' : '1.1'}
                strokeOpacity={0.85 - i * 0.25}
                className="ss-ripple-ring"
                style={{ animationDelay: `${i * 0.55}s`, transformOrigin: '110px 60px' }}
              />
            ))}
            <circle cx="110" cy="60" r="14" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.8" />
            <circle cx="110" cy="60" r="5" fill={p.accent} />
            <circle cx="54" cy="36" r="3" fill={p.primary} />
            <circle cx="168" cy="84" r="3.5" fill={p.secondary} />
          </g>
        );

      case 'profile':
        // Layered glass identity crest inside rotating seal ring
        return (
          <g>
            <circle cx="110" cy="60" r="46" fill="none" stroke={p.muted} strokeWidth="1" strokeDasharray="5 5" className="ss-orbit" style={{ transformOrigin: '110px 60px', animationDuration: '24s' }} />
            <rect x="64" y="30" width="92" height="60" rx="12" fill={p.surface} stroke={p.primary} strokeWidth="1.5" />
            <circle cx="88" cy="54" r="11" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.6" />
            <path d="M74 79 Q88 66 102 79" fill="none" stroke={p.primary} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="110" y1="48" x2="144" y2="48" stroke={p.primary} strokeWidth="2.2" strokeLinecap="round" />
            <line x1="110" y1="60" x2="138" y2="60" stroke={p.accent} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="110" y1="72" x2="132" y2="72" stroke={p.muted} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );

      case 'campus-map':
        // Stylized Green Fields block grid with sweeping radar beacon
        return (
          <g>
            <polygon points="110,16 178,48 110,98 42,48" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.2" />
            <rect x="74" y="40" width="22" height="14" rx="3" fill={p.surface} stroke={p.primary} strokeWidth="1.2" />
            <rect x="114" y="36" width="26" height="18" rx="3" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.3" />
            <rect x="92" y="62" width="32" height="16" rx="3" fill={p.surface} stroke={p.secondary} strokeWidth="1.2" />
            <path d="M85 47 L127 45 L108 70 Z" fill="none" stroke={p.accent} strokeWidth="1.2" strokeDasharray="4 4" className="ss-dash-flow" />
            <circle cx="127" cy="45" r="4" fill={p.accent} className="ss-pulse-soft" />
            <circle cx="85" cy="47" r="3" fill={p.primary} />
          </g>
        );

      case 'clubs-events':
        // Interlocking chapter constellation rings & live pulse nodes
        return (
          <g>
            <g className="ss-float-node">
              <circle cx="84" cy="58" r="28" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.4" />
            </g>
            <g className="ss-float-node" style={{ animationDelay: '-1.2s' }}>
              <circle cx="126" cy="50" r="24" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.4" />
            </g>
            <g className="ss-float-node" style={{ animationDelay: '-0.6s' }}>
              <circle cx="116" cy="78" r="18" fill={p.fillBlue} stroke={p.secondary} strokeWidth="1.2" />
            </g>
            <circle cx="84" cy="58" r="3.5" fill={p.primary} />
            <circle cx="126" cy="50" r="4" fill={p.accent} className="ss-pulse-soft" />
            <circle cx="116" cy="78" r="3" fill={p.secondary} />
          </g>
        );

      case 'feedback':
        // Soaring paper-plane vector trailing dotted light ribbon
        return (
          <g>
            <path d="M24 86 Q68 92 108 54 T164 34" fill="none" stroke={p.accent} strokeWidth="1.6" strokeDasharray="5 4" className="ss-dash-flow" />
            <g transform="translate(136, 26)" className="ss-float-node">
              <polygon points="0,16 38,0 18,32 13,20" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.5" strokeLinejoin="round" />
              <line x1="13" y1="20" x2="38" y2="0" stroke={p.accent} strokeWidth="1.3" />
            </g>
            <circle cx="48" cy="46" r="12" fill={p.fillBlue} stroke={p.muted} strokeWidth="1" />
            <circle cx="48" cy="46" r="3" fill={p.primary} className="ss-pulse-soft" />
          </g>
        );

      case 'scanner':
        // Precision laser QR reticle frame with sweeping scanline
        return (
          <g>
            <rect x="66" y="18" width="88" height="84" rx="14" fill={p.surface} stroke={p.muted} strokeWidth="1" />
            {/* Corner brackets */}
            <path d="M74 36 L74 26 L86 26" fill="none" stroke={p.accent} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M134 26 L146 26 L146 36" fill="none" stroke={p.accent} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M74 84 L74 94 L86 94" fill="none" stroke={p.accent} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M134 94 L146 94 L146 84" fill="none" stroke={p.accent} strokeWidth="2.4" strokeLinecap="round" />
            {/* Minimal QR matrix */}
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={88 + c * 11.5}
                  y={39 + r * 11.5}
                  width="7.5"
                  height="7.5"
                  rx="2"
                  fill={(r * 3 + c) % 2 === 0 ? p.primary : p.fillAccent}
                  stroke={p.primary}
                  strokeWidth="0.6"
                />
              ))
            )}
            {/* Sweeping radium laser */}
            <line x1="72" y1="36" x2="148" y2="36" stroke={p.accent} strokeWidth="2.6" strokeLinecap="round" className="ss-scan-line-lg" />
          </g>
        );

      case 'resource-detail':
        // Precision elevation caliper & slot ruler
        return (
          <g>
            <rect x="42" y="28" width="136" height="64" rx="10" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.3" />
            <line x1="42" y1="60" x2="178" y2="60" stroke={p.muted} strokeWidth="1" strokeDasharray="3 3" />
            {[60, 88, 116, 144].map((x, i) => (
              <rect
                key={x}
                x={x}
                y={i % 2 === 0 ? 40 : 66}
                width="20"
                height="14"
                rx="4"
                fill={i === 1 ? p.accent : p.surface}
                stroke={i === 1 ? p.accent : p.primary}
                strokeWidth="1.2"
                className={i === 1 ? 'ss-pulse-soft' : ''}
              />
            ))}
          </g>
        );

      case 'auth-login':
        // Twin orbiting campus gateway vault rings
        return (
          <g>
            <circle cx="110" cy="60" r="42" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.2" strokeDasharray="6 5" className="ss-orbit" style={{ transformOrigin: '110px 60px', animationDuration: '20s' }} />
            <circle cx="110" cy="60" r="28" fill={p.surface} stroke={p.accent} strokeWidth="1.6" strokeDasharray="10 6" className="ss-spin-reverse" style={{ transformOrigin: '110px 60px', animationDuration: '14s' }} />
            <polygon points="110,44 124,52 124,68 110,76 96,68 96,52" fill={p.fillAccent} stroke={p.primary} strokeWidth="1.6" />
            <circle cx="110" cy="60" r="4.5" fill={p.accent} className="ss-pulse-soft" />
          </g>
        );

      case 'auth-register':
        // 6-slot verification ribbon flowing into luminous shield seal
        return (
          <g>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <rect
                key={i}
                x={30 + i * 20}
                y={50}
                width="14"
                height="20"
                rx="4"
                fill={i < 4 ? p.fillAccent : p.fillBlue}
                stroke={i < 4 ? p.accent : p.primary}
                strokeWidth="1.2"
                className="ss-float-node"
                style={{ animationDelay: `${i * 0.18}s` }}
              />
            ))}
            <path d="M168 34 L188 42 L188 62 Q188 78 168 88 Q148 78 148 62 L148 42 Z" fill={p.surface} stroke={p.accent} strokeWidth="1.8" />
            <circle cx="168" cy="59" r="5" fill={p.accent} className="ss-pulse-soft" />
          </g>
        );

      case 'auth-forgot':
        // Recovery bridge arc re-linking two orbiting nodes
        return (
          <g>
            <path d="M46 72 Q110 14 174 72" fill="none" stroke={p.accent} strokeWidth="1.8" strokeDasharray="6 4" className="ss-dash-flow" />
            <circle cx="46" cy="72" r="14" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.6" />
            <circle cx="174" cy="72" r="14" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.6" />
            <circle cx="110" cy="43" r="8" fill={p.surface} stroke={p.primary} strokeWidth="1.6" className="ss-pulse-soft" />
          </g>
        );

      case 'admin-overview':
        // Layered breathing metric skyline with glowing connector arc
        return (
          <g>
            {[
              { x: 40, h: 30 },
              { x: 66, h: 48 },
              { x: 92, h: 38 },
              { x: 118, h: 62 },
              { x: 144, h: 46 },
              { x: 170, h: 56 },
            ].map((bar, i) => (
              <rect
                key={i}
                x={bar.x}
                y={94 - bar.h}
                width="16"
                height={bar.h}
                rx="5"
                fill={i === 3 || i === 5 ? `url(#adm-${uid})` : p.fillBlue}
                stroke={i === 3 || i === 5 ? p.accent : p.primary}
                strokeWidth="1.2"
                className="ss-eq-bar"
                style={{ animationDelay: `${i * 0.2}s`, transformOrigin: `${bar.x + 8}px 94px` }}
              />
            ))}
            <defs>
              <linearGradient id={`adm-${uid}`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor={p.primary} stopOpacity="0.85" />
                <stop offset="100%" stopColor={p.accent} stopOpacity="0.9" />
              </linearGradient>
            </defs>
          </g>
        );

      case 'admin-resources':
        // Isometric catalog blocks assembling together
        return (
          <g>
            {[
              { x: 76, y: 24 },
              { x: 52, y: 48 },
              { x: 100, y: 48 },
            ].map((box, i) => (
              <g key={i} className="ss-float-node" style={{ animationDelay: `${i * 0.45}s` }}>
                <polygon points={`${box.x},${box.y + 12} ${box.x + 24},${box.y} ${box.x + 48},${box.y + 12} ${box.x + 24},${box.y + 24}`} fill={i === 0 ? p.fillAccent : p.fillBlue} stroke={i === 0 ? p.accent : p.primary} strokeWidth="1.3" />
                <polygon points={`${box.x},${box.y + 12} ${box.x + 24},${box.y + 24} ${box.x + 24},${box.y + 44} ${box.x},${box.y + 32}`} fill={p.surface} stroke={p.primary} strokeWidth="1.2" />
                <polygon points={`${box.x + 48},${box.y + 12} ${box.x + 24},${box.y + 24} ${box.x + 24},${box.y + 44} ${box.x + 48},${box.y + 32}`} fill={p.fillBlue} stroke={p.secondary} strokeWidth="1.2" />
              </g>
            ))}
          </g>
        );

      case 'admin-bookings':
        // Parallel timeline tracks with moving approval gates
        return (
          <g>
            {[36, 60, 84].map((y, i) => (
              <g key={y}>
                <line x1="28" y1={y} x2="192" y2={y} stroke={p.muted} strokeWidth="1.3" strokeDasharray="4 4" />
                <rect
                  x={48 + i * 26}
                  y={y - 7}
                  width={48}
                  height="14"
                  rx="7"
                  fill={i === 1 ? p.fillAccent : p.fillBlue}
                  stroke={i === 1 ? p.accent : p.primary}
                  strokeWidth="1.3"
                  className="ss-float-node"
                  style={{ animationDelay: `${i * 0.4}s` }}
                />
              </g>
            ))}
          </g>
        );

      case 'admin-users':
        // Radial campus directory network
        return (
          <g>
            {[[60, 36], [160, 36], [48, 80], [172, 80], [110, 22]].map(([x, y], i) => (
              <React.Fragment key={i}>
                <line x1="110" y1="62" x2={x} y2={y} stroke={p.muted} strokeWidth="1.1" strokeDasharray="3 3" className="ss-dash-flow" />
                <circle cx={x} cy={y} r="8" fill={i % 2 === 0 ? p.fillBlue : p.fillAccent} stroke={i % 2 === 0 ? p.primary : p.accent} strokeWidth="1.4" />
              </React.Fragment>
            ))}
            <circle cx="110" cy="62" r="14" fill={p.surface} stroke={p.accent} strokeWidth="1.8" className="ss-pulse-soft" />
            <circle cx="110" cy="62" r="5" fill={p.accent} />
          </g>
        );

      case 'admin-analytics':
        // Dual smooth spline waves with orbiting spotlight point
        return (
          <g>
            <path d="M24 88 C58 88, 68 38, 104 48 S154 24, 194 42 L194 98 L24 98 Z" fill={`url(#wave-${uid})`} />
            <path d="M24 88 C58 88, 68 38, 104 48 S154 24, 194 42" fill="none" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M24 78 C60 66, 78 72, 118 58 S162 46, 194 60" fill="none" stroke={p.primary} strokeWidth="1.6" strokeDasharray="6 4" className="ss-dash-flow" />
            <circle cx="104" cy="48" r="5" fill={p.accent} className="ss-pulse-soft" />
            <circle cx="164" cy="33" r="4" fill={p.primary} className="ss-pulse-soft" style={{ animationDelay: '-0.7s' }} />
            <defs>
              <linearGradient id={`wave-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={p.accent} stopOpacity="0.28" />
                <stop offset="100%" stopColor={p.primary} stopOpacity="0.02" />
              </linearGradient>
            </defs>
          </g>
        );

      case 'admin-audit':
        // Stacked glass ledger plates with gentle verification scan
        return (
          <g>
            {[0, 1, 2].map((i) => (
              <polygon
                key={i}
                points={`110,${24 + i * 18} 172,${40 + i * 18} 110,${56 + i * 18} 48,${40 + i * 18}`}
                fill={i === 1 ? p.fillAccent : p.surface}
                stroke={i === 1 ? p.accent : p.primary}
                strokeWidth="1.3"
                className="ss-float-node"
                style={{ animationDelay: `${i * 0.45}s` }}
              />
            ))}
            <line x1="110" y1="16" x2="110" y2="104" stroke={p.accent} strokeWidth="1.4" strokeDasharray="4 4" className="ss-dash-flow" />
          </g>
        );

      case 'admin-waitlist':
        return (
          <g>
            <line x1="40" y1="88" x2="180" y2="88" stroke={p.muted} strokeWidth="1.5" />
            <polygon points="110,88 98,100 122,100" fill={p.primary} />
            <g transform="translate(110, 56)">
              <line x1="-54" y1="-8" x2="54" y2="8" stroke={p.primary} strokeWidth="2" strokeLinecap="round" />
              <circle cx="-42" cy="-6" r="11" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.5" className="ss-float-node" />
              <circle cx="42" cy="6" r="9" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.5" className="ss-float-node" style={{ animationDelay: '-0.8s' }} />
            </g>
          </g>
        );

      case 'admin-feedback':
        // Triage radar sorting pulses cleanly
        return (
          <g>
            <circle cx="110" cy="60" r="40" fill={p.fillBlue} stroke={p.muted} strokeWidth="1" />
            <circle cx="110" cy="60" r="24" fill="none" stroke={p.primary} strokeWidth="1" strokeDasharray="3 3" />
            <line x1="110" y1="60" x2="146" y2="38" stroke={p.accent} strokeWidth="2" className="ss-orbit" style={{ transformOrigin: '110px 60px', animationDuration: '6s' }} />
            <circle cx="92" cy="48" r="3.5" fill={p.accent} className="ss-pulse-soft" />
            <circle cx="128" cy="70" r="3.5" fill={p.primary} className="ss-pulse-soft" style={{ animationDelay: '-0.7s' }} />
          </g>
        );

      case 'admin-settings':
      case 'dev-studio':
        // Precision interlocking calibration dials (or developer core cube)
        return (
          <g>
            <g transform="translate(86, 60)">
              <g className="ss-orbit" style={{ animationDuration: '18s' }}>
                <circle r="28" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.4" />
                {Array.from({ length: 8 }).map((_, i) => (
                  <rect key={i} x="-3" y="-33" width="6" height="7" rx="1.5" fill={p.primary} transform={`rotate(${i * 45})`} />
                ))}
                <circle r="8" fill={p.surface} stroke={p.accent} strokeWidth="2" />
              </g>
            </g>
            <g transform="translate(138, 48)">
              <g className="ss-spin-reverse" style={{ animationDuration: '12s' }}>
                <circle r="19" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.4" />
                {Array.from({ length: 6 }).map((_, i) => (
                  <rect key={i} x="-2.5" y="-23" width="5" height="6" rx="1.2" fill={p.accent} transform={`rotate(${i * 60})`} />
                ))}
                <circle r="5" fill={p.primary} />
              </g>
            </g>
          </g>
        );

      default:
        return (
          <g>
            <circle cx="110" cy="60" r="36" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.4" strokeDasharray="5 4" className="ss-orbit" style={{ transformOrigin: '110px 60px' }} />
            <circle cx="110" cy="60" r="14" fill={p.fillAccent} stroke={p.accent} strokeWidth="1.8" className="ss-pulse-soft" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 220 120"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      {renderScene()}
    </svg>
  );
}

/**
 * Compact, elevated dual-theme Page Hero Strip placing each page's bespoke animated graphic
 * harmoniously beside the page heading & action button (zero clutter!).
 */
export function PageSceneBanner({
  scene,
  eyebrow,
  title,
  subtitle,
  action,
  className = '',
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`ss-scene-banner relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[26px] px-5 py-4 sm:px-7 sm:py-5 ${className}`}
    >
      <div className="ss-blueprint-paper pointer-events-none absolute inset-0 opacity-45" aria-hidden="true" />
      <div className="relative z-10 min-w-0 max-w-2xl">
        {eyebrow && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cobalt/15 bg-white/80 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.11em] text-cobalt dark:border-blue-400/25 dark:bg-[#0D1E3E]/85 dark:text-radium">
            <span className="ss-radium-dot h-1.5 w-1.5 rounded-full" />
            {eyebrow}
          </span>
        )}
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-cobalt-ink dark:text-white sm:text-[1.75rem]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {subtitle}
          </p>
        )}
      </div>

      <div className="relative z-10 flex items-center gap-4">
        <div className="hidden sm:block">
          <PageSceneGraphic scene={scene} className="h-[88px] w-[162px] lg:h-[96px] lg:w-[178px]" />
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </motion.div>
  );
}

import React, { useId } from 'react';
import { useTheme } from '../../context/ThemeContext';

/**
 * Human-friendly category presentation metadata mapped by KL University category slug.
 */
export const CATEGORY_VISUAL_META = {
  'computer-labs': {
    shortLabel: 'Computing',
    gridCode: 'CL',
    tagline: 'Workstations & GPU clusters',
    ring: 1, // mid capacity ring
  },
  'seminar-halls': {
    shortLabel: 'Halls',
    gridCode: 'SH',
    tagline: 'Auditoriums & tiered stages',
    ring: 2, // outer grand ring
  },
  'meeting-rooms': {
    shortLabel: 'Meetings',
    gridCode: 'MR',
    tagline: 'Glass collaboration suites',
    ring: 0, // inner intimate ring
  },
  'project-spaces': {
    shortLabel: 'Maker',
    gridCode: 'MK',
    tagline: 'Innovation & robotics bays',
    ring: 1,
  },
  'presentation-equipment': {
    shortLabel: 'AV Kits',
    gridCode: 'AV',
    tagline: 'Projectors & stage rigs',
    ring: 0,
  },
  'electronic-equipment': {
    shortLabel: 'Electronics',
    gridCode: 'EL',
    tagline: 'Scopes, kits & lab gear',
    ring: 0,
  },
  'sports-sac': {
    shortLabel: 'Sports',
    gridCode: 'SP',
    tagline: 'Courts, grounds & arenas',
    ring: 2,
  },
  'library-incubation': {
    shortLabel: 'Library',
    gridCode: 'LB',
    tagline: 'Reading halls & study pods',
    ring: 1,
  },
  'research-wet-labs': {
    shortLabel: 'Wet Labs',
    gridCode: 'RL',
    tagline: 'Biotech, pharma & chemistry',
    ring: 1,
  },
  'media-studios': {
    shortLabel: 'Studios',
    gridCode: 'MS',
    tagline: 'Capture, podcast & broadcast',
    ring: 0,
  },
  'design-moot-court': {
    shortLabel: 'Design & Law',
    gridCode: 'DL',
    tagline: 'Drafting studios & moot court',
    ring: 1,
  },
};

export function getCategoryMeta(slug) {
  return (
    CATEGORY_VISUAL_META[slug] || {
      shortLabel: 'Campus',
      gridCode: 'KL',
      tagline: 'Shared university space',
      ring: 1,
    }
  );
}

function getPalette(variant, isDark) {
  if (variant === 'overlay') {
    return {
      primary: '#E6F2FF',
      secondary: '#69B0FF',
      accent: '#24F08E',
      muted: 'rgba(230, 242, 255, 0.28)',
      fillSoft: 'rgba(36, 240, 142, 0.14)',
      fillBlue: 'rgba(96, 165, 250, 0.16)',
      grid: 'rgba(255, 255, 255, 0.10)',
    };
  }
  if (isDark) {
    return {
      primary: '#63A4FF',
      secondary: '#93C5FD',
      accent: '#24F08E',
      muted: 'rgba(99, 164, 255, 0.26)',
      fillSoft: 'rgba(36, 240, 142, 0.12)',
      fillBlue: 'rgba(20, 98, 232, 0.18)',
      grid: 'rgba(99, 164, 255, 0.08)',
    };
  }
  return {
    primary: '#0047AB',
    secondary: '#1462E8',
    accent: '#00A85E',
    muted: 'rgba(0, 71, 171, 0.22)',
    fillSoft: 'rgba(36, 240, 142, 0.18)',
    fillBlue: 'rgba(0, 71, 171, 0.09)',
    grid: 'rgba(0, 71, 171, 0.065)',
  };
}

/**
 * Architectural kinetic SVG blueprint unique to each KL University venue category.
 * variant: 'blueprint' (theme-aware vellum/obsidian) | 'overlay' (luminous over photos) | 'badge' (minimal crisp mark)
 */
export function VenueBlueprintGraphic({ slug, variant = 'blueprint', className = '', showFrame = false }) {
  const { isDark } = useTheme();
  const uid = useId().replace(/:/g, '');
  const p = getPalette(variant, isDark);
  const compact = variant === 'badge';

  const renderArtwork = () => {
    switch (slug) {
      case 'computer-labs':
        // Isometric workstation rack cluster + traveling optical data packets
        return (
          <g>
            {/* Isometric floor diamond */}
            <polygon points="100,108 164,74 100,40 36,74" fill={p.fillBlue} stroke={p.muted} strokeWidth="0.9" />
            <line x1="68" y1="57" x2="132" y2="91" stroke={p.muted} strokeWidth="0.6" strokeDasharray="3 3" />
            <line x1="132" y1="57" x2="68" y2="91" stroke={p.muted} strokeWidth="0.6" strokeDasharray="3 3" />
            {/* Dual stacked server/GPU towers */}
            {[
              { x: 64, y: 42 },
              { x: 108, y: 42 },
              { x: 86, y: 62 },
            ].map((node, i) => (
              <g key={i} className="ss-float-node" style={{ animationDelay: `${i * 0.6}s` }}>
                <polygon
                  points={`${node.x},${node.y + 8} ${node.x + 14},${node.y} ${node.x + 28},${node.y + 8} ${node.x + 14},${node.y + 16}`}
                  fill={p.fillSoft}
                  stroke={p.primary}
                  strokeWidth="1.2"
                />
                <polygon
                  points={`${node.x},${node.y + 8} ${node.x + 14},${node.y + 16} ${node.x + 14},${node.y + 30} ${node.x},${node.y + 22}`}
                  fill={p.fillBlue}
                  stroke={p.primary}
                  strokeWidth="1.1"
                />
                <polygon
                  points={`${node.x + 28},${node.y + 8} ${node.x + 14},${node.y + 16} ${node.x + 14},${node.y + 30} ${node.x + 28},${node.y + 22}`}
                  fill="none"
                  stroke={p.secondary}
                  strokeWidth="1.1"
                />
                <circle cx={node.x + 21} cy={node.y + 19} r="1.8" fill={p.accent} className="ss-pulse-soft" />
              </g>
            ))}
            {/* Traveling fiber bus */}
            <path
              d="M44 82 L78 64 L100 76 L122 64 L156 82"
              fill="none"
              stroke={p.accent}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="6 6"
              className="ss-dash-flow"
            />
            <circle cx="44" cy="82" r="2.6" fill={p.primary} />
            <circle cx="156" cy="82" r="2.6" fill={p.primary} />
          </g>
        );

      case 'seminar-halls':
        // Tiered acoustic amphitheater seating arcs radiating from illuminated stage
        return (
          <g>
            {/* Stage focal platform */}
            <path d="M74 30 Q100 42 126 30" fill="none" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="100" cy="27" r="4" fill={p.accent} className="ss-pulse-soft" />
            {/* Radiating sound wave rings */}
            {[20, 34, 48].map((r, i) => (
              <path
                key={`w-${i}`}
                d={`M ${100 - r * 0.72} ${28 + r * 0.45} A ${r} ${r * 0.85} 0 0 0 ${100 + r * 0.72} ${28 + r * 0.45}`}
                fill="none"
                stroke={p.accent}
                strokeOpacity={0.75 - i * 0.22}
                strokeWidth="1"
                strokeDasharray="4 4"
                className="ss-dash-flow"
              />
            ))}
            {/* Tiered auditorium rows */}
            {[42, 56, 70, 84].map((r, i) => (
              <path
                key={`row-${i}`}
                d={`M ${100 - r * 0.86} ${26 + r * 0.62} Q 100 ${26 + r * 1.12} ${100 + r * 0.86} ${26 + r * 0.62}`}
                fill="none"
                stroke={i % 2 === 0 ? p.primary : p.secondary}
                strokeWidth={i === 3 ? '1.6' : '1.15'}
                strokeOpacity={0.9 - i * 0.14}
              />
            ))}
            {/* Center aisle axis */}
            <line x1="100" y1="36" x2="100" y2="102" stroke={p.muted} strokeWidth="1" strokeDasharray="3 3" />
            {/* Balcony wing markers */}
            <circle cx="48" cy="72" r="2.2" fill={p.primary} />
            <circle cx="152" cy="72" r="2.2" fill={p.primary} />
          </g>
        );

      case 'meeting-rooms':
        // Overlapping frosted acoustic glass planes with roundtable core
        return (
          <g>
            <g className="ss-float-node">
              <circle cx="80" cy="60" r="30" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.3" />
            </g>
            <g className="ss-float-node" style={{ animationDelay: '-1.5s' }}>
              <circle cx="120" cy="60" r="30" fill={p.fillSoft} stroke={p.accent} strokeWidth="1.3" />
            </g>
            {/* Central conference table outline */}
            <rect x="76" y="48" width="48" height="24" rx="12" fill="none" stroke={p.primary} strokeWidth="1.5" />
            <line x1="88" y1="60" x2="112" y2="60" stroke={p.accent} strokeWidth="1.4" strokeDasharray="3 3" className="ss-dash-flow" />
            {/* 6 collaboration seat nodes */}
            {[82, 100, 118].map((cx, idx) => (
              <React.Fragment key={idx}>
                <circle cx={cx} cy="39" r="3" fill={idx === 1 ? p.accent : p.primary} className={idx === 1 ? 'ss-pulse-soft' : ''} />
                <circle cx={cx} cy="81" r="3" fill={idx === 1 ? p.accent : p.secondary} className={idx === 1 ? 'ss-pulse-soft' : ''} />
              </React.Fragment>
            ))}
          </g>
        );

      case 'project-spaces':
        // Precision interlocking kinematic gears & gantry path
        return (
          <g>
            {/* Left larger precision gear */}
            <g transform="translate(76, 62)">
              <g className="ss-orbit" style={{ animationDuration: '20s' }}>
                <circle r="24" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.3" />
                <circle r="17" fill="none" stroke={p.muted} strokeWidth="1" strokeDasharray="3 3" />
                {Array.from({ length: 8 }).map((_, i) => (
                  <rect
                    key={i}
                    x="-3"
                    y="-29"
                    width="6"
                    height="7"
                    rx="1.5"
                    fill={p.primary}
                    fillOpacity="0.85"
                    transform={`rotate(${i * 45})`}
                  />
                ))}
                <circle r="6" fill="none" stroke={p.accent} strokeWidth="1.8" />
              </g>
            </g>
            {/* Right counter-rotating smaller gear */}
            <g transform="translate(122, 48)">
              <g className="ss-spin-reverse">
                <circle r="16" fill={p.fillSoft} stroke={p.accent} strokeWidth="1.3" />
                {Array.from({ length: 6 }).map((_, i) => (
                  <rect
                    key={i}
                    x="-2.5"
                    y="-20"
                    width="5"
                    height="6"
                    rx="1.2"
                    fill={p.accent}
                    transform={`rotate(${i * 60})`}
                  />
                ))}
                <circle r="4" fill={p.primary} />
              </g>
            </g>
            {/* Base fabrication gantry rail */}
            <path d="M36 96 L164 96" stroke={p.primary} strokeWidth="1.4" />
            <path d="M52 96 L52 84 L148 84 L148 96" fill="none" stroke={p.muted} strokeWidth="1" strokeDasharray="4 3" className="ss-dash-flow" />
            <circle cx="122" cy="84" r="3" fill={p.accent} className="ss-pulse-soft" />
          </g>
        );

      case 'presentation-equipment':
        // Optical 4K laser projection frustum fanning from lens prism
        return (
          <g>
            {/* Projector body */}
            <rect x="34" y="48" width="28" height="24" rx="5" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.4" />
            <circle cx="56" cy="60" r="6" fill={p.fillSoft} stroke={p.accent} strokeWidth="1.5" />
            {/* Projected light frustum */}
            <polygon points="62,56 164,22 164,98 62,64" fill={`url(#beam-${uid})`} stroke={p.accent} strokeWidth="1" strokeOpacity="0.6" />
            <line x1="62" y1="60" x2="164" y2="60" stroke={p.accent} strokeWidth="1.2" strokeDasharray="5 5" className="ss-dash-flow" />
            <line x1="62" y1="58" x2="164" y2="41" stroke={p.secondary} strokeWidth="0.9" strokeOpacity="0.6" />
            <line x1="62" y1="62" x2="164" y2="79" stroke={p.secondary} strokeWidth="0.9" strokeOpacity="0.6" />
            {/* Projection screen frame */}
            <line x1="164" y1="18" x2="164" y2="102" stroke={p.primary} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="164" cy="60" r="3.2" fill={p.accent} className="ss-pulse-soft" />
            <defs>
              <linearGradient id={`beam-${uid}`} x1="0" y1="0.5" x2="1" y2="0.5">
                <stop offset="0%" stopColor={p.accent} stopOpacity="0.34" />
                <stop offset="100%" stopColor={p.primary} stopOpacity="0.06" />
              </linearGradient>
            </defs>
          </g>
        );

      case 'electronic-equipment':
        // Oscilloscope sine wave trace across calibrated graticule + PCB nodes
        return (
          <g>
            {/* Calibrated oscilloscope bezel */}
            <rect x="28" y="24" width="144" height="72" rx="10" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.3" />
            {/* Graticule hairlines */}
            {[64, 100, 136].map((x) => (
              <line key={x} x1={x} y1="26" x2={x} y2="94" stroke={p.muted} strokeWidth="0.6" />
            ))}
            <line x1="30" y1="60" x2="170" y2="60" stroke={p.muted} strokeWidth="0.7" />
            {/* Primary sine trace */}
            <path
              d="M32 60 Q48 26 64 60 T96 60 T128 60 T160 60 L168 60"
              fill="none"
              stroke={p.accent}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeDasharray="10 4"
              className="ss-dash-flow"
            />
            {/* Secondary phase wave */}
            <path
              d="M32 60 Q48 84 64 60 T96 60 T128 60 T160 60"
              fill="none"
              stroke={p.primary}
              strokeWidth="1.1"
              strokeOpacity="0.65"
            />
            {/* Glowing circuit probe nodes */}
            <circle cx="48" cy="43" r="2.6" fill={p.accent} className="ss-pulse-soft" />
            <circle cx="112" cy="43" r="2.6" fill={p.accent} className="ss-pulse-soft" />
            <circle cx="144" cy="77" r="2.4" fill={p.primary} />
          </g>
        );

      case 'sports-sac':
        // Top-down synthetic stadium court geometry + floodlight sweep
        return (
          <g>
            {/* Outer court perimeter */}
            <rect x="28" y="22" width="144" height="76" rx="6" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.4" />
            <rect x="34" y="28" width="132" height="64" rx="2" fill="none" stroke={p.muted} strokeWidth="0.9" />
            {/* Center court line & circle */}
            <line x1="100" y1="22" x2="100" y2="98" stroke={p.primary} strokeWidth="1.2" />
            <circle cx="100" cy="60" r="16" fill={p.fillSoft} stroke={p.accent} strokeWidth="1.4" />
            <circle cx="100" cy="60" r="3" fill={p.accent} className="ss-pulse-soft" />
            {/* Left and right key arcs */}
            <path d="M28 40 A 20 20 0 0 1 28 80" fill="none" stroke={p.secondary} strokeWidth="1.3" />
            <path d="M172 40 A 20 20 0 0 0 172 80" fill="none" stroke={p.secondary} strokeWidth="1.3" />
            <rect x="28" y="48" width="18" height="24" fill="none" stroke={p.primary} strokeWidth="1" />
            <rect x="154" y="48" width="18" height="24" fill="none" stroke={p.primary} strokeWidth="1" />
            {/* Diagonal stadium light sweep */}
            <path d="M40 22 L116 98" stroke={p.accent} strokeWidth="1" strokeOpacity="0.45" strokeDasharray="6 6" className="ss-dash-flow" />
          </g>
        );

      case 'library-incubation':
        // Layered isometric mezzanine decks + vertical reading scan beam
        return (
          <g>
            {[0, 1, 2].map((tier) => {
              const y = 30 + tier * 20;
              return (
                <g key={tier} className="ss-float-node" style={{ animationDelay: `${tier * 0.4}s` }}>
                  <polygon
                    points={`100,${y} 152,${y + 14} 100,${y + 28} 48,${y + 14}`}
                    fill={tier === 1 ? p.fillSoft : p.fillBlue}
                    stroke={tier === 1 ? p.accent : p.primary}
                    strokeWidth="1.2"
                  />
                  {/* Quiet pod markers along mezzanine */}
                  <line x1="78" y1={y + 14} x2="122" y2={y + 14} stroke={p.muted} strokeWidth="1" strokeDasharray="2 3" />
                </g>
              );
            })}
            {/* Vertical light beam spine */}
            <line x1="100" y1="16" x2="100" y2="104" stroke={p.accent} strokeWidth="1.2" strokeOpacity="0.55" strokeDasharray="4 4" className="ss-dash-flow" />
            <circle cx="100" cy="44" r="3" fill={p.accent} className="ss-pulse-soft" />
            <circle cx="100" cy="84" r="2.6" fill={p.primary} />
          </g>
        );

      case 'research-wet-labs':
        // Orbiting benzene molecular lattice + gentle valence rings
        return (
          <g>
            {/* Outer valence orbital */}
            <ellipse cx="100" cy="60" rx="54" ry="20" fill="none" stroke={p.muted} strokeWidth="1" transform="rotate(-18 100 60)" />
            <ellipse cx="100" cy="60" rx="54" ry="20" fill="none" stroke={p.muted} strokeWidth="1" transform="rotate(24 100 60)" />
            {/* Hexagonal molecular ring */}
            <polygon
              points="100,34 123,47 123,73 100,86 77,73 77,47"
              fill={p.fillBlue}
              stroke={p.primary}
              strokeWidth="1.5"
            />
            <polygon
              points="100,42 116,51 116,69 100,78 84,69 84,51"
              fill={p.fillSoft}
              stroke={p.accent}
              strokeWidth="1"
              strokeDasharray="4 3"
              className="ss-dash-flow"
            />
            {/* Atom vertex nodes */}
            {[
              [100, 34],
              [123, 47],
              [123, 73],
              [100, 86],
              [77, 73],
              [77, 47],
            ].map(([cx, cy], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={idx % 2 === 0 ? '3.5' : '2.8'}
                fill={idx % 2 === 0 ? p.accent : p.primary}
                className={idx % 2 === 0 ? 'ss-pulse-soft' : ''}
              />
            ))}
            {/* Orbiting electron */}
            <g transform="translate(100, 60)">
              <g className="ss-orbit" style={{ animationDuration: '9s' }}>
                <circle cx="48" cy="0" r="3" fill={p.accent} />
              </g>
            </g>
          </g>
        );

      case 'media-studios':
        // Mechanical camera aperture iris + live audio equalizer bars
        return (
          <g>
            {/* Camera aperture ring */}
            <g transform="translate(76, 60)">
              <circle r="32" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.4" />
              <g className="ss-orbit" style={{ animationDuration: '28s' }}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <line
                    key={i}
                    x1="12"
                    y1="0"
                    x2="28"
                    y2="14"
                    stroke={p.secondary}
                    strokeWidth="1.3"
                    transform={`rotate(${i * 60})`}
                  />
                ))}
              </g>
              <circle r="11" fill={p.fillSoft} stroke={p.accent} strokeWidth="1.8" className="ss-pulse-soft" />
              <circle r="3.5" fill={p.accent} />
            </g>
            {/* Live studio audio equalizer */}
            {[22, 42, 30, 52, 26, 38, 18].map((h, i) => (
              <rect
                key={i}
                x={124 + i * 7}
                y={60 - h / 2}
                width="3.6"
                height={h}
                rx="1.8"
                fill={i % 2 === 0 ? p.accent : p.primary}
                className="ss-eq-bar"
                style={{ animationDelay: `${i * 0.14}s`, transformOrigin: `${125.8 + i * 7}px 60px` }}
              />
            ))}
          </g>
        );

      case 'design-moot-court':
        // Architectural compass rose, drafting arc & elevation perspective lines
        return (
          <g>
            {/* Perspective vanishing lines */}
            <line x1="28" y1="96" x2="100" y2="24" stroke={p.muted} strokeWidth="1" />
            <line x1="172" y1="96" x2="100" y2="24" stroke={p.muted} strokeWidth="1" />
            <line x1="28" y1="96" x2="172" y2="96" stroke={p.primary} strokeWidth="1.3" />
            {/* Protractor drafting arc */}
            <path d="M50 86 A 50 50 0 0 1 150 86" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.4" />
            <path
              d="M66 86 A 34 34 0 0 1 134 86"
              fill={p.fillSoft}
              stroke={p.accent}
              strokeWidth="1.2"
              strokeDasharray="4 4"
              className="ss-dash-flow"
            />
            {/* Drafting compass arms */}
            <line x1="100" y1="22" x2="72" y2="92" stroke={p.primary} strokeWidth="2" strokeLinecap="round" />
            <line x1="100" y1="22" x2="128" y2="92" stroke={p.primary} strokeWidth="2" strokeLinecap="round" />
            <circle cx="100" cy="22" r="4.5" fill={p.accent} stroke={p.primary} strokeWidth="1.5" />
            {/* Elevation tick marks */}
            <line x1="100" y1="28" x2="100" y2="96" stroke={p.accent} strokeWidth="1" strokeDasharray="3 3" />
          </g>
        );

      default:
        // Elegant geometric campus fallback
        return (
          <g>
            <circle cx="100" cy="60" r="34" fill={p.fillBlue} stroke={p.primary} strokeWidth="1.3" strokeDasharray="5 4" className="ss-orbit" />
            <polygon points="100,32 128,60 100,88 72,60" fill={p.fillSoft} stroke={p.accent} strokeWidth="1.4" />
            <circle cx="100" cy="60" r="4" fill={p.accent} className="ss-pulse-soft" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 200 120"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      {showFrame && !compact && (
        <g>
          {/* Precision drafting corner reticles */}
          <path d="M8 18 L8 8 L18 8" fill="none" stroke={p.accent} strokeWidth="1.3" strokeOpacity="0.8" />
          <path d="M182 8 L192 8 L192 18" fill="none" stroke={p.accent} strokeWidth="1.3" strokeOpacity="0.8" />
          <path d="M8 102 L8 112 L18 112" fill="none" stroke={p.accent} strokeWidth="1.3" strokeOpacity="0.8" />
          <path d="M182 112 L192 112 L192 102" fill="none" stroke={p.accent} strokeWidth="1.3" strokeOpacity="0.8" />
          {/* Subtle coordinate hairlines */}
          <line x1="8" y1="60" x2="20" y2="60" stroke={p.muted} strokeWidth="0.8" />
          <line x1="180" y1="60" x2="192" y2="60" stroke={p.muted} strokeWidth="0.8" />
        </g>
      )}
      {renderArtwork()}
    </svg>
  );
}

/**
 * Compact radial capacity arc gauge (replaces plain numeric badges).
 * Uses logarithmic scaling so intimate pods (4) and grand halls (1000+) both read visually cleanly.
 */
export function CapacityArcGauge({ capacity = 0, bookingMode = 'EXCLUSIVE', size = 44 }) {
  const { isDark } = useTheme();
  const safeCap = Math.max(1, Number(capacity) || 1);
  // Log scale from 1..1500 mapped cleanly to 18%..100% arc fill
  const ratio = Math.min(1, Math.max(0.18, Math.log10(safeCap + 1) / Math.log10(1501)));
  const strokeW = 3.2;
  const radius = (size - strokeW * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const isShared = bookingMode === 'SHARED_CAPACITY';

  const trackColor = isDark ? 'rgba(99, 164, 255, 0.18)' : 'rgba(0, 71, 171, 0.12)';
  const arcColor = isShared ? '#24F08E' : isDark ? '#63A4FF' : '#0047AB';

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      title={`Capacity: ${safeCap} ${isShared ? 'individual seats' : 'max guests'}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={strokeW} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={arcColor}
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700"
        />
      </svg>
      <span className="absolute text-[10px] font-extrabold leading-none tracking-tight text-cobalt-ink dark:text-white">
        {safeCap >= 1000 ? `${(safeCap / 1000).toFixed(safeCap % 1000 === 0 ? 0 : 1)}k` : safeCap}
      </span>
    </div>
  );
}

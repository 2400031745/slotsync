import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Building2, Calendar, Compass, Footprints, MapPin, Users } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { AmbientCanvas, GlassPublicHeader } from '../../components/common/GlassShell';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { BLOCK_VISUAL_META } from '../../data/klCampusShowcase';

// Extruded 2.5D Isometric Architectural Model Coordinates for KL University Green Fields (100-acre campus)
const CAMPUS_BLOCKS = [
  { building: 'C-Block', short: 'C-BLOCK', subtitle: 'CSE · CODE · Rose Hall', x: 56, y: 74, w: 122, h: 66, depth: 20, zone: 'Academic Core' },
  { building: 'R&D Block', short: 'R&D BLOCK', subtitle: 'Conv. 2,000 · CIF · 5G', x: 212, y: 54, w: 140, h: 74, depth: 28, zone: 'Research Wing' },
  { building: 'FED Block', short: 'FED BLOCK', subtitle: '1st Year · 550 Hall · IT', x: 386, y: 58, w: 124, h: 68, depth: 22, zone: 'Academic Core' },
  { building: 'M-Block', short: 'M-BLOCK', subtitle: 'Mech · Fab · Robotics', x: 540, y: 60, w: 112, h: 66, depth: 20, zone: 'Research Wing' },
  { building: 'E-Block (EEE)', short: 'E-BLOCK', subtitle: 'EEE Power & Smart Grid', x: 678, y: 62, w: 100, h: 66, depth: 18, zone: 'Research Wing' },

  { building: 'KLBS Block', short: 'KLBS', subtitle: 'Business Amphitheater', x: 54, y: 188, w: 112, h: 66, depth: 18, zone: 'Academic Core' },
  { building: 'Central Block', short: 'CENTRAL', subtitle: 'Peacock · 1,500 Aud', x: 196, y: 174, w: 152, h: 76, depth: 30, zone: 'Academic Core' },
  { building: 'Central Library', short: 'LIBRARY', subtitle: 'Green Atrium · Pods', x: 380, y: 182, w: 132, h: 70, depth: 24, zone: 'Academic Core' },
  { building: 'Civil Block', short: 'CIVIL', subtitle: 'Structural & Geotech', x: 542, y: 188, w: 110, h: 64, depth: 18, zone: 'Research Wing' },
  { building: 'BT & Life Sciences', short: 'BIOTECH', subtitle: 'Genetic & Bioprocess', x: 676, y: 188, w: 104, h: 64, depth: 18, zone: 'Research Wing' },

  { building: 'Law & Arch Wing', short: 'LAW / ARCH', subtitle: 'Moot Court · Studios', x: 52, y: 304, w: 138, h: 66, depth: 20, zone: 'Academic Core' },
  { building: 'Pharmacy Wing', short: 'PHARMACY', subtitle: 'PCI Formulation Labs', x: 222, y: 304, w: 122, h: 64, depth: 18, zone: 'Research Wing' },
  { building: 'SAC Complex', short: 'SAC HUB', subtitle: '24+ Clubs · eSports', x: 374, y: 304, w: 134, h: 66, depth: 20, zone: 'Sports & Fests' },
  { building: 'OAT Grounds', short: 'OAT (4,500)', subtitle: 'Open Air Theatre · Fests', x: 540, y: 298, w: 122, h: 72, depth: 14, zone: 'Sports & Fests', style: 'amphitheater' },
  { building: 'Indoor Stadium', short: 'STADIUM', subtitle: 'Badminton · TT · Gym', x: 682, y: 300, w: 98, h: 70, depth: 24, zone: 'Sports & Fests' },

  { building: 'Sports Grounds', short: 'GROUNDS', subtitle: 'Cricket · Football · Courts', x: 256, y: 404, w: 296, h: 58, depth: 8, zone: 'Sports & Fests', style: 'field' },
];

const ZONES = [
  { id: 'ALL', label: 'Full Campus', viewBox: '0 0 820 510' },
  { id: 'Academic Core', label: 'Academic Core', viewBox: '24 26 520 380' },
  { id: 'Research Wing', label: 'Research Wing', viewBox: '180 26 630 370' },
  { id: 'Sports & Fests', label: 'Sports & Fests', viewBox: '216 268 594 236' },
];

const TREES = [
  [30, 152], [186, 146], [362, 144], [520, 144], [656, 144], [786, 148],
  [28, 276], [190, 274], [358, 274], [516, 274], [662, 274], [786, 276],
  [180, 412], [218, 434], [588, 414], [628, 434], [700, 412], [116, 418],
];

export function CampusMapPage({ standalone = false }) {
  const { user, isAuthenticated } = useAuth();
  const { isDark } = useTheme();
  const [nodes, setNodes] = useState([]);
  const [selectedName, setSelectedName] = useState('Central Block');
  const [zone, setZone] = useState('ALL');

  useEffect(() => {
    slotSyncApi
      .getCampusMapSummary()
      .then((res) => setNodes(res.data?.data || []))
      .catch(() => {});
  }, []);

  const nodeByName = useMemo(() => {
    const m = {};
    nodes.forEach((n) => { m[n.building] = n; });
    return m;
  }, [nodes]);

  const selectedBlock = CAMPUS_BLOCKS.find((b) => b.building === selectedName) || CAMPUS_BLOCKS[0];
  const selectedData = nodeByName[selectedName];
  const selectedMeta = BLOCK_VISUAL_META[selectedName] || {};
  const activeZoneCfg = ZONES.find((z) => z.id === zone) || ZONES[0];

  const exploreBase =
    isAuthenticated && user?.role !== 'ADMIN' && user?.role !== 'DEV'
      ? `/${user.role.toLowerCase()}/resources`
      : '/explore';

  const content = (
    <div className="space-y-6 pb-8">
      <PageSceneBanner
        scene="campus-map"
        eyebrow="Green Fields · Vaddeswaram · 100-Acre Campus"
        title="KL University 3D Campus Twin"
        subtitle="Inspect extruded academic blocks, research wings, sports arenas, Gate 1 access, and live room availability."
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            {ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => setZone(z.id)}
                className={`ss-explorer-chip ${zone === z.id ? 'ss-explorer-chip-active' : ''}`}
              >
                {z.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 2.5D Isometric Architectural Campus Map */}
        <div className="ss-glass-strong relative overflow-hidden rounded-[30px] p-3 sm:p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-2">
            <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600 dark:text-blue-100">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-radium shadow-[0_0_8px_#24F08E]" /> Open Capacity
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-cobalt-bright" /> Active Sessions
              </span>
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <Compass className="h-3.5 w-3.5 text-cobalt dark:text-radium" /> Click any block
              </span>
            </div>
            <span className="font-mono text-[10px] font-bold text-cobalt/70 dark:text-radium/80">
              16.4419° N, 80.6226° E
            </span>
          </div>

          <svg
            viewBox={activeZoneCfg.viewBox}
            className="h-auto w-full select-none transition-all duration-500"
            style={{
              borderRadius: '22px',
              background: isDark
                ? 'radial-gradient(ellipse at 45% 40%, #0D1E42 0%, #050E22 72%)'
                : 'radial-gradient(ellipse at 45% 40%, #EFFBF5 0%, #E6F0FF 65%, #DCE9FF 100%)',
            }}
          >
            <defs>
              <filter id="isoGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <linearGradient id="avenueGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={isDark ? 'rgba(99,164,255,0.22)' : 'rgba(255,255,255,0.92)'} />
                <stop offset="100%" stopColor={isDark ? 'rgba(36,240,142,0.18)' : 'rgba(219,234,254,0.88)'} />
              </linearGradient>
              <linearGradient id="turfGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={isDark ? '#0B4A37' : '#24C77B'} />
                <stop offset="100%" stopColor={isDark ? '#083728' : '#10995C'} />
              </linearGradient>
            </defs>

            {/* Campus Perimeter Lawn Grid */}
            <rect
              x="16"
              y="18"
              width="788"
              height="474"
              rx="28"
              fill={isDark ? 'rgba(9, 25, 52, 0.55)' : 'rgba(232, 248, 239, 0.55)'}
              stroke={isDark ? 'rgba(99,164,255,0.22)' : 'rgba(0,71,171,0.16)'}
              strokeWidth="1.4"
            />

            {/* Main Paved Boulevards & Green Fields Walkways */}
            <path d="M 32 156 L 788 156" stroke="url(#avenueGrad)" strokeWidth="14" strokeLinecap="round" />
            <path d="M 32 280 L 788 280" stroke="url(#avenueGrad)" strokeWidth="14" strokeLinecap="round" />
            <path d="M 32 390 L 788 390" stroke="url(#avenueGrad)" strokeWidth="10" strokeLinecap="round" />
            <path d="M 192 38 L 192 470" stroke="url(#avenueGrad)" strokeWidth="12" strokeLinecap="round" />
            <path d="M 364 38 L 364 400" stroke="url(#avenueGrad)" strokeWidth="12" strokeLinecap="round" />
            <path d="M 526 38 L 526 400" stroke="url(#avenueGrad)" strokeWidth="10" strokeLinecap="round" />

            {/* Moving campus shuttle dot along central avenue */}
            <circle cy="156" r="3.5" fill="#24F08E">
              <animate attributeName="cx" values="56;764;56" dur="22s" repeatCount="indefinite" />
            </circle>

            {/* Subtle Central Lawn Fountain / Clock Tower Plaza */}
            <g transform="translate(364, 280)">
              <circle r="19" fill={isDark ? '#0B2347' : '#FFFFFF'} stroke={isDark ? '#24F08E' : '#0047AB'} strokeWidth="1.4" />
              <circle r="11" fill={isDark ? 'rgba(36,240,142,0.2)' : 'rgba(20,98,232,0.16)'} className="ss-ripple-ring" style={{ transformOrigin: '0 0' }} />
              <circle r="4" fill="#24F08E" />
            </g>

            {/* Main Gate 1 Landmark */}
            <g transform="translate(34, 412)">
              <rect x="0" y="0" width="96" height="32" rx="10" fill={isDark ? '#0E244C' : '#0047AB'} />
              <text x="48" y="14" textAnchor="middle" fill="#24F08E" fontSize="8" fontWeight="800" fontFamily="JetBrains Mono, monospace">
                GATE 1 · NH-16
              </text>
              <text x="48" y="25" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="600">
                Main Entrance
              </text>
            </g>

            {/* Hostels Zone Indicator */}
            <g transform="translate(604, 412)">
              <rect x="0" y="0" width="166" height="36" rx="10" fill={isDark ? 'rgba(13,30,62,0.9)' : 'rgba(255,255,255,0.85)'} stroke={isDark ? 'rgba(99,164,255,0.3)' : 'rgba(0,71,171,0.22)'} strokeWidth="1.2" strokeDasharray="4 3" />
              <text x="83" y="15" textAnchor="middle" fill={isDark ? '#93C5FD' : '#0047AB'} fontSize="8.5" fontWeight="800">
                RESIDENTIAL ZONE
              </text>
              <text x="83" y="27" textAnchor="middle" fill={isDark ? '#C2D4F0' : '#475569'} fontSize="7.2" fontWeight="600">
                Hostels · Food Courts · Medical
              </text>
            </g>

            {/* Lush Green Fields Tree Canopies */}
            {TREES.map(([tx, ty], i) => (
              <g key={i} opacity={isDark ? 0.55 : 0.78}>
                <circle cx={tx + 2} cy={ty + 3} r="7" fill="rgba(0,0,0,0.12)" />
                <circle cx={tx} cy={ty} r="7" fill={isDark ? '#11694D' : '#26BA78'} />
                <circle cx={tx - 2} cy={ty - 2} r="3.5" fill={isDark ? '#24F08E' : '#7BF2B7'} fillOpacity="0.45" />
              </g>
            ))}

            {/* 2.5D Extruded Isometric Campus Blocks */}
            {CAMPUS_BLOCKS.map((blk) => {
              const info = nodeByName[blk.building];
              const isSelected = blk.building === selectedName;
              const isBusy = (info?.currentlyOccupied || 0) > 0;
              const dimmed = zone !== 'ALL' && blk.zone !== zone;
              const d = blk.depth;
              const dx = Math.round(d * 0.45);
              const dy = Math.round(d * 0.55);

              const roofFill = isSelected
                ? '#0047AB'
                : blk.style === 'field'
                ? 'url(#turfGrad)'
                : isDark
                ? '#11254A'
                : '#FFFFFF';
              const sideRightFill = isSelected
                ? '#002D72'
                : blk.style === 'field'
                ? '#065F46'
                : isDark
                ? '#081630'
                : '#CBD9F0';
              const sideBottomFill = isSelected
                ? '#003A8C'
                : blk.style === 'field'
                ? '#044E3A'
                : isDark
                ? '#0B1D3D'
                : '#B5C8E8';

              return (
                <g
                  key={blk.building}
                  role="button"
                  tabIndex={0}
                  aria-label={`${blk.building}: ${blk.subtitle}`}
                  onClick={() => setSelectedName(blk.building)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedName(blk.building);
                    }
                  }}
                  style={{
                    cursor: 'pointer',
                    opacity: dimmed ? 0.34 : 1,
                    transition: 'opacity 300ms ease, transform 220ms ease',
                  }}
                >
                  {/* Ground drop shadow */}
                  <rect
                    x={blk.x + dx + 4}
                    y={blk.y + dy + 6}
                    width={blk.w}
                    height={blk.h}
                    rx="12"
                    fill={isDark ? 'rgba(0,0,0,0.52)' : 'rgba(0,45,114,0.16)'}
                  />

                  {/* Extruded right wall */}
                  <polygon
                    points={`${blk.x + blk.w},${blk.y + 8} ${blk.x + blk.w + dx},${blk.y + dy + 4} ${blk.x + blk.w + dx},${blk.y + blk.h + dy - 4} ${blk.x + blk.w},${blk.y + blk.h - 4}`}
                    fill={sideRightFill}
                  />

                  {/* Extruded front wall */}
                  <polygon
                    points={`${blk.x + 6},${blk.y + blk.h - 2} ${blk.x + blk.w - 2},${blk.y + blk.h - 2} ${blk.x + blk.w + dx - 2},${blk.y + blk.h + dy - 2} ${blk.x + dx + 6},${blk.y + blk.h + dy - 2}`}
                    fill={sideBottomFill}
                  />

                  {/* Rooftop main architectural slab */}
                  <rect
                    x={blk.x}
                    y={blk.y}
                    width={blk.w}
                    height={blk.h}
                    rx={blk.style === 'amphitheater' ? '26' : '12'}
                    fill={roofFill}
                    stroke={
                      isSelected
                        ? '#24F08E'
                        : isDark
                        ? 'rgba(99, 164, 255, 0.38)'
                        : 'rgba(0, 71, 171, 0.22)'
                    }
                    strokeWidth={isSelected ? 2.8 : 1.3}
                    filter={isSelected ? 'url(#isoGlow)' : undefined}
                  />

                  {/* Special Sports Field markings */}
                  {blk.style === 'field' && (
                    <g opacity="0.72">
                      <line x1={blk.x + blk.w / 2} y1={blk.y + 6} x2={blk.x + blk.w / 2} y2={blk.y + blk.h - 6} stroke="#FFFFFF" strokeWidth="1.2" />
                      <circle cx={blk.x + blk.w / 2} cy={blk.y + blk.h / 2} r="16" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
                    </g>
                  )}

                  {/* Special Amphitheater concentric tiers */}
                  {blk.style === 'amphitheater' && (
                    <g opacity="0.35">
                      <circle cx={blk.x + blk.w / 2} cy={blk.y + blk.h / 2 + 4} r="22" fill="none" stroke={isSelected ? '#24F08E' : '#0047AB'} strokeWidth="1.2" />
                      <circle cx={blk.x + blk.w / 2} cy={blk.y + blk.h / 2 + 4} r="12" fill="none" stroke={isSelected ? '#24F08E' : '#0047AB'} strokeWidth="1.2" />
                    </g>
                  )}

                  {/* Subtle architectural rooftop skylight accent on academic blocks */}
                  {!blk.style && (
                    <rect
                      x={blk.x + 10}
                      y={blk.y + 7}
                      width={Math.max(24, blk.w - 46)}
                      height="6"
                      rx="3"
                      fill={isSelected ? 'rgba(36,240,142,0.55)' : isDark ? 'rgba(99,164,255,0.22)' : 'rgba(0,71,171,0.10)'}
                    />
                  )}

                  {/* Live status beacon dot */}
                  <circle
                    cx={blk.x + blk.w - 13}
                    cy={blk.y + 13}
                    r="4.5"
                    fill={isBusy ? '#2F80FF' : '#24F08E'}
                    className={isSelected ? 'ss-pulse-soft' : ''}
                  />

                  {/* Labels */}
                  <text
                    x={blk.x + 11}
                    y={blk.y + (blk.style === 'field' ? 25 : 31)}
                    fill={isSelected || blk.style === 'field' || isDark ? '#FFFFFF' : '#08172E'}
                    fontSize="10.8"
                    fontWeight="800"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {blk.short}
                  </text>
                  <text
                    x={blk.x + 11}
                    y={blk.y + (blk.style === 'field' ? 40 : 45)}
                    fill={
                      isSelected || blk.style === 'field'
                        ? '#E0F2FE'
                        : isDark
                        ? '#A5C4F3'
                        : '#475569'
                    }
                    fontSize="7.9"
                    fontWeight="600"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {info ? `${info.activeResources} spaces · ${info.totalCapacity} cap` : blk.subtitle}
                  </text>
                </g>
              );
            })}

            <text
              x="28"
              y="482"
              fill={isDark ? '#7EB3FF' : '#0047AB'}
              fontSize="9"
              fontWeight="800"
              opacity="0.7"
              fontFamily="JetBrains Mono, monospace"
            >
              KL DEEMED TO BE UNIVERSITY · GREEN FIELDS · VADDESWARAM, AP
            </text>
          </svg>
        </div>

        {/* Photo-Backed Live Block Inspector */}
        <AnimatePresence mode="wait">
          <motion.div
            key={selectedName}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="ss-venue-card flex flex-col justify-between overflow-hidden rounded-[30px] lg:col-span-4"
          >
            <div>
              {/* Real Local Campus Venue Photograph */}
              <div className="relative h-44 overflow-hidden bg-slate-900">
                <img
                  src={selectedMeta.image || '/images/convention-center.jpg'}
                  alt={selectedBlock.building}
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#040D20]/90 via-[#040D20]/25 to-transparent" />
                <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-radium/50 bg-[#05122C]/75 px-3 py-1 text-[10px] font-extrabold text-radium backdrop-blur-md">
                    <Building2 className="h-3 w-3" /> {selectedBlock.zone}
                  </span>
                  {selectedMeta.walk && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-[#05122C]/65 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md">
                      <Footprints className="h-3 w-3 text-radium" /> {selectedMeta.walk}
                    </span>
                  )}
                </div>
                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <h2 className="text-xl font-extrabold leading-tight">{selectedBlock.building}</h2>
                  <p className="mt-0.5 text-[11px] font-medium text-white/80">{selectedBlock.subtitle}</p>
                </div>
              </div>

              <div className="space-y-4 p-5">
                {selectedMeta.highlight && (
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedMeta.highlight}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl border border-cobalt/15 bg-white/75 p-3 dark:border-blue-400/20 dark:bg-[#0B1A38]/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-blue-200/70">Spaces</p>
                    <p className="mt-1 text-xl font-extrabold text-cobalt-ink dark:text-white">{selectedData?.activeResources ?? 0}</p>
                  </div>
                  <div className="rounded-2xl border border-cobalt/15 bg-white/75 p-3 dark:border-blue-400/20 dark:bg-[#0B1A38]/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-blue-200/70">Capacity</p>
                    <p className="mt-1 text-xl font-extrabold text-cobalt dark:text-radium">{selectedData?.totalCapacity ?? 0}</p>
                  </div>
                  <div className="rounded-2xl border border-cobalt/15 bg-white/75 p-3 dark:border-blue-400/20 dark:bg-[#0B1A38]/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-blue-200/70">In Session</p>
                    <p className="mt-1 flex items-center gap-1.5 text-base font-extrabold text-cobalt-ink dark:text-white">
                      <Users className="h-4 w-4 text-cobalt dark:text-radium" /> {selectedData?.currentlyOccupied ?? 0}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-cobalt/15 bg-white/75 p-3 dark:border-blue-400/20 dark:bg-[#0B1A38]/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-blue-200/70">Live Events</p>
                    <p className="mt-1 flex items-center gap-1.5 text-base font-extrabold text-cobalt-ink dark:text-white">
                      <Calendar className="h-4 w-4 text-cobalt dark:text-radium" /> {selectedData?.upcomingEvents ?? 0}
                    </p>
                  </div>
                </div>

                {selectedData?.topResourceNames?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-cobalt dark:text-radium">
                      Signature Spaces Here
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {selectedData.topResourceNames.map((n) => (
                        <li
                          key={n}
                          className="inline-flex w-full items-center gap-2 rounded-xl border border-cobalt/10 bg-cobalt/5 px-3 py-2 text-xs font-bold text-cobalt-ink dark:border-blue-400/15 dark:bg-blue-500/10 dark:text-blue-100"
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-cobalt dark:text-radium" />
                          <span className="truncate">{n}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            <div className="p-5 pt-0">
              <Link to={exploreBase} className="ss-btn-primary w-full text-xs">
                Explore &amp; Book Spaces
                <ArrowRight className="h-4 w-4 text-radium" />
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );

  if (!standalone) return content;

  return (
    <AmbientCanvas>
      <GlassPublicHeader
        rightSlot={
          isAuthenticated ? (
            <Link to={getHomePathForRole(user?.role)} className="ss-btn-primary text-xs">Dashboard</Link>
          ) : (
            <Link to="/login" className="ss-btn-primary text-xs">Sign In</Link>
          )
        }
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{content}</main>
    </AmbientCanvas>
  );
}

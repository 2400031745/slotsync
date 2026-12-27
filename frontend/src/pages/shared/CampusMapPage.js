import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, Calendar, MapPin, Users } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { AmbientCanvas, GlassPublicHeader } from '../../components/common/GlassShell';
import { PageSceneGraphic } from '../../components/common/PageSceneGraphics';

// Stylized architectural coordinates covering KL University Green Fields, Vaddeswaram campus layout
const CAMPUS_BLOCKS = [
  { building: 'C-Block', short: 'C-BLOCK', subtitle: 'CSE · CODE · Rose · C-400', x: 32, y: 55, w: 132, h: 78 },
  { building: 'R&D Block', short: 'R&D BLOCK', subtitle: 'Conv. 2,000 · CIF · 5G · VLSI', x: 182, y: 40, w: 148, h: 86 },
  { building: 'FED Block', short: 'FED BLOCK', subtitle: '550 Hall · Physics · IT Lab', x: 348, y: 42, w: 132, h: 78 },
  { building: 'M-Block', short: 'M-BLOCK', subtitle: 'Mech · Fab · Robotics', x: 498, y: 42, w: 118, h: 78 },
  { building: 'E-Block (EEE)', short: 'E-BLOCK', subtitle: 'EEE Power & Smart Grid', x: 632, y: 42, w: 100, h: 78 },
  { building: 'KLBS Block', short: 'KLBS', subtitle: 'Business Amphitheater', x: 32, y: 162, w: 116, h: 76 },
  { building: 'Central Block', short: 'CENTRAL', subtitle: '1,500 Aud · Peacock · Media', x: 166, y: 158, w: 148, h: 82 },
  { building: 'Central Library', short: 'LIBRARY', subtitle: 'Digital Hall · KOHA Pods', x: 332, y: 158, w: 136, h: 80 },
  { building: 'Civil Block', short: 'CIVIL', subtitle: 'Structural & Geotech Lab', x: 486, y: 158, w: 116, h: 76 },
  { building: 'BT & Life Sciences', short: 'BIOTECH', subtitle: 'Genetic & Bioprocess Lab', x: 618, y: 158, w: 114, h: 76 },
  { building: 'Law & Arch Wing', short: 'LAW / ARCH', subtitle: 'Moot Court · Design Studio', x: 32, y: 274, w: 142, h: 76 },
  { building: 'Pharmacy Wing', short: 'PHARMACY', subtitle: 'PCI Formulation & Labs', x: 192, y: 274, w: 128, h: 76 },
  { building: 'SAC Complex', short: 'SAC HUB', subtitle: 'eSports · Dance · 24+ Clubs', x: 338, y: 274, w: 136, h: 76 },
  { building: 'OAT Grounds', short: 'OAT (4,500)', subtitle: 'Open Air Theatre · Fests', x: 492, y: 272, w: 126, h: 78 },
  { building: 'Indoor Stadium', short: 'STADIUM', subtitle: 'Badminton · TT · Cybex Gym', x: 634, y: 272, w: 98, h: 78 },
  { building: 'Sports Grounds', short: 'GROUNDS', subtitle: 'Cricket · Football · Basketball', x: 240, y: 368, w: 280, h: 58 },
];

export function CampusMapPage({ standalone = false }) {
  const { user, isAuthenticated } = useAuth();
  const [nodes, setNodes] = useState([]);
  const [selectedName, setSelectedName] = useState('C-Block');

  useEffect(() => {
    slotSyncApi.getCampusMapSummary()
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
  const exploreBase = isAuthenticated && user?.role !== 'ADMIN' && user?.role !== 'DEV'
    ? `/${user.role.toLowerCase()}/resources`
    : '/explore';

  const content = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="ss-glass-pill inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-extrabold text-cobalt">
            <MapPin className="h-3.5 w-3.5 text-radium-deep" />
            Green Fields, Vaddeswaram · Guntur District, AP – 522302
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-cobalt-ink sm:text-3xl">
            Interactive KL University Campus Map
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Explore building availability, campus spaces, and upcoming events.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600 dark:text-blue-100">
          <PageSceneGraphic scene="campus-map" className="hidden h-[72px] w-[134px] md:block" />
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-radium shadow-[0_0_8px_#24F08E]" /> Open Capacity</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-cobalt" /> Active Bookings</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive SVG Map */}
        <div className="ss-glass-strong overflow-hidden rounded-[30px] p-4 sm:p-6 lg:col-span-8">
          <svg viewBox="0 0 760 470" className="h-auto w-full select-none">
            <defs>
              <linearGradient id="klRoad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="rgba(0,71,171,0.14)" />
                <stop offset="100%" stopColor="rgba(36,240,142,0.18)" />
              </linearGradient>
              <filter id="radiumGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            {/* Campus Lush Grid Background */}
            <rect x="10" y="10" width="740" height="450" rx="28" fill="rgba(238,244,255,0.68)" stroke="rgba(0,71,171,0.14)" strokeWidth="1.5" />

            {/* Stylized Green Fields Campus Roads / Walkways */}
            <path d="M 28 140 L 732 140" stroke="url(#klRoad)" strokeWidth="10" strokeLinecap="round" />
            <path d="M 28 256 L 732 256" stroke="url(#klRoad)" strokeWidth="10" strokeLinecap="round" />
            <path d="M 28 358 L 732 358" stroke="url(#klRoad)" strokeWidth="8" strokeLinecap="round" />
            <path d="M 164 30 L 164 430" stroke="url(#klRoad)" strokeWidth="10" strokeLinecap="round" />
            <path d="M 326 30 L 326 430" stroke="url(#klRoad)" strokeWidth="10" strokeLinecap="round" />
            <path d="M 484 30 L 484 430" stroke="url(#klRoad)" strokeWidth="8" strokeLinecap="round" />

            {/* Clickable Building Blocks */}
            {CAMPUS_BLOCKS.map((blk) => {
              const info = nodeByName[blk.building];
              const isSelected = blk.building === selectedName;
              const isBusy = (info?.currentlyOccupied || 0) > 0;
              return (
                <g
                  key={blk.building}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedName(blk.building)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedName(blk.building);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={blk.x}
                    y={blk.y}
                    width={blk.w}
                    height={blk.h}
                    rx="18"
                    fill={isSelected ? '#0047AB' : 'rgba(255,255,255,0.92)'}
                    stroke={isSelected ? '#24F08E' : 'rgba(0,71,171,0.22)'}
                    strokeWidth={isSelected ? 3 : 1.5}
                    filter={isSelected ? 'url(#radiumGlow)' : undefined}
                  />
                  <circle
                    cx={blk.x + blk.w - 16}
                    cy={blk.y + 16}
                    r="5.5"
                    fill={isBusy ? '#1462E8' : '#24F08E'}
                  />
                  <text
                    x={blk.x + 12}
                    y={blk.y + 30}
                    fill={isSelected ? '#FFFFFF' : '#08172E'}
                    fontSize="11.5"
                    fontWeight="800"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {blk.short}
                  </text>
                  <text
                    x={blk.x + 12}
                    y={blk.y + 46}
                    fill={isSelected ? '#DCEBFF' : '#64748B'}
                    fontSize="8.8"
                    fontWeight="600"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {info ? `${info.activeResources} spaces · ${info.totalCapacity} cap` : blk.subtitle}
                  </text>
                  {info && info.upcomingEvents > 0 && (
                    <text
                      x={blk.x + 14}
                      y={blk.y + 70}
                      fill={isSelected ? '#24F08E' : '#0047AB'}
                      fontSize="9.5"
                      fontWeight="700"
                    >
                      {info.upcomingEvents} live event(s)
                    </text>
                  )}
                </g>
              );
            })}

            <text x="28" y="446" fill="#0047AB" fontSize="10" fontWeight="800" opacity="0.55" fontFamily="JetBrains Mono, monospace">
              KLEF · GREEN FIELDS · VADDESWARAM (16.4419° N, 80.6226° E)
            </text>
          </svg>
        </div>

        {/* Live Selected Block Inspector Card */}
        <motion.div
          key={selectedName}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="ss-cobalt-glass flex flex-col justify-between rounded-[30px] p-6 text-white lg:col-span-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 rounded-full border border-radium/50 bg-radium/15 px-3 py-1 text-[11px] font-bold text-radium">
                <Building2 className="h-3.5 w-3.5" /> Selected Block
              </span>
              <span className="ss-radium-dot h-2.5 w-2.5 rounded-full" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold">{selectedBlock.building}</h2>
              <p className="mt-1 text-xs text-white/75">{selectedBlock.subtitle}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">Bookable Spaces</p>
                <p className="mt-1 text-2xl font-extrabold">{selectedData?.activeResources ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">Total Capacity</p>
                <p className="mt-1 text-2xl font-extrabold text-radium">{selectedData?.totalCapacity ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">In Session Now</p>
                <p className="mt-1 flex items-center gap-1.5 text-lg font-extrabold"><Users className="h-4 w-4 text-radium" /> {selectedData?.currentlyOccupied ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">Campus Events</p>
                <p className="mt-1 flex items-center gap-1.5 text-lg font-extrabold"><Calendar className="h-4 w-4 text-radium" /> {selectedData?.upcomingEvents ?? 0}</p>
              </div>
            </div>

            {selectedData?.topResourceNames?.length > 0 && (
              <div className="pt-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-radium">Featured Venues</p>
                <ul className="mt-2 space-y-1.5 text-xs text-white/90">
                  {selectedData.topResourceNames.map((n) => (
                    <li key={n} className="rounded-xl bg-white/10 px-3 py-2 font-semibold">{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <Link to={exploreBase} className="ss-btn-radium mt-6 w-full">
            Explore & Reserve Venues
            <ArrowRight className="h-4 w-4" />
          </Link>
        </motion.div>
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
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{content}</main>
    </AmbientCanvas>
  );
}

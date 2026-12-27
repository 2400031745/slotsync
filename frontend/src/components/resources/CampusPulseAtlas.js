import React, { useId, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass, LayoutGrid, Rows3, Search, Sparkles, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { VenueBlueprintGraphic, getCategoryMeta } from './VenueVectorGraphics';

const VIEW_MODES = [
  { id: 'spotlight', label: 'Spotlight', icon: Sparkles },
  { id: 'gallery', label: 'Gallery', icon: LayoutGrid },
  { id: 'blueprint', label: 'Blueprint', icon: Rows3 },
];

/**
 * Interactive KL University Radial Venue Constellation + Integrated Search & View Switcher.
 * Zero clutter, dual-theme tuned (Snow Cobalt vellum in Light / Obsidian Neon in Dark).
 */
export function CampusPulseAtlas({
  categories = [],
  categoryCounts = {},
  totalVenues = 0,
  totalBuildings = 0,
  totalCapacity = 0,
  filteredCount = 0,
  selectedCategoryId = '',
  onSelectCategory,
  searchValue = '',
  onSearchChange,
  viewMode = 'spotlight',
  onViewModeChange,
}) {
  const { isDark } = useTheme();
  const uid = useId().replace(/:/g, '');
  const [hoveredId, setHoveredId] = useState(null);

  const selectedCategory = useMemo(
    () => categories.find((c) => String(c.id) === String(selectedCategoryId)) || null,
    [categories, selectedCategoryId]
  );

  const activeNodeCategory = useMemo(() => {
    if (hoveredId) {
      return categories.find((c) => String(c.id) === String(hoveredId)) || selectedCategory;
    }
    return selectedCategory;
  }, [categories, hoveredId, selectedCategory]);

  // Distribute categories evenly around the concentric capacity rings (74, 112, 146 px)
  const nodes = useMemo(() => {
    const count = categories.length || 1;
    return categories.map((cat, idx) => {
      const meta = getCategoryMeta(cat.slug);
      // Slight deterministic radial offset by scale band (inner=88, mid=116, outer=144)
      const ringRadius = meta.ring === 0 ? 92 : meta.ring === 2 ? 146 : 120;
      const angleDeg = (idx / count) * 360 - 90;
      const angleRad = (angleDeg * Math.PI) / 180;
      const cx = 180 + Math.cos(angleRad) * ringRadius;
      const cy = 180 + Math.sin(angleRad) * ringRadius;
      return {
        category: cat,
        meta,
        cx,
        cy,
        ringRadius,
        venueCount: categoryCounts[cat.id] || 0,
        isSelected: String(selectedCategoryId) === String(cat.id),
      };
    });
  }, [categories, categoryCounts, selectedCategoryId]);

  const strokeRing = isDark ? 'rgba(99, 164, 255, 0.22)' : 'rgba(0, 71, 171, 0.14)';
  const coreBg = isDark ? 'rgba(8, 20, 44, 0.90)' : 'rgba(255, 255, 255, 0.92)';
  const coreStroke = isDark ? 'rgba(36, 240, 142, 0.45)' : 'rgba(0, 71, 171, 0.24)';

  return (
    <section className="ss-atlas-shell relative overflow-hidden rounded-[32px] p-5 sm:p-7 lg:p-8">
      {/* Subtle ambient architectural grid & glow */}
      <div className="ss-blueprint-paper pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-35 blur-3xl dark:opacity-25"
        style={{
          background: isDark
            ? 'radial-gradient(circle, #24F08E 0%, transparent 65%)'
            : 'radial-gradient(circle, #1462E8 0%, transparent 65%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 left-1/4 h-72 w-72 rounded-full opacity-25 blur-3xl"
        style={{
          background: isDark
            ? 'radial-gradient(circle, #1462E8 0%, transparent 65%)'
            : 'radial-gradient(circle, #24F08E 0%, transparent 65%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
        {/* LEFT COLUMN — Clean editorial typography, live metrics, floating search, view mode */}
        <div className="space-y-5 lg:col-span-6 xl:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-cobalt/15 bg-white/75 px-3.5 py-1.5 text-[11px] font-bold tracking-wide text-cobalt-deep backdrop-blur-md dark:border-blue-400/25 dark:bg-[#0D1E3E]/80 dark:text-blue-200">
            <span className="ss-radium-dot h-2 w-2 rounded-full" />
            KL University · Green Fields Campus
          </div>

          <div>
            <h1 className="text-3xl font-extrabold leading-[1.08] tracking-tight text-cobalt-ink dark:text-white sm:text-4xl lg:text-[2.75rem]">
              Explore{' '}
              <span className="bg-gradient-to-r from-cobalt via-cobalt-bright to-radium-deep bg-clip-text text-transparent dark:from-blue-300 dark:via-cyan-300 dark:to-radium">
                Living Spaces
              </span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[15px]">
              Select any orbit on the campus atlas to focus on a venue type, or search across labs, halls, courts, studios, and equipment pools.
            </p>
          </div>

          {/* Crisp Live Metrics Strip (3 minimal numbers, zero clutter) */}
          <div className="flex flex-wrap items-center gap-6 pt-1">
            <div>
              <p className="text-2xl font-extrabold leading-none tracking-tight text-cobalt-ink dark:text-white">
                {filteredCount}
                {filteredCount !== totalVenues && (
                  <span className="ml-1 text-sm font-semibold text-slate-400">/ {totalVenues}</span>
                )}
              </p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.09em] text-slate-500 dark:text-blue-200/70">
                Spaces
              </p>
            </div>
            <div className="h-8 w-px bg-cobalt/15 dark:bg-blue-400/20" />
            <div>
              <p className="text-2xl font-extrabold leading-none tracking-tight text-cobalt-ink dark:text-white">
                {totalBuildings}
              </p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.09em] text-slate-500 dark:text-blue-200/70">
                Blocks
              </p>
            </div>
            <div className="h-8 w-px bg-cobalt/15 dark:bg-blue-400/20" />
            <div>
              <p className="text-2xl font-extrabold leading-none tracking-tight text-cobalt-ink dark:text-white">
                {totalCapacity > 0 ? totalCapacity.toLocaleString() : '—'}
              </p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.09em] text-slate-500 dark:text-blue-200/70">
                Total Capacity
              </p>
            </div>
          </div>

          {/* Integrated Search + View Mode Bar */}
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cobalt/70 dark:text-blue-300" />
              <input
                type="text"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search Peacock Hall, AI lab, stadium, C-Block..."
                aria-label="Search campus venues"
                className="ss-input h-12 rounded-2xl pl-11 pr-10 text-sm shadow-sm"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-cobalt-ink dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Animated Segmented View Mode Switcher */}
            <div
              className="inline-flex shrink-0 items-center rounded-2xl border border-cobalt/15 bg-white/75 p-1 backdrop-blur-md dark:border-blue-400/25 dark:bg-[#09152B]/85"
              role="tablist"
              aria-label="View layout"
            >
              {VIEW_MODES.map(({ id, label, icon: Icon }) => {
                const active = viewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onViewModeChange(id)}
                    className={`relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                      active
                        ? 'text-white dark:ss-on-radium'
                        : 'text-slate-600 hover:text-cobalt-ink dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="explorer-view-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-cobalt to-cobalt-bright shadow-md dark:from-radium dark:to-emerald-300"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile / Quick-tap Category Orbit Chips (mirrors constellation cleanly) */}
          <div className="ss-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => onSelectCategory('')}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                !selectedCategoryId
                  ? 'border-cobalt bg-cobalt text-white dark:border-radium dark:bg-radium dark:ss-on-radium'
                  : 'border-cobalt/15 bg-white/75 text-cobalt-deep dark:border-blue-400/25 dark:bg-[#0D1E3E]/80 dark:text-blue-200'
              }`}
            >
              All ({totalVenues})
            </button>
            {categories.map((cat) => {
              const active = String(selectedCategoryId) === String(cat.id);
              const meta = getCategoryMeta(cat.slug);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(active ? '' : String(cat.id))}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                    active
                      ? 'border-cobalt bg-cobalt text-white dark:border-radium dark:bg-radium dark:ss-on-radium'
                      : 'border-cobalt/15 bg-white/75 text-cobalt-deep hover:border-cobalt/40 dark:border-blue-400/25 dark:bg-[#0D1E3E]/80 dark:text-blue-200'
                  }`}
                >
                  {meta.shortLabel} ({categoryCounts[cat.id] || 0})
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN — The Signature Interactive Radial Venue Constellation */}
        <div className="relative flex flex-col items-center justify-center lg:col-span-6 xl:col-span-5">
          <div className="relative h-[300px] w-[300px] sm:h-[348px] sm:w-[348px]">
            {/* Rotating Radium Radar Sweep Disc */}
            <div
              className="ss-radar-sweep pointer-events-none absolute inset-[8%] rounded-full"
              style={{
                background: isDark
                  ? 'conic-gradient(from 0deg, transparent 0deg, rgba(36, 240, 142, 0.22) 38deg, transparent 74deg)'
                  : 'conic-gradient(from 0deg, transparent 0deg, rgba(0, 71, 171, 0.14) 38deg, transparent 74deg)',
              }}
              aria-hidden="true"
            />

            <svg viewBox="0 0 360 360" className="relative z-10 h-full w-full overflow-visible">
              <defs>
                <radialGradient id={`lens-${uid}`} cx="50%" cy="40%" r="60%">
                  <stop offset="0%" stopColor={isDark ? '#1D4ED8' : '#FFFFFF'} stopOpacity={isDark ? '0.26' : '0.95'} />
                  <stop offset="100%" stopColor={isDark ? '#071329' : '#EBF3FF'} stopOpacity={isDark ? '0.88' : '0.68'} />
                </radialGradient>
              </defs>

              {/* Soft frosted backing disk */}
              <circle cx="180" cy="180" r="158" fill={`url(#lens-${uid})`} stroke={strokeRing} strokeWidth="1" />

              {/* Three concentric capacity-scale orbital rings */}
              {[92, 120, 146].map((r, i) => (
                <circle
                  key={r}
                  cx="180"
                  cy="180"
                  r={r}
                  fill="none"
                  stroke={strokeRing}
                  strokeWidth={i === 1 ? '1.15' : '0.9'}
                  strokeDasharray={i === 2 ? '3 6' : i === 0 ? '4 4' : undefined}
                />
              ))}

              {/* Subtle cross-hair compass ticks */}
              <line x1="180" y1="16" x2="180" y2="30" stroke={strokeRing} strokeWidth="1.2" />
              <line x1="180" y1="330" x2="180" y2="344" stroke={strokeRing} strokeWidth="1.2" />
              <line x1="16" y1="180" x2="30" y2="180" stroke={strokeRing} strokeWidth="1.2" />
              <line x1="330" y1="180" x2="344" y2="180" stroke={strokeRing} strokeWidth="1.2" />

              {/* Connection vectors from core to each category orbit node */}
              {nodes.map(({ category, cx, cy, isSelected }) => {
                const isActive = isSelected || String(hoveredId) === String(category.id);
                return (
                  <line
                    key={`line-${category.id}`}
                    x1="180"
                    y1="180"
                    x2={cx}
                    y2={cy}
                    stroke={
                      isActive
                        ? isDark
                          ? '#24F08E'
                          : '#0047AB'
                        : isDark
                        ? 'rgba(99, 164, 255, 0.22)'
                        : 'rgba(0, 71, 171, 0.14)'
                    }
                    strokeWidth={isActive ? '1.8' : '0.9'}
                    strokeDasharray={isActive ? '4 3' : undefined}
                    className={isActive ? 'ss-dash-flow' : ''}
                  />
                );
              })}

              {/* Interactive Orbital Category Nodes */}
              {nodes.map(({ category, meta, cx, cy, venueCount, isSelected }) => {
                const isHovered = String(hoveredId) === String(category.id);
                const active = isSelected || isHovered;
                return (
                  <g
                    key={category.id}
                    transform={`translate(${cx}, ${cy})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${category.name} (${venueCount} ${venueCount === 1 ? 'space' : 'spaces'})`}
                    aria-pressed={isSelected}
                    onMouseEnter={() => setHoveredId(category.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(category.id)}
                    onBlur={() => setHoveredId(null)}
                    onClick={() => onSelectCategory(isSelected ? '' : String(category.id))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectCategory(isSelected ? '' : String(category.id));
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {active && (
                      <circle
                        r="21"
                        fill={isDark ? 'rgba(36, 240, 142, 0.20)' : 'rgba(0, 71, 171, 0.14)'}
                        className="ss-pulse-soft"
                      />
                    )}
                    <circle
                      r={active ? '16' : '13.5'}
                      fill={
                        isSelected
                          ? isDark
                            ? '#24F08E'
                            : '#0047AB'
                          : isDark
                          ? '#0E2044'
                          : '#FFFFFF'
                      }
                      stroke={
                        isSelected
                          ? isDark
                            ? '#B9FFE0'
                            : '#24F08E'
                          : isHovered
                          ? isDark
                            ? '#24F08E'
                            : '#0047AB'
                          : isDark
                          ? 'rgba(99, 164, 255, 0.48)'
                          : 'rgba(0, 71, 171, 0.30)'
                      }
                      strokeWidth={active ? '2' : '1.25'}
                      style={{ transition: 'all 220ms ease' }}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={active ? '9' : '8'}
                      fontWeight="800"
                      letterSpacing="0.03em"
                      fill={
                        isSelected
                          ? isDark
                            ? '#002D72'
                            : '#FFFFFF'
                          : isDark
                          ? '#DCEBFF'
                          : '#002D72'
                      }
                    >
                      {meta.gridCode}
                    </text>
                  </g>
                );
              })}

              {/* Center Optical Core Ring */}
              <circle
                cx="180"
                cy="180"
                r="59"
                fill={coreBg}
                stroke={coreStroke}
                strokeWidth="1.5"
                className="cursor-pointer transition-all"
                onClick={() => onSelectCategory('')}
              />
            </svg>

            {/* Animated HTML Optical Core Readout centered precisely inside the 59px ring */}
            <button
              type="button"
              onClick={() => onSelectCategory('')}
              title={activeNodeCategory ? 'Click center to show all spaces' : 'All KL University spaces'}
              className="pointer-events-auto absolute left-1/2 top-1/2 z-20 flex h-[100px] w-[100px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full text-center transition-transform hover:scale-[1.03] focus:outline-none sm:h-[112px] sm:w-[112px]"
            >
              <AnimatePresence mode="wait">
                {activeNodeCategory ? (
                  <motion.div
                    key={activeNodeCategory.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col items-center px-2"
                  >
                    <VenueBlueprintGraphic
                      slug={activeNodeCategory.slug}
                      variant="badge"
                      className="h-11 w-[74px]"
                    />
                    <span className="mt-0.5 max-w-[92px] truncate text-[10px] font-extrabold leading-tight text-cobalt-ink dark:text-white">
                      {getCategoryMeta(activeNodeCategory.slug).shortLabel}
                    </span>
                    <span className="text-[9px] font-bold text-cobalt dark:text-radium">
                      {categoryCounts[activeNodeCategory.id] || 0}{' '}
                      {(categoryCounts[activeNodeCategory.id] || 0) === 1 ? 'space' : 'spaces'}
                    </span>
                  </motion.div>
                ) : (
                  <motion.div
                    key="all-core"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col items-center"
                  >
                    <Compass className="h-5 w-5 text-cobalt dark:text-radium" />
                    <span className="mt-1 text-xl font-extrabold leading-none tracking-tight text-cobalt-ink dark:text-white">
                      {totalVenues}
                    </span>
                    <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-blue-200/75">
                      All Venues
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </button>
          </div>

          {/* Crisp single-line scale legend directly beneath compass */}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-[10px] font-bold text-slate-500 dark:text-blue-200/75">
            {activeNodeCategory ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-cobalt-deep shadow-sm dark:bg-[#0D1E3E]/90 dark:text-radium">
                <span className="h-1.5 w-1.5 rounded-full bg-radium" />
                {activeNodeCategory.name}
                {selectedCategory && (
                  <button
                    type="button"
                    onClick={() => onSelectCategory('')}
                    className="ml-1 rounded-full p-0.5 hover:bg-cobalt/10 dark:hover:bg-white/10"
                    aria-label="Show all categories"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            ) : (
              <>
                <span>Inner: Intimate</span>
                <span className="h-1 w-1 rounded-full bg-cobalt/40 dark:bg-radium/50" />
                <span>Mid: Labs &amp; Pods</span>
                <span className="h-1 w-1 rounded-full bg-cobalt/40 dark:bg-radium/50" />
                <span>Outer: Halls &amp; Arenas</span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

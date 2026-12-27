import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Check, Clock, Columns3, Sparkles } from 'lucide-react';
import { resolveAssetUrl } from '../../services/api';
import { CapacityArcGauge, VenueBlueprintGraphic, getCategoryMeta } from './VenueVectorGraphics';

function useTiltAllowed() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setAllowed(fine.matches && !reduce.matches);
    update();
    fine.addEventListener?.('change', update);
    reduce.addEventListener?.('change', update);
    return () => {
      fine.removeEventListener?.('change', update);
      reduce.removeEventListener?.('change', update);
    };
  }, []);
  return allowed;
}

/**
 * Interactive 3D Liquid-Glass Venue Card with signature Photo -> Kinetic Blueprint morph on hover.
 */
export function InteractiveVenueCard({
  resource,
  detailPrefix = '/resources',
  compareSelected = false,
  onToggleCompare,
}) {
  const cardRef = useRef(null);
  const tiltAllowed = useTiltAllowed();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const meta = getCategoryMeta(resource.categorySlug);

  const handleMouseMove = useCallback(
    (e) => {
      if (!tiltAllowed || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      setTilt({
        rx: (0.5 - py) * 7.5,
        ry: (px - 0.5) * 7.5,
        gx: px * 100,
        gy: py * 100,
        active: true,
      });
    },
    [tiltAllowed]
  );

  const handleMouseLeave = useCallback(() => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  }, []);

  const transformStyle = tiltAllowed
    ? {
        transform: tilt.active
          ? `perspective(960px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-4px)`
          : 'perspective(960px) rotateX(0deg) rotateY(0deg) translateY(0px)',
        transition: tilt.active ? 'transform 110ms ease-out' : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
      }
    : undefined;

  const isShared = resource.bookingMode === 'SHARED_CAPACITY';

  return (
    <article
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={transformStyle}
      className={`ss-venue-card group relative flex h-full flex-col overflow-hidden rounded-[26px] ${
        compareSelected ? 'ring-2 ring-radium shadow-radium-glow' : ''
      }`}
    >
      {/* Dynamic cursor-tracked specular glass reflection */}
      {tiltAllowed && (
        <div
          className="pointer-events-none absolute inset-0 z-20 rounded-[26px] transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 1 : 0,
            background: `radial-gradient(300px circle at ${tilt.gx}% ${tilt.gy}%, rgba(36, 240, 142, 0.14), rgba(255,255,255,0.10) 35%, transparent 72%)`,
          }}
          aria-hidden="true"
        />
      )}

      {/* PHOTO × KINETIC BLUEPRINT MORPH VIEWPORT */}
      <div className="relative h-52 overflow-hidden bg-slate-900">
        <img
          src={resolveAssetUrl(resource.imageUrl)}
          alt={resource.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        />

        {/* Always-present crisp edge vignette */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040D20]/85 via-[#040D20]/15 to-[#040D20]/25"
          aria-hidden="true"
        />

        {/* Signature Hover Morph: Illuminated Architectural Blueprint Overlay */}
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#041028]/65 opacity-0 backdrop-blur-[2px] transition-all duration-500 group-hover:opacity-100"
          aria-hidden="true"
        >
          <VenueBlueprintGraphic
            slug={resource.categorySlug}
            variant="overlay"
            showFrame
            className="h-[88%] w-[88%] translate-y-2 scale-95 transition-transform duration-500 group-hover:translate-y-0 group-hover:scale-100"
          />
        </div>

        {/* Top row: Category short badge & subtle compare toggle */}
        <div className="absolute left-3.5 right-3.5 top-3.5 z-10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#05122C]/65 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-radium" />
            {meta.shortLabel}
          </span>

          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(resource)}
              aria-pressed={compareSelected}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-extrabold backdrop-blur-md transition-all ${
                compareSelected
                  ? 'border-radium bg-radium ss-on-radium shadow-sm'
                  : 'border-white/30 bg-[#05122C]/60 text-white hover:border-radium hover:bg-radium hover:ss-on-radium'
              }`}
            >
              {compareSelected ? <Check className="h-3 w-3" /> : <Columns3 className="h-3 w-3" />}
              {compareSelected ? 'Selected' : 'Compare'}
            </button>
          )}
        </div>

        {/* Bottom image overlay: Building + Floor + Venue Code */}
        <div className="absolute bottom-3 left-3.5 right-3.5 z-10 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1 truncate text-[11px] font-semibold text-white/90">
              <Building2 className="h-3 w-3 shrink-0 text-radium" />
              <span className="truncate">
                {resource.building}
                {resource.floor ? ` · ${resource.floor}` : ''}
              </span>
            </p>
          </div>
          <span className="shrink-0 font-mono text-[10px] font-bold text-radium/95">
            {resource.code}
          </span>
        </div>
      </div>

      {/* CLEAN BREATHABLE BODY */}
      <div className="relative z-10 flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 text-[16px] font-extrabold leading-snug tracking-tight text-cobalt-ink transition-colors group-hover:text-cobalt dark:text-white dark:group-hover:text-radium">
            {resource.name}
          </h3>
          <CapacityArcGauge capacity={resource.capacity} bookingMode={resource.bookingMode} size={42} />
        </div>

        <p className="mt-2 line-clamp-2 flex-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
          {resource.description}
        </p>

        {/* Minimal Footer Row */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-cobalt/10 pt-3.5 dark:border-blue-400/15">
          <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-blue-200/75">
            <span>{isShared ? 'Seat Pool' : 'Full Space'}</span>
            <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-blue-400/40" />
            <span className={resource.requiresApproval ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600 dark:text-radium'}>
              {resource.requiresApproval ? 'Approval' : 'Instant'}
            </span>
          </div>

          <Link
            to={`${detailPrefix}/${resource.id}`}
            className="inline-flex items-center gap-1 rounded-xl bg-cobalt/10 px-3 py-1.5 text-xs font-extrabold text-cobalt transition-all group-hover:bg-cobalt group-hover:text-white dark:bg-blue-500/20 dark:text-blue-200 dark:group-hover:bg-radium dark:group-hover:ss-on-radium"
          >
            Explore
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/**
 * Editorial Split Spotlight Card (spans top of Spotlight view on page 0).
 * Pairs crisp venue photography on the left with a live drafted blueprint studio on the right.
 */
export function SpotlightVenueCard({
  resource,
  detailPrefix = '/resources',
  compareSelected = false,
  onToggleCompare,
}) {
  const meta = getCategoryMeta(resource.categorySlug);
  const facilities = (resource.facilities || []).slice(0, 3);
  const isShared = resource.bookingMode === 'SHARED_CAPACITY';

  return (
    <article
      className={`ss-venue-card group relative grid overflow-hidden rounded-[30px] lg:grid-cols-12 ${
        compareSelected ? 'ring-2 ring-radium shadow-radium-glow' : ''
      }`}
    >
      {/* Left 7 cols — High-impact venue photograph */}
      <div className="relative min-h-[260px] overflow-hidden bg-slate-900 lg:col-span-7 lg:min-h-[340px]">
        <img
          src={resolveAssetUrl(resource.imageUrl)}
          alt={resource.name}
          className="h-full w-full object-cover transition-transform duration-1000 ease-out group-hover:scale-105"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040D20]/80 via-transparent to-[#040D20]/25 lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#040D20]/35"
          aria-hidden="true"
        />
        <div className="absolute left-5 top-5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-radium/50 bg-[#05122C]/75 px-3 py-1 text-[11px] font-extrabold text-radium backdrop-blur-md">
            <Sparkles className="h-3 w-3" />
            Featured Space
          </span>
          <span className="rounded-full border border-white/25 bg-[#05122C]/65 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md">
            {resource.categoryName}
          </span>
        </div>

        <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90">
              <Building2 className="h-3.5 w-3.5 text-radium" />
              {resource.building}
              {resource.floor ? ` · ${resource.floor}` : ''}
              {resource.roomNumber ? ` · ${resource.roomNumber}` : ''}
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-radium">{resource.code}</span>
        </div>
      </div>

      {/* Right 5 cols — Live Architectural Blueprint Studio */}
      <div className="ss-blueprint-paper relative flex flex-col justify-between overflow-hidden p-6 sm:p-8 lg:col-span-5">
        {/* Watermark Kinetic Blueprint */}
        <div className="pointer-events-none absolute -right-4 -top-2 h-44 w-64 opacity-45 dark:opacity-55" aria-hidden="true">
          <VenueBlueprintGraphic slug={resource.categorySlug} variant="blueprint" showFrame className="h-full w-full" />
        </div>

        <div className="relative z-10 space-y-4">
          <div className="flex items-start justify-between gap-4 pt-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-cobalt dark:text-radium">
                {meta.tagline}
              </p>
              <h2 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight text-cobalt-ink dark:text-white sm:text-[1.7rem]">
                {resource.name}
              </h2>
            </div>
            <CapacityArcGauge capacity={resource.capacity} bookingMode={resource.bookingMode} size={52} />
          </div>

          <p className="line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {resource.description}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 rounded-full border border-cobalt/15 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-cobalt-deep dark:border-blue-400/25 dark:bg-[#0B1A38]/80 dark:text-blue-200">
              <Clock className="h-3 w-3 text-cobalt dark:text-radium" />
              {resource.minBookingMinutes}–{resource.maxBookingMinutes}m slots
            </span>
            <span className="rounded-full border border-cobalt/15 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-cobalt-deep dark:border-blue-400/25 dark:bg-[#0B1A38]/80 dark:text-blue-200">
              {isShared ? 'Seat-based' : 'Exclusive'}
            </span>
            {facilities.map((item) => (
              <span
                key={item}
                className="rounded-full border border-cobalt/10 bg-cobalt/5 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:border-blue-400/15 dark:bg-blue-500/10 dark:text-slate-300"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="relative z-10 mt-6 flex flex-wrap items-center gap-3 border-t border-cobalt/10 pt-5 dark:border-blue-400/15">
          <Link to={`${detailPrefix}/${resource.id}`} className="ss-btn-primary px-5 py-2.5 text-sm">
            Explore &amp; Book
            <ArrowRight className="h-4 w-4" />
          </Link>
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(resource)}
              aria-pressed={compareSelected}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-4 py-2.5 text-xs font-bold transition-all ${
                compareSelected
                  ? 'border-radium bg-radium ss-on-radium'
                  : 'border-cobalt/20 bg-white/80 text-cobalt-deep hover:border-cobalt dark:border-blue-400/30 dark:bg-[#0D1E3E]/85 dark:text-blue-100 dark:hover:border-radium'
              }`}
            >
              {compareSelected ? <Check className="h-3.5 w-3.5" /> : <Columns3 className="h-3.5 w-3.5" />}
              {compareSelected ? 'In Compare' : 'Compare'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Architectural Portfolio Strip Card (for Blueprint view mode).
 * Places each venue's real photo side-by-side with its dedicated animated drafting diagram.
 */
export function BlueprintStripCard({
  resource,
  detailPrefix = '/resources',
  compareSelected = false,
  onToggleCompare,
}) {
  const isShared = resource.bookingMode === 'SHARED_CAPACITY';
  const facilities = (resource.facilities || []).slice(0, 2);

  return (
    <article
      className={`ss-venue-card group flex flex-col gap-4 overflow-hidden rounded-[24px] p-3.5 sm:flex-row sm:items-center sm:p-4 ${
        compareSelected ? 'ring-2 ring-radium shadow-radium-glow' : ''
      }`}
    >
      {/* Left media pair: Photo + Kinetic Blueprint Cell */}
      <div className="flex shrink-0 items-center gap-2.5">
        <div className="relative h-20 w-28 overflow-hidden rounded-2xl bg-slate-900 sm:h-24 sm:w-32">
          <img
            src={resolveAssetUrl(resource.imageUrl)}
            alt={resource.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        </div>
        <div className="ss-blueprint-paper flex h-20 w-28 items-center justify-center rounded-2xl border border-cobalt/15 p-1.5 dark:border-blue-400/20 sm:h-24 sm:w-32">
          <VenueBlueprintGraphic
            slug={resource.categorySlug}
            variant="blueprint"
            showFrame
            className="h-full w-full"
          />
        </div>
      </div>

      {/* Middle info column */}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] font-bold text-cobalt dark:text-radium">{resource.code}</span>
          <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-blue-400/40" />
          <span className="text-[11px] font-bold text-slate-500 dark:text-blue-200/80">
            {resource.building}
            {resource.floor ? ` · ${resource.floor}` : ''}
          </span>
        </div>

        <h3 className="truncate text-base font-extrabold text-cobalt-ink transition-colors group-hover:text-cobalt dark:text-white dark:group-hover:text-radium">
          {resource.name}
        </h3>

        <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-300">{resource.description}</p>

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="rounded-full bg-cobalt/10 px-2 py-0.5 text-[10px] font-bold text-cobalt dark:bg-blue-500/20 dark:text-blue-200">
            {resource.categoryName}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
            {isShared ? 'Seat Pool' : 'Full Space'}
          </span>
          {facilities.map((f) => (
            <span key={f} className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-white/5 dark:text-slate-300 md:inline">
              {f}
            </span>
          ))}
        </div>
      </div>

      {/* Right gauge + actions */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-cobalt/10 pt-3 dark:border-blue-400/15 sm:flex-col sm:items-end sm:justify-center sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
        <div className="flex items-center gap-2.5">
          <CapacityArcGauge capacity={resource.capacity} bookingMode={resource.bookingMode} size={44} />
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(resource)}
              aria-pressed={compareSelected}
              aria-label={`Compare ${resource.name}`}
              className={`rounded-xl border p-2 transition-all ${
                compareSelected
                  ? 'border-radium bg-radium ss-on-radium'
                  : 'border-cobalt/15 bg-white/75 text-cobalt-deep hover:border-cobalt dark:border-blue-400/25 dark:bg-[#0D1E3E]/85 dark:text-blue-200 dark:hover:border-radium'
              }`}
            >
              {compareSelected ? <Check className="h-3.5 w-3.5" /> : <Columns3 className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        <Link
          to={`${detailPrefix}/${resource.id}`}
          className="inline-flex items-center gap-1 rounded-xl bg-cobalt px-3.5 py-2 text-xs font-extrabold text-white transition-all hover:bg-cobalt-bright dark:bg-radium dark:ss-on-radium"
        >
          Explore
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

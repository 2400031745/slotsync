import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Columns3,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { resolveAssetUrl } from '../../services/api';
import { CampusPulseAtlas } from '../../components/resources/CampusPulseAtlas';
import {
  BlueprintStripCard,
  InteractiveVenueCard,
  SpotlightVenueCard,
} from '../../components/resources/InteractiveVenueCard';
import { CapacityArcGauge, getCategoryMeta } from '../../components/resources/VenueVectorGraphics';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { GlassPublicHeader, AmbientCanvas } from '../../components/common/GlassShell';
import { useAuth, getHomePathForRole } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const CAPACITY_PRESETS = [
  { value: '', label: 'Any size' },
  { value: '10', label: '10+' },
  { value: '30', label: '30+' },
  { value: '100', label: '100+' },
  { value: '500', label: '500+' },
];

export function ResourceExplorerPage({ standalone = false, detailPrefix = '/resources' }) {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();

  const [resources, setResources] = useState([]);
  const [catalogSummary, setCatalogSummary] = useState([]);
  const [categories, setCategories] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [viewMode, setViewMode] = useState('spotlight'); // 'spotlight' | 'gallery' | 'blueprint'
  const [compareItems, setCompareItems] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    building: '',
    minCapacity: '',
    status: 'ACTIVE',
    sortBy: 'name',
    sortDir: 'asc',
    page: 0,
  });

  // Load taxonomy + one lightweight catalog snapshot for live atlas orbital counts
  useEffect(() => {
    Promise.all([
      slotSyncApi.getCategories(),
      slotSyncApi.getBuildings(),
      slotSyncApi.getResources({ status: 'ACTIVE', page: 0, size: 100, sortBy: 'name', sortDir: 'asc' }),
    ])
      .then(([catRes, bldRes, allRes]) => {
        setCategories(catRes.data?.data || []);
        setBuildings(bldRes.data?.data || []);
        setCatalogSummary(allRes.data?.data?.content || []);
      })
      .catch(() => {});
  }, []);

  const loadResources = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        size: viewMode === 'spotlight' ? 10 : 9,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
      };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.building) params.building = filters.building;
      if (filters.minCapacity) params.minCapacity = Number(filters.minCapacity);
      if (filters.status) params.status = filters.status;

      const res = await slotSyncApi.getResources(params);
      const data = res.data?.data;
      setResources(data?.content || []);
      setMeta({
        page: data?.page || 0,
        totalPages: data?.totalPages || 0,
        totalElements: data?.totalElements || 0,
      });
    } catch {
      setResources([]);
    } finally {
      setLoading(false);
    }
  }, [filters, viewMode]);

  useEffect(() => {
    const t = setTimeout(loadResources, 160);
    return () => clearTimeout(t);
  }, [loadResources]);

  const { categoryCounts, buildingCounts, totalCapacity } = useMemo(() => {
    const cMap = {};
    const bMap = {};
    let capSum = 0;
    for (const item of catalogSummary) {
      if (item.categoryId != null) {
        cMap[item.categoryId] = (cMap[item.categoryId] || 0) + 1;
      }
      if (item.building) {
        bMap[item.building] = (bMap[item.building] || 0) + 1;
      }
      capSum += Number(item.capacity) || 0;
    }
    return { categoryCounts: cMap, buildingCounts: bMap, totalCapacity: capSum };
  }, [catalogSummary]);

  const toggleCompare = useCallback(
    (resource) => {
      setCompareItems((prev) => {
        const exists = prev.some((r) => r.id === resource.id);
        if (exists) return prev.filter((r) => r.id !== resource.id);
        if (prev.length >= 3) {
          toast.info('Compare supports up to 3 spaces side by side.');
          return prev;
        }
        return [...prev, resource];
      });
    },
    [toast]
  );

  const updateFilter = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 0 }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({
      search: '',
      categoryId: '',
      building: '',
      minCapacity: '',
      status: 'ACTIVE',
      sortBy: 'name',
      sortDir: 'asc',
      page: 0,
    });
  }, []);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => String(c.id) === String(filters.categoryId)) || null,
    [categories, filters.categoryId]
  );

  const hasActiveFilters = Boolean(
    filters.search.trim() || filters.categoryId || filters.building || filters.minCapacity
  );

  const totalVenuesDisplay = catalogSummary.length || meta.totalElements;
  const showSpotlightHero =
    viewMode === 'spotlight' && !loading && resources.length > 0;
  const spotlightResource = showSpotlightHero ? resources[0] : null;
  const remainingResources = showSpotlightHero ? resources.slice(1) : resources;

  const inner = (
    <div className="space-y-6 pb-16">
      {/* 1. Signature Interactive KL University Venue Constellation & Search Hero */}
      <CampusPulseAtlas
        categories={categories}
        categoryCounts={categoryCounts}
        totalVenues={totalVenuesDisplay}
        totalBuildings={buildings.length}
        totalCapacity={totalCapacity}
        filteredCount={meta.totalElements}
        selectedCategoryId={filters.categoryId}
        onSelectCategory={(val) => updateFilter('categoryId', val)}
        searchValue={filters.search}
        onSearchChange={(val) => updateFilter('search', val)}
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          setViewMode(mode);
          setFilters((prev) => ({ ...prev, page: 0 }));
        }}
      />

      {/* 2. Clean Spatial Filter Ribbon — Building Pills + Capacity Scale + Sort */}
      <div className="space-y-3">
        {/* Scrollable KL Block / Building Pills */}
        <div className="ss-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          <span className="mr-1 inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-slate-500 dark:text-blue-200/75">
            <Building2 className="h-3.5 w-3.5 text-cobalt dark:text-radium" />
            Blocks
          </span>
          <button
            type="button"
            onClick={() => updateFilter('building', '')}
            className={`ss-explorer-chip shrink-0 ${!filters.building ? 'ss-explorer-chip-active' : ''}`}
          >
            All Blocks
          </button>
          {buildings.map((bld) => {
            const active = filters.building === bld;
            const count = buildingCounts[bld];
            return (
              <button
                key={bld}
                type="button"
                onClick={() => updateFilter('building', active ? '' : bld)}
                className={`ss-explorer-chip shrink-0 ${active ? 'ss-explorer-chip-active' : ''}`}
              >
                <span>{bld}</span>
                {count != null && (
                  <span className={`text-[10px] ${active ? 'opacity-90' : 'text-slate-400 dark:text-blue-300/65'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Minimal Control Strip: Capacity quick chips + Active filters + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.09em] text-slate-500 dark:text-blue-200/75">
              Scale
            </span>
            {CAPACITY_PRESETS.map((preset) => {
              const active = String(filters.minCapacity) === preset.value;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateFilter('minCapacity', preset.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition-all ${
                    active
                      ? 'border-cobalt bg-cobalt text-white dark:border-radium dark:bg-radium dark:ss-on-radium'
                      : 'border-cobalt/15 bg-white/75 text-slate-600 hover:border-cobalt/40 hover:text-cobalt dark:border-blue-400/20 dark:bg-[#0D1E3E]/75 dark:text-blue-100 dark:hover:border-radium'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 dark:text-blue-300" />
            <select
              className="ss-input h-9 w-auto min-w-[164px] rounded-full py-1 pl-3.5 pr-8 text-xs font-bold"
              value={`${filters.sortBy}:${filters.sortDir}`}
              onChange={(e) => {
                const [sb, sd] = e.target.value.split(':');
                setFilters((p) => ({ ...p, sortBy: sb, sortDir: sd, page: 0 }));
              }}
              aria-label="Sort resources"
            >
              <option value="name:asc">Sort: Name A–Z</option>
              <option value="name:desc">Sort: Name Z–A</option>
              <option value="capacity:desc">Sort: Largest First</option>
              <option value="capacity:asc">Sort: Smallest First</option>
              <option value="building:asc">Sort: By Block</option>
            </select>
          </div>
        </div>

        {/* Dismissible Active Filter Badges (shown only when filtered) */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Active:</span>
            {activeCategoryObj && (
              <button
                type="button"
                onClick={() => updateFilter('categoryId', '')}
                className="inline-flex items-center gap-1.5 rounded-full border border-cobalt/20 bg-cobalt/10 px-3 py-1 font-bold text-cobalt dark:border-radium/35 dark:bg-radium/15 dark:text-radium"
              >
                {getCategoryMeta(activeCategoryObj.slug).shortLabel}: {activeCategoryObj.name}
                <X className="h-3 w-3" />
              </button>
            )}
            {filters.building && (
              <button
                type="button"
                onClick={() => updateFilter('building', '')}
                className="inline-flex items-center gap-1.5 rounded-full border border-cobalt/20 bg-cobalt/10 px-3 py-1 font-bold text-cobalt dark:border-blue-400/30 dark:bg-blue-500/20 dark:text-blue-200"
              >
                {filters.building}
                <X className="h-3 w-3" />
              </button>
            )}
            {filters.minCapacity && (
              <button
                type="button"
                onClick={() => updateFilter('minCapacity', '')}
                className="inline-flex items-center gap-1.5 rounded-full border border-cobalt/20 bg-cobalt/10 px-3 py-1 font-bold text-cobalt dark:border-blue-400/30 dark:bg-blue-500/20 dark:text-blue-200"
              >
                {filters.minCapacity}+ capacity
                <X className="h-3 w-3" />
              </button>
            )}
            {filters.search.trim() && (
              <button
                type="button"
                onClick={() => updateFilter('search', '')}
                className="inline-flex items-center gap-1.5 rounded-full border border-cobalt/20 bg-cobalt/10 px-3 py-1 font-bold text-cobalt dark:border-blue-400/30 dark:bg-blue-500/20 dark:text-blue-200"
              >
                &ldquo;{filters.search.trim()}&rdquo;
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. Dynamic Results Stage (Spotlight / Gallery / Blueprint) */}
      {loading ? (
        <div className="space-y-6">
          <div className="ss-glass flex justify-center rounded-[28px] py-8">
            <KLCoinLoader size="md" label="Loading KL campus spaces…" sublabel="Fetching photos, capacities, and availability" />
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <CardSkeleton key={i} rows={3} />
            ))}
          </div>
        </div>
      ) : resources.length === 0 ? (
        <EmptyState
          title="No matching campus spaces"
          description="Try selecting another orbit on the atlas or clearing your block and capacity filters."
          action={
            <button type="button" onClick={resetFilters} className="ss-btn-primary">
              Show All Spaces
            </button>
          }
        />
      ) : viewMode === 'blueprint' ? (
        <div className="space-y-3.5">
          {resources.map((r, idx) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: Math.min(idx * 0.035, 0.28) }}
            >
              <BlueprintStripCard
                resource={r}
                detailPrefix={detailPrefix}
                compareSelected={compareItems.some((c) => c.id === r.id)}
                onToggleCompare={toggleCompare}
              />
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {spotlightResource && (
            <motion.div
              key={`spot-${spotlightResource.id}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38 }}
            >
              <SpotlightVenueCard
                resource={spotlightResource}
                detailPrefix={detailPrefix}
                compareSelected={compareItems.some((c) => c.id === spotlightResource.id)}
                onToggleCompare={toggleCompare}
              />
            </motion.div>
          )}

          {remainingResources.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {remainingResources.map((r, idx) => (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(idx * 0.04, 0.32) }}
                >
                  <InteractiveVenueCard
                    resource={r}
                    detailPrefix={detailPrefix}
                    compareSelected={compareItems.some((c) => c.id === r.id)}
                    onToggleCompare={toggleCompare}
                  />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Subtle hover hint on desktop when browsing cards */}
      {!loading && resources.length > 0 && viewMode !== 'blueprint' && (
        <p className="text-center text-xs font-medium text-slate-400 dark:text-blue-200/55">
          Hover any venue card to reveal its live architectural blueprint.
        </p>
      )}

      {/* Floating Comparison Dock */}
      {compareItems.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className="ss-glass-strong fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl px-4 py-2.5"
        >
          <div className="hidden -space-x-2 sm:flex">
            {compareItems.map((item) => (
              <img
                key={item.id}
                src={resolveAssetUrl(item.imageUrl)}
                alt={item.name}
                className="h-8 w-8 rounded-full border-2 border-white object-cover dark:border-[#0B1730]"
              />
            ))}
          </div>
          <span className="text-xs font-extrabold text-cobalt-deep dark:text-white">
            {compareItems.length}/3 selected
          </span>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="ss-btn-primary px-3.5 py-1.5 text-xs"
          >
            <Columns3 className="h-3.5 w-3.5" /> Compare Now
          </button>
          <button
            type="button"
            onClick={() => setCompareItems([])}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Clear comparison"
          >
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}

      {/* Comparison Modal */}
      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare Campus Resources"
        subtitle="Side-by-side capacity, booking rules, block location, and facilities."
        maxWidth="max-w-4xl"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-blue-400/20">
                <th className="p-3 font-bold text-slate-500">Attribute</th>
                {compareItems.map((r) => (
                  <th key={r.id} className="p-3">
                    <img
                      src={resolveAssetUrl(r.imageUrl)}
                      alt={r.name}
                      className="mb-2 h-24 w-full rounded-xl object-cover"
                    />
                    <p className="text-sm font-extrabold text-cobalt-ink">{r.name}</p>
                    <p className="font-mono text-[10px] text-cobalt dark:text-radium">{r.code}</p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="p-3 font-bold text-slate-500">Building / Room</td>
                {compareItems.map((r) => (
                  <td key={r.id} className="p-3">
                    {r.building}
                    {r.floor ? ` · ${r.floor}` : ''}
                    {r.roomNumber ? ` · ${r.roomNumber}` : ''}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Capacity</td>
                {compareItems.map((r) => (
                  <td key={r.id} className="p-3">
                    <div className="inline-flex items-center gap-2">
                      <CapacityArcGauge capacity={r.capacity} bookingMode={r.bookingMode} size={36} />
                      <span className="font-bold text-cobalt-deep dark:text-white">{r.capacity}</span>
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Booking Mode</td>
                {compareItems.map((r) => (
                  <td key={r.id} className="p-3">
                    <StatusBadge value={r.bookingMode} />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Duration / Step</td>
                {compareItems.map((r) => (
                  <td key={r.id} className="p-3">
                    {r.minBookingMinutes}–{r.maxBookingMinutes}m (step {r.slotIncrementMinutes}m)
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Approval</td>
                {compareItems.map((r) => (
                  <td key={r.id} className="p-3 font-semibold">
                    {r.requiresApproval ? 'Admin Approval' : 'Instant Confirm'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Facilities</td>
                {compareItems.map((r) => (
                  <td key={r.id} className="p-3 text-slate-600">
                    {(r.facilities || []).join(', ') || '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Action</td>
                {compareItems.map((r) => (
                  <td key={r.id} className="p-3">
                    <Link
                      to={`${detailPrefix}/${r.id}`}
                      onClick={() => setCompareOpen(false)}
                      className="ss-btn-primary px-3 py-1.5 text-xs"
                    >
                      View &amp; Book
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Modal>

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={meta.page === 0}
            onClick={() => {
              setFilters((p) => ({ ...p, page: Math.max(0, p.page - 1) }));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="ss-btn-secondary px-4 py-2 text-xs"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="rounded-full border border-cobalt/15 bg-white/75 px-4 py-1.5 text-xs font-extrabold text-cobalt-deep dark:border-blue-400/25 dark:bg-[#0D1E3E]/85 dark:text-blue-100">
            Page {meta.page + 1} of {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={meta.page >= meta.totalPages - 1}
            onClick={() => {
              setFilters((p) => ({ ...p, page: p.page + 1 }));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="ss-btn-secondary px-4 py-2 text-xs"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );

  if (!standalone) return inner;

  return (
    <AmbientCanvas>
      <GlassPublicHeader
        rightSlot={
          isAuthenticated ? (
            <Link to={getHomePathForRole(user?.role)} className="ss-btn-primary text-xs">
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="ss-btn-secondary px-4 py-2 text-xs">
                Sign In
              </Link>
              <Link to="/register" className="ss-btn-primary px-4 py-2 text-xs">
                Get Started
              </Link>
            </>
          )
        }
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{inner}</main>
    </AmbientCanvas>
  );
}

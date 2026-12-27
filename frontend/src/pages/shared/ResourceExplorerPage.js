import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Columns3, Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { resolveAssetUrl } from '../../services/api';
import { ResourceCard } from '../../components/resources/ResourceCard';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { GlassPublicHeader, AmbientCanvas } from '../../components/common/GlassShell';
import { useAuth, getHomePathForRole } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function ResourceExplorerPage({ standalone = false, detailPrefix = '/resources' }) {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();
  const [resources, setResources] = useState([]);
  const [categories, setCategories] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [compareItems, setCompareItems] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const toggleCompare = (resource) => {
    setCompareItems((prev) => {
      const exists = prev.some((r) => r.id === resource.id);
      if (exists) return prev.filter((r) => r.id !== resource.id);
      if (prev.length >= 3) {
        toast.info('Compare supports up to 3 spaces side by side.');
        return prev;
      }
      return [...prev, resource];
    });
  };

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

  useEffect(() => {
    Promise.all([slotSyncApi.getCategories(), slotSyncApi.getBuildings()])
      .then(([catRes, bldRes]) => {
        setCategories(catRes.data?.data || []);
        setBuildings(bldRes.data?.data || []);
      })
      .catch(() => {});
  }, []);

  const loadResources = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        size: 9,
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
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(loadResources, 200);
    return () => clearTimeout(t);
  }, [loadResources]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 0 }));
  };

  const resetFilters = () => {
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
  };

  const inner = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-slate sm:text-3xl">
            Explore Campus Resources
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Showing {meta.totalElements} bookable labs, halls, meeting rooms, and shared equipment pools.
          </p>
        </div>
        <button type="button" onClick={resetFilters} className="ss-btn-secondary text-xs">
          <Filter className="h-3.5 w-3.5" />
          Reset Filters
        </button>
      </div>

      {/* Filter Bar */}
      <div className="ss-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search labs, rooms, buildings..."
            className="ss-input pl-10"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
          />
        </div>

        <select
          className="ss-input"
          value={filters.categoryId}
          onChange={(e) => updateFilter('categoryId', e.target.value)}
          aria-label="Filter by category"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          className="ss-input"
          value={filters.building}
          onChange={(e) => updateFilter('building', e.target.value)}
          aria-label="Filter by building"
        >
          <option value="">All Buildings</option>
          {buildings.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>

        <input
          type="number"
          min="1"
          placeholder="Min capacity"
          className="ss-input"
          value={filters.minCapacity}
          onChange={(e) => updateFilter('minCapacity', e.target.value)}
          aria-label="Minimum capacity"
        />

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" />
          <select
            className="ss-input"
            value={`${filters.sortBy}:${filters.sortDir}`}
            onChange={(e) => {
              const [sb, sd] = e.target.value.split(':');
              setFilters((p) => ({ ...p, sortBy: sb, sortDir: sd, page: 0 }));
            }}
            aria-label="Sort resources"
          >
            <option value="name:asc">Name A–Z</option>
            <option value="name:desc">Name Z–A</option>
            <option value="capacity:desc">Largest Capacity</option>
            <option value="capacity:asc">Smallest Capacity</option>
            <option value="building:asc">Building</option>
          </select>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} rows={4} />)}
        </div>
      ) : resources.length === 0 ? (
        <EmptyState
          title="No matching resources found"
          description="Try broadening your search keywords or clearing category and capacity filters."
          action={<button type="button" onClick={resetFilters} className="ss-btn-primary">Clear Filters</button>}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((r) => {
            const selected = compareItems.some((c) => c.id === r.id);
            return (
              <div key={r.id} className="relative">
                <ResourceCard resource={r} detailPrefix={detailPrefix} />
                <button
                  type="button"
                  onClick={() => toggleCompare(r)}
                  aria-pressed={selected}
                  className={`absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-extrabold backdrop-blur-md transition-all ${
                    selected
                      ? 'border-radium bg-radium text-cobalt-deep shadow-sm'
                      : 'border-white/70 bg-white/85 text-cobalt-deep hover:bg-cobalt hover:text-white'
                  }`}
                >
                  {selected ? <Check className="h-3 w-3" /> : <Columns3 className="h-3 w-3" />}
                  {selected ? 'Selected' : 'Compare'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Comparison Dock */}
      {compareItems.length > 0 && (
        <div className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-cobalt/20 bg-white/90 px-4 py-2.5 shadow-glass backdrop-blur-xl">
          <span className="text-xs font-extrabold text-cobalt-deep">
            {compareItems.length}/3 selected to compare
          </span>
          <button type="button" onClick={() => setCompareOpen(true)} className="ss-btn-primary px-3 py-1.5 text-xs">
            <Columns3 className="h-3.5 w-3.5" /> Compare Now
          </button>
          <button type="button" onClick={() => setCompareItems([])} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Clear comparison">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare Campus Resources"
        subtitle="Side-by-side capacity, booking rules, building, and facilities."
        maxWidth="max-w-4xl"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="p-3 font-bold text-slate-500">Attribute</th>
                {compareItems.map((r) => (
                  <th key={r.id} className="p-3">
                    <img src={resolveAssetUrl(r.imageUrl)} alt={r.name} className="mb-2 h-20 w-full rounded-xl object-cover" />
                    <p className="text-sm font-extrabold text-cobalt-ink">{r.name}</p>
                    <p className="font-mono text-[10px] text-cobalt">{r.code}</p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="p-3 font-bold text-slate-500">Building / Room</td>
                {compareItems.map((r) => <td key={r.id} className="p-3">{r.building}{r.floor ? ` · ${r.floor}` : ''}{r.roomNumber ? ` · ${r.roomNumber}` : ''}</td>)}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Capacity</td>
                {compareItems.map((r) => <td key={r.id} className="p-3 font-bold text-cobalt-deep">{r.capacity}</td>)}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Booking Mode</td>
                {compareItems.map((r) => <td key={r.id} className="p-3"><StatusBadge value={r.bookingMode} /></td>)}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Duration / Grid</td>
                {compareItems.map((r) => <td key={r.id} className="p-3">{r.minBookingMinutes}–{r.maxBookingMinutes}m (step {r.slotIncrementMinutes}m)</td>)}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Approval Required</td>
                {compareItems.map((r) => <td key={r.id} className="p-3 font-semibold">{r.requiresApproval ? 'Yes (Admin)' : 'Instant Confirm'}</td>)}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Facilities</td>
                {compareItems.map((r) => <td key={r.id} className="p-3 text-slate-600">{(r.facilities || []).join(', ') || '—'}</td>)}
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-500">Action</td>
                {compareItems.map((r) => (
                  <td key={r.id} className="p-3">
                    <Link to={`${detailPrefix}/${r.id}`} onClick={() => setCompareOpen(false)} className="ss-btn-primary px-3 py-1.5 text-xs">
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
            onClick={() => setFilters((p) => ({ ...p, page: Math.max(0, p.page - 1) }))}
            className="ss-btn-secondary px-3 py-2"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-sm font-semibold text-slate-600">
            Page {meta.page + 1} of {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={meta.page >= meta.totalPages - 1}
            onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
            className="ss-btn-secondary px-3 py-2"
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
            <Link to={getHomePathForRole(user?.role)} className="ss-btn-primary text-xs">Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="ss-btn-secondary px-4 py-2 text-xs">Sign In</Link>
              <Link to="/register" className="ss-btn-primary px-4 py-2 text-xs">Get Started</Link>
            </>
          )
        }
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{inner}</main>
    </AmbientCanvas>
  );
}

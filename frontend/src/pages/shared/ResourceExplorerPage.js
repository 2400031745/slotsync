import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Filter, Search, SlidersHorizontal } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { ResourceCard } from '../../components/resources/ResourceCard';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { GlassPublicHeader, AmbientCanvas } from '../../components/common/GlassShell';
import { useAuth, getHomePathForRole } from '../../context/AuthContext';

export function ResourceExplorerPage({ standalone = false, detailPrefix = '/resources' }) {
  const { isAuthenticated, user } = useAuth();
  const [resources, setResources] = useState([]);
  const [categories, setCategories] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ page: 0, totalPages: 0, totalElements: 0 });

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
          {resources.map((r) => (
            <ResourceCard key={r.id} resource={r} detailPrefix={detailPrefix} />
          ))}
        </div>
      )}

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

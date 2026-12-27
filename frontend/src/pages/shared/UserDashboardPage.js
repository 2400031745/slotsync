import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bell,
  Calendar,
  CalendarCheck2,
  Clock,
  Compass,
  Plus,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage, resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, EmptyState, StatCard } from '../../components/common/UIPrimitives';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { PageSceneGraphic } from '../../components/common/PageSceneGraphics';
import { StatusBadge } from '../../components/common/StatusBadge';
import { BookingTrendChart } from '../../components/charts/AnalyticsCharts';
import { formatDate, formatTime } from '../../utils/formatters';

export function UserDashboardPage({ variant = 'STUDENT' }) {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [reliability, setReliability] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  const base = variant === 'FACULTY' ? '/faculty' : '/student';

  useEffect(() => {
    Promise.all([
      slotSyncApi.getMyDashboard(),
      slotSyncApi.getReliabilityScore().catch(() => ({ data: { data: null } })),
      slotSyncApi.getFavorites().catch(() => ({ data: { data: [] } })),
    ])
      .then(([dRes, relRes, favRes]) => {
        setData(dRes.data?.data);
        setReliability(relRes.data?.data);
        setFavorites(favRes.data?.data || []);
      })
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="ss-glass flex items-center justify-center rounded-[30px] py-10">
          <KLCoinLoader
            size="lg"
            label={variant === 'FACULTY' ? 'Syncing your faculty workspace…' : 'Syncing your student workspace…'}
            sublabel="Loading live bookings, waitlist offers, and campus alerts"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} rows={2} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Glossy Cobalt Glass Welcome Banner */}
      <div className="ss-cobalt-glass relative overflow-hidden rounded-[30px] p-6 text-white sm:p-8">
        <div className="ss-orbit pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full border border-dashed border-radium/35" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-radium">
              <span className="ss-radium-dot h-2 w-2 rounded-full" />
              {variant === 'FACULTY' ? 'Faculty Portal' : 'Student Portal'}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              Welcome back, {data?.welcomeName || user?.fullName}
            </h1>
            <p className="mt-1 max-w-xl text-sm text-white/80">
              {variant === 'FACULTY'
                ? 'Coordinate lecture halls, research labs, advising suites, and waiting-list offers with full scheduling visibility.'
                : 'Discover labs, meeting rooms, and shared equipment — track reservations, QR check-in passes, and queue offers.'}
            </p>
          </div>
          <div className="hidden rounded-3xl border border-white/15 bg-white/10 p-2 backdrop-blur-sm xl:block">
            <PageSceneGraphic
              scene={variant === 'FACULTY' ? 'dashboard-faculty' : 'dashboard-student'}
              className="h-[96px] w-[176px]"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={`${base}/resources`} className="ss-btn-radium">
              <Plus className="h-4 w-4" />
              Quick Book
            </Link>
            <Link
              to={`${base}/bookings`}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-white/15 px-4 py-2.5 text-sm font-bold text-white backdrop-blur-md hover:bg-white/25"
            >
              My Bookings
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Bookings"
          value={data?.totalBookings ?? 0}
          subtext={`${data?.completedBookings ?? 0} completed`}
          icon={CalendarCheck2}
          accent="indigo"
        />
        <StatCard
          label="Upcoming Bookings"
          value={data?.upcomingBookings ?? 0}
          subtext="Confirmed or awaiting approval"
          icon={Calendar}
          accent="blue"
        />
        <StatCard
          label="Active Now"
          value={data?.activeBookings ?? 0}
          subtext="Currently in session"
          icon={Activity}
          accent="cyan"
        />
        <StatCard
          label="Waiting List"
          value={data?.waitingListRequests ?? 0}
          subtext={reliability ? `Trust: ${reliability.score}/100 (${reliability.tier})` : `${data?.unreadNotifications ?? 0} unread alerts`}
          icon={Clock}
          accent="radium"
        />
      </div>

      {favorites.length > 0 && (
        <div className="ss-glass rounded-[26px] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-cobalt-ink">Saved KL Campus Spaces</h2>
            <Link to={`${base}/campus-map`} className="text-xs font-bold text-cobalt hover:underline">Open Campus Map</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {favorites.slice(0, 4).map((f) => (
              <Link key={f.id} to={`${base}/resources/${f.id}`} className="rounded-2xl border border-cobalt/15 bg-white/75 px-3.5 py-2.5 text-xs hover:border-cobalt">
                <p className="font-extrabold text-cobalt-ink truncate">{f.name}</p>
                <p className="text-[11px] text-slate-500">{f.building} · {f.code}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Chart */}
        <div className="ss-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-brand-slate">7-Day Booking Activity</h2>
              <p className="text-xs text-slate-500">Live statistics fetched from your reservation history</p>
            </div>
            <Link to={`${base}/notifications`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline">
              <Bell className="h-3.5 w-3.5" />
              {data?.unreadNotifications ?? 0} unread
            </Link>
          </div>
          <BookingTrendChart data={data?.activityChart || []} height={250} />
        </div>

        {/* Upcoming Reservations */}
        <div className="ss-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-brand-slate">Upcoming Reservations</h2>
            <Link to={`${base}/bookings`} className="text-xs font-semibold text-brand-primary hover:underline">
              View all
            </Link>
          </div>

          {!data?.upcomingReservations?.length ? (
            <EmptyState
              icon={Calendar}
              title="No upcoming bookings"
              description="Browse campus labs and meeting rooms to reserve your next slot."
              action={<Link to={`${base}/resources`} className="ss-btn-primary text-xs">Explore Resources</Link>}
            />
          ) : (
            <div className="space-y-3">
              {data.upcomingReservations.map((b) => (
                <div key={b.id} className="rounded-xl border border-surface-border bg-slate-50/60 p-3.5 transition-colors hover:bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-brand-slate">{b.resourceName}</p>
                      <p className="text-xs text-slate-500">
                        {formatDate(b.bookingDate)} · {formatTime(b.startTime)} – {formatTime(b.endTime)}
                      </p>
                    </div>
                    <StatusBadge value={b.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-500">{b.bookingReference}</span>
                    <span className="text-slate-400">{b.building}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recently Available Resources & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="ss-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-brand-slate">Available Campus Resources</h2>
            <Link to={`${base}/resources`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline">
              Explore all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(data?.recentlyAvailableResources || []).map((r) => (
              <Link
                key={r.id}
                to={`${base}/resources/${r.id}`}
                className="group flex items-center gap-3 rounded-xl border border-surface-border p-2.5 transition-all hover:border-brand-primary/40 hover:bg-brand-lavender/30"
              >
                <img
                  src={resolveAssetUrl(r.imageUrl)}
                  alt={r.name}
                  className="h-14 w-16 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-brand-slate group-hover:text-brand-primary">{r.name}</p>
                  <p className="text-xs text-slate-500">{r.building} · {r.capacity} cap</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="ss-card p-6 lg:col-span-5">
          <h2 className="mb-4 text-base font-bold text-brand-slate">Recent Activity</h2>
          {!data?.recentActivity?.length ? (
            <EmptyState icon={Compass} title="No recent activity yet" description="Your bookings and cancellations will appear here." />
          ) : (
            <div className="space-y-2.5">
              {data.recentActivity.slice(0, 5).map((b) => (
                <div key={b.id} className="flex items-center justify-between border-b border-slate-100 pb-2.5 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-brand-slate">{b.resourceName}</p>
                    <p className="text-[11px] text-slate-500">{formatDate(b.bookingDate)} · {b.bookingReference}</p>
                  </div>
                  <StatusBadge value={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

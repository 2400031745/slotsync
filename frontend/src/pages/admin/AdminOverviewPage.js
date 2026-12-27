import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck2,
  Clock,
  Percent,
  Users,
  XCircle,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, StatCard } from '../../components/common/UIPrimitives';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import {
  BookingTrendChart,
  CategoryPieChart,
  PeakHoursChart,
  UtilizationBarChart,
} from '../../components/charts/AnalyticsCharts';

export function AdminOverviewPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    slotSyncApi.getAdminDashboard()
      .then((res) => setData(res.data?.data))
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="ss-glass flex justify-center rounded-[30px] py-10">
          <KLCoinLoader
            size="lg"
            label="Loading administration overview…"
            sublabel="Collecting live campus metrics, queues, and utilization trends"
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
      <PageSceneBanner
        scene="admin-overview"
        eyebrow="Operations Command"
        title="Administration Overview"
        subtitle="Real-time visibility into campus resources, reservations, queues, and utilization."
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/bookings" className="ss-btn-secondary text-xs">
              Approvals ({data?.pendingRequests ?? 0})
            </Link>
            <Link to="/admin/resources" className="ss-btn-primary text-xs">
              Manage Resources
            </Link>
          </div>
        }
      />

      {/* 8 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Users" value={data?.totalUsers ?? 0} subtext={`${data?.activeUsers ?? 0} active accounts`} icon={Users} accent="indigo" />
        <StatCard label="Total Resources" value={data?.totalResources ?? 0} subtext={`${data?.activeResources ?? 0} active & bookable`} icon={Building2} accent="blue" />
        <StatCard label="Total Bookings" value={data?.totalBookings ?? 0} subtext={`${data?.activeBookings ?? 0} active right now`} icon={CalendarCheck2} accent="cyan" />
        <StatCard label="Pending Requests" value={data?.pendingRequests ?? 0} subtext="Awaiting admin decision" icon={Clock} accent="amber" />
        <StatCard label="Resource Utilization" value={`${data?.overallUtilizationPercent ?? 0}%`} subtext="7-day campus average" icon={Percent} accent="emerald" />
        <StatCard label="Cancellation Rate" value={`${data?.cancellationRatePercent ?? 0}%`} subtext="Share of total bookings" icon={XCircle} accent="rose" />
        <StatCard label="Active Waiting List" value={data?.activeWaitingList ?? 0} subtext="Queued or offered requests" icon={Activity} accent="indigo" />
        <StatCard label="Peak Window Tracked" value="07–22h" subtext="Live hourly demand model" icon={BarChart3} accent="cyan" />
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="ss-card p-6 lg:col-span-7">
          <h2 className="text-base font-bold text-brand-slate">Daily Bookings & Cancellations (7 Days)</h2>
          <p className="mb-4 text-xs text-slate-500">Tracked directly from the bookings table</p>
          <BookingTrendChart data={data?.dailyBookings || []} />
        </div>
        <div className="ss-card p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-brand-slate">Demand by Category</h2>
          <p className="mb-4 text-xs text-slate-500">Share of bookings over the past 7 days</p>
          {data?.bookingsByCategory?.length ? (
            <CategoryPieChart data={data.bookingsByCategory} />
          ) : (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">No bookings in this window yet.</div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="ss-card p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-brand-slate">Popular Resources Utilization</h2>
          <p className="mb-4 text-xs text-slate-500">Formula: (Booked Hours / Available Operating Hours) × 100</p>
          <UtilizationBarChart data={data?.popularResources || []} />
        </div>
        <div className="ss-card p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-brand-slate">Peak Booking Hours</h2>
          <p className="mb-4 text-xs text-slate-500">Hourly demand histogram across active campus hours</p>
          <PeakHoursChart data={data?.peakHours || []} />
        </div>
      </div>
    </div>
  );
}

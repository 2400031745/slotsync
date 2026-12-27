import React, { useEffect, useState } from 'react';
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
import { Activity, AlertTriangle, BarChart3, XCircle } from 'lucide-react';

export function AdminAnalyticsPage() {
  const toast = useToast();
  const [period, setPeriod] = useState('monthly');
  const [trendMode, setTrendMode] = useState('daily');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    slotSyncApi.getAdminAnalytics(period)
      .then((res) => setData(res.data?.data))
      .catch((err) => toast.error(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [period, toast]);

  const activeTrend = trendMode === 'weekly'
    ? data?.weeklyTrend
    : trendMode === 'monthly'
    ? data?.monthlyTrend
    : data?.dailyTrend;

  return (
    <div className="space-y-6">
      <PageSceneBanner
        scene="admin-analytics"
        eyebrow="Campus Insights"
        title="Utilization Analytics"
        subtitle="Analyze daily, weekly, and monthly trends, cancellation ratios, and room efficiency."
        action={
          <div className="flex gap-2">
            {['daily', 'weekly', 'monthly'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-xl px-4 py-2 text-xs font-bold capitalize transition-all ${
                  period === p
                    ? 'bg-cobalt text-white shadow-sm dark:bg-radium dark:ss-on-radium'
                    : 'border border-cobalt/15 bg-white/80 text-slate-600 dark:border-blue-400/25 dark:bg-[#0D1E3E]/85 dark:text-blue-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <div className="ss-glass flex justify-center rounded-3xl py-10">
            <KLCoinLoader
              size="lg"
              label="Crunching campus analytics…"
              sublabel="Aggregating booking waves, peak hours, and utilization"
            />
          </div>
          <CardSkeleton rows={4} />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Avg Utilization" value={`${data?.overallUtilizationPercent ?? 0}%`} icon={BarChart3} accent="emerald" />
            <StatCard label="Bookings in Period" value={data?.totalBookingsInPeriod ?? 0} icon={Activity} accent="indigo" />
            <StatCard label="Cancellation Rate" value={`${data?.cancellationRatePercent ?? 0}%`} subtext={`${data?.cancelledInPeriod ?? 0} cancelled`} icon={XCircle} accent="rose" />
            <StatCard label="No-Shows" value={data?.noShowsInPeriod ?? 0} icon={AlertTriangle} accent="amber" />
          </div>

          <div className="ss-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-brand-slate">Booking Volume Trend</h2>
              <div className="flex gap-1.5">
                {['daily', 'weekly', 'monthly'].map((m) => (
                  <button key={m} type="button" onClick={() => setTrendMode(m)} className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize ${trendMode === m ? 'bg-brand-lavender text-brand-primary' : 'text-slate-500 hover:bg-slate-100'}`}>
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <BookingTrendChart data={activeTrend || []} height={280} />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="ss-card p-6 lg:col-span-7">
              <h2 className="mb-4 text-base font-bold text-brand-slate">Peak Booking Hours</h2>
              <PeakHoursChart data={data?.peakHours || []} />
            </div>
            <div className="ss-card p-6 lg:col-span-5">
              <h2 className="mb-4 text-base font-bold text-brand-slate">Category Share</h2>
              {data?.categoryBreakdown?.length ? (
                <CategoryPieChart data={data.categoryBreakdown} />
              ) : (
                <p className="py-12 text-center text-sm text-slate-400">No data in selected period.</p>
              )}
            </div>
          </div>

          <div className="ss-card p-6">
            <h2 className="mb-4 text-base font-bold text-brand-slate">Per-Resource Utilization Breakdown</h2>
            <UtilizationBarChart data={data?.resourceUtilization || []} height={290} />
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-surface-border bg-slate-50 font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Resource</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Bookings</th>
                    <th className="px-4 py-3">Booked Hours</th>
                    <th className="px-4 py-3">Operating Hours</th>
                    <th className="px-4 py-3">Utilization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.resourceUtilization || []).map((r) => (
                    <tr key={r.resourceId}>
                      <td className="px-4 py-3 font-bold text-brand-slate">{r.resourceName} <span className="font-mono text-slate-400">({r.resourceCode})</span></td>
                      <td className="px-4 py-3 text-slate-600">{r.categoryName}</td>
                      <td className="px-4 py-3 font-semibold">{r.bookingCount}</td>
                      <td className="px-4 py-3 font-mono">{r.bookedHours}h</td>
                      <td className="px-4 py-3 font-mono">{r.availableHours}h</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-brand-primary" style={{ width: `${Math.min(100, r.utilizationPercentage)}%` }} />
                          </div>
                          <span className="font-mono font-bold text-brand-primary">{r.utilizationPercentage}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { formatDate, formatDateTime, formatTime } from '../../utils/formatters';

export function AdminWaitlistPage() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [result, setResult] = useState({ content: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: 0, size: 50 };
      if (status) params.status = status;
      const res = await slotSyncApi.getAdminWaitlist(params);
      setResult(res.data?.data || { content: [] });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status, toast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageSceneBanner
        scene="admin-waitlist"
        eyebrow="Priority Balancer"
        title="Queue & Waiting List"
        subtitle="Monitor priority-scored queue entries, active offers, and expiration history."
        action={
          <select className="ss-input w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="WAITING">Waiting</option>
            <option value="OFFERED">Offered</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="EXPIRED">Expired</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <div className="ss-glass flex justify-center rounded-3xl py-8">
            <KLCoinLoader size="md" label="Sorting priority queue…" />
          </div>
          <CardSkeleton rows={3} />
        </div>
      ) : result.content.length === 0 ? (
        <EmptyState icon={Clock} title="No waiting-list entries" description="Entries matching the selected filter will appear here." />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-surface-border bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Resource</th>
                  <th className="px-5 py-3.5">Requester</th>
                  <th className="px-5 py-3.5">Window</th>
                  <th className="px-5 py-3.5">Urgency</th>
                  <th className="px-5 py-3.5">Score</th>
                  <th className="px-5 py-3.5">Offer Expiry</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.content.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-brand-slate">{w.resourceName}</p>
                      <p className="font-mono text-[11px] text-slate-400">{w.resourceCode}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs font-bold text-brand-slate">{w.userFullName}</p>
                      <p className="text-[11px] text-slate-500">{w.userEmail}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <p>{formatDate(w.requestedDate)}</p>
                      <p className="font-mono text-[11px] text-slate-500">{formatTime(w.requestedStartTime)}–{formatTime(w.requestedEndTime)}</p>
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge value={w.urgencyLevel} /></td>
                    <td className="px-5 py-3.5 font-mono text-sm font-extrabold text-brand-primary">{w.priorityScore.toFixed(1)}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{w.offerExpiresAt ? formatDateTime(w.offerExpiresAt) : '—'}</td>
                    <td className="px-5 py-3.5"><StatusBadge value={w.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

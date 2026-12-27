import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, ShieldCheck } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { formatDateTime } from '../../utils/formatters';

export function AdminAuditLogsPage() {
  const toast = useToast();
  const [action, setAction] = useState('');
  const [actorEmail, setActorEmail] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState({ content: [], totalPages: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, size: 20 };
      if (action.trim()) params.action = action.trim();
      if (actorEmail.trim()) params.actorEmail = actorEmail.trim();
      const res = await slotSyncApi.getAuditLogs(params);
      setResult(res.data?.data || { content: [], totalPages: 0 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [action, actorEmail, page, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-6">
      <PageSceneBanner
        scene="admin-audit"
        eyebrow="Activity Ledger"
        title="Security Audit Logs"
        subtitle="Immutable record of authentications, bookings, cancellations, queue promotions, and admin changes."
      />

      <div className="ss-card flex flex-wrap gap-3 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input className="ss-input pl-10" placeholder="Filter by action (e.g. BOOKING, LOGIN)..." value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }} />
        </div>
        <input className="ss-input w-64" placeholder="Filter by actor email..." value={actorEmail} onChange={(e) => { setActorEmail(e.target.value); setPage(0); }} />
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="ss-glass flex justify-center rounded-3xl py-8">
            <KLCoinLoader size="md" label="Loading activity logs…" />
          </div>
          <CardSkeleton rows={5} />
        </div>
      ) : result.content.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No audit logs found" description="Try widening your filter criteria." />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-surface-border bg-slate-50 font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Timestamp</th>
                  <th className="px-4 py-3.5">Action</th>
                  <th className="px-4 py-3.5">Actor</th>
                  <th className="px-4 py-3.5">Entity</th>
                  <th className="px-4 py-3.5">Details</th>
                  <th className="px-4 py-3.5">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.content.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDateTime(a.createdAt)}</td>
                    <td className="px-4 py-3 font-mono font-bold text-brand-primary">{a.action}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-brand-slate">{a.actorEmail || 'system'}</p>
                      <p className="text-[10px] text-slate-400">{a.actorRole}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{a.entityType || '—'}{a.entityId ? `#${a.entityId}` : ''}</td>
                    <td className="px-4 py-3 max-w-xs truncate text-slate-600" title={a.details}>{a.details}</td>
                    <td className="px-4 py-3 font-mono text-slate-400">{a.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {result.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="ss-btn-secondary px-3 py-2"><ChevronLeft className="h-4 w-4" /></button>
          <span className="text-xs font-bold text-slate-600">Page {page + 1} of {result.totalPages}</span>
          <button type="button" disabled={page >= result.totalPages - 1} onClick={() => setPage((p) => p + 1)} className="ss-btn-secondary px-3 py-2"><ChevronRight className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}

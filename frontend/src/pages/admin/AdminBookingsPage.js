import React, { useCallback, useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { Modal } from '../../components/common/Modal';
import { formatDate, formatTime } from '../../utils/formatters';

export function AdminBookingsPage() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState({ content: [], totalPages: 0 });
  const [loading, setLoading] = useState(true);

  const [actionModal, setActionModal] = useState(null); // { type: 'reject'|'cancel', booking }
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, size: 12 };
      if (status) params.status = status;
      if (search.trim()) params.search = search.trim();
      const res = await slotSyncApi.getAdminBookings(params);
      setResult(res.data?.data || { content: [], totalPages: 0 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status, search, page, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const handleApprove = async (id) => {
    try {
      await slotSyncApi.approveBooking(id);
      toast.success('Booking approved and user notified.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const confirmReasonAction = async () => {
    if (!actionModal) return;
    if (actionModal.type === 'reject' && !reason.trim()) {
      toast.warning('Please enter a rejection reason.');
      return;
    }
    try {
      if (actionModal.type === 'reject') {
        await slotSyncApi.rejectBooking(actionModal.booking.id, reason.trim());
        toast.info('Booking rejected and capacity checked for waiting list.');
      } else {
        await slotSyncApi.adminCancelBooking(actionModal.booking.id, reason.trim() || 'Cancelled by administrator');
        toast.info('Booking cancelled.');
      }
      setActionModal(null);
      setReason('');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageSceneBanner
        scene="admin-bookings"
        eyebrow="Approval Queue"
        title="Booking Management"
        subtitle="Approve or reject gated resources, monitor check-ins, and cancel bookings cleanly."
      />

      <div className="ss-card flex flex-wrap gap-3 p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input className="ss-input pl-10" placeholder="Search by reference, user, email, resource..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </div>
        <select className="ss-input w-52" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
          <option value="">All Statuses</option>
          <option value="PENDING_APPROVAL">Pending Approval</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CHECKED_IN">Checked In</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="REJECTED">Rejected</option>
          <option value="NO_SHOW">No Show</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="ss-glass flex justify-center rounded-3xl py-8">
            <KLCoinLoader size="md" label="Loading booking ledger…" />
          </div>
          <CardSkeleton rows={4} />
        </div>
      ) : result.content.length === 0 ? (
        <EmptyState title="No bookings match filters" description="Try changing the status filter or search query." />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b border-surface-border bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Ref</th>
                  <th className="px-4 py-3.5">User</th>
                  <th className="px-4 py-3.5">Resource</th>
                  <th className="px-4 py-3.5">Schedule</th>
                  <th className="px-4 py-3.5">Check-In</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.content.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-brand-primary">{b.bookingReference}</td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-bold text-brand-slate">{b.userFullName}</p>
                      <p className="text-[11px] text-slate-500">{b.userEmail}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-bold text-brand-slate">{b.resourceName}</p>
                      <p className="text-[11px] text-slate-500">{b.seatsReserved} seat{b.seatsReserved > 1 ? 's' : ''}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-semibold text-slate-700">{formatDate(b.bookingDate)}</p>
                      <p className="font-mono text-[11px] text-slate-500">{formatTime(b.startTime)} – {formatTime(b.endTime)}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{b.checkedInAt ? 'Checked in' : '—'}</td>
                    <td className="px-4 py-3.5"><StatusBadge value={b.status} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        {b.status === 'PENDING_APPROVAL' && (
                          <>
                            <button type="button" onClick={() => handleApprove(b.id)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
                              <Check className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button type="button" onClick={() => { setActionModal({ type: 'reject', booking: b }); setReason(''); }} className="inline-flex items-center gap-1 rounded-lg bg-red-50 border border-red-200 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100">
                              <X className="h-3.5 w-3.5" /> Reject
                            </button>
                          </>
                        )}
                        {b.status === 'CONFIRMED' && (
                          <button type="button" onClick={() => { setActionModal({ type: 'cancel', booking: b }); setReason(''); }} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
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

      <Modal
        open={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={actionModal?.type === 'reject' ? 'Reject Booking Request' : 'Cancel Booking'}
        subtitle={actionModal?.booking?.bookingReference}
      >
        <div className="space-y-4">
          <textarea rows={3} className="ss-input" placeholder="Provide a clear reason (recorded in audit log & sent to user)..." value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-3">
            <button type="button" onClick={() => setActionModal(null)} className="ss-btn-secondary flex-1">Back</button>
            <button type="button" onClick={confirmReasonAction} className="ss-btn-danger flex-1">
              {actionModal?.type === 'reject' ? 'Confirm Reject' : 'Confirm Cancel'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

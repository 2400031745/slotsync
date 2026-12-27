import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CalendarPlus, ChevronLeft, ChevronRight, QrCode, Repeat, XCircle } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { Modal } from '../../components/common/Modal';
import { QrPassModal } from '../../components/booking/QrPassModal';
import { downloadBookingIcs } from '../../utils/calendarIcs';
import { formatDate, formatTime } from '../../utils/formatters';

const TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'UPCOMING', label: 'Upcoming' },
  { id: 'ACTIVE', label: 'Active' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

export function MyBookingsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('ALL');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState({ content: [], totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);

  const [qrBooking, setQrBooking] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await slotSyncApi.getMyBookings({ tab, page, size: 10 });
      setResult(res.data?.data || { content: [], totalPages: 0, totalElements: 0 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, page, toast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await slotSyncApi.cancelBooking(cancelTarget.id, cancelReason.trim() || 'Cancelled by user');
      toast.success('Booking cancelled. Freed capacity has been checked for waiting-list offers.');
      setCancelTarget(null);
      setCancelReason('');
      loadBookings();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageSceneBanner
        scene="bookings"
        eyebrow="KL Reservations"
        title="My Bookings"
        subtitle="View reservations, open digital QR check-in passes, or release slots you no longer need."
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-surface-border pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setPage(0); }}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              tab === t.id
                ? 'bg-brand-primary text-white shadow-sm'
                : 'bg-white text-slate-600 border border-surface-border hover:bg-brand-lavender/50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="ss-glass flex justify-center rounded-3xl py-8">
            <KLCoinLoader size="md" label="Loading your bookings…" />
          </div>
          <CardSkeleton rows={4} />
        </div>
      ) : result.content.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={`No ${tab === 'ALL' ? '' : tab.toLowerCase() + ' '}bookings found`}
          description="Reservations matching this status will appear here."
        />
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-surface-border bg-slate-50/80 text-xs font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Booking ID</th>
                  <th className="px-5 py-3.5">Resource</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Time</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.content.map((b) => {
                  const canCancel = b.status === 'PENDING_APPROVAL' || b.status === 'CONFIRMED';
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-4 font-mono text-xs font-bold text-brand-primary">
                        <div>{b.bookingReference}</div>
                        {b.recurrenceGroupId && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-cobalt-ice px-2 py-0.5 font-sans text-[10px] font-bold text-cobalt">
                            <Repeat className="h-2.5 w-2.5" /> Series
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-bold text-brand-slate">{b.resourceName}</p>
                        <p className="text-xs text-slate-500">{b.building} · {b.seatsReserved} seat{b.seatsReserved > 1 ? 's' : ''}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-700">{formatDate(b.bookingDate)}</td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-700">
                        {formatTime(b.startTime)} – {formatTime(b.endTime)}
                      </td>
                      <td className="px-5 py-4"><StatusBadge value={b.status} /></td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setQrBooking(b)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-brand-lavender/60 px-2.5 py-1.5 text-xs font-semibold text-brand-primary hover:bg-brand-lavender"
                          >
                            <QrCode className="h-3.5 w-3.5" /> QR Pass
                          </button>
                          {b.status !== 'CANCELLED' && b.status !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (downloadBookingIcs(b)) toast.success('Calendar invite (.ics) downloaded.');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-cobalt/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-cobalt hover:bg-cobalt-ice"
                              title="Download .ics calendar event"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" /> .ics
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(b)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {result.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="ss-btn-secondary px-3 py-2">
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-xs font-bold text-slate-600">Page {page + 1} of {result.totalPages}</span>
          <button type="button" disabled={page >= result.totalPages - 1} onClick={() => setPage((p) => p + 1)} className="ss-btn-secondary px-3 py-2">
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <QrPassModal
        booking={qrBooking}
        open={Boolean(qrBooking)}
        onClose={() => setQrBooking(null)}
        onUpdated={() => { setQrBooking(null); loadBookings(); }}
      />

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Reservation"
        subtitle={`Release ${cancelTarget?.resourceName} (${cancelTarget?.bookingReference})?`}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
            <p className="font-bold">Cancellation Policy (IST)</p>
            <p>• Cancel before your slot begins to release it for others.</p>
            <p>• Check in from 15 minutes before start. Unused reservations close automatically after the slot ends.</p>
            <p>• Cancellations are recorded with a timestamp.</p>
          </div>
          <div>
            <label htmlFor="cancel-reason" className="ss-label">Reason (optional)</label>
            <textarea
              id="cancel-reason"
              rows={3}
              className="ss-input"
              placeholder="e.g., Schedule changed, moved session online..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setCancelTarget(null)} className="ss-btn-secondary flex-1">Keep Booking</button>
            <button type="button" onClick={confirmCancel} disabled={cancelling} className="ss-btn-danger flex-1">
              {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

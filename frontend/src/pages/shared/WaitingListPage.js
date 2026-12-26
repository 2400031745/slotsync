import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Sparkles, Trash2 } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { formatDate, formatTime, getCountdownMinutes } from '../../utils/formatters';

export function WaitingListPage() {
  const toast = useToast();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [, setTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await slotSyncApi.getMyWaitlist();
      setEntries(res.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [load]);

  const handleAccept = async (id) => {
    setBusyId(id);
    try {
      const res = await slotSyncApi.acceptWaitlistOffer(id);
      toast.success(`Offer accepted! Reference: ${res.data?.data?.bookingReference}`);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
      load();
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id) => {
    setBusyId(id);
    try {
      await slotSyncApi.cancelWaitlist(id);
      toast.info('Removed from waiting list.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-slate sm:text-3xl">Smart Waiting List</h1>
        <p className="mt-1 text-sm text-slate-500">
          Priority ranking weights waiting duration (40%), urgency (30%), past misses (20%), and 30-day fairness (10%).
        </p>
      </div>

      {loading ? (
        <CardSkeleton rows={5} />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No waiting-list requests"
          description="When a resource slot is fully booked, you can join its priority queue from the resource booking page."
        />
      ) : (
        <div className="grid gap-4">
          {entries.map((entry) => {
            const isOffered = entry.status === 'OFFERED';
            const countdown = isOffered ? getCountdownMinutes(entry.offerExpiresAt) : null;
            return (
              <div
                key={entry.id}
                className={`ss-card p-5 ${isOffered ? 'border-purple-300 bg-gradient-to-r from-purple-50/60 to-white ring-1 ring-purple-200' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-brand-slate">{entry.resourceName}</h3>
                      <StatusBadge value={entry.status} />
                      <StatusBadge value={entry.urgencyLevel} />
                    </div>
                    <p className="text-xs text-slate-600">
                      {entry.building} · {formatDate(entry.requestedDate)} ·{' '}
                      <span className="font-mono font-semibold">{formatTime(entry.requestedStartTime)} – {formatTime(entry.requestedEndTime)}</span>
                      {' '}· {entry.seatsRequested} seat{entry.seatsRequested > 1 ? 's' : ''}
                    </p>
                    <p className="text-xs text-slate-500">Purpose: {entry.purpose}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-xl bg-brand-lavender px-3.5 py-2 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Priority Score</p>
                      <p className="font-mono text-lg font-extrabold text-brand-primary">{(entry.priorityScore ?? 0).toFixed(1)}</p>
                    </div>
                    {entry.queuePosition && entry.status === 'WAITING' && (
                      <div className="rounded-xl bg-slate-100 px-3 py-2 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Rank</p>
                        <p className="font-mono text-lg font-extrabold text-brand-slate">#{entry.queuePosition}</p>
                      </div>
                    )}
                  </div>
                </div>

                {isOffered && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-200 bg-purple-50 px-4 py-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-purple-900">
                      <Sparkles className="h-4 w-4 text-purple-600" />
                      <span>Temporary offer ready! Expires in: <strong className="font-mono">{countdown}</strong></span>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === entry.id || countdown === 'Expired'}
                      onClick={() => handleAccept(entry.id)}
                      className="ss-btn-primary text-xs"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {busyId === entry.id ? 'Accepting...' : 'Accept Offer'}
                    </button>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  <span>
                    Fairness Score: <strong>{(entry.fairnessAdjustmentScore ?? 0).toFixed(0)}</strong> · Prior Misses: <strong>{entry.previousFailedAttempts ?? 0}</strong>
                    {entry.acceptedBookingReference && (
                      <span className="ml-3 font-mono font-bold text-emerald-700">Booked: {entry.acceptedBookingReference}</span>
                    )}
                  </span>
                  {(entry.status === 'WAITING' || entry.status === 'OFFERED') && (
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => handleCancel(entry.id)}
                      className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Leave Queue
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

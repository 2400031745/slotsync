import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Sparkles, Trash2 } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { generateIdempotencyKey } from '../../utils/calendarIcs';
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
      const res = await slotSyncApi.acceptWaitlistOffer(id, generateIdempotencyKey(`wl-${id}`));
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
      <div className="space-y-3">
        <PageSceneBanner
          scene="waitlist"
          eyebrow="Fair Priority Queue"
          title="Smart Waiting List"
          subtitle="When a space opens up, requests are prioritized fairly and offered automatically."
        />
        <p className="rounded-2xl border border-cobalt/15 bg-cobalt-ice/50 px-4 py-2.5 text-xs text-cobalt-deep dark:border-blue-400/25 dark:bg-[#0D1E3E]/70 dark:text-blue-200">
          Queue ranks can shift as new requests arrive. Exact wait times cannot be promised because offers depend on cancellations. Unaccepted offers pass automatically to the next person.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="ss-glass flex justify-center rounded-3xl py-8">
            <KLCoinLoader size="md" label="Checking priority queue…" />
          </div>
          <CardSkeleton rows={3} />
        </div>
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

                {entry.waitDurationScore != null && (
                  <div className="mt-4 grid gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-4">
                    {[
                      { label: 'Wait Time (40%)', val: entry.waitDurationScore },
                      { label: 'Urgency (30%)', val: entry.urgencyScore },
                      { label: 'Prior Misses (20%)', val: entry.failedAttemptsScore },
                      { label: '30d Fairness (10%)', val: entry.fairnessScore },
                    ].map((f) => (
                      <div key={f.label} className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold text-slate-500">
                          <span>{f.label}</span>
                          <span className="font-mono text-cobalt">{Number(f.val ?? 0).toFixed(0)}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-cobalt to-radium"
                            style={{ width: `${Math.min(100, Math.max(0, Number(f.val ?? 0)))}%` }}
                          />
                        </div>
                      </div>
                    ))}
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

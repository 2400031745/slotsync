import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate, formatTime } from '../../utils/formatters';

const OUTCOME_STYLES = {
  VALID: { box: 'border-emerald-300 bg-emerald-50 text-emerald-900', icon: CheckCircle2, badge: 'READY TO CHECK IN' },
  CHECKED_IN: { box: 'border-radium bg-emerald-50/90 text-emerald-950', icon: CheckCircle2, badge: 'CHECK-IN RECORDED' },
  ALREADY_CHECKED_IN: { box: 'border-blue-300 bg-blue-50 text-blue-900', icon: ShieldCheck, badge: 'ALREADY USED' },
  TOO_EARLY: { box: 'border-amber-300 bg-amber-50 text-amber-900', icon: Clock, badge: 'TOO EARLY' },
  PENDING_APPROVAL: { box: 'border-amber-300 bg-amber-50 text-amber-900', icon: AlertTriangle, badge: 'PENDING APPROVAL' },
  EXPIRED: { box: 'border-slate-300 bg-slate-100 text-slate-800', icon: Clock, badge: 'WINDOW CLOSED' },
  CANCELLED: { box: 'border-rose-300 bg-rose-50 text-rose-900', icon: XCircle, badge: 'CANCELLED / REJECTED' },
  NOT_FOUND: { box: 'border-rose-300 bg-rose-50 text-rose-900', icon: XCircle, badge: 'NOT FOUND' },
};

export function ScannerPage() {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [recentScans, setRecentScans] = useState([]);

  const recordRecent = (res) => {
    setRecentScans((prev) => [
      {
        ref: res.bookingReference || 'Invalid',
        outcome: res.outcome,
        resource: res.resourceName || '—',
        at: new Date().toLocaleTimeString(),
      },
      ...prev,
    ].slice(0, 6));
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    try {
      const res = await slotSyncApi.scannerVerify(code.trim());
      const data = res.data?.data;
      setResult(data);
      recordRecent(data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIn = async () => {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const res = await slotSyncApi.scannerCheckIn(code.trim());
      const data = res.data?.data;
      setResult(data);
      recordRecent(data);
      if (data.outcome === 'CHECKED_IN') {
        toast.success(`Checked in ${data.bookingReference} successfully.`);
        setCode('');
      } else {
        toast.warning(data.message);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const style = result ? (OUTCOME_STYLES[result.outcome] || OUTCOME_STYLES.NOT_FOUND) : null;
  const OutcomeIcon = style?.icon;

  return (
    <div className="space-y-6">
      <div>
        <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-cobalt">
          <ShieldCheck className="h-4 w-4 text-radium-deep" /> Authorized Operator Console
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-brand-slate sm:text-3xl">
          QR Check-In Scanner
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Verify or check in student/faculty passes using a booking reference (e.g. <span className="font-mono">SYN-XXXX</span>) or scanned QR payload. Raw QR tokens are never logged.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <form onSubmit={handleVerify} className="ss-glass-strong rounded-[26px] p-6 space-y-4">
            <label htmlFor="scanner-code" className="ss-label flex items-center gap-2">
              <QrCode className="h-4 w-4 text-cobalt" />
              Booking Reference or Scanned QR Payload
            </label>
            <input
              id="scanner-code"
              type="text"
              autoComplete="off"
              placeholder='Paste QR JSON, token, or reference like SYN-1A2B3C4D'
              className="ss-input font-mono text-sm"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={busy || !code.trim()} className="ss-btn-secondary flex-1">
                <Search className="h-4 w-4" />
                {busy ? 'Checking...' : 'Verify Pass'}
              </button>
              <button
                type="button"
                disabled={busy || !code.trim()}
                onClick={handleCheckIn}
                className="ss-btn-primary flex-1"
              >
                <CheckCircle2 className="h-4 w-4" />
                Verify &amp; Check In
              </button>
            </div>
          </form>

          {result && style && (
            <div className={`rounded-[24px] border-2 p-6 space-y-4 ${style.box}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-extrabold">
                  {OutcomeIcon && <OutcomeIcon className="h-5 w-5" />}
                  {style.badge}
                </span>
                {result.status && <StatusBadge value={result.status} />}
              </div>
              <p className="text-sm font-medium">{result.message}</p>

              {result.bookingReference && (
                <div className="grid gap-3 rounded-2xl bg-white/80 p-4 text-xs text-slate-700 sm:grid-cols-2">
                  <div>
                    <p className="font-bold text-slate-400">Reference</p>
                    <p className="font-mono text-sm font-extrabold text-cobalt">{result.bookingReference}</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <User className="mt-0.5 h-3.5 w-3.5 text-cobalt" />
                    <div>
                      <p className="font-bold text-slate-400">Attendee</p>
                      <p className="font-bold">{result.attendeeName}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 text-cobalt" />
                    <div>
                      <p className="font-bold text-slate-400">Resource</p>
                      <p className="font-bold">{result.resourceName}</p>
                      <p className="text-[11px] text-slate-500">{result.building}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar className="mt-0.5 h-3.5 w-3.5 text-cobalt" />
                    <div>
                      <p className="font-bold text-slate-400">Slot (IST)</p>
                      <p className="font-bold">{formatDate(result.bookingDate)}</p>
                      <p className="font-mono text-[11px]">{formatTime(result.startTime)} – {formatTime(result.endTime)} ({result.seatsReserved} seat{result.seatsReserved > 1 ? 's' : ''})</p>
                    </div>
                  </div>
                </div>
              )}

              {result.outcome === 'VALID' && (
                <button type="button" onClick={handleCheckIn} disabled={busy} className="ss-btn-radium w-full">
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Desk Check-In Now
                </button>
              )}
            </div>
          )}
        </div>

        <div className="ss-card p-5 lg:col-span-5">
          <h2 className="text-sm font-extrabold text-cobalt-ink">Session Scan Log</h2>
          <p className="mt-0.5 text-xs text-slate-500">Cleared automatically when you leave or refresh (no tokens stored).</p>
          {recentScans.length === 0 ? (
            <p className="mt-6 rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-400">No scans yet in this session.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {recentScans.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-cobalt">{item.ref}</p>
                    <p className="truncate text-[11px] text-slate-500">{item.resource}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-700">{item.outcome}</p>
                    <p className="text-[10px] text-slate-400">{item.at}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

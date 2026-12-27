import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Calendar, CalendarPlus, CheckCircle2, Clock, Copy, MapPin } from 'lucide-react';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/StatusBadge';
import { formatDate, formatTime } from '../../utils/formatters';
import { downloadBookingIcs } from '../../utils/calendarIcs';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export function QrPassModal({ booking, open, onClose, onUpdated }) {
  const toast = useToast();
  const [checkingIn, setCheckingIn] = useState(false);

  if (!booking) return null;

  const copyRef = () => {
    if (!navigator.clipboard?.writeText) {
      toast.info(`Reference: ${booking.bookingReference}`);
      return;
    }
    navigator.clipboard.writeText(booking.bookingReference)
      .then(() => toast.success('Booking reference copied.'))
      .catch(() => toast.info(`Reference: ${booking.bookingReference}`));
  };

  const handleCheckIn = async () => {
    setCheckingIn(true);
    try {
      const res = await slotSyncApi.checkInBooking(booking.qrToken);
      toast.success('Check-in recorded successfully!');
      onUpdated?.(res.data?.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Digital QR Check-In Pass"
      subtitle="Present this pass at the resource desk or confirm self check-in."
      maxWidth="max-w-md"
    >
      <div className="space-y-5">
        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-gradient-to-b from-brand-lavender/60 to-white p-6">
          <div className="rounded-2xl bg-white p-4 shadow-md">
            <QRCodeSVG
              value={JSON.stringify({
                ref: booking.bookingReference,
                token: booking.qrToken,
                resource: booking.resourceCode,
              })}
              size={180}
              level="M"
              fgColor="#0B1120"
            />
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span className="font-mono text-sm font-bold tracking-wider text-brand-slate">
              {booking.bookingReference}
            </span>
            <button
              type="button"
              onClick={copyRef}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-primary"
              aria-label="Copy booking reference"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2">
            <StatusBadge value={booking.status} />
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl bg-slate-50 p-4 text-sm">
          <p className="font-bold text-brand-slate">{booking.resourceName}</p>
          <div className="flex items-center gap-2 text-slate-600">
            <MapPin className="h-4 w-4 text-brand-secondary" />
            <span>{booking.building}{booking.roomNumber ? ` · ${booking.roomNumber}` : ''}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            <Calendar className="h-4 w-4 text-brand-primary" />
            <span>{formatDate(booking.bookingDate)}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            <Clock className="h-4 w-4 text-brand-accent" />
            <span>{formatTime(booking.startTime)} – {formatTime(booking.endTime)} ({booking.seatsReserved} seat{booking.seatsReserved > 1 ? 's' : ''})</span>
          </div>
        </div>

        {(() => {
          // Check-in window matches backend rule: [start - 15 min, end] in IST (UTC+05:30)
          const parseIstMs = (dateStr, timeStr) => {
            if (!dateStr || !timeStr) return null;
            const hhmmss = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
            return Date.parse(`${dateStr}T${hhmmss}+05:30`);
          };
          const startMs = parseIstMs(booking.bookingDate, booking.startTime);
          const endMs = parseIstMs(booking.bookingDate, booking.endTime);
          const nowMs = Date.now();
          const inWindow = startMs !== null && endMs !== null
            && nowMs >= startMs - 15 * 60 * 1000
            && nowMs <= endMs;
          const tooEarly = startMs !== null && nowMs < startMs - 15 * 60 * 1000;

          return (
            <div className="space-y-3">
              {booking.status === 'CONFIRMED' && !inWindow && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  {tooEarly
                    ? 'Check-in opens 15 minutes before the slot starts (IST).'
                    : 'The check-in window for this reservation has closed.'}
                </p>
              )}
              <div className="flex flex-wrap gap-2.5">
                {booking.status === 'CONFIRMED' && inWindow && (
                  <button
                    type="button"
                    onClick={handleCheckIn}
                    disabled={checkingIn}
                    className="ss-btn-primary flex-1"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {checkingIn ? 'Checking in...' : 'Check In Now'}
                  </button>
                )}
                {booking.status !== 'CANCELLED' && booking.status !== 'REJECTED' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (downloadBookingIcs(booking)) {
                        toast.success('Downloaded .ics calendar invite.');
                      }
                    }}
                    className="ss-btn-secondary flex-1"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    Add to Calendar
                  </button>
                )}
                <button type="button" onClick={onClose} className="ss-btn-secondary flex-1">
                  Close
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </Modal>
  );
}

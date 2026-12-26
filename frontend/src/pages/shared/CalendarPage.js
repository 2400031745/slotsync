import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { QrPassModal } from '../../components/booking/QrPassModal';
import { formatTime } from '../../utils/formatters';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage() {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [bookings, setBookings] = useState([]);
  const [selected, setSelected] = useState(null);

  const loadBookings = useCallback(() => {
    slotSyncApi.getMyBookings({ tab: 'ALL', page: 0, size: 100 })
      .then((res) => setBookings(res.data?.data?.content || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const byDate = useMemo(() => {
    const map = {};
    bookings.forEach((b) => {
      if (!map[b.bookingDate]) map[b.bookingDate] = [];
      map[b.bookingDate].push(b);
    });
    return map;
  }, [bookings]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-slate sm:text-3xl">Reservation Calendar</h1>
          <p className="mt-1 text-sm text-slate-500">Click any reservation pill to inspect your booking and QR check-in pass.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setCursor(new Date(year, month - 1, 1))} className="ss-btn-secondary px-3 py-2" aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[150px] text-center text-sm font-bold text-brand-slate">{monthLabel}</span>
          <button type="button" onClick={() => setCursor(new Date(year, month + 1, 1))} className="ss-btn-secondary px-3 py-2" aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="ss-card overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
        <div className="grid grid-cols-7 border-b border-surface-border bg-slate-50 text-center text-xs font-bold uppercase tracking-wide text-slate-500">
          {DAYS.map((d) => <div key={d} className="py-3">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
          {cells.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="min-h-[96px] bg-slate-50/40 p-2" />;
            const key = `${year}-${pad(month + 1)}-${pad(day)}`;
            const items = byDate[key] || [];
            const now = new Date();
            const localToday = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
            const isToday = key === localToday;
            return (
              <div key={key} className={`min-h-[104px] p-2 ${isToday ? 'bg-brand-lavender/35' : 'bg-white'}`}>
                <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${isToday ? 'bg-brand-primary text-white' : 'text-slate-700'}`}>
                  {day}
                </span>
                <div className="mt-1 space-y-1">
                  {items.slice(0, 3).map((b) => {
                    const cls = b.status === 'CANCELLED' || b.status === 'REJECTED'
                      ? 'bg-slate-100 text-slate-500 line-through'
                      : b.status === 'PENDING_APPROVAL'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-indigo-100 text-brand-primary';
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelected(b)}
                        className={`block w-full truncate rounded-lg px-1.5 py-0.5 text-left text-[10px] font-semibold ${cls}`}
                        title={`${b.resourceName} (${formatTime(b.startTime)})`}
                      >
                        {formatTime(b.startTime).replace(' ', '')} {b.resourceCode}
                      </button>
                    );
                  })}
                  {items.length > 3 && <p className="text-[10px] font-semibold text-slate-400">+{items.length - 3} more</p>}
                </div>
              </div>
            );
          })}
        </div>
          </div>
        </div>
      </div>

      <QrPassModal
        booking={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        onUpdated={() => { setSelected(null); loadBookings(); }}
      />
    </div>
  );
}

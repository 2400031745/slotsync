import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  GraduationCap,
  LayoutGrid,
  ListChecks,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { QrPassModal } from '../../components/booking/QrPassModal';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { useTheme } from '../../context/ThemeContext';
import { formatDate, formatTime } from '../../utils/formatters';
import {
  ACADEMIC_YEARS,
  BATCH_OPTIONS_BY_YEAR,
  EVENT_TYPE_META,
  KL_ACADEMIC_EVENTS,
  eventCoversDate,
  eventMatchesBatch,
} from '../../data/klAcademicCalendar';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const VIEW_MODES = [
  { id: 'year', label: 'Year Atlas', icon: LayoutGrid },
  { id: 'month', label: 'Month Grid', icon: CalendarDays },
  { id: 'timeline', label: 'Timeline', icon: ListChecks },
];

const pad = (n) => String(n).padStart(2, '0');

function downloadAcademicIcs(ev) {
  const clean = (iso) => iso.replace(/-/g, '');
  const endObj = new Date(`${ev.endDate}T00:00:00`);
  endObj.setDate(endObj.getDate() + 1);
  const endInclusive = `${endObj.getFullYear()}${pad(endObj.getMonth() + 1)}${pad(endObj.getDate())}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SlotSync KL University//Academic Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${ev.id}@slotsync.klu`,
    `DTSTART;VALUE=DATE:${clean(ev.startDate)}`,
    `DTEND;VALUE=DATE:${endInclusive}`,
    `SUMMARY:${ev.title}`,
    `LOCATION:${ev.venue || 'KL University Green Fields'}`,
    `DESCRIPTION:${(ev.description || '').replace(/\n/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CalendarPage() {
  const { isDark } = useTheme();
  const [academicYear, setAcademicYear] = useState('2026-27');
  const [batch, setBatch] = useState('ALL');
  const [semesterFilter, setSemesterFilter] = useState('ALL'); // ALL | ODD | EVEN
  const [typeFilter, setTypeFilter] = useState('ALL'); // ALL | ACADEMIC | EXAM | FEST | HOLIDAY | BOOKING
  const [viewMode, setViewMode] = useState('year'); // year | month | timeline

  const [cursor, setCursor] = useState(() => new Date(2026, 11, 1));
  const [selectedDay, setSelectedDay] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  });
  const [bookings, setBookings] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);

  const loadBookings = useCallback(() => {
    slotSyncApi
      .getMyBookings({ tab: 'ALL', page: 0, size: 100 })
      .then((res) => setBookings(res.data?.data?.content || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const yearConfig = useMemo(
    () => ACADEMIC_YEARS.find((y) => y.id === academicYear) || ACADEMIC_YEARS[0],
    [academicYear]
  );

  const batchOptions = BATCH_OPTIONS_BY_YEAR[academicYear] || BATCH_OPTIONS_BY_YEAR['2026-27'];

  // Keep selected batch valid when toggling academic years
  const handleYearChange = (nextYear) => {
    setAcademicYear(nextYear);
    const validIds = (BATCH_OPTIONS_BY_YEAR[nextYear] || []).map((b) => b.id);
    if (!validIds.includes(batch)) setBatch('ALL');
    const yCfg = ACADEMIC_YEARS.find((y) => y.id === nextYear);
    if (yCfg) {
      setCursor(new Date(yCfg.startYear, 6, 1)); // jump cleanly to July start
    }
  };

  // Filtered KL Academic Events for active Year, Batch, Semester, and Type
  const filteredAcademicEvents = useMemo(() => {
    return KL_ACADEMIC_EVENTS.filter((ev) => {
      if (ev.academicYear !== academicYear) return false;
      if (!eventMatchesBatch(ev, batch)) return false;
      if (semesterFilter !== 'ALL' && ev.semester !== semesterFilter) return false;
      if (typeFilter !== 'ALL' && typeFilter !== 'BOOKING' && ev.type !== typeFilter) return false;
      if (typeFilter === 'BOOKING') return false;
      return true;
    }).sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [academicYear, batch, semesterFilter, typeFilter]);

  const bookingsByDate = useMemo(() => {
    if (typeFilter !== 'ALL' && typeFilter !== 'BOOKING') return {};
    const map = {};
    bookings.forEach((b) => {
      if (!map[b.bookingDate]) map[b.bookingDate] = [];
      map[b.bookingDate].push(b);
    });
    return map;
  }, [bookings, typeFilter]);

  const stats = useMemo(() => {
    const exams = filteredAcademicEvents.filter((e) => e.type === 'EXAM').length;
    const fests = filteredAcademicEvents.filter((e) => e.type === 'FEST').length;
    const holidays = filteredAcademicEvents.filter((e) => e.type === 'HOLIDAY').length;
    const activeYrStart = `${yearConfig.startYear}-06-25`;
    const activeYrEnd = `${yearConfig.endYear}-06-24`;
    const yrBookings = bookings.filter(
      (b) => b.bookingDate >= activeYrStart && b.bookingDate <= activeYrEnd
    ).length;
    return { total: filteredAcademicEvents.length, exams, fests, holidays, yrBookings };
  }, [filteredAcademicEvents, bookings, yearConfig]);

  // Month Grid helpers
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const selectedDayAcademic = useMemo(
    () => filteredAcademicEvents.filter((ev) => eventCoversDate(ev, selectedDay)),
    [filteredAcademicEvents, selectedDay]
  );
  const selectedDayBookings = bookingsByDate[selectedDay] || [];

  const openMonth = (yr, moIdx) => {
    setCursor(new Date(yr, moIdx, 1));
    setSelectedDay(`${yr}-${pad(moIdx + 1)}-01`);
    setViewMode('month');
  };

  return (
    <div className="space-y-6 pb-8">
      {/* 1. Animated KL Academic Calendar Banner */}
      <PageSceneBanner
        scene="calendar"
        eyebrow="KL Academic Schedule · Green Fields"
        title="Academic Calendar & Planner"
        subtitle="Switch between academic years and student batches (Y22–Y26) to see exams, fests, holidays, and your room bookings together."
        action={
          <div
            className="inline-flex items-center rounded-2xl border border-cobalt/15 bg-white/80 p-1 backdrop-blur-md dark:border-blue-400/25 dark:bg-[#09152B]/85"
            role="tablist"
            aria-label="Calendar view mode"
          >
            {VIEW_MODES.map(({ id, label, icon: Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                    active
                      ? 'text-white dark:ss-on-radium'
                      : 'text-slate-600 hover:text-cobalt dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="kl-cal-view-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-cobalt to-cobalt-bright shadow-sm dark:from-radium dark:to-emerald-300"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10 hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </div>
        }
      />

      {/* 2. Interactive Year + Batch + Semester + Type Control Deck */}
      <div className="ss-glass space-y-4 rounded-[26px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Academic Year Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.09em] text-slate-500 dark:text-blue-200/75">
              <GraduationCap className="h-3.5 w-3.5 text-cobalt dark:text-radium" />
              Year
            </span>
            {ACADEMIC_YEARS.map((yr) => {
              const active = academicYear === yr.id;
              return (
                <button
                  key={yr.id}
                  type="button"
                  onClick={() => handleYearChange(yr.id)}
                  className={`ss-explorer-chip ${active ? 'ss-explorer-chip-active' : ''}`}
                >
                  {yr.label}
                </button>
              );
            })}

            <div className="mx-1 hidden h-5 w-px bg-cobalt/15 dark:bg-blue-400/20 sm:block" />

            {/* Semester Toggle */}
            {['ALL', 'ODD', 'EVEN'].map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => setSemesterFilter(sem)}
                className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-all ${
                  semesterFilter === sem
                    ? 'border-cobalt bg-cobalt/15 text-cobalt dark:border-radium dark:bg-radium/20 dark:text-radium'
                    : 'border-cobalt/15 bg-white/70 text-slate-500 hover:text-cobalt dark:border-blue-400/20 dark:bg-[#0D1E3E]/70 dark:text-slate-300'
                }`}
              >
                {sem === 'ALL' ? 'Both Sems' : sem === 'ODD' ? 'Odd Sem' : 'Even Sem'}
              </button>
            ))}
          </div>

          {/* Crisp Mini Year Counters */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">
              {stats.exams} Exams
            </span>
            <span className="rounded-full bg-purple-50 px-2.5 py-1 text-purple-700 dark:bg-purple-500/20 dark:text-purple-200">
              {stats.fests} Fests
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">
              {stats.holidays} Holidays
            </span>
            <span className="rounded-full bg-sky-50 px-2.5 py-1 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200">
              {stats.yrBookings} My Bookings
            </span>
          </div>
        </div>

        {/* Batch Selector Strip (Y26 / Y25 / Y24 / Y23 / Y22) */}
        <div className="ss-no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          {batchOptions.map((b) => {
            const active = batch === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBatch(b.id)}
                className={`group flex shrink-0 flex-col rounded-2xl border px-3.5 py-2 text-left transition-all ${
                  active
                    ? 'border-cobalt bg-gradient-to-br from-cobalt to-cobalt-bright text-white shadow-cobalt-glow dark:border-radium dark:from-radium dark:to-emerald-300 dark:ss-on-radium'
                    : 'border-cobalt/15 bg-white/75 text-cobalt-ink hover:border-cobalt/40 dark:border-blue-400/20 dark:bg-[#0B1A38]/80 dark:text-white dark:hover:border-radium/50'
                }`}
              >
                <span className="text-xs font-extrabold leading-tight">{b.label}</span>
                <span className={`text-[10px] font-medium ${active ? 'opacity-85' : 'text-slate-500 dark:text-blue-200/70'}`}>
                  {b.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Event Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setTypeFilter('ALL')}
            className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-all ${
              typeFilter === 'ALL'
                ? 'border-cobalt bg-cobalt text-white dark:border-radium dark:bg-radium dark:ss-on-radium'
                : 'border-cobalt/15 bg-white/75 text-slate-600 dark:border-blue-400/20 dark:bg-[#0D1E3E]/75 dark:text-slate-300'
            }`}
          >
            All Events
          </button>
          {Object.entries(EVENT_TYPE_META).map(([key, meta]) => {
            const active = typeFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(active ? 'ALL' : key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-all ${
                  active
                    ? 'border-cobalt bg-cobalt text-white dark:border-radium dark:bg-radium dark:ss-on-radium'
                    : 'border-cobalt/15 bg-white/75 text-slate-600 hover:border-cobalt/40 dark:border-blue-400/20 dark:bg-[#0D1E3E]/75 dark:text-slate-300'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: isDark ? meta.darkDot : meta.dot }}
                />
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3A. YEAR ATLAS (12-Month Full Academic Overview: Jul -> Jun) */}
      {viewMode === 'year' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {yearConfig.monthsOrder.map(([yr, moIdx], idx) => {
            const monthStart = `${yr}-${pad(moIdx + 1)}-01`;
            const daysInM = new Date(yr, moIdx + 1, 0).getDate();
            const monthEnd = `${yr}-${pad(moIdx + 1)}-${pad(daysInM)}`;
            const monthAcademic = filteredAcademicEvents.filter(
              (ev) => ev.startDate <= monthEnd && ev.endDate >= monthStart
            );
            const monthBookings =
              typeFilter === 'ALL' || typeFilter === 'BOOKING'
                ? bookings.filter((b) => b.bookingDate >= monthStart && b.bookingDate <= monthEnd)
                : [];
            const isOdd = moIdx >= 6 || moIdx === 5;
            const hasFest = monthAcademic.some((e) => e.type === 'FEST');
            const hasExam = monthAcademic.some((e) => e.type === 'EXAM');
            const intensity = Math.min(100, (monthAcademic.length + monthBookings.length) * 24);

            return (
              <motion.button
                key={`${yr}-${moIdx}`}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.24) }}
                onClick={() => openMonth(yr, moIdx)}
                className="ss-venue-card group flex flex-col justify-between rounded-[24px] p-4 text-left hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-base font-extrabold text-cobalt-ink group-hover:text-cobalt dark:text-white dark:group-hover:text-radium">
                        {FULL_MONTHS[moIdx]} <span className="text-xs font-semibold text-slate-400">{yr}</span>
                      </p>
                      <span className="text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400 dark:text-blue-200/60">
                        {moIdx === 5 ? 'Transition' : isOdd ? 'Odd Sem' : 'Even Sem'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {hasFest && <Sparkles className="h-3.5 w-3.5 text-purple-500 dark:text-purple-300" />}
                      {hasExam && <span className="h-2 w-2 rounded-full bg-rose-500" title="Exam window" />}
                    </div>
                  </div>

                  {/* Mini visual activity bar */}
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-cobalt/10 dark:bg-blue-400/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cobalt via-cobalt-bright to-radium transition-all duration-500"
                      style={{ width: `${intensity}%` }}
                    />
                  </div>

                  {/* Up to 3 crisp event ribbons */}
                  <div className="mt-3 space-y-1.5">
                    {monthAcademic.slice(0, 3).map((ev) => {
                      const meta = EVENT_TYPE_META[ev.type];
                      return (
                        <div
                          key={ev.id}
                          className={`truncate rounded-lg border px-2 py-1 text-[10px] font-bold ${meta.pill}`}
                        >
                          {ev.startDate.slice(8)} {SHORT_MONTHS[moIdx]} · {ev.title}
                        </div>
                      );
                    })}
                    {monthBookings.slice(0, monthAcademic.length >= 3 ? 0 : 3 - monthAcademic.length).map((b) => (
                      <div
                        key={`mb-${b.id}`}
                        className={`truncate rounded-lg border px-2 py-1 text-[10px] font-bold ${EVENT_TYPE_META.BOOKING.pill}`}
                      >
                        {b.bookingDate.slice(8)} · {b.resourceCode} ({formatTime(b.startTime)})
                      </div>
                    ))}
                    {monthAcademic.length + monthBookings.length === 0 && (
                      <p className="py-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Regular instruction / open dates
                      </p>
                    )}
                    {monthAcademic.length + monthBookings.length > 3 && (
                      <p className="text-[10px] font-bold text-cobalt dark:text-radium">
                        +{monthAcademic.length + monthBookings.length - 3} more →
                      </p>
                    )}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* 3B. MONTH GRID + DAY SPOTLIGHT INSPECTOR */}
      {viewMode === 'month' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="ss-glass-strong overflow-hidden rounded-[28px] lg:col-span-8">
            <div className="flex items-center justify-between border-b border-cobalt/10 px-5 py-4 dark:border-blue-400/20">
              <button
                type="button"
                onClick={() => setCursor(new Date(year, month - 1, 1))}
                className="ss-btn-secondary px-3 py-1.5 text-xs"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="text-center">
                <h2 className="text-base font-extrabold text-cobalt-ink dark:text-white">
                  {FULL_MONTHS[month]} {year}
                </h2>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-blue-200/70">
                  {academicYear} · {batch === 'ALL' ? 'All KL Batches' : `${batch} Cohort`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCursor(new Date(year, month + 1, 1))}
                className="ss-btn-secondary px-3 py-1.5 text-xs"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[600px]">
                <div className="grid grid-cols-7 border-b border-cobalt/10 bg-slate-50/70 text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:border-blue-400/15 dark:bg-[#08152C]/70 dark:text-blue-200/70">
                  {DAYS.map((d) => (
                    <div key={d} className="py-2.5">{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-blue-400/10">
                  {cells.map((day, idx) => {
                    if (!day) return <div key={`e-${idx}`} className="min-h-[92px] bg-slate-50/40 p-2 dark:bg-[#061022]/40" />;
                    const iso = `${year}-${pad(month + 1)}-${pad(day)}`;
                    const dayAcademic = filteredAcademicEvents.filter((ev) => eventCoversDate(ev, iso));
                    const dayBkgs = bookingsByDate[iso] || [];
                    const isSelected = selectedDay === iso;
                    const now = new Date();
                    const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                    const isToday = iso === todayIso;

                    return (
                      <div
                        key={iso}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedDay(iso)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedDay(iso);
                          }
                        }}
                        className={`min-h-[96px] cursor-pointer p-1.5 transition-colors ${
                          isSelected
                            ? 'bg-cobalt/10 ring-2 ring-inset ring-cobalt dark:bg-radium/10 dark:ring-radium'
                            : isToday
                            ? 'bg-cobalt-ice/40 dark:bg-blue-500/15'
                            : 'hover:bg-cobalt-ice/25 dark:hover:bg-white/5'
                        }`}
                      >
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                            isToday
                              ? 'bg-cobalt text-white dark:bg-radium dark:ss-on-radium'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {day}
                        </span>

                        <div className="mt-1 space-y-0.5">
                          {dayAcademic.slice(0, 2).map((ev) => (
                            <div
                              key={ev.id}
                              className={`truncate rounded px-1.5 py-0.5 text-[9px] font-bold border ${EVENT_TYPE_META[ev.type].pill}`}
                              title={ev.title}
                            >
                              {ev.title}
                            </div>
                          ))}
                          {dayBkgs.slice(0, dayAcademic.length >= 2 ? 0 : 2 - dayAcademic.length).map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBooking(b);
                              }}
                              className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[9px] font-bold ${EVENT_TYPE_META.BOOKING.pill}`}
                            >
                              {formatTime(b.startTime).replace(' ', '')} {b.resourceCode}
                            </button>
                          ))}
                          {dayAcademic.length + dayBkgs.length > 2 && (
                            <p className="px-1 text-[9px] font-bold text-cobalt dark:text-radium">
                              +{dayAcademic.length + dayBkgs.length - 2} more
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Day Spotlight Side Drawer */}
          <div className="ss-glass-strong flex flex-col gap-4 rounded-[28px] p-5 lg:col-span-4">
            <div className="border-b border-cobalt/10 pb-3 dark:border-blue-400/20">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-cobalt dark:text-radium">
                Selected Date
              </p>
              <h3 className="mt-0.5 text-lg font-extrabold text-cobalt-ink dark:text-white">
                {formatDate(selectedDay)}
              </h3>
            </div>

            {selectedDayAcademic.length === 0 && selectedDayBookings.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                <CalendarIcon className="h-8 w-8 text-cobalt/35 dark:text-blue-300/35" />
                <p className="mt-2 text-sm font-bold text-slate-600 dark:text-slate-300">No events on this day</p>
                <p className="mt-1 text-xs text-slate-400">Pick another highlighted day or browse the Year Atlas.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayAcademic.map((ev) => {
                  const meta = EVENT_TYPE_META[ev.type];
                  return (
                    <div key={ev.id} className="rounded-2xl border border-cobalt/15 bg-white/75 p-3.5 dark:border-blue-400/20 dark:bg-[#0B1A38]/80">
                      <div className="flex items-start justify-between gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-[9px] font-extrabold ${meta.pill}`}>
                          {meta.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => downloadAcademicIcs(ev)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-cobalt/10 hover:text-cobalt dark:hover:bg-white/10 dark:hover:text-radium"
                          title="Export .ics"
                          aria-label={`Download ${ev.title} calendar file`}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <h4 className="mt-2 text-sm font-extrabold text-cobalt-ink dark:text-white">{ev.title}</h4>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{ev.description}</p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-500 dark:text-blue-200/75">
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3 text-cobalt dark:text-radium" /> {ev.venue}</span>
                        <span>· {ev.batches.join(', ')}</span>
                      </div>
                    </div>
                  );
                })}

                {selectedDayBookings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBooking(b)}
                    className="w-full rounded-2xl border border-sky-200 bg-sky-50/75 p-3.5 text-left transition-all hover:border-cobalt dark:border-sky-400/30 dark:bg-sky-500/15"
                  >
                    <span className={`rounded-full border px-2 py-0.5 text-[9px] font-extrabold ${EVENT_TYPE_META.BOOKING.pill}`}>
                      My Booking · {b.status}
                    </span>
                    <h4 className="mt-2 text-sm font-extrabold text-cobalt-ink dark:text-white">{b.resourceName}</h4>
                    <p className="mt-1 font-mono text-xs text-cobalt dark:text-radium">
                      {formatTime(b.startTime)} – {formatTime(b.endTime)} · {b.bookingReference}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3C. EDITORIAL SEMESTER TIMELINE */}
      {viewMode === 'timeline' && (
        <div className="space-y-4">
          {filteredAcademicEvents.length === 0 ? (
            <div className="ss-glass rounded-3xl p-10 text-center text-sm font-medium text-slate-500 dark:text-slate-300">
              No academic milestones match your current filters. Switch semester or category to view more.
            </div>
          ) : (
            <div className="relative space-y-3 pl-5 before:absolute before:bottom-3 before:left-2 before:top-3 before:w-[2px] before:bg-gradient-to-b before:from-cobalt before:via-cobalt-bright before:to-radium">
              {filteredAcademicEvents.map((ev, idx) => {
                const meta = EVENT_TYPE_META[ev.type];
                const sameDay = ev.startDate === ev.endDate;
                return (
                  <motion.div
                    key={ev.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(idx * 0.025, 0.25) }}
                    className="ss-venue-card relative flex flex-wrap items-center justify-between gap-4 rounded-[22px] p-4 sm:p-5"
                  >
                    <span
                      className="absolute -left-[22px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white dark:border-[#050C1B]"
                      style={{ backgroundColor: isDark ? meta.darkDot : meta.dot }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${meta.pill}`}>
                          {meta.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-blue-100">
                          {ev.semester === 'ODD' ? 'Odd Sem' : 'Even Sem'}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-cobalt dark:text-radium">
                          {ev.batches.join(' · ')}
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold text-cobalt-ink dark:text-white">{ev.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{ev.description}</p>
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-blue-200/75">
                        <MapPin className="h-3.5 w-3.5 text-cobalt dark:text-radium" />
                        {ev.venue}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="rounded-2xl border border-cobalt/15 bg-white/80 px-3.5 py-2 text-right dark:border-blue-400/20 dark:bg-[#0B1A38]/80">
                        <p className="text-xs font-extrabold text-cobalt-ink dark:text-white">
                          {formatDate(ev.startDate)}
                        </p>
                        {!sameDay && (
                          <p className="text-[10px] font-semibold text-slate-500 dark:text-blue-200/70">
                            to {formatDate(ev.endDate)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadAcademicIcs(ev)}
                        className="ss-btn-secondary px-3 py-2 text-xs"
                        aria-label={`Add ${ev.title} to calendar`}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Honest reference disclaimer */}
      <p className="rounded-2xl border border-cobalt/10 bg-white/60 px-4 py-2.5 text-center text-[11px] font-medium text-slate-500 dark:border-blue-400/15 dark:bg-[#0B1730]/60 dark:text-blue-200/70">
        KL University academic dates shown above are a reference schedule based on published Y22–Y26 cohort patterns. Always confirm final exam dates and circulars on official KL ERP.
      </p>

      <QrPassModal
        booking={selectedBooking}
        open={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        onUpdated={() => {
          setSelectedBooking(null);
          loadBookings();
        }}
      />
    </div>
  );
}

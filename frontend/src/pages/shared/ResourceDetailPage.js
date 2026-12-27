import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  Repeat,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage, resolveAssetUrl } from '../../services/api';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { QrPassModal } from '../../components/booking/QrPassModal';
import { GlassPublicHeader, AmbientCanvas } from '../../components/common/GlassShell';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { VenueBlueprintGraphic, CapacityArcGauge } from '../../components/resources/VenueVectorGraphics';
import { generateIdempotencyKey } from '../../utils/calendarIcs';
import { formatDate, formatTime, tomorrowIso } from '../../utils/formatters';

export function ResourceDetailPage({ standalone = false, backTo = '/explore' }) {
  const { id } = useParams();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [detail, setDetail] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [companions, setCompanions] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [availLoading, setAvailLoading] = useState(false);

  const [selectedDate, setSelectedDate] = useState(tomorrowIso());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [seatsRequested, setSeatsRequested] = useState(1);
  const [purpose, setPurpose] = useState('');
  const [urgencyLevel, setUrgencyLevel] = useState('NORMAL');
  const [submitting, setSubmitting] = useState(false);

  const [conflict, setConflict] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [joiningWl, setJoiningWl] = useState(false);

  // Faculty/Admin/DEV recurring weekly series state
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurEndDate, setRecurEndDate] = useState(tomorrowIso());
  const [recurPreview, setRecurPreview] = useState(null);
  const [previewingRecur, setPreviewingRecur] = useState(false);
  const canUseRecurring = user && ['FACULTY', 'ADMIN', 'DEV'].includes(user.role);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      slotSyncApi.getResourceDetail(id),
      slotSyncApi.getResourceCompanions(id).catch(() => ({ data: { data: [] } })),
    ])
      .then(([dRes, cRes]) => {
        setDetail(dRes.data?.data);
        setCompanions(cRes.data?.data || []);
      })
      .catch(() => toast.error('Could not load resource details.'))
      .finally(() => setLoading(false));

    if (isAuthenticated) {
      slotSyncApi.getFavoriteIds()
        .then((res) => setIsFavorite((res.data?.data || []).includes(Number(id))))
        .catch(() => {});
    }
  }, [id, toast, isAuthenticated]);

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      toast.info('Sign in to bookmark spaces.');
      return;
    }
    try {
      const res = await slotSyncApi.toggleFavorite(Number(id));
      setIsFavorite(Boolean(res.data?.data?.favorited));
      toast.success(res.data?.data?.favorited ? 'Saved to favorites!' : 'Removed from favorites.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const loadAvailability = useCallback(() => {
    if (!id || !selectedDate) return;
    setAvailLoading(true);
    slotSyncApi.getResourceAvailability(id, selectedDate)
      .then((res) => setAvailability(res.data?.data))
      .catch(() => setAvailability(null))
      .finally(() => setAvailLoading(false));
  }, [id, selectedDate]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const resource = detail?.resource;

  const handleBook = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info('Please sign in to complete your reservation.');
      navigate('/login', { state: { from: `/resources/${id}` } });
      return;
    }
    if (!purpose.trim() || purpose.trim().length < 3) {
      toast.warning('Please enter a brief purpose for your reservation.');
      return;
    }
    setSubmitting(true);
    setConflict(null);
    setRecurPreview(null);
    try {
      if (isRecurring && canUseRecurring) {
        const res = await slotSyncApi.createRecurringBooking({
          resourceId: Number(id),
          startDate: selectedDate,
          endDate: recurEndDate,
          startTime: startTime.length === 5 ? `${startTime}:00` : startTime,
          endTime: endTime.length === 5 ? `${endTime}:00` : endTime,
          purpose: purpose.trim(),
          attendeeCount: Number(seatsRequested),
          seatsRequested: Number(seatsRequested),
        });
        const list = res.data?.data || [];
        if (list.length > 0) setConfirmedBooking(list[0]);
        setPurpose('');
        toast.success(res.data?.message || `Created ${list.length} recurring bookings!`);
        loadAvailability();
      } else {
        const payload = {
          resourceId: Number(id),
          bookingDate: selectedDate,
          startTime: startTime.length === 5 ? `${startTime}:00` : startTime,
          endTime: endTime.length === 5 ? `${endTime}:00` : endTime,
          purpose: purpose.trim(),
          attendeeCount: Number(seatsRequested),
          seatsRequested: Number(seatsRequested),
        };
        const res = await slotSyncApi.createBooking(payload, generateIdempotencyKey('bk'));
        const created = res.data?.data;
        setConfirmedBooking(created);
        setPurpose('');
        toast.success(res.data?.message || 'Booking confirmed!');
        loadAvailability();
      }
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.error) {
        if (err.response.data.error.occurrences) {
          setRecurPreview(err.response.data.error);
          toast.warning('Recurring series aborted — review conflicting dates below.');
        } else {
          setConflict(err.response.data.error);
          toast.warning('Slot unavailable — availability refreshed with alternatives.');
        }
        loadAvailability();
      } else {
        toast.error(extractErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewRecurring = async () => {
    setPreviewingRecur(true);
    setConflict(null);
    try {
      const res = await slotSyncApi.previewRecurringBooking({
        resourceId: Number(id),
        startDate: selectedDate,
        endDate: recurEndDate,
        startTime: startTime.length === 5 ? `${startTime}:00` : startTime,
        endTime: endTime.length === 5 ? `${endTime}:00` : endTime,
        purpose: purpose.trim() || 'Faculty recurring session preview',
        attendeeCount: Number(seatsRequested),
        seatsRequested: Number(seatsRequested),
      });
      setRecurPreview(res.data?.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setPreviewingRecur(false);
    }
  };

  const applyAlternative = (alt) => {
    setSelectedDate(alt.date);
    setStartTime(alt.startTime.slice(0, 5));
    setEndTime(alt.endTime.slice(0, 5));
    setConflict(null);
    toast.info(`Selected alternative: ${formatDate(alt.date)} ${formatTime(alt.startTime)}–${formatTime(alt.endTime)}`);
  };

  const handleJoinWaitlist = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setJoiningWl(true);
    try {
      await slotSyncApi.joinWaitlist({
        resourceId: Number(id),
        requestedDate: selectedDate,
        requestedStartTime: startTime.length === 5 ? `${startTime}:00` : startTime,
        requestedEndTime: endTime.length === 5 ? `${endTime}:00` : endTime,
        seatsRequested: Number(seatsRequested),
        purpose: purpose.trim() || 'Campus resource waitlist request',
        urgencyLevel,
      });
      toast.success('Added to the priority waiting list! We will notify you if a slot opens.');
      setConflict(null);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setJoiningWl(false);
    }
  };

  const pickSlot = (slot) => {
    setStartTime(slot.startTime.slice(0, 5));
    const step = resource?.slotIncrementMinutes || 30;
    const minDur = Math.max(step, resource?.minBookingMinutes || 60);
    const [h, m] = slot.startTime.split(':').map(Number);
    const endTotal = h * 60 + m + minDur;
    const eh = String(Math.floor(endTotal / 60)).padStart(2, '0');
    const em = String(endTotal % 60).padStart(2, '0');
    setEndTime(`${eh}:${em}`);
    setConflict(null);
  };

  const body = loading ? (
    <div className="ss-glass flex min-h-[380px] items-center justify-center rounded-[30px] p-8">
      <KLCoinLoader
        size="lg"
        label="Loading space blueprint…"
        sublabel="Fetching live schedule rules, photos, and slot availability"
      />
    </div>
  ) : !resource ? (
    <div className="ss-card p-10 text-center">
      <h2 className="text-xl font-bold">Resource not found</h2>
      <Link to={backTo} className="ss-btn-primary mt-4">Back to Resources</Link>
    </div>
  ) : (
    <div className="space-y-6">
      <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-primary">
        <ArrowLeft className="h-4 w-4" />
        Back to Resource Explorer
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Details Column */}
        <div className="space-y-6 lg:col-span-7">
          <div className="ss-card overflow-hidden">
            <div className="relative h-64 sm:h-80">
              <img
                src={resolveAssetUrl(resource.imageUrl)}
                alt={resource.name}
                className="h-full w-full object-cover"
              />
              {/* Delicate Live Blueprint HUD Overlay Corner */}
              <div className="pointer-events-none absolute right-4 top-4 hidden h-28 w-44 overflow-hidden rounded-2xl border border-white/25 bg-[#041028]/55 p-2 backdrop-blur-md sm:block" aria-hidden="true">
                <VenueBlueprintGraphic slug={resource.categorySlug} variant="overlay" showFrame className="h-full w-full" />
              </div>
              <div className="pointer-events-none absolute left-4 top-4 rounded-2xl border border-white/25 bg-[#041028]/55 p-1 backdrop-blur-md">
                <CapacityArcGauge capacity={resource.capacity} bookingMode={resource.bookingMode} size={44} />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-brand-navy/80 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge value={resource.status} className="bg-white/95" />
                    <StatusBadge value={resource.bookingMode} className="bg-white/95" />
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold backdrop-blur-sm">
                      {resource.code}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleFavorite}
                    className={`rounded-full border px-3 py-1 text-xs font-bold backdrop-blur-md transition-all ${
                      isFavorite ? 'border-radium bg-radium text-cobalt-deep' : 'border-white/40 bg-white/20 text-white hover:bg-white/35'
                    }`}
                  >
                    {isFavorite ? '★ Saved' : '☆ Save Space'}
                  </button>
                </div>
                <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{resource.name}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-200">
                  <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5" /> {resource.building}{resource.floor ? ` · ${resource.floor}` : ''}{resource.roomNumber ? ` · ${resource.roomNumber}` : ''}</span>
                  <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Capacity: {resource.capacity}</span>
                  <span>Today Utilization: {detail.todayUtilizationPercent}%</span>
                </div>
              </div>
            </div>

            <div className="space-y-6 p-6">
              <div>
                <h2 className="text-base font-bold text-brand-slate">About this resource</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{resource.description}</p>
              </div>

              {resource.facilities?.length > 0 && (
                <div>
                  <h2 className="text-base font-bold text-brand-slate">Facilities & Amenities</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {resource.facilities.map((fac) => (
                      <span key={fac} className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-100 bg-brand-lavender/70 px-3 py-1.5 text-xs font-semibold text-brand-primary">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {fac}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {companions.length > 0 && (
                <div>
                  <h2 className="text-base font-bold text-cobalt-ink">Paired Companion Equipment</h2>
                  <p className="text-xs text-slate-500">Frequently booked together at KL University with {resource.name}:</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {companions.map((comp) => (
                      <Link
                        key={comp.id}
                        to={`${backTo}/${comp.id}`}
                        className="flex items-center gap-3 rounded-2xl border border-cobalt/15 bg-white/75 p-3 transition-all hover:border-cobalt hover:bg-cobalt-ice/50"
                      >
                        <img src={resolveAssetUrl(comp.imageUrl)} alt={comp.name} className="h-12 w-14 rounded-xl object-cover" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-cobalt-ink">{comp.name}</p>
                          <p className="text-[11px] text-slate-500">{comp.building} · {comp.capacity} kits</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-surface-border bg-slate-50/70 p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <Info className="h-4 w-4 text-brand-secondary" /> Booking Rules
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {resource.bookingRules || 'Follow campus reservation guidelines.'}
                  </p>
                  <p className="mt-2 text-[11px] font-semibold text-slate-500">
                    Duration: {resource.minBookingMinutes}–{resource.maxBookingMinutes} min · Grid: {resource.slotIncrementMinutes}m · Max {resource.maxAdvanceDays} days ahead
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Same-day bookings only (IST). Check in from 15 min before start until your slot ends.
                  </p>
                  {resource.requiresApproval && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                      <ShieldAlert className="h-3.5 w-3.5" /> Requires admin approval
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-surface-border bg-slate-50/70 p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <Clock className="h-4 w-4 text-brand-primary" /> Operating Hours
                  </h3>
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {(detail.schedules || []).map((s) => (
                      <li key={s.dayOfWeek} className="flex justify-between">
                        <span className="font-medium capitalize">{s.dayOfWeek.toLowerCase()}</span>
                        <span className="font-mono">{s.closed ? 'Closed' : `${s.openTime.slice(0, 5)} – ${s.closeTime.slice(0, 5)}`}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Live Availability Grid */}
          <div className="ss-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-brand-slate">Availability Timeline</h2>
                <p className="text-xs text-slate-500">
                  Click an open slot on {formatDate(selectedDate)} to populate the form.
                  {availability?.checkedAt && (
                    <span className="ml-1 font-mono text-[10px] text-cobalt">
                      (Checked {new Date(availability.checkedAt).toLocaleTimeString()})
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                <button type="button" onClick={loadAvailability} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-cobalt hover:bg-cobalt-ice">
                  <RefreshCw className="h-3 w-3" /> Refresh
                </button>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Open</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Partial</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Full / Blocked</span>
              </div>
            </div>

            {availLoading ? (
              <div className="ss-skeleton h-28 w-full" />
            ) : availability?.closed ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">This resource is closed on the selected date.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {(availability?.slots || []).map((slot) => {
                  const color = slot.status === 'AVAILABLE'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : slot.status === 'PARTIAL'
                    ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-slate-200 bg-slate-100 text-slate-400';
                  return (
                    <button
                      key={slot.startTime}
                      type="button"
                      onClick={() => pickSlot(slot)}
                      className={`rounded-xl border px-2 py-2 text-center text-[11px] font-semibold transition-colors ${color}`}
                    >
                      <div className="font-mono">{slot.startTime.slice(0, 5)}</div>
                      <div className="mt-0.5 text-[10px]">
                        {slot.status === 'PAST' ? 'Past' : slot.status === 'BLOCKED' ? 'Blocked' : `${slot.availableCapacity} free`}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Booking Form Column */}
        <div className="lg:col-span-5">
          <div className="ss-card sticky top-24 p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-slate">
              <Calendar className="h-5 w-5 text-brand-primary" />
              Reserve This Resource
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Availability is checked automatically when you confirm.
            </p>

            <form onSubmit={handleBook} className="mt-5 space-y-4">
              <div>
                <label htmlFor="bk-date" className="ss-label">Date</label>
                <input
                  id="bk-date"
                  type="date"
                  className="ss-input"
                  value={selectedDate}
                  onChange={(e) => { setSelectedDate(e.target.value); setConflict(null); }}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bk-start" className="ss-label">Start Time</label>
                  <input
                    id="bk-start"
                    type="time"
                    className="ss-input"
                    value={startTime}
                    onChange={(e) => { setStartTime(e.target.value); setConflict(null); }}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="bk-end" className="ss-label">End Time</label>
                  <input
                    id="bk-end"
                    type="time"
                    className="ss-input"
                    value={endTime}
                    onChange={(e) => { setEndTime(e.target.value); setConflict(null); }}
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="bk-seats" className="ss-label">
                  {resource.bookingMode === 'SHARED_CAPACITY' ? `Seats / Units (max ${resource.capacity})` : `Expected Attendees (max ${resource.capacity})`}
                </label>
                <input
                  id="bk-seats"
                  type="number"
                  min={1}
                  max={resource.capacity}
                  className="ss-input"
                  value={seatsRequested}
                  onChange={(e) => setSeatsRequested(Number(e.target.value))}
                  required
                />
              </div>

              <div>
                <label htmlFor="bk-purpose" className="ss-label">Purpose of Reservation</label>
                <textarea
                  id="bk-purpose"
                  rows={3}
                  placeholder="e.g., Senior capstone sprint review, ML model training..."
                  className="ss-input"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  required
                />
              </div>

              {canUseRecurring && (
                <div className="rounded-xl border border-cobalt/15 bg-cobalt-ice/40 p-3 space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-bold text-cobalt-deep cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => { setIsRecurring(e.target.checked); setRecurPreview(null); }}
                      className="h-4 w-4 rounded border-cobalt/30 text-cobalt"
                    />
                    <Repeat className="h-3.5 w-3.5" />
                    Weekly Recurring Series (Faculty / Staff · All-or-Nothing)
                  </label>
                  {isRecurring && (
                    <div className="space-y-2">
                      <div>
                        <label htmlFor="bk-recur-end" className="ss-label text-[11px]">Repeat weekly until (max 12 weeks)</label>
                        <input
                          id="bk-recur-end"
                          type="date"
                          className="ss-input text-xs"
                          min={selectedDate}
                          value={recurEndDate}
                          onChange={(e) => { setRecurEndDate(e.target.value); setRecurPreview(null); }}
                          required
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handlePreviewRecurring}
                        disabled={previewingRecur}
                        className="ss-btn-secondary w-full py-1.5 text-xs"
                      >
                        {previewingRecur ? 'Checking dates...' : 'Preview All Occurrences'}
                      </button>
                      {recurPreview?.occurrences?.length > 0 && (
                        <ul className="max-h-36 space-y-1 overflow-y-auto rounded-lg bg-white p-2 text-[11px]">
                          {recurPreview.occurrences.map((occ) => (
                            <li key={occ.date} className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold">{occ.date}</span>
                              <span className={occ.available ? 'font-bold text-emerald-700' : 'font-bold text-rose-600'}>
                                {occ.available ? 'Available' : occ.conflictType}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button type="submit" disabled={submitting || resource.status !== 'ACTIVE'} className="ss-btn-primary w-full py-3">
                {submitting ? 'Checking & Reserving...' : isRecurring ? 'Book Weekly Series' : resource.requiresApproval ? 'Submit Approval Request' : 'Confirm Reservation'}
              </button>
            </form>

            {/* Conflict + 3 Alternatives + Waitlist Engine */}
            {conflict && (
              <div className="mt-5 space-y-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <div className="flex items-start gap-2.5 text-amber-900">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-sm font-bold">Slot Unavailable</p>
                    <p className="mt-0.5 text-xs text-amber-800">{conflict.explanation}</p>
                  </div>
                </div>

                {conflict.alternatives?.length > 0 && (
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                      <Sparkles className="h-3.5 w-3.5 text-brand-primary" />
                      Top 3 Recommended Alternatives
                    </p>
                    {conflict.alternatives.map((alt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => applyAlternative(alt)}
                        className="flex w-full items-center justify-between rounded-xl border border-indigo-100 bg-white px-3.5 py-2.5 text-left transition-all hover:border-brand-primary hover:shadow-sm"
                      >
                        <div>
                          <p className="text-xs font-bold text-brand-slate">
                            {formatDate(alt.date)} · {formatTime(alt.startTime)} – {formatTime(alt.endTime)}
                          </p>
                          <p className="text-[11px] text-slate-500">{alt.reason}</p>
                        </div>
                        <span className="rounded-lg bg-brand-lavender px-2 py-1 text-[10px] font-bold text-brand-primary">
                          Select
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {conflict.waitlistEligible && (
                  <div className="space-y-2 border-t border-amber-200/80 pt-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-700">Want this exact slot?</p>
                      <select
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold"
                        value={urgencyLevel}
                        onChange={(e) => setUrgencyLevel(e.target.value)}
                      >
                        <option value="LOW">Low Urgency</option>
                        <option value="NORMAL">Normal Urgency</option>
                        <option value="HIGH">High Urgency</option>
                        {user?.role !== 'STUDENT' && <option value="CRITICAL">Critical (Faculty)</option>}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handleJoinWaitlist}
                      disabled={joiningWl}
                      className="ss-btn-secondary w-full border-brand-primary/30 text-brand-primary"
                    >
                      <Clock className="h-4 w-4" />
                      {joiningWl ? 'Joining queue...' : 'Join Smart Waiting List'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <QrPassModal
        booking={confirmedBooking}
        open={Boolean(confirmedBooking)}
        onClose={() => setConfirmedBooking(null)}
        onUpdated={(b) => setConfirmedBooking(b)}
      />
    </div>
  );

  if (!standalone) return body;

  return (
    <AmbientCanvas>
      <GlassPublicHeader
        rightSlot={
          isAuthenticated ? (
            <Link to={getHomePathForRole(user?.role)} className="ss-btn-primary text-xs">Dashboard</Link>
          ) : (
            <Link to="/login" className="ss-btn-primary text-xs">Sign In to Book</Link>
          )
        }
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{body}</main>
    </AmbientCanvas>
  );
}

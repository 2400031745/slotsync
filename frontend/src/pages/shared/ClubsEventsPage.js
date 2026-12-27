import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  MapPin,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/UIPrimitives';
import { AmbientCanvas, GlassPublicHeader } from '../../components/common/GlassShell';
import { formatDate, formatTime } from '../../utils/formatters';
import { FLAGSHIP_FESTS, getClubVisual, getEventVisual } from '../../data/klCampusShowcase';

const CLUB_FILTERS = [
  { id: 'ALL', label: 'All Clubs' },
  { id: 'TECH', label: 'Tech & Coding' },
  { id: 'CULTURAL', label: 'Cultural Arts' },
  { id: 'MEDIA', label: 'Media & Film' },
  { id: 'SPORTS', label: 'Sports & Gaming' },
  { id: 'LEADERSHIP', label: 'Literary & Social' },
];

function FestLightingOverlay({ scene }) {
  if (scene === 'surabhi') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {/* Sweeping concert stage beams */}
        <svg viewBox="0 0 600 260" className="h-full w-full opacity-55">
          <polygon points="100,260 220,0 300,0 140,260" fill="rgba(192,132,252,0.22)" className="ss-float-node" />
          <polygon points="500,260 320,0 400,0 460,260" fill="rgba(36,240,142,0.20)" className="ss-float-node" style={{ animationDelay: '-1.4s' }} />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect
              key={i}
              x={440 + i * 16}
              y={180 - ((i % 3) + 1) * 18}
              width="7"
              height={((i % 3) + 1) * 28 + 20}
              rx="3.5"
              fill={i % 2 === 0 ? '#24F08E' : '#C084FC'}
              className="ss-eq-bar"
              style={{ animationDelay: `${i * 0.14}s`, transformOrigin: `${443.5 + i * 16}px 230px` }}
            />
          ))}
        </svg>
      </div>
    );
  }
  if (scene === 'samyak') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <svg viewBox="0 0 600 260" className="h-full w-full opacity-50">
          <path d="M360 40 L480 40 L520 80 L580 80" fill="none" stroke="#24F08E" strokeWidth="1.6" strokeDasharray="8 6" className="ss-dash-flow" />
          <path d="M390 120 L490 120 L530 160 L585 160" fill="none" stroke="#63A4FF" strokeWidth="1.6" strokeDasharray="8 6" className="ss-dash-flow" />
          <circle cx="520" cy="80" r="5" fill="#24F08E" className="ss-pulse-soft" />
          <circle cx="530" cy="160" r="5" fill="#63A4FF" className="ss-pulse-soft" style={{ animationDelay: '-0.8s' }} />
        </svg>
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg viewBox="0 0 600 260" className="h-full w-full opacity-45">
        <circle cx="490" cy="120" r="88" fill="none" stroke="#24F08E" strokeWidth="1.2" strokeDasharray="6 8" className="ss-orbit" style={{ transformOrigin: '490px 120px', animationDuration: '26s' }} />
        <circle cx="490" cy="120" r="56" fill="none" stroke="#93C5FD" strokeWidth="1.1" strokeDasharray="4 6" className="ss-spin-reverse" style={{ transformOrigin: '490px 120px', animationDuration: '18s' }} />
      </svg>
    </div>
  );
}

export function ClubsEventsPage({ standalone = false }) {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('FESTS'); // FESTS | EVENTS | CLUBS
  const [festIdx, setFestIdx] = useState(0);
  const [clubFilter, setClubFilter] = useState('ALL');
  const [clubs, setClubs] = useState([]);
  const [events, setEvents] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    bookingId: '',
    clubId: '',
    maxAttendees: 60,
    category: 'WORKSHOP',
  });

  const loadAll = useCallback(async () => {
    try {
      const [cRes, eRes] = await Promise.all([
        slotSyncApi.getCampusClubs(),
        slotSyncApi.getCampusEvents(),
      ]);
      setClubs(cRes.data?.data || []);
      setEvents(eRes.data?.data || []);
      if (isAuthenticated) {
        const bRes = await slotSyncApi.getMyBookings({ tab: 'UPCOMING', page: 0, size: 30 });
        setMyBookings(bRes.data?.data?.content || []);
      }
    } catch {
      // silent
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Subtle auto-rotation of the Flagship Fest spotlight
  useEffect(() => {
    const timer = setInterval(() => {
      setFestIdx((prev) => (prev + 1) % FLAGSHIP_FESTS.length);
    }, 8500);
    return () => clearInterval(timer);
  }, []);

  const handleJoinClub = async (id) => {
    if (!isAuthenticated) {
      toast.info('Sign in to join KL SAC clubs.');
      return;
    }
    try {
      await slotSyncApi.toggleJoinClub(id);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleRsvp = async (id) => {
    if (!isAuthenticated) {
      toast.info('Sign in to RSVP for campus events.');
      return;
    }
    try {
      const res = await slotSyncApi.toggleEventRsvp(id);
      toast.success(res.data?.data?.rsvped ? 'RSVP confirmed! Notification saved.' : 'RSVP removed.');
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const submitEvent = async (e) => {
    e.preventDefault();
    setPublishing(true);
    try {
      await slotSyncApi.createCampusEvent({
        title: form.title.trim(),
        description: form.description.trim(),
        bookingId: Number(form.bookingId),
        clubId: form.clubId ? Number(form.clubId) : null,
        maxAttendees: Number(form.maxAttendees),
        category: form.category,
      });
      toast.success('Event published and linked directly to your booking!');
      setPublishOpen(false);
      setForm({ title: '', description: '', bookingId: '', clubId: '', maxAttendees: 60, category: 'WORKSHOP' });
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setPublishing(false);
    }
  };

  const filteredClubs = useMemo(() => {
    if (clubFilter === 'ALL') return clubs;
    return clubs.filter((c) => getClubVisual(c).filterKey === clubFilter);
  }, [clubs, clubFilter]);

  const activeFest = FLAGSHIP_FESTS[festIdx];
  const exploreRoute =
    user?.role === 'FACULTY'
      ? '/faculty/resources'
      : user?.role === 'STUDENT'
      ? '/student/resources'
      : '/explore';

  const content = (
    <div className="space-y-6 pb-8">
      {/* 1. CINEMATIC KL FLAGSHIP FEST SPOTLIGHT HERO */}
      <section className="relative overflow-hidden rounded-[32px] bg-[#040D20] text-white shadow-cobalt-glow">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeFest.id}
            initial={{ opacity: 0.4, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.3 }}
            transition={{ duration: 0.6 }}
            className="relative min-h-[290px] sm:min-h-[340px]"
          >
            <img
              src={activeFest.image}
              alt={activeFest.name}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className={`absolute inset-0 bg-gradient-to-r ${activeFest.accent}`} />
            <div className="absolute inset-0 bg-gradient-to-t from-[#040D20]/90 via-transparent to-[#040D20]/30" />
            <FestLightingOverlay scene={activeFest.scene} />

            <div className="relative z-10 flex min-h-[290px] flex-col justify-between p-6 sm:min-h-[340px] sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-radium/50 bg-[#05122C]/70 px-3.5 py-1 text-[11px] font-extrabold text-radium backdrop-blur-md">
                  <Flame className="h-3.5 w-3.5" /> {activeFest.badge}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFestIdx((p) => (p - 1 + FLAGSHIP_FESTS.length) % FLAGSHIP_FESTS.length)}
                    aria-label="Previous festival"
                    className="rounded-full border border-white/25 bg-black/35 p-2 text-white backdrop-blur-md hover:border-radium hover:text-radium"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFestIdx((p) => (p + 1) % FLAGSHIP_FESTS.length)}
                    aria-label="Next festival"
                    className="rounded-full border border-white/25 bg-black/35 p-2 text-white backdrop-blur-md hover:border-radium hover:text-radium"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="max-w-2xl space-y-3">
                <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
                  {activeFest.name}
                </h1>
                <p className="text-sm leading-relaxed text-white/85 sm:text-[15px]">
                  {activeFest.tagline}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold text-white/90">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur-md">
                    <Calendar className="h-3.5 w-3.5 text-radium" /> {activeFest.window}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur-md">
                    <MapPin className="h-3.5 w-3.5 text-radium" /> {activeFest.venue}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-radium/20 px-3 py-1 text-radium backdrop-blur-md">
                    <Sparkles className="h-3.5 w-3.5" /> {activeFest.scale}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
                <div className="flex items-center gap-2">
                  {FLAGSHIP_FESTS.map((f, i) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFestIdx(i)}
                      aria-label={`Show ${f.name}`}
                      className={`h-1.5 rounded-full transition-all ${
                        i === festIdx ? 'w-10 bg-radium' : 'w-4 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {isAuthenticated && (
                    <button type="button" onClick={() => setPublishOpen(true)} className="ss-btn-radium text-xs">
                      <Plus className="h-4 w-4" /> Publish Event
                    </button>
                  )}
                  <Link to={exploreRoute} className="inline-flex items-center gap-1.5 rounded-2xl border border-white/30 bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white backdrop-blur-md hover:bg-white/25">
                    Book a Venue <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* 2. Animated Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-cobalt/15 bg-white/80 p-1 backdrop-blur-md dark:border-blue-400/25 dark:bg-[#09152B]/85">
          {[
            { id: 'FESTS', label: 'Flagship Fests' },
            { id: 'EVENTS', label: `Live Events (${events.length})` },
            { id: 'CLUBS', label: `SAC Clubs (${clubs.length})` },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                  active ? 'text-white dark:ss-on-radium' : 'text-slate-600 hover:text-cobalt dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sac-hub-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-cobalt to-cobalt-bright dark:from-radium dark:to-emerald-300"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs font-semibold text-slate-500 dark:text-blue-200/75">
          KL Student Activity Center · Green Fields
        </p>
      </div>

      {/* 3A. Flagship Annual Festivals Showcase */}
      {tab === 'FESTS' && (
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-3">
            {FLAGSHIP_FESTS.map((fest, i) => (
              <motion.article
                key={fest.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                onClick={() => setFestIdx(i)}
                className={`ss-venue-card group cursor-pointer overflow-hidden rounded-[26px] ${
                  i === festIdx ? 'ring-2 ring-radium' : ''
                }`}
              >
                <div className="relative h-44 overflow-hidden bg-slate-900">
                  <img
                    src={fest.image}
                    alt={fest.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className={`absolute inset-0 bg-gradient-to-t ${fest.accent}`} />
                  <FestLightingOverlay scene={fest.scene} />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-radium">
                      {fest.window}
                    </p>
                    <h3 className="text-xl font-extrabold">{fest.name}</h3>
                  </div>
                </div>
                <div className="space-y-3 p-5">
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {fest.tagline}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {fest.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-cobalt/10 px-2.5 py-0.5 text-[10px] font-bold text-cobalt dark:bg-blue-500/20 dark:text-blue-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-blue-200/75">
                    <MapPin className="h-3.5 w-3.5 text-cobalt dark:text-radium" /> {fest.venue}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>

          <div className="ss-glass flex flex-wrap items-center justify-between gap-4 rounded-[26px] p-5">
            <div>
              <h3 className="text-base font-extrabold text-cobalt-ink dark:text-white">
                Explore {clubs.length} active KL SAC Clubs &amp; {events.length} live student events
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">
                Every published event is tied to a real room booking so schedules stay completely accurate.
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setTab('CLUBS')} className="ss-btn-secondary text-xs">
                Browse Clubs
              </button>
              <button type="button" onClick={() => setTab('EVENTS')} className="ss-btn-primary text-xs">
                View Live Events
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3B. Live Events Linked to Bookings */}
      {tab === 'EVENTS' &&
        (events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No published campus events yet"
            description="Reserve a hall or lab first, then publish your club workshop or hackathon directly from that booking!"
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <article key={ev.id} className="ss-venue-card group flex flex-col overflow-hidden rounded-[26px]">
                <div className="relative h-40 overflow-hidden bg-slate-900">
                  <img
                    src={getEventVisual(ev)}
                    alt={ev.title}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#040D20]/85 via-transparent to-transparent" />
                  <div className="absolute left-3.5 right-3.5 top-3.5 flex items-center justify-between">
                    <span className="rounded-full bg-[#05122C]/75 px-2.5 py-0.5 text-[10px] font-extrabold text-radium backdrop-blur-md">
                      {ev.category}
                    </span>
                    {ev.clubName && (
                      <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-bold text-cobalt-deep">
                        {ev.clubName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="text-base font-extrabold text-cobalt-ink dark:text-white">{ev.title}</h3>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{ev.description}</p>
                    <div className="mt-4 space-y-1.5 text-xs font-medium text-slate-600 dark:text-blue-100/80">
                      <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-cobalt dark:text-radium" /> {ev.resourceName} ({ev.building})</p>
                      <p className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-radium-deep dark:text-radium" /> {formatDate(ev.eventDate)} · {formatTime(ev.startTime)}–{formatTime(ev.endTime)}</p>
                      <p className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-cobalt dark:text-blue-300" /> {ev.rsvpCount} / {ev.maxAttendees} RSVPs</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRsvp(ev.id)}
                    className={`mt-5 w-full ${ev.rsvped ? 'ss-btn-radium' : 'ss-btn-primary'} text-xs`}
                  >
                    {ev.rsvped ? <><CheckCircle2 className="h-4 w-4" /> RSVP Confirmed</> : 'RSVP to Event'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ))}

      {/* 3C. Photo-Backed SAC Clubs Directory */}
      {tab === 'CLUBS' && (
        <div className="space-y-4">
          <div className="ss-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {CLUB_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setClubFilter(f.id)}
                className={`ss-explorer-chip shrink-0 ${clubFilter === f.id ? 'ss-explorer-chip-active' : ''}`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredClubs.map((c) => {
              const vis = getClubVisual(c);
              return (
                <article key={c.id} className="ss-venue-card group flex flex-col overflow-hidden rounded-[26px]">
                  <div className="relative h-36 overflow-hidden bg-slate-900">
                    <img
                      src={vis.image}
                      alt={c.name}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#040D20]/85 via-[#040D20]/25 to-transparent" />
                    <div className="absolute left-3.5 right-3.5 top-3.5 flex items-center justify-between">
                      <span className="font-mono text-[10px] font-extrabold text-radium drop-shadow">
                        {c.code}
                      </span>
                      <span className="rounded-full border border-white/25 bg-[#05122C]/70 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                        {vis.label}
                      </span>
                    </div>
                    <h3 className="absolute bottom-3 left-3.5 right-3.5 text-lg font-extrabold text-white">
                      {c.name}
                    </h3>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{c.description}</p>
                      <div className="mt-4 flex items-center justify-between text-xs font-bold text-slate-500 dark:text-blue-200/75">
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-cobalt dark:text-radium" /> {c.building}</span>
                        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-radium-deep dark:text-radium" /> {c.memberCount} members</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleJoinClub(c.id)}
                      className={`mt-5 w-full ${c.joined ? 'ss-btn-secondary' : 'ss-btn-primary'} text-xs`}
                    >
                      {c.joined ? 'Joined · Leave Club' : 'Join KL SAC Club'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Publish Event From Booking Modal (unchanged workflow) */}
      <Modal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title="Publish Event From Booking"
        subtitle="Link a public KL campus event directly to one of your active reservations."
      >
        {myBookings.length === 0 ? (
          <div className="space-y-3 py-4 text-center">
            <p className="text-sm text-slate-500">
              You don't have any upcoming confirmed/pending bookings to link yet. Reserve a room first!
            </p>
            <Link to={exploreRoute} className="ss-btn-primary text-xs">
              Explore &amp; Book a Space
            </Link>
          </div>
        ) : (
          <form onSubmit={submitEvent} className="space-y-4">
            <div>
              <label className="ss-label">Linked Booking</label>
              <select className="ss-input" required value={form.bookingId} onChange={(e) => setForm({ ...form, bookingId: e.target.value })}>
                <option value="">Select your booking...</option>
                {myBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bookingReference} · {b.resourceName} ({formatDate(b.bookingDate)} · {b.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="ss-label">Event Title</label>
              <input className="ss-input" required placeholder="e.g., ZeroOne Full-Stack Sprint" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="ss-label">KL SAC Club</label>
                <select className="ss-input" value={form.clubId} onChange={(e) => setForm({ ...form, clubId: e.target.value })}>
                  <option value="">Independent</option>
                  {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="ss-label">Category</label>
                <select className="ss-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="WORKSHOP">Workshop</option>
                  <option value="HACKATHON">Hackathon</option>
                  <option value="SEMINAR">Seminar</option>
                  <option value="CULTURAL">Cultural</option>
                  <option value="COMPETITION">Competition</option>
                </select>
              </div>
              <div>
                <label className="ss-label">Max Seats</label>
                <input type="number" min={1} max={5000} className="ss-input" value={form.maxAttendees} onChange={(e) => setForm({ ...form, maxAttendees: e.target.value })} required />
              </div>
            </div>
            <div>
              <label className="ss-label">Description</label>
              <textarea rows={3} className="ss-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <button type="submit" disabled={publishing} className="ss-btn-primary w-full">
              {publishing ? 'Publishing...' : 'Publish Event Live'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );

  if (!standalone) return content;

  return (
    <AmbientCanvas>
      <GlassPublicHeader
        rightSlot={
          isAuthenticated ? (
            <Link to={getHomePathForRole(user?.role)} className="ss-btn-primary text-xs">Dashboard</Link>
          ) : (
            <Link to="/login" className="ss-btn-primary text-xs">Sign In</Link>
          )
        }
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{content}</main>
    </AmbientCanvas>
  );
}

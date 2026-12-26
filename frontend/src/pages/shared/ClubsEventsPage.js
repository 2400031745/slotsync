import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, MapPin, Plus, Sparkles, Users } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/UIPrimitives';
import { AmbientCanvas, GlassPublicHeader } from '../../components/common/GlassShell';
import { Link } from 'react-router-dom';
import { formatDate, formatTime } from '../../utils/formatters';

export function ClubsEventsPage({ standalone = false }) {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('EVENTS');
  const [clubs, setClubs] = useState([]);
  const [events, setEvents] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', bookingId: '', clubId: '', maxAttendees: 60, category: 'WORKSHOP' });

  const loadAll = useCallback(async () => {
    try {
      const [cRes, eRes] = await Promise.all([slotSyncApi.getCampusClubs(), slotSyncApi.getCampusEvents()]);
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

  const handleJoinClub = async (id) => {
    if (!isAuthenticated) { toast.info('Sign in to join KL SAC clubs.'); return; }
    try {
      await slotSyncApi.toggleJoinClub(id);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleRsvp = async (id) => {
    if (!isAuthenticated) { toast.info('Sign in to RSVP for campus events.'); return; }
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

  const content = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="ss-glass-pill inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-extrabold text-cobalt">
            <Sparkles className="h-3.5 w-3.5 text-radium-deep" /> KL Student Activity Center (SAC)
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-cobalt-ink sm:text-3xl">
            KL SAC Clubs & Linked Campus Events
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Events stay linked to real bookings — cancelling a reservation automatically cancels its event and notifies RSVPs.
          </p>
        </div>
        {isAuthenticated && (
          <button type="button" onClick={() => setPublishOpen(true)} className="ss-btn-primary text-xs">
            <Plus className="h-4 w-4 text-radium" /> Publish Event From Booking
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setTab('EVENTS')} className={`rounded-2xl px-5 py-2.5 text-xs font-extrabold ${tab === 'EVENTS' ? 'bg-cobalt text-white shadow-cobalt-glow' : 'ss-glass-pill text-cobalt'}`}>
          Campus Events ({events.length})
        </button>
        <button type="button" onClick={() => setTab('CLUBS')} className={`rounded-2xl px-5 py-2.5 text-xs font-extrabold ${tab === 'CLUBS' ? 'bg-cobalt text-white shadow-cobalt-glow' : 'ss-glass-pill text-cobalt'}`}>
          KL SAC Clubs ({clubs.length})
        </button>
      </div>

      {tab === 'EVENTS' ? (
        events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No published campus events yet"
            description="Reserve a hall or lab first, then publish your club workshop or hackathon directly from that booking!"
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <div key={ev.id} className="ss-card-hover flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-cobalt-ice px-2.5 py-0.5 text-[10px] font-extrabold text-cobalt">{ev.category}</span>
                    {ev.clubName && <span className="text-[11px] font-bold text-radium-deep">{ev.clubName}</span>}
                  </div>
                  <h3 className="mt-3 text-lg font-extrabold text-cobalt-ink">{ev.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">{ev.description}</p>
                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-cobalt" /> {ev.resourceName} ({ev.building})</p>
                    <p className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-radium-deep" /> {formatDate(ev.eventDate)} · {formatTime(ev.startTime)}–{formatTime(ev.endTime)}</p>
                    <p className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-cobalt" /> {ev.rsvpCount} / {ev.maxAttendees} RSVPs</p>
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
            ))}
          </div>
        )
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {clubs.map((c) => (
            <div key={c.id} className="ss-card-hover flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-extrabold text-cobalt">{c.code}</span>
                  <span className="rounded-full bg-radium/20 px-2.5 py-0.5 text-[10px] font-extrabold text-cobalt-deep">{c.category}</span>
                </div>
                <h3 className="mt-3 text-lg font-extrabold text-cobalt-ink">{c.name}</h3>
                <p className="mt-1.5 text-xs text-slate-600">{c.description}</p>
                <div className="mt-4 flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>{c.building}</span>
                  <span>{c.memberCount} members</span>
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
          ))}
        </div>
      )}

      <Modal open={publishOpen} onClose={() => setPublishOpen(false)} title="Publish Event From Booking" subtitle="Link a public KL campus event directly to one of your active reservations.">
        {myBookings.length === 0 ? (
          <div className="space-y-3 py-4 text-center">
            <p className="text-sm text-slate-500">You don't have any upcoming confirmed/pending bookings to link yet. Reserve a room first!</p>
            <Link to={user?.role === 'FACULTY' ? '/faculty/resources' : user?.role === 'STUDENT' ? '/student/resources' : '/explore'} className="ss-btn-primary text-xs">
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
                  <option key={b.id} value={b.id}>{b.bookingReference} · {b.resourceName} ({formatDate(b.bookingDate)} · {b.status})</option>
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
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{content}</main>
    </AmbientCanvas>
  );
}

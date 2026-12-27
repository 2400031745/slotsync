import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Lock,
  Menu,
  Monitor,
  Presentation,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { Logo } from '../../components/common/Logo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { AmbientCanvas } from '../../components/common/AmbientCanvas';
import { slotSyncApi } from '../../services/endpoints';
import { useAuth, getHomePathForRole } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteConfigContext';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Atomic Lock Engine',
    desc: 'Per-resource pessimistic row locks + sweep-line overlap checks eliminate every double-booking race condition.',
    span: 'lg:col-span-2',
    dark: true,
  },
  {
    icon: Clock,
    title: 'Fair Priority Queue',
    desc: 'Weighted ranking balances wait time (40%), urgency (30%), missed tries (20%), and 30-day fairness (10%).',
    span: 'lg:col-span-1',
    dark: false,
  },
  {
    icon: Sparkles,
    title: 'Top-3 Smart Alternatives',
    desc: 'When a slot collides, SlotSync scans operating hours and surfaces the three nearest conflict-free intervals.',
    span: 'lg:col-span-1',
    dark: false,
  },
  {
    icon: QrCode,
    title: 'Digital QR Check-In Passes',
    desc: 'Every confirmation mints a unique booking reference and scannable QR code to cut no-shows across campus.',
    span: 'lg:col-span-1',
    dark: false,
  },
  {
    icon: BarChart3,
    title: 'Live Utilization Telemetry',
    desc: 'Measure daily, weekly, and monthly room efficiency, cancellation ratios, and peak campus hours in real time.',
    span: 'lg:col-span-1',
    dark: false,
  },
];

const CATEGORY_CARDS = [
  { name: 'Computer Laboratories', icon: Monitor, image: '/images/computer-lab.jpg', desc: 'GPU clusters, Linux labs & security sandboxes.' },
  { name: 'Seminar Halls', icon: Presentation, image: '/images/seminar-hall.jpg', desc: 'Tiered auditoriums for defenses & keynotes.' },
  { name: 'Meeting Rooms', icon: Users, image: '/images/meeting-space.jpg', desc: 'Acoustic glass suites for sprints & advising.' },
  { name: 'Shared Equipment & Bays', icon: Zap, image: '/images/equipment-lab.jpg', desc: '4K projectors, audio packs & robotics benches.' },
];

const DEMO_TESTIMONIALS = [
  {
    quote: 'Double bookings across six labs vanished overnight, and the frosted workspace feels like a flagship Apple product.',
    author: 'Dr. Elena Vance',
    role: 'Faculty Coordinator · Demonstration',
  },
  {
    quote: 'Instant conflict alternatives and timed queue offers save our capstone team hours every single week.',
    author: 'Aarav Sharma',
    role: 'CS Senior · Demonstration',
  },
  {
    quote: 'The DEV & Admin controls give crystal-clear utilization, maintenance alerts, and complete RBAC governance.',
    author: 'Campus Operations',
    role: 'Facilities Lead · Demonstration',
  },
];

function AnimatedOrbitalCore() {
  return (
    <div className="relative mx-auto flex h-[390px] w-full max-w-[490px] items-center justify-center sm:h-[440px]">
      {/* Rotating Orbital Rings */}
      <div className="ss-orbit absolute h-[320px] w-[320px] rounded-full border border-dashed border-cobalt/25 sm:h-[380px] sm:w-[380px]">
        <span className="ss-radium-dot absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full" />
        <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-cobalt shadow-cobalt-glow" />
      </div>
      <div
        className="absolute h-[230px] w-[230px] rounded-full border border-cobalt/15 bg-gradient-to-br from-white/50 to-cobalt-ice/35 backdrop-blur-md sm:h-[275px] sm:w-[275px]"
        style={{ animation: 'ss-spin-slow 32s linear infinite reverse' }}
      >
        <span className="absolute left-0 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-radium shadow-[0_0_12px_#24F08E]" />
      </div>

      {/* Central Glossy Cobalt-Glass Command Module */}
      <motion.div
        animate={{ y: [-6, 6, -6] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="ss-cobalt-glass relative z-10 w-[290px] rounded-[28px] p-5 text-white sm:w-[330px]"
      >
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <span className="ss-radium-dot h-2.5 w-2.5 rounded-full" />
            <span className="font-mono text-[11px] font-bold tracking-wide text-radium">SYNC_ENGINE :: LIVE</span>
          </div>
          <Lock className="h-4 w-4 text-white/70" />
        </div>

        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-white/60">Active Cluster</p>
          <p className="mt-0.5 text-lg font-extrabold tracking-tight">Peacock Hall & CODE Lab</p>
        </div>

        {/* Animated Sweeping Slot Bar */}
        <div className="mt-4 space-y-2">
          <div className="flex justify-between text-[11px] font-semibold text-white/80">
            <span>Capacity Allocation</span>
            <span className="font-mono text-radium">18 / 24 SEATS</span>
          </div>
          <div className="relative h-2.5 overflow-hidden rounded-full bg-white/15">
            <motion.div
              initial={{ width: '12%' }}
              animate={{ width: ['58%', '76%', '68%', '76%'] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
              className="h-full rounded-full bg-gradient-to-r from-white via-radium to-radium-vivid"
            />
          </div>
        </div>

        {/* Mini Timeline Pills */}
        <div className="mt-4 grid grid-cols-4 gap-1.5 text-center text-[10px] font-bold">
          {[
            { t: '09:00', s: 'LOCK', cls: 'bg-white/15 border-white/25 text-white' },
            { t: '10:30', s: 'OPEN', cls: 'bg-radium/25 border-radium/70 text-radium' },
            { t: '12:00', s: 'QUEUE', cls: 'bg-cobalt-sky/35 border-white/25 text-white' },
            { t: '14:00', s: 'OPEN', cls: 'bg-radium/25 border-radium/70 text-radium' },
          ].map((slot, i) => (
            <motion.div
              key={slot.t}
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ duration: 3, delay: i * 0.45, repeat: Infinity }}
              className={`rounded-xl border px-1 py-2 ${slot.cls}`}
            >
              <div className="font-mono">{slot.t}</div>
              <div className="mt-0.5 text-[9px] opacity-85">{slot.s}</div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Floating Glass Badge Top-Left */}
      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        className="ss-glass-strong absolute left-0 top-6 z-20 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:-left-3"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-radium/25 text-cobalt-deep">
          <CheckCircle2 className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-extrabold text-cobalt-ink">0 Conflicts</p>
          <p className="text-[10px] font-semibold text-slate-500">FOR UPDATE Lock</p>
        </div>
      </motion.div>

      {/* Floating Glass Badge Bottom-Right */}
      <motion.div
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut' }}
        className="ss-glass-strong absolute bottom-5 right-0 z-20 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:-right-2"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cobalt text-radium shadow-cobalt-glow">
          <Zap className="h-4 w-4" />
        </div>
        <div>
          <p className="font-mono text-xs font-extrabold text-cobalt">88.4 Score</p>
          <p className="text-[10px] font-semibold text-slate-500">#1 Waitlist Offer</p>
        </div>
      </motion.div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const { config } = useSiteConfig();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [stats, setStats] = useState({
    activeResources: '—',
    categories: '—',
    departments: '—',
    totalBookings: '—',
  });

  useEffect(() => {
    let active = true;
    slotSyncApi.getPublicStats()
      .then((res) => {
        if (active && res.data?.data) {
          setStats(res.data.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const ctaPath = isAuthenticated ? getHomePathForRole(user?.role) : '/register';
  const showBanner = config.announcement_enabled === 'true' && config.announcement_text;

  return (
    <AmbientCanvas>
      {/* Live DEV-Controlled Announcement Banner */}
      {showBanner && (
        <div className="relative z-50 flex items-center justify-center gap-2 bg-cobalt px-4 py-2 text-center text-xs font-bold text-white">
          <Sparkles className="h-3.5 w-3.5 text-radium shrink-0" />
          <span>{config.announcement_text}</span>
        </div>
      )}

      {/* Floating Apple Liquid Glass Navigation Pill */}
      <header className="sticky top-4 z-40 mx-3 sm:mx-6">
        <div className="ss-glass-strong mx-auto flex h-16 max-w-7xl items-center justify-between rounded-[24px] px-4 sm:px-6">
          <Link to="/"><Logo siteName={config.site_name} /></Link>

          <nav className="hidden items-center gap-6 text-sm font-bold text-cobalt-deep/70 md:flex">
            <a href="#pipeline" className="hover:text-cobalt transition-colors">Engine</a>
            <Link to="/campus-map" className="hover:text-cobalt transition-colors">Campus Map</Link>
            <Link to="/clubs-events" className="hover:text-cobalt transition-colors">SAC Events</Link>
            <Link to="/explore" className="hover:text-cobalt transition-colors">Explorer</Link>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <ThemeToggle />
            {isAuthenticated ? (
              <Link to={ctaPath} className="ss-btn-primary text-xs">
                Open Workspace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="ss-btn-secondary px-4 py-2 text-xs">Sign In</Link>
                <Link to="/register" className="ss-btn-primary px-4 py-2 text-xs">
                  Get Started <ArrowRight className="h-3.5 w-3.5 text-radium" />
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              className="rounded-xl border border-cobalt/15 bg-white/80 p-2 text-cobalt"
              aria-label="Toggle menu"
            >
              {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="ss-glass-strong mx-auto mt-2 max-w-7xl rounded-2xl p-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-bold text-cobalt-ink">
              <a href="#pipeline" onClick={() => setMobileMenu(false)}>Engine</a>
              <a href="#features" onClick={() => setMobileMenu(false)}>Features</a>
              <a href="#categories" onClick={() => setMobileMenu(false)}>Catalog</a>
              <Link to="/explore" onClick={() => setMobileMenu(false)}>Explore Resources</Link>
              <hr className="border-cobalt/10" />
              {isAuthenticated ? (
                <Link to={ctaPath} className="ss-btn-primary w-full">Open Workspace</Link>
              ) : (
                <div className="flex gap-2">
                  <Link to="/login" className="ss-btn-secondary flex-1">Sign In</Link>
                  <Link to="/register" className="ss-btn-primary flex-1">Get Started</Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Luminous Hero Section */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:pb-24 lg:pt-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-6"
        >
          <span className="ss-glass-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-extrabold text-cobalt">
            <span className="ss-radium-dot h-2 w-2 rounded-full" />
            KL Deemed to be University · Green Fields, Vaddeswaram
          </span>

          <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] text-cobalt-ink sm:text-5xl lg:text-6xl">
            {config.hero_title_line1 || 'Your Campus Resources.'}
            <br />
            <span className="bg-gradient-to-r from-cobalt via-cobalt-bright to-radium-deep bg-clip-text text-transparent">
              {config.hero_title_highlight || 'One Smart Platform.'}
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            {config.hero_description}
          </p>

          <div className="mt-8 flex flex-wrap gap-3.5">
            <Link to={ctaPath} className="ss-btn-primary px-7 py-3.5 text-sm">
              {isAuthenticated ? 'Enter Dashboard' : 'Launch Workspace'}
              <ArrowRight className="h-4 w-4 text-radium" />
            </Link>
            <Link to="/explore" className="ss-btn-secondary px-7 py-3.5 text-sm">
              Explore Resources
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-5 text-xs font-bold text-cobalt-deep/70">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-radium" /> Zero Race Conditions</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cobalt" /> QR Check-In Passes</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cobalt-bright" /> Sliding Glass UI</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-6"
        >
          <AnimatedOrbitalCore />
        </motion.div>
      </section>

      {/* Live Database Metrics Ribbon */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="ss-glass-strong grid grid-cols-2 gap-4 rounded-[28px] p-6 sm:p-8 lg:grid-cols-4">
          {[
            { label: 'Active Resources', value: stats.activeResources, accent: 'text-cobalt' },
            { label: 'Resource Categories', value: stats.categories, accent: 'text-cobalt-bright' },
            { label: 'Departments', value: stats.departments, accent: 'text-cobalt-deep' },
            { label: 'Recorded Bookings', value: stats.totalBookings, accent: 'text-radium-deep' },
          ].map((item) => (
            <div key={item.label} className="text-center">
              <p className={`text-3xl font-extrabold tracking-tight sm:text-4xl ${item.accent}`}>{item.value}</p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-widest text-slate-500">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Animated Signal Flow Pipeline */}
      <section id="pipeline" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-cobalt">Architecture Flow</span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-cobalt-ink sm:text-4xl">
            From Discovery to Utilization
          </h2>
        </div>

        <div className="relative mt-12 grid gap-5 md:grid-cols-4">
          <div aria-hidden="true" className="pointer-events-none absolute left-10 right-10 top-10 hidden h-0.5 bg-gradient-to-r from-cobalt via-radium to-cobalt md:block opacity-45" />
          {[
            { step: '01', title: 'Discover Space', desc: 'Filter live capacity, buildings, amenities, and open windows.', icon: Cpu },
            { step: '02', title: 'Atomic Lock', desc: 'Row-level locking verifies zero overlap & seat availability.', icon: Lock },
            { step: '03', title: 'Queue & QR Pass', desc: 'Instant QR pass or priority waitlist offer with live countdown.', icon: QrCode },
            { step: '04', title: 'Live Analytics', desc: 'Track utilization, peak hours, and audit logs continuously.', icon: Activity },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ delay: idx * 0.08 }}
                className="ss-card-hover relative p-6"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cobalt to-cobalt-bright text-white shadow-cobalt-glow">
                    <Icon className="h-5 w-5 text-radium" />
                  </div>
                  <span className="font-mono text-xs font-extrabold text-cobalt/40">{item.step}</span>
                </div>
                <h3 className="text-lg font-extrabold text-cobalt-ink">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Bento Glass Feature Grid */}
      <section id="features" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-cobalt">Capabilities</span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-cobalt-ink sm:text-4xl">
              Engineered Like Flagship Software
            </h2>
          </div>
          <span className="ss-glass-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold text-cobalt">
            <Layers className="h-3.5 w-3.5 text-radium-deep" /> Snow · Cobalt · Radium Glass
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className={`${f.span} ${f.dark ? 'ss-cobalt-glass text-white' : 'ss-card-hover text-cobalt-ink'} rounded-[28px] p-7`}
              >
                <div className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${f.dark ? 'bg-radium text-cobalt-deep shadow-radium-glow' : 'bg-cobalt-ice text-cobalt'}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-xl font-extrabold">{f.title}</h3>
                <p className={`mt-2 max-w-xl text-sm leading-relaxed ${f.dark ? 'text-white/80' : 'text-slate-600'}`}>{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Campus Catalog Showcase */}
      <section id="categories" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-cobalt">Campus Catalog</span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-cobalt-ink sm:text-4xl">
              Explore Spaces & Equipment
            </h2>
          </div>
          <Link to="/explore" className="ss-btn-secondary text-xs">
            View Full Catalog <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_CARDS.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link key={cat.name} to="/explore" className="ss-card-hover group overflow-hidden">
                <div className="relative h-44 overflow-hidden">
                  <img src={cat.image} alt={cat.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-cobalt-deep/80 via-cobalt-deep/15 to-transparent" />
                  <div className="absolute bottom-3.5 left-3.5 flex items-center gap-2 text-white">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/30 bg-white/15 backdrop-blur-md">
                      <Icon className="h-4 w-4 text-radium" />
                    </span>
                    <span className="text-sm font-extrabold">{cat.name}</span>
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-xs font-medium text-slate-600">{cat.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Demonstration Testimonials */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="ss-cobalt-glass rounded-[32px] p-8 text-white sm:p-12">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-radium/50 bg-radium/15 px-3.5 py-1 text-[11px] font-bold text-radium">
              Demonstration Content
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Crafted for Modern Universities
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {DEMO_TESTIMONIALS.map((t) => (
              <div key={t.author} className="rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-lg">
                <p className="text-sm leading-relaxed text-white/90">"{t.quote}"</p>
                <div className="mt-4 border-t border-white/15 pt-4">
                  <p className="text-sm font-extrabold text-white">{t.author}</p>
                  <p className="text-xs text-radium">{t.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Snow Glass Footer */}
      <footer className="mx-3 mb-4 sm:mx-6">
        <div className="ss-glass mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 rounded-[24px] px-6 py-6 sm:flex-row">
          <Logo size="sm" siteName={config.site_name} />
          <p className="text-center text-xs font-medium text-slate-500">
            {config.site_tagline}
            {config.support_email
              && !String(config.support_email).toLowerCase().includes('@gmail.com')
              ? ` · ${config.support_email}`
              : ''}
          </p>
          <div className="flex gap-5 text-xs font-extrabold text-cobalt">
            <Link to="/explore" className="hover:underline">Explorer</Link>
            <Link to="/login" className="hover:underline">Sign In</Link>
            <Link to="/register" className="hover:underline">Register</Link>
          </div>
        </div>
      </footer>
    </AmbientCanvas>
  );
}

import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  Clock,
  Code2,
  Compass,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquarePlus,
  Pin,
  PinOff,
  QrCode,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { StatusBadge } from '../components/common/StatusBadge';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { AmbientCanvas } from '../components/common/AmbientCanvas';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useToast } from '../context/ToastContext';
import { slotSyncApi } from '../services/endpoints';

function getNavSections(role) {
  if (role === 'DEV') {
    return [
      {
        title: 'Developer Root',
        items: [
          { to: '/dev/studio', label: 'DEV Studio & Config', icon: Code2 },
          { to: '/admin/overview', label: 'Platform Overview', icon: LayoutDashboard },
          { to: '/admin/analytics', label: 'Utilization Analytics', icon: BarChart3 },
          { to: '/campus-map', label: 'KL Campus Map', icon: MapPin },
          { to: '/clubs-events', label: 'KL SAC Clubs & Events', icon: Sparkles },
        ],
      },
      {
        title: 'Full Operations',
        items: [
          { to: '/admin/resources', label: 'Resources & Blocks', icon: Building2 },
          { to: '/admin/bookings', label: 'All Bookings', icon: CalendarCheck2 },
          { to: '/admin/scanner', label: 'QR Scanner', icon: QrCode },
          { to: '/admin/users', label: 'Users & Role Control', icon: Users },
          { to: '/admin/waiting-list', label: 'Waiting List', icon: Clock },
          { to: '/admin/feedback', label: 'Feedback & Bugs', icon: MessageSquarePlus },
          { to: '/admin/notifications', label: 'Notifications', icon: Bell, showUnread: true },
          { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
          { to: '/admin/settings', label: 'System Info', icon: Settings },
        ],
      },
    ];
  }
  if (role === 'ADMIN') {
    return [
      {
        title: 'Administration',
        items: [
          { to: '/admin/overview', label: 'Overview', icon: LayoutDashboard },
          { to: '/admin/resources', label: 'Resource Management', icon: Building2 },
          { to: '/admin/bookings', label: 'Booking Management', icon: CalendarCheck2 },
          { to: '/admin/scanner', label: 'QR Scanner', icon: QrCode },
          { to: '/admin/users', label: 'User Management', icon: Users },
          { to: '/admin/waiting-list', label: 'Waiting List', icon: Clock },
          { to: '/admin/feedback', label: 'Feedback & Bugs', icon: MessageSquarePlus },
          { to: '/admin/notifications', label: 'Notifications', icon: Bell, showUnread: true },
          { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
          { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
          { to: '/admin/settings', label: 'Settings', icon: Settings },
        ],
      },
    ];
  }
  const base = role === 'FACULTY' ? '/faculty' : '/student';
  return [
    {
      title: role === 'FACULTY' ? 'Faculty Workspace' : 'Student Workspace',
      items: [
        { to: `${base}/overview`, label: 'Overview', icon: LayoutDashboard },
        { to: `${base}/resources`, label: 'Explore Resources', icon: Compass },
        { to: `${base}/bookings`, label: 'My Bookings', icon: ClipboardList },
        { to: `${base}/waiting-list`, label: 'Waiting List', icon: Clock },
        { to: `${base}/calendar`, label: 'Calendar', icon: Calendar },
        { to: `${base}/campus-map`, label: 'KL Campus Map', icon: MapPin },
        { to: `${base}/clubs-events`, label: 'Clubs & Events', icon: Sparkles },
        ...(role === 'FACULTY' ? [{ to: '/faculty/scanner', label: 'QR Scanner', icon: QrCode }] : []),
        { to: `${base}/notifications`, label: 'Notifications', icon: Bell, showUnread: true },
        { to: `${base}/feedback`, label: 'Feedback & Bugs', icon: MessageSquarePlus },
        { to: `${base}/profile`, label: 'Profile', icon: User },
      ],
    },
  ];
}

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const { config } = useSiteConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  // Sliding window drawer starts CLOSED by default so users enjoy full Apple Liquid Glass canvas,
  // and glides out smoothly with spring physics on button click, left-edge handle click, or ⌘B/Ctrl+B!
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const role = user?.role || 'STUDENT';
  const sections = getNavSections(role);
  const showAnnouncement = config.announcement_enabled === 'true' && config.announcement_text;
  const maintenance = config.maintenance_mode === 'true';

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setDrawerOpen((v) => !v);
      }
      if (e.key === 'Escape' && drawerOpen && !pinned) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, pinned]);

  useEffect(() => {
    let active = true;
    async function loadUnread() {
      try {
        const res = await slotSyncApi.getNotifications({ page: 0, size: 1 });
        if (active) setUnreadCount(res.data?.data?.unreadCount || 0);
      } catch {
        // silent
      }
    }
    loadUnread();
    const timer = setInterval(loadUnread, 45000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out safely.');
    navigate('/login');
  };

  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const isStaff = role === 'ADMIN' || role === 'DEV';
  const notifRoute = isStaff ? '/admin/notifications' : `/${role.toLowerCase()}/notifications`;
  const profileRoute = isStaff ? '/admin/settings' : `/${role.toLowerCase()}/profile`;

  return (
    <AmbientCanvas>
      {/* Site-wide DEV announcement banner */}
      {showAnnouncement && (
        <div className="relative z-40 flex items-center justify-center gap-2 border-b border-radium/40 bg-cobalt px-4 py-2 text-center text-xs font-semibold text-white">
          <Sparkles className="h-3.5 w-3.5 text-radium shrink-0" />
          <span>{config.announcement_text}</span>
        </div>
      )}

      {/* Subtle Floating Left-Edge Pull Handle (desktop quick access to sliding window) */}
      {!drawerOpen && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Slide open navigation window"
          title="Open menu (Ctrl/⌘ + B)"
          className="fixed left-0 top-1/2 z-40 hidden -translate-y-1/2 items-center justify-center rounded-r-2xl border border-l-0 border-white/90 bg-white/75 py-5 pl-1.5 pr-2 text-cobalt shadow-glass backdrop-blur-xl transition-all hover:pl-2.5 hover:bg-cobalt hover:text-white lg:flex"
        >
          <span className="h-10 w-1 rounded-full bg-gradient-to-b from-cobalt via-cobalt-bright to-radium" />
        </button>
      )}

      {/* Dimmed Frosted Backdrop when Sliding Window is Open (and not pinned) */}
      <AnimatePresence>
        {drawerOpen && !pinned && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-40 bg-cobalt-deep/20 backdrop-blur-[6px]"
          />
        )}
      </AnimatePresence>

      {/* TRUE Sliding Floating Glass Window Menu */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.aside
            initial={{ x: -330, opacity: 0, scale: 0.96 }}
            animate={{ x: 0, opacity: 1, scale: 1 }}
            exit={{ x: -330, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 330, damping: 32 }}
            className="ss-glass-strong fixed bottom-3 left-3 top-3 z-50 flex w-[288px] max-w-[88vw] flex-col overflow-hidden rounded-[28px]"
          >
            {/* Specular inner header */}
            <div className="flex items-center justify-between border-b border-cobalt/10 px-5 py-4">
              <Link to="/" onClick={() => !pinned && setDrawerOpen(false)}>
                <Logo size="sm" siteName={config.site_name} />
              </Link>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPinned((p) => !p)}
                  className={`hidden rounded-xl p-1.5 transition-colors lg:inline-flex ${
                    pinned ? 'bg-cobalt text-radium' : 'text-cobalt/60 hover:bg-cobalt-ice hover:text-cobalt'
                  }`}
                  title={pinned ? 'Unpin sliding window' : 'Pin window open'}
                  aria-label="Toggle pin sidebar"
                >
                  {pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => { setPinned(false); setDrawerOpen(false); }}
                  className="rounded-xl p-1.5 text-cobalt/60 transition-colors hover:bg-cobalt hover:text-white"
                  aria-label="Close sliding menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Active Role Capsule */}
            <div className="px-5 pt-4 pb-2">
              <div className="flex items-center justify-between rounded-2xl border border-cobalt/15 bg-white/70 px-3 py-2">
                <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-cobalt">
                  <span className="ss-radium-dot h-2 w-2 rounded-full" />
                  {role === 'DEV' ? 'Developer' : role}
                </span>
                <span className="font-mono text-[10px] text-slate-400">⌘B</span>
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3 ss-scrollbar">
              {sections.map((section) => (
                <div key={section.title}>
                  <p className="mb-1.5 px-3 text-[10px] font-extrabold uppercase tracking-[0.14em] text-cobalt-deep/45">
                    {section.title}
                  </p>
                  <div className="space-y-1">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => !pinned && setDrawerOpen(false)}
                          className={({ isActive }) =>
                            `group flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 ${
                              isActive
                                ? 'bg-gradient-to-r from-cobalt to-cobalt-bright text-white shadow-cobalt-glow'
                                : 'text-cobalt-ink/80 hover:bg-cobalt-ice/80 hover:text-cobalt'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              <span className="flex items-center gap-3">
                                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-radium' : 'text-cobalt/70 group-hover:text-cobalt'}`} />
                                <span>{item.label}</span>
                              </span>
                              {item.showUnread && unreadCount > 0 && (
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${isActive ? 'bg-radium text-cobalt-deep' : 'bg-cobalt text-white'}`}>
                                  {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                              )}
                            </>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            {/* User Card + Theme + Sign Out */}
            <div className="border-t border-cobalt/10 bg-white/45 p-4 space-y-2.5">
              <div className="flex items-center gap-3 rounded-2xl border border-white bg-white/80 p-2.5 shadow-sm">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cobalt to-cobalt-bright text-xs font-extrabold text-radium shadow-sm">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold text-cobalt-ink">{user?.fullName}</p>
                  <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                </div>
              </div>
              <ThemeToggle showLabel className="w-full" />
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200/80 bg-rose-50/80 px-3 py-2 text-xs font-bold text-rose-700 transition-all hover:bg-rose-600 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content Area (shifts smoothly ONLY if user explicitly Pins the sliding window on desktop) */}
      <div className={`flex min-h-screen flex-col transition-all duration-300 ${drawerOpen && pinned ? 'lg:pl-[304px]' : ''}`}>
        {/* Floating Apple Liquid Glass Top Navigation Bar */}
        <header className="sticky top-3 z-30 mx-3 mt-3 sm:mx-5">
          <div className="ss-glass-strong flex h-16 items-center justify-between rounded-[22px] px-3.5 sm:px-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                className="group relative flex h-10 w-10 items-center justify-center rounded-2xl border border-cobalt/15 bg-white/85 text-cobalt shadow-sm transition-all hover:bg-cobalt hover:text-white"
                aria-label="Toggle sliding navigation menu"
                title="Open menu (Ctrl/⌘ + B)"
              >
                <Menu className="h-5 w-5" />
                <span className="ss-radium-dot absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full" />
              </button>
              <Link to="/" className="hidden sm:block">
                <Logo size="sm" siteName={config.site_name} />
              </Link>
              <div className="hidden h-5 w-px bg-cobalt/15 md:block" />
              <div className="hidden items-center gap-2 md:flex">
                <Activity className="h-3.5 w-3.5 text-radium-deep" />
                <span className="text-xs font-bold text-cobalt-deep/70">
                  {maintenance ? 'Maintenance Mode Active' : (user?.departmentName || 'KL University Campus')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <StatusBadge value={role} />
              <Link
                to={notifRoute}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-cobalt/15 bg-white/80 text-cobalt transition-all hover:bg-cobalt hover:text-white"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-radium px-1 text-[9px] font-extrabold text-cobalt-deep">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to={profileRoute}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cobalt to-cobalt-bright text-xs font-extrabold text-radium shadow-sm transition-transform hover:scale-105"
                title={user?.fullName}
              >
                {initials}
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </AmbientCanvas>
  );
}

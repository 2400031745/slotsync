import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  Building2,
  CheckCircle2,
  Code2,
  FolderPlus,
  Layers,
  Plus,
  Radio,
  Save,
  Shield,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, StatCard } from '../../components/common/UIPrimitives';
import { PageSceneGraphic } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DevStudioPage() {
  const toast = useToast();
  const { refreshConfig } = useSiteConfig();

  const [tab, setTab] = useState('CONFIG');
  const [overview, setOverview] = useState(null);
  const [settings, setSettings] = useState([]);
  const [draft, setDraft] = useState({});
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [mailStatus, setMailStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [broadcast, setBroadcast] = useState({ title: '', message: '', targetRole: '' });
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const [newDept, setNewDept] = useState({ code: '', name: '', building: '', description: '' });
  const [newCat, setNewCat] = useState({ name: '', slug: '', description: '', colorHex: '#0047AB' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, stRes, dRes, cRes, mRes] = await Promise.all([
        slotSyncApi.getDevOverview(),
        slotSyncApi.getDevSettings(),
        slotSyncApi.getDepartments(),
        slotSyncApi.getCategories(),
        slotSyncApi.getDevMailStatus().catch(() => ({ data: { data: null } })),
      ]);
      setOverview(ovRes.data?.data);
      setMailStatus(mRes.data?.data);
      const list = stRes.data?.data || [];
      setSettings(list);
      const initial = {};
      list.forEach((s) => { initial[s.key] = s.value ?? ''; });
      setDraft(initial);
      setDepartments(dRes.data?.data || []);
      setCategories(cRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await slotSyncApi.updateDevSettings(draft);
      await refreshConfig();
      toast.success('Live website configuration saved and published!');
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setSendingBroadcast(true);
    try {
      const res = await slotSyncApi.sendBroadcast({
        title: broadcast.title.trim(),
        message: broadcast.message.trim(),
        targetRole: broadcast.targetRole || null,
      });
      toast.success(res.data?.message || 'Broadcast sent.');
      setBroadcast({ title: '', message: '', targetRole: '' });
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    try {
      await slotSyncApi.createDepartment(newDept);
      toast.success('Department created.');
      setNewDept({ code: '', name: '', building: '', description: '' });
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDeleteDept = async (id) => {
    try {
      await slotSyncApi.deleteDepartment(id);
      toast.info('Department deleted.');
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCreateCat = async (e) => {
    e.preventDefault();
    try {
      await slotSyncApi.createCategory({ ...newCat, requiresApprovalDefault: false });
      toast.success('Category created.');
      setNewCat({ name: '', slug: '', description: '', colorHex: '#0047AB' });
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDeleteCat = async (id) => {
    try {
      await slotSyncApi.deleteCategory(id);
      toast.info('Category deleted.');
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="ss-glass flex justify-center rounded-[30px] py-10">
          <KLCoinLoader
            size="lg"
            label="Loading developer control studio…"
            sublabel="Fetching live configuration, taxonomy, and mail diagnostics"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} rows={2} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Glossy Cobalt Hero Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="ss-cobalt-glass relative overflow-hidden rounded-[30px] p-6 text-white sm:p-8"
      >
        <div className="ss-orbit pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border border-dashed border-radium/40" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge value="DEV" />
              <span className="font-mono text-xs text-radium">SINGLETON 1 / 1 ENFORCED</span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Web Developer Control Studio
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-white/80">
              Unrestricted platform control — modify live landing content, banners, registration gates, maintenance mode, scheduler windows, taxonomy, broadcasts, and user roles.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden rounded-2xl border border-white/15 bg-white/10 p-1.5 backdrop-blur-sm sm:block">
              <PageSceneGraphic scene="dev-studio" className="h-[80px] w-[148px]" />
            </div>
            <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-right backdrop-blur-md">
              <p className="text-[10px] font-bold uppercase tracking-widest text-radium">Runtime</p>
              <p className="font-mono text-sm font-extrabold">Java {overview?.javaVersion}</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="DEV Accounts" value={`${overview?.devCount ?? 0} / 1`} subtext="DB unique singleton lock" icon={Code2} accent="radium" />
        <StatCard label="Total Users" value={overview?.totalUsers ?? 0} subtext={`${overview?.adminCount ?? 0} Admin · ${overview?.facultyCount ?? 0} Fac · ${overview?.studentCount ?? 0} Stu`} icon={Users} accent="cobalt" />
        <StatCard label="Resources & Taxonomy" value={overview?.totalResources ?? 0} subtext={`${overview?.totalDepartments ?? 0} Depts · ${overview?.totalCategories ?? 0} Cats`} icon={Layers} accent="blue" />
        <StatCard
          label="OTP Email Engine"
          value={mailStatus?.emailConfigured ? (mailStatus?.provider === 'BREVO_HTTPS' ? 'BREVO' : 'SMTP') : 'SETUP'}
          subtext={mailStatus?.senderMasked || (mailStatus?.brevoConfigured ? 'HTTPS API (443)' : 'Not configured')}
          icon={Bell}
          accent={mailStatus?.brevoConfigured ? 'radium' : 'amber'}
        />
      </div>

      {/* Live DEV-only Mail Diagnostic Banner */}
      {mailStatus && (mailStatus.lastDeliveryError || (!mailStatus.brevoConfigured && mailStatus.smtpConfigured)) && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-xs text-amber-900">
          <p className="font-extrabold">
            Mail Diagnostics ({mailStatus.provider} · port {mailStatus.port} · last status: {mailStatus.lastDeliveryStatus || 'NONE'})
          </p>
          {!mailStatus.brevoConfigured && mailStatus.smtpConfigured && (
            <p className="mt-1">
              SMTP port 587 is active without <code>BREVO_API_KEY</code>. On Railway Free/Trial/Hobby, outbound SMTP ports 25/465/587 are blocked — add <code>BREVO_API_KEY</code> (starting with <code>xkeysib-</code>) in Railway backend Variables.
            </p>
          )}
          {mailStatus.lastDeliveryError && (
            <p className="mt-1 font-mono text-[11px] break-all">{mailStatus.lastDeliveryError}</p>
          )}
        </div>
      )}

      {/* Studio Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'CONFIG', label: 'Live Site Customizer', icon: Code2 },
          { id: 'BROADCAST', label: 'Broadcast Alerts', icon: Radio },
          { id: 'TAXONOMY', label: 'Departments & Categories', icon: Building2 },
          { id: 'MATRIX', label: 'Role Limitations Matrix', icon: Shield },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-extrabold transition-all ${
                active ? 'bg-cobalt text-white shadow-cobalt-glow' : 'ss-glass-pill text-cobalt-deep hover:bg-white'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-radium' : 'text-cobalt'}`} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Live Site Config */}
      {tab === 'CONFIG' && (
        <form onSubmit={handleSaveSettings} className="ss-glass-strong space-y-6 rounded-[28px] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cobalt/10 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-cobalt-ink">Live Website Configuration</h2>
              <p className="text-xs text-slate-500">Every change persists in MySQL (<code>site_settings</code>) and updates the live UI immediately.</p>
            </div>
            <button type="submit" disabled={saving} className="ss-btn-radium">
              <Save className="h-4 w-4" />
              {saving ? 'Publishing...' : 'Save & Publish Live'}
            </button>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {settings.map((s) => {
              const isBool = s.key === 'announcement_enabled' || s.key === 'registration_open' || s.key === 'maintenance_mode';
              return (
                <div key={s.key} className="rounded-2xl border border-cobalt/10 bg-white/65 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-mono text-xs font-extrabold text-cobalt">{s.key}</label>
                    <span className="rounded-full bg-cobalt-ice px-2 py-0.5 text-[10px] font-bold text-cobalt-deep">
                      {s.category}
                    </span>
                  </div>
                  <p className="mt-1 mb-2.5 text-[11px] text-slate-500">{s.description}</p>
                  {isBool ? (
                    <select
                      className="ss-input"
                      value={draft[s.key] ?? 'false'}
                      onChange={(e) => setDraft({ ...draft, [s.key]: e.target.value })}
                    >
                      <option value="true">Enabled (true)</option>
                      <option value="false">Disabled (false)</option>
                    </select>
                  ) : (
                    <input
                      className="ss-input"
                      value={draft[s.key] ?? ''}
                      onChange={(e) => setDraft({ ...draft, [s.key]: e.target.value })}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </form>
      )}

      {/* TAB 2: Broadcast Alerts */}
      {tab === 'BROADCAST' && (
        <form onSubmit={handleBroadcast} className="ss-glass-strong mx-auto max-w-2xl space-y-5 rounded-[28px] p-6 sm:p-8">
          <h2 className="text-lg font-extrabold text-cobalt-ink">Send Global / Role Notification</h2>
          <p className="text-xs text-slate-500">Deliver an instant in-app alert directly to all active users or a targeted role.</p>
          <div>
            <label className="ss-label">Target Audience</label>
            <select className="ss-input" value={broadcast.targetRole} onChange={(e) => setBroadcast({ ...broadcast, targetRole: e.target.value })}>
              <option value="">All Active Users</option>
              <option value="STUDENT">Students Only</option>
              <option value="FACULTY">Faculty Only</option>
              <option value="ADMIN">Admins Only</option>
            </select>
          </div>
          <div>
            <label className="ss-label">Notification Title</label>
            <input className="ss-input" placeholder="e.g., New AI Lab GPU Workstations Available" value={broadcast.title} onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })} required />
          </div>
          <div>
            <label className="ss-label">Message</label>
            <textarea rows={4} className="ss-input" placeholder="Write your announcement message..." value={broadcast.message} onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })} required />
          </div>
          <button type="submit" disabled={sendingBroadcast} className="ss-btn-primary w-full py-3">
            <Radio className="h-4 w-4 text-radium" />
            {sendingBroadcast ? 'Broadcasting...' : 'Deliver Broadcast Now'}
          </button>
        </form>
      )}

      {/* TAB 3: Taxonomy */}
      {tab === 'TAXONOMY' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="ss-glass-strong rounded-[28px] p-6 space-y-5">
            <h2 className="text-base font-extrabold text-cobalt-ink flex items-center gap-2"><Building2 className="h-4 w-4 text-cobalt" /> Departments</h2>
            <form onSubmit={handleCreateDept} className="grid gap-3 sm:grid-cols-2">
              <input className="ss-input font-mono uppercase" placeholder="Code (e.g. BIO)" value={newDept.code} onChange={(e) => setNewDept({ ...newDept, code: e.target.value })} required />
              <input className="ss-input" placeholder="Building" value={newDept.building} onChange={(e) => setNewDept({ ...newDept, building: e.target.value })} required />
              <input className="ss-input sm:col-span-2" placeholder="Department Name" value={newDept.name} onChange={(e) => setNewDept({ ...newDept, name: e.target.value })} required />
              <button type="submit" className="ss-btn-primary sm:col-span-2 text-xs"><Plus className="h-4 w-4" /> Add Department</button>
            </form>
            <div className="space-y-2">
              {departments.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-2xl border border-cobalt/10 bg-white/75 px-4 py-2.5 text-xs">
                  <div>
                    <span className="font-mono font-extrabold text-cobalt mr-2">{d.code}</span>
                    <span className="font-bold text-cobalt-ink">{d.name}</span>
                    <p className="text-[11px] text-slate-500">{d.building}</p>
                  </div>
                  <button type="button" onClick={() => handleDeleteDept(d.id)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50" aria-label="Delete department">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="ss-glass-strong rounded-[28px] p-6 space-y-5">
            <h2 className="text-base font-extrabold text-cobalt-ink flex items-center gap-2"><FolderPlus className="h-4 w-4 text-cobalt" /> Resource Categories</h2>
            <form onSubmit={handleCreateCat} className="grid gap-3 sm:grid-cols-2">
              <input className="ss-input" placeholder="Category Name" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} required />
              <input className="ss-input font-mono" placeholder="slug-name" value={newCat.slug} onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })} required />
              <input className="ss-input sm:col-span-2" placeholder="Description" value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} />
              <button type="submit" className="ss-btn-primary sm:col-span-2 text-xs"><Plus className="h-4 w-4" /> Add Category</button>
            </form>
            <div className="space-y-2">
              {categories.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-2xl border border-cobalt/10 bg-white/75 px-4 py-2.5 text-xs">
                  <div>
                    <span className="font-bold text-cobalt-ink">{c.name}</span>
                    <span className="ml-2 font-mono text-[11px] text-cobalt/70">{c.slug}</span>
                  </div>
                  <button type="button" onClick={() => handleDeleteCat(c.id)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50" aria-label="Delete category">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Role Matrix */}
      {tab === 'MATRIX' && (
        <div className="ss-glass-strong overflow-hidden rounded-[28px]">
          <div className="border-b border-cobalt/10 px-6 py-5">
            <h2 className="text-lg font-extrabold text-cobalt-ink">Role Limitations & Permission Matrix</h2>
            <p className="text-xs text-slate-500">Enforced strictly on backend endpoints and database constraints (`uk_users_dev_singleton`).</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-cobalt-ice/55 font-extrabold uppercase tracking-wider text-cobalt-deep">
                <tr>
                  <th className="px-5 py-3.5">Capability</th>
                  <th className="px-4 py-3.5 text-center">Student</th>
                  <th className="px-4 py-3.5 text-center">Faculty</th>
                  <th className="px-4 py-3.5 text-center">Admin</th>
                  <th className="px-4 py-3.5 text-center">DEV (Max 1)</th>
                  <th className="px-5 py-3.5">Enforcement Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cobalt/10">
                {(overview?.roleMatrix || []).map((row) => (
                  <tr key={row.capability} className="hover:bg-white/60">
                    <td className="px-5 py-3.5 font-bold text-cobalt-ink">{row.capability}</td>
                    {[row.student, row.faculty, row.admin, row.dev].map((allowed, i) => (
                      <td key={i} className="px-4 py-3.5 text-center">
                        {allowed ? (
                          <CheckCircle2 className={`mx-auto h-4 w-4 ${i === 3 ? 'text-radium-deep' : 'text-cobalt'}`} />
                        ) : (
                          <XCircle className="mx-auto h-4 w-4 text-slate-300" />
                        )}
                      </td>
                    ))}
                    <td className="px-5 py-3.5 text-slate-500">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Save, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
    departmentId: user?.departmentId || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    slotSyncApi.getDepartments()
      .then((res) => setDepartments(res.data?.data || []))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await slotSyncApi.updateProfile({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        bio: form.bio.trim(),
        departmentId: form.departmentId ? Number(form.departmentId) : null,
      });
      setUser(res.data?.data);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-slate sm:text-3xl">Profile Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Manage your university account details and department affiliation.</p>
      </div>

      <div className="ss-card p-6 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center gap-4 border-b border-slate-100 pb-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-primary to-brand-accent text-white">
            <User className="h-7 w-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-brand-slate">{user?.fullName}</h2>
              <StatusBadge value={user?.role} />
            </div>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <p className="font-mono text-xs text-slate-400">University ID: {user?.universityId}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-name" className="ss-label">Full Name</label>
            <input id="pf-name" className="ss-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          </div>
          <div>
            <label htmlFor="pf-phone" className="ss-label">Phone Number</label>
            <input id="pf-phone" className="ss-input" placeholder="+1 (555) 012-3456" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pf-dept" className="ss-label">Department</label>
            <select id="pf-dept" className="ss-input" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              <option value="">None specified</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pf-bio" className="ss-label">Short Bio / Notes</label>
            <textarea id="pf-bio" rows={3} className="ss-input" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button type="submit" disabled={saving} className="ss-btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

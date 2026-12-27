import React, { useCallback, useEffect, useState } from 'react';
import { CalendarOff, Edit3, Plus, Power, Upload } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage, resolveAssetUrl } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { CardSkeleton } from '../../components/common/UIPrimitives';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';

const EMPTY_FORM = {
  name: '',
  code: '',
  categoryId: '',
  departmentId: '',
  building: '',
  floor: '',
  roomNumber: '',
  capacity: 10,
  bookingMode: 'EXCLUSIVE',
  description: '',
  facilitiesText: 'Wi-Fi 6E, 4K Display, Whiteboard',
  bookingRules: 'Check in within 15 minutes using your QR pass.',
  imageUrl: '/images/meeting-space.jpg',
  minBookingMinutes: 30,
  maxBookingMinutes: 240,
  slotIncrementMinutes: 30,
  requiresApproval: false,
  maxAdvanceDays: 30,
  status: 'ACTIVE',
};

export function AdminResourcesPage() {
  const toast = useToast();
  const [resources, setResources] = useState([]);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [existingGallery, setExistingGallery] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [blockTarget, setBlockTarget] = useState(null);
  const [blockForm, setBlockForm] = useState({
    startDateTime: '',
    endDateTime: '',
    reason: '',
    blockType: 'MAINTENANCE',
  });
  const [blockPreview, setBlockPreview] = useState(null);
  const [previewingBlock, setPreviewingBlock] = useState(false);

  const [schedules, setSchedules] = useState([]);
  const [showSchedulesEditor, setShowSchedulesEditor] = useState(false);

  const DEFAULT_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
  const buildDefaultSchedules = () => DEFAULT_DAYS.map((day) => ({
    dayOfWeek: day,
    openTime: day === 'SUNDAY' ? '09:00' : '08:00',
    closeTime: day === 'SUNDAY' ? '18:00' : '22:00',
    closed: false,
  }));

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, cRes, dRes] = await Promise.all([
        slotSyncApi.getResources({ page: 0, size: 100, sortBy: 'name', sortDir: 'asc' }),
        slotSyncApi.getCategories(),
        slotSyncApi.getDepartments(),
      ]);
      setResources(rRes.data?.data?.content || []);
      setCategories(cRes.data?.data || []);
      setDepartments(dRes.data?.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setEditingId(null);
    setExistingGallery([]);
    setSchedules(buildDefaultSchedules());
    setShowSchedulesEditor(false);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = async (r) => {
    setEditingId(r.id);
    setExistingGallery(Array.isArray(r.galleryUrls) ? r.galleryUrls : []);
    setSchedules([]);
    setShowSchedulesEditor(false);
    setForm({
      name: r.name,
      code: r.code,
      categoryId: r.categoryId || '',
      departmentId: r.departmentId || '',
      building: r.building,
      floor: r.floor || '',
      roomNumber: r.roomNumber || '',
      capacity: r.capacity,
      bookingMode: r.bookingMode,
      description: r.description || '',
      facilitiesText: (r.facilities || []).join(', '),
      bookingRules: r.bookingRules || '',
      imageUrl: r.imageUrl || '',
      minBookingMinutes: r.minBookingMinutes,
      maxBookingMinutes: r.maxBookingMinutes,
      slotIncrementMinutes: r.slotIncrementMinutes,
      requiresApproval: r.requiresApproval,
      maxAdvanceDays: r.maxAdvanceDays,
      status: r.status,
    });
    setModalOpen(true);
    try {
      const detRes = await slotSyncApi.getResourceDetail(r.id);
      const list = detRes.data?.data?.schedules || [];
      if (list.length > 0) {
        setSchedules(list.map((s) => ({
          dayOfWeek: s.dayOfWeek,
          openTime: String(s.openTime).slice(0, 5),
          closeTime: String(s.closeTime).slice(0, 5),
          closed: Boolean(s.closed),
        })));
      } else {
        setSchedules(buildDefaultSchedules());
      }
    } catch {
      setSchedules(buildDefaultSchedules());
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await slotSyncApi.uploadResourceImage(file);
      const url = res.data?.data?.url;
      setForm((prev) => ({ ...prev, imageUrl: url }));
      toast.success('Image uploaded successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        categoryId: Number(form.categoryId),
        departmentId: form.departmentId ? Number(form.departmentId) : null,
        building: form.building.trim(),
        floor: form.floor.trim(),
        roomNumber: form.roomNumber.trim(),
        capacity: Number(form.capacity),
        bookingMode: form.bookingMode,
        description: form.description,
        facilities: form.facilitiesText.split(',').map((s) => s.trim()).filter(Boolean),
        bookingRules: form.bookingRules,
        imageUrl: form.imageUrl,
        galleryUrls: (() => {
          const merged = form.imageUrl ? [form.imageUrl, ...existingGallery] : [...existingGallery];
          return Array.from(new Set(merged.filter(Boolean)));
        })(),
        minBookingMinutes: Number(form.minBookingMinutes),
        maxBookingMinutes: Number(form.maxBookingMinutes),
        slotIncrementMinutes: Number(form.slotIncrementMinutes),
        requiresApproval: Boolean(form.requiresApproval),
        maxAdvanceDays: Number(form.maxAdvanceDays),
        status: form.status,
        ...(showSchedulesEditor && schedules.length > 0 ? {
          schedules: schedules.map((s) => ({
            dayOfWeek: s.dayOfWeek,
            openTime: s.openTime.length === 5 ? `${s.openTime}:00` : s.openTime,
            closeTime: s.closeTime.length === 5 ? `${s.closeTime}:00` : s.closeTime,
            closed: Boolean(s.closed),
          })),
        } : {}),
      };
      if (editingId) {
        await slotSyncApi.updateResource(editingId, payload);
        toast.success('Resource updated.');
      } else {
        await slotSyncApi.createResource(payload);
        toast.success('Resource created.');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (r) => {
    try {
      await slotSyncApi.deactivateResource(r.id);
      toast.info(`${r.name} marked inactive.`);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const previewBlockImpact = async () => {
    if (!blockTarget || !blockForm.startDateTime || !blockForm.endDateTime) return;
    setPreviewingBlock(true);
    try {
      const res = await slotSyncApi.previewBlockedSlot(
        blockTarget.id,
        `${blockForm.startDateTime}:00`,
        `${blockForm.endDateTime}:00`
      );
      setBlockPreview(res.data?.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setPreviewingBlock(false);
    }
  };

  const submitBlockSlot = async (e) => {
    e.preventDefault();
    try {
      await slotSyncApi.addBlockedSlot(blockTarget.id, {
        startDateTime: `${blockForm.startDateTime}:00`,
        endDateTime: `${blockForm.endDateTime}:00`,
        reason: blockForm.reason.trim(),
        blockType: blockForm.blockType,
      });
      toast.success('Maintenance/blackout slot added and affected users notified.');
      setBlockTarget(null);
      setBlockPreview(null);
      setBlockForm({ startDateTime: '', endDateTime: '', reason: '', blockType: 'MAINTENANCE' });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageSceneBanner
        scene="admin-resources"
        eyebrow="Campus Catalog"
        title="Resource Management"
        subtitle="Create, edit, configure booking rules, upload photos, and schedule maintenance blocks."
        action={
          <button type="button" onClick={openCreate} className="ss-btn-primary">
            <Plus className="h-4 w-4" /> Add Resource
          </button>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <div className="ss-glass flex justify-center rounded-3xl py-8">
            <KLCoinLoader size="md" label="Loading campus catalog…" />
          </div>
          <CardSkeleton rows={4} />
        </div>
      ) : (
        <div className="ss-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-surface-border bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Resource</th>
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Building</th>
                  <th className="px-5 py-3.5">Capacity / Mode</th>
                  <th className="px-5 py-3.5">Rules</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resources.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <img src={resolveAssetUrl(r.imageUrl)} alt={r.name} className="h-10 w-14 rounded-lg object-cover" />
                        <div>
                          <p className="font-bold text-brand-slate">{r.name}</p>
                          <p className="text-xs text-slate-500">{r.categoryName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-brand-primary">{r.code}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">{r.building}{r.roomNumber ? ` · ${r.roomNumber}` : ''}</td>
                    <td className="px-5 py-3.5 text-xs">
                      <span className="font-bold">{r.capacity}</span> <StatusBadge value={r.bookingMode} className="ml-1" />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {r.minBookingMinutes}–{r.maxBookingMinutes}m{r.requiresApproval ? ' · Approval' : ''}
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge value={r.status} /></td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => openEdit(r)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-brand-lavender hover:text-brand-primary" title="Edit">
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => setBlockTarget(r)} className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100" title="Block Maintenance Slot">
                          <CalendarOff className="h-4 w-4" />
                        </button>
                        {r.status !== 'INACTIVE' && (
                          <button type="button" onClick={() => handleDeactivate(r)} className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100" title="Deactivate">
                            <Power className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Upsert Resource Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Campus Resource' : 'Create Campus Resource'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="ss-label">Resource Name</label>
            <input className="ss-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <label className="ss-label">Unique Code</label>
            <input className="ss-input font-mono uppercase" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
          </div>
          <div>
            <label className="ss-label">Category</label>
            <select className="ss-input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="ss-label">Department</label>
            <select className="ss-input" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              <option value="">Central / Cross-Department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="ss-label">Building</label>
            <input className="ss-input" value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="ss-label">Floor</label>
              <input className="ss-input" value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} />
            </div>
            <div>
              <label className="ss-label">Room #</label>
              <input className="ss-input" value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="ss-label">Capacity</label>
            <input type="number" min={1} className="ss-input" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} required />
          </div>
          <div>
            <label className="ss-label">Booking Mode</label>
            <select className="ss-input" value={form.bookingMode} onChange={(e) => setForm({ ...form, bookingMode: e.target.value })}>
              <option value="EXCLUSIVE">Exclusive (Whole Resource)</option>
              <option value="SHARED_CAPACITY">Shared Capacity (Seat-Based)</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label className="ss-label">Min (min)</label>
              <input type="number" min={15} className="ss-input" value={form.minBookingMinutes} onChange={(e) => setForm({ ...form, minBookingMinutes: e.target.value })} />
            </div>
            <div>
              <label className="ss-label">Max (min)</label>
              <input type="number" min={30} className="ss-input" value={form.maxBookingMinutes} onChange={(e) => setForm({ ...form, maxBookingMinutes: e.target.value })} />
            </div>
            <div>
              <label className="ss-label">Status</label>
              <select className="ss-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="ss-label">Image Upload or URL</label>
            <div className="flex gap-2">
              <input className="ss-input flex-1" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
              <label className="ss-btn-secondary cursor-pointer whitespace-nowrap text-xs">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Uploading...' : 'Upload'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleImageUpload} />
              </label>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="ss-label">Facilities (comma-separated)</label>
            <input className="ss-input" value={form.facilitiesText} onChange={(e) => setForm({ ...form, facilitiesText: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="ss-label">Description</label>
            <textarea rows={2} className="ss-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex items-center gap-2 sm:col-span-2">
            <input id="req-app" type="checkbox" checked={form.requiresApproval} onChange={(e) => setForm({ ...form, requiresApproval: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-brand-primary" />
            <label htmlFor="req-app" className="text-sm font-medium text-slate-700">Require administrative approval for bookings</label>
          </div>
          <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <button
              type="button"
              onClick={() => setShowSchedulesEditor((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-extrabold text-cobalt"
            >
              <span>7-Day Operating Hours Editor</span>
              <span>{showSchedulesEditor ? 'Hide' : 'Configure'}</span>
            </button>
            {showSchedulesEditor && schedules.length > 0 && (
              <div className="space-y-1.5 pt-2">
                {schedules.map((s, idx) => (
                  <div key={s.dayOfWeek} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-3 font-semibold capitalize">{s.dayOfWeek.toLowerCase()}</span>
                    <input
                      type="time"
                      disabled={s.closed}
                      className="ss-input col-span-3 py-1 text-xs"
                      value={s.openTime}
                      onChange={(e) => setSchedules((prev) => prev.map((row, i) => i === idx ? { ...row, openTime: e.target.value } : row))}
                    />
                    <input
                      type="time"
                      disabled={s.closed}
                      className="ss-input col-span-3 py-1 text-xs"
                      value={s.closeTime}
                      onChange={(e) => setSchedules((prev) => prev.map((row, i) => i === idx ? { ...row, closeTime: e.target.value } : row))}
                    />
                    <label className="col-span-3 flex items-center gap-1 text-[11px]">
                      <input
                        type="checkbox"
                        checked={s.closed}
                        onChange={(e) => setSchedules((prev) => prev.map((row, i) => i === idx ? { ...row, closed: e.target.checked } : row))}
                      />
                      Closed
                    </label>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-3 pt-2 sm:col-span-2">
            <button type="button" onClick={() => setModalOpen(false)} className="ss-btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="ss-btn-primary flex-1">{saving ? 'Saving...' : 'Save Resource'}</button>
          </div>
        </form>
      </Modal>

      {/* Maintenance Block Modal */}
      <Modal
        open={Boolean(blockTarget)}
        onClose={() => { setBlockTarget(null); setBlockPreview(null); }}
        title="Schedule Maintenance / Blackout Slot"
        subtitle={blockTarget?.name}
      >
        <form onSubmit={submitBlockSlot} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ss-label">Start Date & Time</label>
              <input type="datetime-local" className="ss-input" value={blockForm.startDateTime} onChange={(e) => { setBlockForm({ ...blockForm, startDateTime: e.target.value }); setBlockPreview(null); }} required />
            </div>
            <div>
              <label className="ss-label">End Date & Time</label>
              <input type="datetime-local" className="ss-input" value={blockForm.endDateTime} onChange={(e) => { setBlockForm({ ...blockForm, endDateTime: e.target.value }); setBlockPreview(null); }} required />
            </div>
          </div>
          <div>
            <button
              type="button"
              onClick={previewBlockImpact}
              disabled={previewingBlock || !blockForm.startDateTime || !blockForm.endDateTime}
              className="ss-btn-secondary w-full text-xs"
            >
              {previewingBlock ? 'Checking affected bookings...' : 'Preview Affected Bookings & Offers'}
            </button>
            {blockPreview && (
              <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-bold">
                  Impact Preview: {blockPreview.affectedBookingCount} booking(s) · {blockPreview.affectedOfferCount} active offer(s) overlap this window.
                </p>
                {blockPreview.affectedReferences?.length > 0 && (
                  <p className="mt-1 font-mono text-[11px]">
                    Refs: {blockPreview.affectedReferences.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>
          <div>
            <label className="ss-label">Block Type</label>
            <select className="ss-input" value={blockForm.blockType} onChange={(e) => setBlockForm({ ...blockForm, blockType: e.target.value })}>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="EVENT">Campus Event</option>
              <option value="HOLIDAY">Holiday</option>
            </select>
          </div>
          <div>
            <label className="ss-label">Reason</label>
            <textarea rows={2} className="ss-input" placeholder="e.g., HVAC inspection and projector recalibration" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} required />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => { setBlockTarget(null); setBlockPreview(null); }} className="ss-btn-secondary flex-1">Cancel</button>
            <button type="submit" className="ss-btn-primary flex-1">Block Slot &amp; Notify</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bug,
  Download,
  Eye,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  Search,
  Send,
  Star,
  X,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, EmptyState, StatCard } from '../../components/common/UIPrimitives';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate } from '../../utils/formatters';

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageType(contentType = '', filename = '') {
  if (contentType.startsWith('image/')) return true;
  const ext = (filename.split('.').pop() || '').toLowerCase();
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

export function AdminFeedbackPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');

  const [draftReplies, setDraftReplies] = useState({});
  const [draftStatuses, setDraftStatuses] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [previewModal, setPreviewModal] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await slotSyncApi.getAdminFeedback({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        search: search.trim() || undefined,
        page: 0,
        size: 50,
      });
      const payload = res.data?.data;
      setData(payload);
      const rMap = {};
      const sMap = {};
      (payload?.content || []).forEach((item) => {
        rMap[item.id] = item.adminResponse || '';
        sMap[item.id] = item.status;
      });
      setDraftReplies(rMap);
      setDraftStatuses(sMap);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => () => {
    if (previewModal?.url) URL.revokeObjectURL(previewModal.url);
  }, [previewModal]);

  const openAttachment = async (report, forceDownload = false) => {
    try {
      const res = await slotSyncApi.getFeedbackAttachment(report.id);
      const url = URL.createObjectURL(res.data);
      const isImg = isImageType(report.attachmentContentType, report.attachmentFilename);
      if (forceDownload || !isImg) {
        const a = document.createElement('a');
        a.href = url;
        a.download = report.attachmentFilename || `feedback-${report.id}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
      setPreviewModal({ url, filename: report.attachmentFilename });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load attachment.'));
    }
  };

  const handleSave = async (id) => {
    setSavingId(id);
    try {
      await slotSyncApi.updateFeedbackStatus(id, {
        status: draftStatuses[id],
        adminResponse: draftReplies[id] || '',
      });
      toast.success('Feedback updated and user notified!');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-cobalt-ink sm:text-3xl">
          User Feedback &amp; Bug Reports
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review student and faculty reports, inspect uploaded screenshots/logs, update status, and send replies directly.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Open Reports" value={data?.openCount ?? 0} subtext="Awaiting triage" icon={Bug} accent="amber" />
        <StatCard label="In Review" value={data?.inReviewCount ?? 0} subtext="Being investigated" icon={MessageSquare} accent="cobalt" />
        <StatCard label="Resolved" value={data?.resolvedCount ?? 0} subtext="Completed & notified" icon={Star} accent="radium" />
      </div>

      {/* Filters */}
      <div className="ss-glass-strong flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-cobalt/60" />
          <input
            type="text"
            className="ss-input pl-10"
            placeholder="Search subject, description, name, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="ss-input w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_REVIEW">In Review</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>
        <select className="ss-input w-auto" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">All Categories</option>
          <option value="BUG_REPORT">Bug Report</option>
          <option value="BOOKING_ISSUE">Booking Issue</option>
          <option value="UI_UX">UI / UX</option>
          <option value="FEATURE_REQUEST">Feature Request</option>
          <option value="GENERAL">General</option>
        </select>
      </div>

      {/* Report List */}
      {loading ? (
        <CardSkeleton rows={6} />
      ) : !data?.content?.length ? (
        <EmptyState icon={Bug} title="No feedback reports found" description="Try adjusting your filters or wait for student/faculty submissions." />
      ) : (
        <div className="space-y-4">
          {data.content.map((r) => (
            <div key={r.id} className="ss-glass-strong space-y-4 rounded-[26px] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge value={r.status} />
                    <span className="rounded-full bg-cobalt-ice px-2.5 py-0.5 text-[10px] font-bold text-cobalt-deep">
                      {r.category.replace('_', ' ')}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {r.severity}
                    </span>
                    <StatusBadge value={r.userRole} />
                    {r.rating > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" /> {r.rating}/5
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 text-base font-extrabold text-cobalt-ink">{r.subject}</h2>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">{r.description}</p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    By <strong>{r.userFullName}</strong> ({r.userEmail} · {r.userUniversityId}) · #{r.id} · {formatDate(r.createdAt)}
                    {r.pageUrl ? ` · Route: ${r.pageUrl}` : ''}
                  </p>
                </div>
              </div>

              {r.hasAttachment && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-cobalt/15 bg-snow-frost/80 px-3 py-2 text-xs">
                  {isImageType(r.attachmentContentType, r.attachmentFilename) ? (
                    <ImageIcon className="h-4 w-4 text-cobalt" />
                  ) : (
                    <Paperclip className="h-4 w-4 text-cobalt" />
                  )}
                  <span className="truncate font-bold text-cobalt-ink">{r.attachmentFilename}</span>
                  <span className="text-[11px] text-slate-500">({formatBytes(r.attachmentSizeBytes)})</span>
                  <div className="ml-auto flex gap-2">
                    {isImageType(r.attachmentContentType, r.attachmentFilename) && (
                      <button
                        type="button"
                        onClick={() => openAttachment(r, false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-cobalt/20 bg-white px-2.5 py-1 text-[11px] font-bold text-cobalt hover:bg-cobalt-ice/50"
                      >
                        <Eye className="h-3.5 w-3.5" /> View Screenshot
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openAttachment(r, true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-cobalt/20 bg-white px-2.5 py-1 text-[11px] font-bold text-cobalt hover:bg-cobalt-ice/50"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-3 border-t border-cobalt/10 pt-4 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <select
                    className="ss-input text-xs"
                    value={draftStatuses[r.id] || r.status}
                    onChange={(e) => setDraftStatuses({ ...draftStatuses, [r.id]: e.target.value })}
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_REVIEW">IN_REVIEW</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
                <div className="sm:col-span-7">
                  <input
                    type="text"
                    className="ss-input text-xs"
                    placeholder="Write reply sent directly to the user..."
                    value={draftReplies[r.id] ?? ''}
                    onChange={(e) => setDraftReplies({ ...draftReplies, [r.id]: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    disabled={savingId === r.id}
                    onClick={() => handleSave(r.id)}
                    className="ss-btn-primary w-full px-3 py-2 text-xs"
                  >
                    <Send className="h-3.5 w-3.5 text-radium" />
                    {savingId === r.id ? 'Saving...' : 'Update'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-cobalt-deep/70 p-4 backdrop-blur-sm"
          onClick={() => setPreviewModal(null)}
        >
          <div
            className="ss-glass-strong relative max-h-[90vh] max-w-4xl overflow-hidden rounded-3xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className="truncate text-sm font-extrabold text-cobalt-ink">{previewModal.filename}</p>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="rounded-xl bg-cobalt-ice/60 p-1.5 text-cobalt hover:bg-cobalt-ice"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewModal.url}
              alt={previewModal.filename}
              className="max-h-[75vh] w-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

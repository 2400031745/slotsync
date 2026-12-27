import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Bug,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  MessageSquarePlus,
  Paperclip,
  Send,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PageSceneGraphic } from '../../components/common/PageSceneGraphics';
import { formatDate } from '../../utils/formatters';

const CATEGORIES = [
  { id: 'BUG_REPORT', label: 'Bug Report' },
  { id: 'BOOKING_ISSUE', label: 'Booking Issue' },
  { id: 'UI_UX', label: 'UI / UX' },
  { id: 'FEATURE_REQUEST', label: 'Feature Request' },
  { id: 'GENERAL', label: 'General' },
];

const SEVERITIES = [
  { id: 'LOW', label: 'Low' },
  { id: 'MEDIUM', label: 'Medium' },
  { id: 'HIGH', label: 'High' },
  { id: 'CRITICAL', label: 'Critical' },
];

const ALLOWED_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'pdf', 'txt', 'log'];
const MAX_BYTES = 5 * 1024 * 1024;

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

export function FeedbackPage() {
  const toast = useToast();
  const location = useLocation();
  const fileInputRef = useRef(null);

  const [category, setCategory] = useState('BUG_REPORT');
  const [severity, setSeverity] = useState('MEDIUM');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [pageUrl, setPageUrl] = useState(location.pathname || '');
  const [rating, setRating] = useState(0);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewModal, setPreviewModal] = useState(null); // { url, filename, isImage }

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await slotSyncApi.getMyFeedback({ page: 0, size: 30 });
      setReports(res.data?.data?.content || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useEffect(() => () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  useEffect(() => () => {
    if (previewModal?.url) URL.revokeObjectURL(previewModal.url);
  }, [previewModal]);

  const selectFile = (candidate) => {
    if (!candidate) return;
    const ext = (candidate.name.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_EXTS.includes(ext)) {
      toast.error('Unsupported file. Upload PNG, JPG, WEBP, GIF, PDF, TXT, or LOG (max 5 MB).');
      return;
    }
    if (candidate.size > MAX_BYTES) {
      toast.error('File exceeds the 5 MB limit.');
      return;
    }
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFile(candidate);
    if (isImageType(candidate.type, candidate.name)) {
      setFilePreview(URL.createObjectURL(candidate));
    } else {
      setFilePreview('');
    }
  };

  const clearFile = () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFile(null);
    setFilePreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (subject.trim().length < 3) {
      toast.warning('Please enter a subject (at least 3 characters).');
      return;
    }
    if (description.trim().length < 10) {
      toast.warning('Please describe your feedback or issue in at least 10 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('severity', severity);
      formData.append('subject', subject.trim());
      formData.append('description', description.trim());
      if (pageUrl.trim()) formData.append('pageUrl', pageUrl.trim());
      if (rating > 0) formData.append('rating', String(rating));
      if (file) formData.append('file', file);

      await slotSyncApi.submitFeedback(formData);
      toast.success('Feedback submitted! Our team has been notified.');
      setSubject('');
      setDescription('');
      setRating(0);
      clearFile();
      loadReports();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openAttachment = async (report, forceDownload = false) => {
    try {
      const res = await slotSyncApi.getFeedbackAttachment(report.id);
      const blob = res.data;
      const url = URL.createObjectURL(blob);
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
      setPreviewModal({ url, filename: report.attachmentFilename, isImage: true });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load attachment.'));
    }
  };

  const handleDelete = async (id) => {
    try {
      await slotSyncApi.deleteFeedback(id);
      toast.info('Report deleted.');
      loadReports();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="ss-cobalt-glass relative overflow-hidden rounded-[30px] p-6 text-white sm:p-8">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-radium">
              <MessageSquarePlus className="h-4 w-4" />
              Help Us Improve SlotSync
            </p>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">Feedback &amp; Bug Reports</h1>
            <p className="mt-1 max-w-2xl text-sm text-white/80">
              Share suggestions, report booking bugs, or upload screenshots &amp; log files so our admin and developer team can resolve issues quickly.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden rounded-2xl border border-white/15 bg-white/10 p-1.5 backdrop-blur-sm sm:block">
              <PageSceneGraphic scene="feedback" className="h-[74px] w-[140px]" />
            </div>
            <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-right backdrop-blur-md">
              <p className="text-[10px] font-bold uppercase tracking-widest text-radium">My Reports</p>
              <p className="text-xl font-extrabold">{reports.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Submission Form */}
      <form onSubmit={handleSubmit} className="ss-glass-strong space-y-5 rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cobalt/10 pb-4">
          <div className="flex items-center gap-2">
            <Bug className="h-5 w-5 text-cobalt" />
            <h2 className="text-lg font-extrabold text-cobalt-ink">Submit New Feedback / Report an Issue</h2>
          </div>
          <span className="text-[11px] font-bold text-slate-500">Attachments saved securely · Max 5 MB</span>
        </div>

        {/* Category Pills */}
        <div>
          <label className="ss-label">Category</label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`rounded-2xl px-4 py-2 text-xs font-extrabold transition-all ${
                  category === c.id
                    ? 'bg-cobalt text-white shadow-cobalt-glow'
                    : 'border border-cobalt/15 bg-white/75 text-cobalt-deep hover:bg-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <label htmlFor="fb-severity" className="ss-label">Severity</label>
            <select
              id="fb-severity"
              className="ss-input"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              {SEVERITIES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="fb-page" className="ss-label">Affected Page / Route (Optional)</label>
            <input
              id="fb-page"
              type="text"
              className="ss-input font-mono text-xs"
              placeholder="/student/bookings"
              value={pageUrl}
              onChange={(e) => setPageUrl(e.target.value)}
            />
          </div>

          <div>
            <label className="ss-label">Experience Rating (Optional)</label>
            <div className="flex h-[42px] items-center gap-1.5 rounded-2xl border border-cobalt/15 bg-white/75 px-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(rating === n ? 0 : n)}
                  aria-label={`Rate ${n} stars`}
                  className="p-0.5 transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-5 w-5 ${
                      n <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
              {rating > 0 && <span className="ml-1 text-xs font-bold text-cobalt">{rating}/5</span>}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="fb-subject" className="ss-label">Subject</label>
          <input
            id="fb-subject"
            type="text"
            required
            maxLength={160}
            className="ss-input"
            placeholder="e.g., Calendar slot button didn't respond on mobile"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="fb-desc" className="ss-label">Detailed Description</label>
          <textarea
            id="fb-desc"
            required
            rows={4}
            maxLength={4000}
            className="ss-input"
            placeholder="What happened? What steps reproduce the issue, or what improvement would help you?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Screenshot / File Upload Zone */}
        <div>
          <label className="ss-label">Screenshot or Log File (Optional)</label>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.[0]) selectFile(e.dataTransfer.files[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
              dragActive
                ? 'border-radium bg-radium/10'
                : 'border-cobalt/20 bg-white/60 hover:border-cobalt/50 hover:bg-white'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.log"
              className="hidden"
              onChange={(e) => selectFile(e.target.files?.[0])}
            />
            {!file ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cobalt-ice text-cobalt">
                  <UploadCloud className="h-5 w-5" />
                </div>
                <p className="text-xs font-extrabold text-cobalt-ink">
                  Click to attach or drag &amp; drop a screenshot / file
                </p>
                <p className="text-[11px] text-slate-500">
                  PNG, JPG, WEBP, GIF, PDF, TXT, or LOG · up to 5 MB
                </p>
              </div>
            ) : (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cobalt/15 bg-white p-3 text-left"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {filePreview ? (
                    <img src={filePreview} alt="Preview" className="h-14 w-20 shrink-0 rounded-lg border border-cobalt/10 object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cobalt-ice text-cobalt">
                      <FileText className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-cobalt-ink">{file.name}</p>
                    <p className="text-[11px] text-slate-500">{formatBytes(file.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearFile}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100"
                >
                  <X className="inline h-3.5 w-3.5 mr-1" /> Remove
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={submitting} className="ss-btn-primary px-6 py-3">
            <Send className="h-4 w-4 text-radium" />
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </div>
      </form>

      {/* Submitted History */}
      <div className="ss-glass-strong rounded-[28px] p-6 sm:p-8">
        <h2 className="mb-4 text-lg font-extrabold text-cobalt-ink">My Submitted Feedback &amp; Reports</h2>
        {loading ? (
          <CardSkeleton rows={4} />
        ) : !reports.length ? (
          <EmptyState
            icon={CheckCircle2}
            title="No feedback submitted yet"
            description="Any bug reports, screenshots, or suggestions you send will appear here along with responses from our team."
          />
        ) : (
          <div className="space-y-4">
            {reports.map((r) => (
              <div key={r.id} className="rounded-2xl border border-cobalt/15 bg-white/75 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={r.status} />
                      <span className="rounded-full bg-cobalt-ice px-2.5 py-0.5 text-[10px] font-bold text-cobalt-deep">
                        {r.category.replace('_', ' ')}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {r.severity}
                      </span>
                      {r.rating > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" /> {r.rating}/5
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-sm font-extrabold text-cobalt-ink">{r.subject}</h3>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">{r.description}</p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      #{r.id} · Submitted {formatDate(r.createdAt)}{r.pageUrl ? ` · ${r.pageUrl}` : ''}
                    </p>
                  </div>

                  {r.status === 'OPEN' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      className="rounded-xl p-2 text-rose-500 hover:bg-rose-50"
                      title="Delete open report"
                      aria-label="Delete open report"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {r.hasAttachment && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-cobalt/10 bg-snow-frost/80 px-3 py-2 text-xs">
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
                          <Eye className="h-3.5 w-3.5" /> View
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

                {r.adminResponse && (
                  <div className="mt-3 rounded-xl border border-radium/50 bg-radium/10 px-4 py-3 text-xs text-cobalt-deep">
                    <p className="font-extrabold">Team Response{r.respondedByName ? ` · ${r.respondedByName}` : ''}</p>
                    <p className="mt-1 whitespace-pre-wrap">{r.adminResponse}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Authenticated Image Preview Modal */}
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

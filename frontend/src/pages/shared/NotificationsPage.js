import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, EmptyState } from '../../components/common/UIPrimitives';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';
import { KLCoinLoader } from '../../components/common/KLCoinLoader';
import { formatRelativeTime } from '../../utils/formatters';

export function NotificationsPage() {
  const toast = useToast();
  const [data, setData] = useState({ content: [], unreadCount: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await slotSyncApi.getNotifications({ page: 0, size: 50 });
      setData(res.data?.data || { content: [], unreadCount: 0 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await slotSyncApi.markNotificationRead(id);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const markAll = async () => {
    try {
      await slotSyncApi.markAllNotificationsRead();
      toast.success('All notifications marked as read.');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageSceneBanner
        scene="notifications"
        eyebrow="Campus Alerts"
        title="Notifications"
        subtitle={`${data.unreadCount} unread alert${data.unreadCount === 1 ? '' : 's'} — confirmations, reminders, queue offers, and maintenance notices.`}
        action={
          data.unreadCount > 0 ? (
            <button type="button" onClick={markAll} className="ss-btn-secondary text-xs">
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </button>
          ) : null
        }
      />

      {loading ? (
        <div className="space-y-4">
          <div className="ss-glass flex justify-center rounded-3xl py-8">
            <KLCoinLoader size="md" label="Loading alerts…" />
          </div>
          <CardSkeleton rows={3} />
        </div>
      ) : data.content.length === 0 ? (
        <EmptyState icon={Bell} title="All caught up!" description="You have no notifications yet." />
      ) : (
        <div className="space-y-3">
          {data.content.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.read && markRead(n.id)}
              className={`ss-card cursor-pointer p-4 transition-colors ${
                n.read ? 'bg-white' : 'border-brand-primary/30 bg-brand-lavender/40'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${n.read ? 'bg-slate-200' : 'bg-brand-primary'}`} />
                  <div>
                    <p className="text-sm font-bold text-brand-slate">{n.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-slate-400">{formatRelativeTime(n.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

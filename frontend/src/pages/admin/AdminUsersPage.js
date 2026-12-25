import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, History, Search, Trash2 } from 'lucide-react';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CardSkeleton } from '../../components/common/UIPrimitives';
import { Modal } from '../../components/common/Modal';
import { formatDate, formatTime } from '../../utils/formatters';

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const isDev = currentUser?.role === 'DEV';
  const toast = useToast();

  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState({ content: [], totalPages: 0 });
  const [loading, setLoading] = useState(true);

  const [historyUser, setHistoryUser] = useState(null);
  const [userBookings, setUserBookings] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, size: 12 };
      if (role) params.role = role;
      if (search.trim()) params.search = search.trim();
      const res = await slotSyncApi.getAdminUsers(params);
      setResult(res.data?.data || { content: [], totalPages: 0 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [role, search, page, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const toggleActive = async (u) => {
    try {
      await slotSyncApi.setUserStatus(u.id, !u.active);
      toast.success(`${u.fullName} is now ${!u.active ? 'active' : 'deactivated'}.`);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const changeRole = async (u, nextRole) => {
    try {
      await slotSyncApi.changeUserRole(u.id, nextRole);
      toast.success(`${u.fullName} updated to ${nextRole}.`);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const deleteUser = async (u) => {
    try {
      await slotSyncApi.deleteUserPermanent(u.id);
      toast.info(`Permanently removed ${u.email}.`);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const openHistory = async (u) => {
    setHistoryUser(u);
    try {
      const res = await slotSyncApi.getAdminBookings({ userId: u.id, page: 0, size: 20 });
      setUserBookings(res.data?.data?.content || []);
    } catch {
      setUserBookings([]);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-cobalt-ink sm:text-3xl">
          {isDev ? 'Users & Role Control (DEV)' : 'User Management'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isDev
            ? 'Full role promotion/demotion and deletion enabled. DEV remains strictly limited to 1 singleton account.'
            : 'Manage student and faculty access. Role promotion and ADMIN/DEV accounts are reserved for the DEV role.'}
        </p>
      </div>

      <div className="ss-glass flex flex-wrap gap-3 p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-cobalt/60" />
          <input className="ss-input pl-11" placeholder="Search name, email, or campus ID..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </div>
        <select className="ss-input w-44" value={role} onChange={(e) => { setRole(e.target.value); setPage(0); }}>
          <option value="">All Roles</option>
          <option value="STUDENT">Student</option>
          <option value="FACULTY">Faculty</option>
          <option value="ADMIN">Admin</option>
          <option value="DEV">DEV (Root)</option>
        </select>
      </div>

      {loading ? (
        <CardSkeleton rows={6} />
      ) : (
        <div className="ss-glass-strong overflow-hidden rounded-[26px]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-cobalt/10 bg-cobalt-ice/45 text-[11px] font-extrabold uppercase tracking-wider text-cobalt-deep">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Campus ID</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cobalt/10">
                {result.content.map((u) => {
                  const isTargetDev = u.role === 'DEV';
                  const isTargetAdmin = u.role === 'ADMIN';
                  const canToggle = isDev ? !isTargetDev : !isTargetDev && !isTargetAdmin;
                  return (
                    <tr key={u.id} className="hover:bg-white/60">
                      <td className="px-5 py-3.5">
                        <p className="font-extrabold text-cobalt-ink">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-cobalt">{u.universityId}</td>
                      <td className="px-5 py-3.5">
                        {isDev && !isTargetDev ? (
                          <select
                            className="rounded-xl border border-cobalt/20 bg-white px-2.5 py-1 text-xs font-extrabold text-cobalt"
                            value={u.role}
                            onChange={(e) => changeRole(u, e.target.value)}
                          >
                            <option value="STUDENT">STUDENT</option>
                            <option value="FACULTY">FACULTY</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        ) : (
                          <StatusBadge value={u.role} />
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge value={u.active ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => openHistory(u)} className="inline-flex items-center gap-1 rounded-xl border border-cobalt/15 bg-white/80 px-2.5 py-1 text-xs font-bold text-cobalt hover:bg-cobalt-ice">
                            <History className="h-3.5 w-3.5" /> History
                          </button>
                          {canToggle && (
                            <button
                              type="button"
                              onClick={() => toggleActive(u)}
                              className={`rounded-xl border px-2.5 py-1 text-xs font-bold ${u.active ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-radium bg-radium/20 text-cobalt-deep'}`}
                            >
                              {u.active ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                          {isDev && !isTargetDev && (
                            <button type="button" onClick={() => deleteUser(u)} className="rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-600 hover:text-white" title="Permanently Delete User">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {result.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="ss-btn-secondary px-3 py-2"><ChevronLeft className="h-4 w-4" /></button>
          <span className="text-xs font-bold text-cobalt-deep">Page {page + 1} of {result.totalPages}</span>
          <button type="button" disabled={page >= result.totalPages - 1} onClick={() => setPage((p) => p + 1)} className="ss-btn-secondary px-3 py-2"><ChevronRight className="h-4 w-4" /></button>
        </div>
      )}

      <Modal open={Boolean(historyUser)} onClose={() => setHistoryUser(null)} title={`Booking History · ${historyUser?.fullName}`} maxWidth="max-w-xl">
        {userBookings.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No bookings recorded for this user.</p>
        ) : (
          <div className="space-y-2.5">
            {userBookings.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-2xl border border-cobalt/10 bg-white/75 p-3 text-xs">
                <div>
                  <p className="font-bold text-cobalt-ink">{b.resourceName}</p>
                  <p className="text-slate-500">{formatDate(b.bookingDate)} · {formatTime(b.startTime)}–{formatTime(b.endTime)} · <span className="font-mono">{b.bookingReference}</span></p>
                </div>
                <StatusBadge value={b.status} />
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

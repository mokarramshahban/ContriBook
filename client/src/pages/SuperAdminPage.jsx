import { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatDate } from '../utils/format';

export function SuperAdminPage() {
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      const qs = filter === 'all' ? '' : `?status=${filter}`;
      const data = await apiRequest(`/api/super-admin/users${qs}`);
      setUsers(data.users || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleStatus(userId, status) {
    setUpdatingId(userId);
    try {
      await apiRequest(`/api/super-admin/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId('');
    }
  }

  return (
    <main className="max-w-4xl mx-auto px-3.5 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <h1 className="text-2xl font-bold text-white">Super Admin Portal</h1>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Approve or decline new self-registered ContriBook accounts.
          </p>
        </div>

        <button
          type="button"
          onClick={loadUsers}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 self-start cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'pending', label: 'Pending' },
          { id: 'approved', label: 'Approved' },
          { id: 'rejected', label: 'Rejected' },
          { id: 'all', label: 'All Users' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setLoading(true);
              setFilter(tab.id);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              filter === tab.id
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-slate-900 border border-slate-800"
            />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          No {filter === 'all' ? '' : filter} users found.
        </div>
      ) : (
        <div className="space-y-3">
          {users.map((u) => (
            <div
              key={u._id}
              className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-white text-sm">
                    {u.name}
                  </span>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full uppercase font-medium ${
                      u.approvalStatus === 'approved'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : u.approvalStatus === 'rejected'
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {u.approvalStatus || 'approved'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 break-all mt-0.5">
                  {u.email} · Registered {formatDate(u.createdAt)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {u.approvalStatus !== 'approved' && (
                  <button
                    type="button"
                    disabled={updatingId === u._id}
                    onClick={() => handleStatus(u._id, 'approved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                )}
                {u.approvalStatus !== 'rejected' && (
                  <button
                    type="button"
                    disabled={updatingId === u._id}
                    onClick={() => handleStatus(u._id, 'rejected')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 disabled:opacity-50 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

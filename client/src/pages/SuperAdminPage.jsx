import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Copy,
  Database,
  Home,
  KeyRound,
  LogOut,
  MapPin,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../utils/format';

export function SuperAdminPage() {
  const { logout } = useAuth();

  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'rooms' | 'profile'
  const [stats, setStats] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);

  // Users state
  const [users, setUsers] = useState([]);
  const [userFilter, setUserFilter] = useState('pending');
  const [userSearch, setUserSearch] = useState('');

  // Rooms state
  const [rooms, setRooms] = useState([]);
  const [roomSearch, setRoomSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  // Reset password modal
  const [resetCreds, setResetCreds] = useState(null);
  const [copiedReset, setCopiedReset] = useState(false);

  const loadAll = useCallback(async ({ isManualRefresh = false } = {}) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      const userParams = new URLSearchParams();
      if (userFilter !== 'all') userParams.set('status', userFilter);
      if (userSearch.trim()) userParams.set('search', userSearch.trim());

      const roomParams = new URLSearchParams();
      if (roomSearch.trim()) roomParams.set('search', roomSearch.trim());

      const [overviewRes, usersRes, roomsRes] = await Promise.all([
        apiRequest('/api/super-admin/overview'),
        apiRequest(`/api/super-admin/users?${userParams.toString()}`),
        apiRequest(`/api/super-admin/rooms?${roomParams.toString()}`),
      ]);

      setStats(overviewRes.stats);
      setAdminProfile(overviewRes.profile);
      setUsers(usersRes.users || []);
      setRooms(roomsRes.rooms || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setUsersLoading(false);
      setRefreshing(false);
    }
  }, [userFilter, userSearch, roomSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live auto-refresh every 30s while visible
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAll();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [loadAll]);

  async function handleUserStatus(userId, status) {
    setBusyId(userId);
    try {
      await apiRequest(`/api/super-admin/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleResetUserPassword(targetUser) {
    if (
      !window.confirm(
        `Generate a temporary password for ${targetUser.name} (${targetUser.email})?`
      )
    ) {
      return;
    }
    setBusyId(targetUser._id);
    try {
      const res = await apiRequest(
        `/api/super-admin/users/${targetUser._id}/reset-password`,
        { method: 'POST' }
      );
      setCopiedReset(false);
      setResetCreds(res.resetCredentials);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleDeleteUser(targetUser) {
    if (
      !window.confirm(
        `Permanently delete user "${targetUser.name}" (${targetUser.email})? Rooms where they are the sole member will also be deleted.`
      )
    ) {
      return;
    }
    setBusyId(targetUser._id);
    try {
      await apiRequest(`/api/super-admin/users/${targetUser._id}`, {
        method: 'DELETE',
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleDeleteRoom(room) {
    if (
      !window.confirm(
        `Permanently delete room "${room.name}" and all ${room.expenseCount} expenses inside it?`
      )
    ) {
      return;
    }
    setBusyId(room._id);
    try {
      await apiRequest(`/api/super-admin/rooms/${room._id}`, {
        method: 'DELETE',
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-3.5 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <h1 className="text-2xl font-bold text-white">Super Admin Portal</h1>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Live platform overview, user approvals, room moderation, and admin profile.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadAll({ isManualRefresh: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 self-start disabled:opacity-70 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Live Data'}</span>
        </button>
      </div>

      {/* Live Data Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase">
            <span>Users</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-2">
            {stats ? stats.totalUsers : '—'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {stats
              ? `${stats.pendingUsers} pending · ${stats.approvedUsers} approved`
              : 'Loading...'}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase">
            <span>Contri Rooms</span>
            <Home className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-2">
            {stats ? stats.totalRooms : '—'}
          </p>
          <p className="text-xs text-slate-400 mt-1">Active shared spaces</p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase">
            <span>Expenses</span>
            <Receipt className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-2">
            {stats ? stats.totalExpenses : '—'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {stats ? `Volume: ${formatCurrency(stats.totalSpend, 'INR')}` : 'Loading...'}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase">
            <span>Settlements</span>
            <ArrowRightLeft className="w-4 h-4 text-purple-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-2">
            {stats ? stats.totalSettlements : '—'}
          </p>
          <p className="text-xs text-slate-400 mt-1">Logged transfers</p>
        </div>
      </div>

      {/* Main Section Tabs */}
      <div className="grid grid-cols-3 sm:inline-flex gap-2">
        {[
          { id: 'users', label: 'Users', icon: Users },
          { id: 'rooms', label: 'Rooms', icon: Home },
          { id: 'profile', label: 'Profile', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'pending', label: 'Pending' },
                { id: 'approved', label: 'Approved' },
                { id: 'rejected', label: 'Rejected' },
                { id: 'all', label: 'All' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    if (pill.id !== userFilter) {
                      setUsersLoading(true);
                      setUserFilter(pill.id);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    userFilter === pill.id
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name or email..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {loading || usersLoading ? (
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
              No {userFilter === 'all' ? '' : userFilter} users found.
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
                      <span className="text-[11px] text-slate-500">
                        {u.roomCount} {u.roomCount === 1 ? 'room' : 'rooms'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 break-all mt-0.5">
                      {u.email} · Joined {formatDate(u.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {u.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === u._id}
                        onClick={() => handleUserStatus(u._id, 'approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    )}
                    {u.approvalStatus !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busyId === u._id}
                        onClick={() => handleUserStatus(u._id, 'rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 disabled:opacity-50 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === u._id}
                      onClick={() => handleResetUserPassword(u)}
                      title="Reset user password"
                      className="p-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-300 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === u._id}
                      onClick={() => handleDeleteUser(u)}
                      title="Delete user"
                      className="p-2 rounded-xl bg-slate-950 hover:bg-rose-500/20 border border-slate-800 hover:border-rose-500/30 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ROOMS TAB */}
      {activeTab === 'rooms' && (
        <section className="space-y-4">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Search room name or location..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {rooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
              No rooms found.
            </div>
          ) : (
            <div className="space-y-3">
              {rooms.map((r) => (
                <div
                  key={r._id}
                  className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white text-sm">
                        {r.name}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        {r.currency}
                      </span>
                      {r.location && (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                          <MapPin className="w-3 h-3" />
                          <span>{r.location}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      Creator: {r.createdBy?.name || 'Unknown'} · {r.memberCount} members ·{' '}
                      {r.expenseCount} expenses · Spend{' '}
                      <strong className="text-white">
                        {formatCurrency(r.totalSpend, r.currency)}
                      </strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === r._id}
                    onClick={() => handleDeleteRoom(r)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 self-start sm:self-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Room</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && (
        <section className="space-y-4">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h2 className="font-semibold text-white">Super Admin Profile</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-xs text-slate-400">Configured Email</p>
                <p className="font-medium text-white mt-0.5 break-all">
                  {adminProfile?.email || '—'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-xs text-slate-400">Database Status</p>
                <p className="inline-flex items-center gap-1.5 font-medium text-emerald-400 mt-0.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>
                    {adminProfile?.dbConnected ? 'Connected' : 'Disconnected'}
                  </span>
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              Super Admin credentials are managed via <code className="text-slate-300">SUPER_ADMIN_EMAIL</code> and <code className="text-slate-300">SUPER_ADMIN_PASSWORD</code> environment variables on your server host (Render).
            </p>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold text-white">Session</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Signed in as Super Admin
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Are you sure you want to logout?')) {
                  logout();
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 self-start sm:self-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </section>
      )}

      {/* Password Reset Card Modal */}
      {resetCreds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <h2 className="font-semibold text-white">Password Reset Card</h2>
              </div>
              <button
                onClick={() => setResetCreds(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <pre className="text-xs text-slate-200 bg-slate-950 p-3 rounded-lg border border-slate-800 whitespace-pre-wrap font-mono">
                {[
                  `Hey ${resetCreds.name}! Your ContriBook password was reset.`,
                  `Login URL: ${window.location.origin}`,
                  `Email: ${resetCreds.email}`,
                  `Temporary Password: ${resetCreds.temporaryPassword}`,
                ].join('\n')}
              </pre>
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      [
                        `Hey ${resetCreds.name}! Your ContriBook password was reset.`,
                        `Login URL: ${window.location.origin}`,
                        `Email: ${resetCreds.email}`,
                        `Temporary Password: ${resetCreds.temporaryPassword}`,
                      ].join('\n')
                    );
                    setCopiedReset(true);
                    setTimeout(() => setCopiedReset(false), 2000);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                >
                  {copiedReset ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedReset ? 'Copied!' : 'Copy Reset Card'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setResetCreds(null)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

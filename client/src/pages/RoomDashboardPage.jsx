import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRightLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  KeyRound,
  List,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../utils/format';
import { AddParticipantModal } from '../components/AddParticipantModal';
import { EditRoomModal } from '../components/EditRoomModal';
import { ExpenseModal } from '../components/ExpenseModal';
import { SettleUpModal } from '../components/SettleUpModal';

export function RoomDashboardPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [roomData, setRoomData] = useState(() => {
    try {
      const raw = sessionStorage.getItem(`contribook_room_${roomId}`);
      return raw ? JSON.parse(raw).roomData : null;
    } catch {
      return null;
    }
  });
  const [activity, setActivity] = useState(() => {
    try {
      const raw = sessionStorage.getItem(`contribook_room_${roomId}`);
      return raw ? JSON.parse(raw).activity : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(() => {
    return !sessionStorage.getItem(`contribook_room_${roomId}`);
  });
  const [error, setError] = useState('');

  // View & Filters
  const [activeTab, setActiveTab] = useState('ledger');
  const [spendExpanded, setSpendExpanded] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [passbookMemberId, setPassbookMemberId] = useState('');
  const [allActivity, setAllActivity] = useState([]);
  const [filterMember, setFilterMember] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterDate, setFilterDate] = useState('');

  // Modals
  const [showAddMember, setShowAddMember] = useState(false);
  const [showViewMembers, setShowViewMembers] = useState(false);
  const [showEditRoom, setShowEditRoom] = useState(false);
  const [resetCreds, setResetCreds] = useState(null);
  const [copiedReset, setCopiedReset] = useState(false);
  const [viewingExpense, setViewingExpense] = useState(null);
  const [expenseModalState, setExpenseModalState] = useState({ open: false, expense: null });
  const [settleModalState, setSettleModalState] = useState({ open: false, preset: null });

  const loadRoom = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterMember !== 'all') params.set('memberId', filterMember);
      if (filterCategory !== 'all') params.set('category', filterCategory);
      if (filterType !== 'all') params.set('type', filterType);

      if (filterDate) {
        params.set('startDate', filterDate);
        params.set('endDate', filterDate);
      } else if (filterYear !== 'all') {
        const y = Number(filterYear);
        if (filterMonth !== 'all') {
          const m = Number(filterMonth);
          const start = new Date(y, m, 1);
          const end = new Date(y, m + 1, 0);
          params.set('startDate', start.toISOString().slice(0, 10));
          params.set('endDate', end.toISOString().slice(0, 10));
        } else {
          params.set('startDate', `${y}-01-01`);
          params.set('endDate', `${y}-12-31`);
        }
      } else if (filterMonth !== 'all') {
        const y = new Date().getFullYear();
        const m = Number(filterMonth);
        const start = new Date(y, m, 1);
        const end = new Date(y, m + 1, 0);
        params.set('startDate', start.toISOString().slice(0, 10));
        params.set('endDate', end.toISOString().slice(0, 10));
      }

      const queryStr = params.toString();
      const needsSeparateFullFeed =
        activeTab === 'passbook' && queryStr.length > 0;

      const requests = [
        apiRequest(`/api/rooms/${roomId}`),
        apiRequest(`/api/rooms/${roomId}/activity${queryStr ? `?${queryStr}` : ''}`),
      ];
      if (needsSeparateFullFeed) {
        requests.push(apiRequest(`/api/rooms/${roomId}/activity`));
      }

      const [details, feed, fullFeed] = await Promise.all(requests);

      setRoomData(details);
      setActivity(feed.activity);
      if (fullFeed) {
        setAllActivity(fullFeed.activity);
      } else if (!queryStr) {
        setAllActivity(feed.activity);
        try {
          sessionStorage.setItem(
            `contribook_room_${roomId}`,
            JSON.stringify({ roomData: details, activity: feed.activity })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      setPassbookMemberId((prev) => prev || String(user._id));
      setError('');
    } catch (err) {
      if (err.status === 404 || err.status === 403 || err.status === 400) {
        sessionStorage.removeItem(`contribook_room_${roomId}`);
        navigate('/', { replace: true });
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roomId, activeTab, filterMember, filterCategory, filterType, filterMonth, filterYear, filterDate, navigate, user._id]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  // Lightweight real-time sync: refresh when tab regains focus or every 45s while visible
  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        loadRoom();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    const interval = setInterval(onFocusOrVisible, 45000);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      clearInterval(interval);
    };
  }, [loadRoom]);

  async function handleDeleteExpense(expenseId) {
    if (!window.confirm('Delete this expense? Balances will recalculate automatically.')) {
      return;
    }
    await apiRequest(`/api/rooms/${roomId}/expenses/${expenseId}`, {
      method: 'DELETE',
    });
    await loadRoom();
  }

  async function handleConfirmSettlement(settlementId) {
    await apiRequest(`/api/rooms/${roomId}/settlements/${settlementId}/confirm`, {
      method: 'PATCH',
    });
    await loadRoom();
  }

  async function handleDeleteRoom() {
    const memberCount = roomData?.room?.members?.length || 1;
    const promptMsg =
      memberCount > 1
        ? `Initiate deletion for "${roomData?.room?.name}"? All ${memberCount} members must approve before the room is deleted.`
        : `Delete "${roomData?.room?.name}" and all its expenses and settlements? This cannot be undone.`;

    if (!window.confirm(promptMsg)) return;

    const res = await apiRequest(`/api/rooms/${roomId}/deletion-request`, {
      method: 'POST',
    });
    if (res.deleted) {
      navigate('/', { replace: true });
    } else {
      await loadRoom();
    }
  }

  async function handleApproveDeletion() {
    const res = await apiRequest(
      `/api/rooms/${roomId}/deletion-request/approve`,
      { method: 'POST' }
    );
    if (res.deleted) {
      navigate('/', { replace: true });
    } else {
      await loadRoom();
    }
  }

  async function handleCancelDeletion() {
    await apiRequest(`/api/rooms/${roomId}/deletion-request`, {
      method: 'DELETE',
    });
    await loadRoom();
  }

  async function handleResetMemberPassword(member) {
    if (
      !window.confirm(
        `Generate a new temporary password for ${member.name}? They will be required to change it on next login.`
      )
    ) {
      return;
    }
    const res = await apiRequest(
      `/api/rooms/${roomId}/participants/${member._id}/reset-password`,
      { method: 'POST' }
    );
    setCopiedReset(false);
    setResetCreds(res.resetCredentials);
  }

  async function handleToggleMemberRole(member, nextRole) {
    const actionLabel =
      nextRole === 'admin'
        ? `promote ${member.name} to Room Admin`
        : `demote ${member.name} to Member`;
    if (!window.confirm(`Are you sure you want to ${actionLabel}?`)) {
      return;
    }
    await apiRequest(
      `/api/rooms/${roomId}/participants/${member._id}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      }
    );
    await loadRoom();
  }

  async function handleRemoveMember(member) {
    if (
      !window.confirm(
        `Are you sure you want to remove ${member.name} from "${roomData?.room?.name}"?`
      )
    ) {
      return;
    }
    try {
      await apiRequest(`/api/rooms/${roomId}/participants/${member._id}`, {
        method: 'DELETE',
      });
      await loadRoom();
    } catch (err) {
      window.alert(err.message);
    }
  }

  const passbookRows = useMemo(() => {
    const targetId = passbookMemberId || String(user?._id || '');
    if (!targetId || allActivity.length === 0) return [];

    // Sort oldest -> newest to compute exact running balance
    const chronological = [...allActivity].sort(
      (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
    );

    let runningUnits = 0;
    const rows = [];

    for (const item of chronological) {
      if (item.kind === 'expense') {
        const exp = item.data;
        const paidUnits =
          String(exp.paidBy?._id || exp.paidBy) === targetId
            ? Math.round(Number(exp.amount) * 100)
            : 0;
        const shareUnits = (exp.splits || []).reduce((sum, s) => {
          return String(s.user?._id || s.user) === targetId
            ? sum + Math.round(Number(s.amount) * 100)
            : sum;
        }, 0);

        const deltaUnits = paidUnits - shareUnits;
        if (deltaUnits === 0 && paidUnits === 0) continue;

        runningUnits += deltaUnits;
        rows.push({
          id: `exp-${exp._id}`,
          date: exp.date || item.timestamp,
          title: exp.description,
          subtitle: `Added by ${exp.createdBy?.name || exp.paidBy?.name} · Paid by ${exp.paidBy?.name}`,
          kind: 'expense',
          delta: deltaUnits / 100,
          runningBalance: runningUnits / 100,
        });
      } else {
        const st = item.data;
        const fromId = String(st.fromUser?._id || st.fromUser);
        const toId = String(st.toUser?._id || st.toUser);
        if (fromId !== targetId && toId !== targetId) continue;

        const amtUnits = Math.round(Number(st.amount) * 100);
        const deltaUnits = fromId === targetId ? amtUnits : -amtUnits;
        runningUnits += deltaUnits;

        rows.push({
          id: `st-${st._id}`,
          date: st.settledAt || item.timestamp,
          title: `Settlement: ${st.fromUser?.name} → ${st.toUser?.name}`,
          subtitle: st.note || (st.status === 'confirmed' ? 'Confirmed' : 'Recorded'),
          kind: 'settlement',
          delta: deltaUnits / 100,
          runningBalance: runningUnits / 100,
        });
      }
    }

    return rows;
  }, [allActivity, passbookMemberId, user?._id]);

  if (loading) {
    return (
      <main className="max-w-6xl mx-auto px-3.5 sm:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6 animate-pulse">
        <div className="space-y-2">
          <div className="h-4 w-24 rounded bg-slate-800" />
          <div className="h-8 w-52 rounded-lg bg-slate-800" />
          <div className="h-4 w-64 rounded bg-slate-900" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
              <div className="h-3 w-28 rounded bg-slate-800" />
              <div className="h-7 w-32 rounded bg-slate-800" />
            </div>
          ))}
        </div>
        <div className="h-36 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
          <div className="h-4 w-44 rounded bg-slate-800" />
          <div className="h-14 rounded-xl bg-slate-950 border border-slate-800" />
        </div>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
          <div className="h-8 w-56 rounded-xl bg-slate-800" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-slate-950 border border-slate-800" />
          ))}
        </div>
      </main>
    );
  }

  if (error || !roomData) {
    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
          {error || 'Failed to load room'}
        </div>
      </main>
    );
  }

  const { room, summary, balances, simplifiedDebts } = roomData;
  const currency = room.currency || 'INR';
  const currentMembership = room.members.find(
    (m) => String(m.user._id) === String(user._id)
  );
  const isAdmin =
    String(room.createdBy) === String(user._id) ||
    currentMembership?.role === 'admin';

  return (
    <main className="max-w-6xl mx-auto px-3.5 sm:px-6 py-5 sm:py-6 pb-24 sm:pb-8 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-400 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Rooms</span>
          </Link>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5 flex-wrap">
            <span>{room.name}</span>
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
              {currency}
            </span>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setShowEditRoom(true)}
                  title="Edit room details"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteRoom}
                  title="Delete room"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
            {room.location && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>{room.location}</span>
              </span>
            )}
            {room.description && (
              <p className="text-sm text-slate-400">{room.description}</p>
            )}
          </div>
        </div>

        <div className="hidden sm:flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowViewMembers(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
          >
            <Users className="w-4 h-4 text-slate-300" />
            <span>View Roommates ({room.members.length})</span>
          </button>
          {isAdmin && (
            <button
              onClick={() => setShowAddMember(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-emerald-400" />
              <span>Add Roommate</span>
            </button>
          )}
          <button
            onClick={() => setSettleModalState({ open: true, preset: null })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
          >
            <ArrowRightLeft className="w-4 h-4 text-sky-400" />
            <span>Settle Up</span>
          </button>
          <button
            onClick={() => setExpenseModalState({ open: true, expense: null })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>
        <div className="sm:hidden flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowViewMembers(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
          >
            <Users className="w-4 h-4 text-slate-300" />
            <span>View Roommates ({room.members.length})</span>
          </button>
          {isAdmin && (
            <button
              onClick={() => setShowAddMember(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-emerald-400" />
              <span>Add Roommate</span>
            </button>
          )}
        </div>
      </div>

      {/* Pending Room Deletion Approval Banner */}
      {room.deletionRequest?.requestedBy && (() => {
        const approvals = new Set((room.deletionRequest.approvals || []).map(String));
        const hasApproved = approvals.has(String(user._id));
        const requester = room.members.find(
          (m) => String(m.user._id) === String(room.deletionRequest.requestedBy)
        )?.user?.name;

        return (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-rose-200">
                Room deletion requested{requester ? ` by ${requester}` : ''} (
                {approvals.size} / {room.members.length} approved)
              </p>
              <p className="text-xs text-rose-300/80">
                All members must approve before this room is permanently deleted.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!hasApproved && (
                <button
                  type="button"
                  onClick={handleApproveDeletion}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500 hover:bg-rose-400 text-white cursor-pointer"
                >
                  Approve Deletion
                </button>
              )}
              <button
                type="button"
                onClick={handleCancelDeletion}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
              >
                Cancel / Reject
              </button>
            </div>
          </div>
        );
      })()}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
        <div
          onClick={() => setSpendExpanded((prev) => !prev)}
          title="Click to expand spend breakdown"
          className="rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 p-5 transition cursor-pointer select-none"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Total Room Spend
            </p>
            <span className="text-[11px] text-emerald-400 font-medium">
              {spendExpanded ? 'Hide ▲' : 'Breakdown ▼'}
            </span>
          </div>
          <p className="text-2xl font-bold text-white mt-1.5">
            {formatCurrency(summary.totalRoomSpend, currency)}
          </p>

          {spendExpanded && (
            <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5 text-xs">
              {balances.map((b) => {
                const isMe = String(b.user._id) === String(user._id);
                return (
                  <div
                    key={b.user._id}
                    className="flex items-center justify-between text-slate-300"
                  >
                    <span>
                      {isMe ? `${b.user.name} (You)` : b.user.name}
                    </span>
                    <span className="font-semibold text-white">
                      {formatCurrency(b.paid, currency)}
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/70 text-slate-400">
                <span>Others Total</span>
                <span className="font-semibold text-slate-200">
                  {formatCurrency(
                    Math.max(0, summary.totalRoomSpend - summary.yourTotalPaid),
                    currency
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Your Total Paid
          </p>
          <p className="text-2xl font-bold text-sky-400 mt-1.5">
            {formatCurrency(summary.yourTotalPaid, currency)}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Your Net Balance
          </p>
          <p
            className={`text-2xl font-bold mt-1.5 ${
              summary.yourNetBalance > 0
                ? 'text-emerald-400'
                : summary.yourNetBalance < 0
                ? 'text-rose-400'
                : 'text-slate-300'
            }`}
          >
            {summary.yourNetBalance > 0 ? '+' : ''}
            {formatCurrency(summary.yourNetBalance, currency)}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            {summary.yourNetBalance > 0
              ? 'Owed to you'
              : summary.yourNetBalance < 0
              ? 'You owe overall'
              : 'All settled up'}
          </p>
        </div>
      </div>

      {/* Who Owes Whom */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-white">Who Owes Whom (Simplified)</h2>
          <span className="text-xs text-slate-400">
            {simplifiedDebts.length} {simplifiedDebts.length === 1 ? 'transfer' : 'transfers'}
          </span>
        </div>

        {simplifiedDebts.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            Everyone is settled up in this room.
          </div>
        ) : (
          <div className="space-y-2.5">
            {simplifiedDebts.map((debt, idx) => (
              <div
                key={`${debt.from._id}-${debt.to._id}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800"
              >
                <div className="text-sm leading-snug">
                  <span className="font-semibold text-rose-300">{debt.from.name}</span>
                  <span className="text-slate-400 mx-1.5">owes</span>
                  <span className="font-semibold text-emerald-300">{debt.to.name}</span>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="font-bold text-white text-sm">
                    {formatCurrency(debt.amount, currency)}
                  </span>
                  <button
                    onClick={() =>
                      setSettleModalState({
                        open: true,
                        preset: debt,
                      })
                    }
                    className="px-3 py-1.5 sm:py-1 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 cursor-pointer"
                  >
                    Settle
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Chronological Activity Feed & Passbook */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('ledger')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition whitespace-nowrap cursor-pointer ${
                activeTab === 'ledger'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <List className="w-4 h-4 shrink-0" />
              <span>Ledger</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('passbook')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition whitespace-nowrap cursor-pointer ${
                activeTab === 'passbook'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Passbook (+/-)</span>
            </button>
          </div>

          {activeTab === 'passbook' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Passbook for:</span>
              <select
                value={passbookMemberId || String(user._id)}
                onChange={(e) => setPassbookMemberId(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
              >
                {room.members.map((m) => (
                  <option key={m.user._id} value={m.user._id}>
                    {m.user.name}
                    {String(m.user._id) === String(user._id) ? ' (You)' : ''}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-2.5 w-full lg:w-auto">
              <div className="flex sm:hidden items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowMobileFilters((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    Filters
                    {[
                      filterType !== 'all',
                      filterMember !== 'all',
                      filterCategory !== 'all',
                      filterMonth !== 'all',
                      filterYear !== 'all',
                      Boolean(filterDate),
                    ].filter(Boolean).length > 0
                      ? ` (${
                          [
                            filterType !== 'all',
                            filterMember !== 'all',
                            filterCategory !== 'all',
                            filterMonth !== 'all',
                            filterYear !== 'all',
                            Boolean(filterDate),
                          ].filter(Boolean).length
                        })`
                      : ''}
                  </span>
                </button>
                {[
                  filterType !== 'all',
                  filterMember !== 'all',
                  filterCategory !== 'all',
                  filterMonth !== 'all',
                  filterYear !== 'all',
                  Boolean(filterDate),
                ].some(Boolean) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterType('all');
                      setFilterMember('all');
                      setFilterCategory('all');
                      setFilterMonth('all');
                      setFilterYear('all');
                      setFilterDate('');
                    }}
                    className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div
                className={`${
                  showMobileFilters ? 'grid' : 'hidden'
                } sm:flex grid-cols-2 sm:flex-wrap items-center gap-2`}
              >
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
            >
              <option value="all">All Types</option>
              <option value="expense">Expenses Only</option>
              <option value="settlement">Settlements Only</option>
            </select>

            <select
              value={filterMember}
              onChange={(e) => setFilterMember(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
            >
              <option value="all">All Roommates</option>
              {room.members.map((m) => (
                <option key={m.user._id} value={m.user._id}>
                  {m.user.name}
                </option>
              ))}
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
            >
              <option value="all">All Categories</option>
              <option value="food">Food</option>
              <option value="groceries">Groceries</option>
              <option value="rent">Rent</option>
              <option value="utilities">Utilities</option>
              <option value="travel">Travel</option>
              <option value="entertainment">Entertainment</option>
              <option value="other">Other</option>
            </select>

            <select
              value={filterMonth}
              onChange={(e) => {
                setFilterDate('');
                setFilterMonth(e.target.value);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
            >
              <option value="all">All Months</option>
              {[
                'January',
                'February',
                'March',
                'April',
                'May',
                'June',
                'July',
                'August',
                'September',
                'October',
                'November',
                'December',
              ].map((label, idx) => (
                <option key={label} value={String(idx)}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={filterYear}
              onChange={(e) => {
                setFilterDate('');
                setFilterYear(e.target.value);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
            >
              <option value="all">All Years</option>
              {[0, 1, 2].map((offset) => {
                const yr = new Date().getFullYear() - offset;
                return (
                  <option key={yr} value={String(yr)}>
                    {yr}
                  </option>
                );
              })}
            </select>

            <div className="flex items-center gap-1">
              <input
                type="date"
                aria-label="Calendar date picker"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 [color-scheme:dark]"
              />
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate('')}
                  className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
            </div>
          )}
        </div>

        {activeTab === 'passbook' ? (
          passbookRows.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No passbook entries for this roommate yet.
            </div>
          ) : (
            <>
              {/* Mobile Passbook Cards */}
              <div className="space-y-2.5 sm:hidden">
                {passbookRows.map((row) => (
                  <div
                    key={row.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-white text-sm">{row.title}</p>
                        <p className="text-xs text-slate-400">{row.subtitle}</p>
                      </div>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        {formatDate(row.date)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                      <span
                        className={`font-semibold ${
                          row.delta > 0
                            ? 'text-emerald-400'
                            : row.delta < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {row.delta > 0
                          ? `Credit +${formatCurrency(row.delta, currency)}`
                          : row.delta < 0
                          ? `Debit -${formatCurrency(Math.abs(row.delta), currency)}`
                          : 'Neutral'}
                      </span>
                      <span
                        className={`font-bold ${
                          row.runningBalance > 0
                            ? 'text-emerald-300'
                            : row.runningBalance < 0
                            ? 'text-rose-300'
                            : 'text-slate-300'
                        }`}
                      >
                        Bal: {row.runningBalance > 0 ? '+' : ''}
                        {formatCurrency(row.runningBalance, currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Passbook Table */}
              <div className="hidden sm:block overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-950 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Particulars &amp; Added By</th>
                      <th className="px-4 py-3 text-right">Credit (+)</th>
                      <th className="px-4 py-3 text-right">Debit (-)</th>
                      <th className="px-4 py-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
                    {passbookRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-900/60">
                        <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">
                          {formatDate(row.date)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-white">{row.title}</p>
                          <p className="text-xs text-slate-400">{row.subtitle}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-400 whitespace-nowrap">
                          {row.delta > 0 ? `+${formatCurrency(row.delta, currency)}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-rose-400 whitespace-nowrap">
                          {row.delta < 0 ? `-${formatCurrency(Math.abs(row.delta), currency)}` : '—'}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-bold whitespace-nowrap ${
                            row.runningBalance > 0
                              ? 'text-emerald-300'
                              : row.runningBalance < 0
                              ? 'text-rose-300'
                              : 'text-slate-300'
                          }`}
                        >
                          {row.runningBalance > 0 ? '+' : ''}
                          {formatCurrency(row.runningBalance, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : activity.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            No matching expenses or settlements yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {activity.map((item) => {
              if (item.kind === 'expense') {
                const exp = item.data;
                const canModify =
                  isAdmin || String(exp.createdBy?._id || exp.createdBy) === String(user._id);

                return (
                  <div
                    key={`exp-${exp._id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-white">{exp.description}</span>
                        <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          {exp.category}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                          {exp.splitType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Paid by <span className="text-slate-200 font-medium">{exp.paidBy?.name}</span>{' '}
                        on {formatDate(exp.date)} · Split among {exp.splits?.length || 0}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80 w-full sm:w-auto">
                      <span className="text-base font-bold text-white">
                        {formatCurrency(exp.amount, currency)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingExpense(exp)}
                          title="View details"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canModify && (
                          <>
                            <button
                              onClick={() =>
                                setExpenseModalState({ open: true, expense: exp })
                              }
                              title="Edit expense"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteExpense(exp._id)}
                              title="Delete expense"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              const st = item.data;
              const canConfirm =
                st.status !== 'confirmed' &&
                (isAdmin || String(st.toUser?._id) === String(user._id));

              return (
                <div
                  key={`st-${st._id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-sky-950/20 border border-sky-500/20"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                        Settlement
                      </span>
                      <span className="text-sm text-white font-medium">
                        {st.fromUser?.name} paid {st.toUser?.name}
                      </span>
                      {st.status === 'confirmed' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" /> Confirmed
                        </span>
                      ) : (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
                          Recorded
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {formatDate(st.settledAt)}
                      {st.note ? ` · ${st.note}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-sky-500/20 w-full sm:w-auto">
                    <span className="text-base font-bold text-sky-300">
                      {formatCurrency(st.amount, currency)}
                    </span>
                    {canConfirm && (
                      <button
                        onClick={() => handleConfirmSettlement(st._id)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 cursor-pointer"
                      >
                        Confirm
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showAddMember && (
        <AddParticipantModal
          roomId={roomId}
          roomName={room.name}
          onClose={() => setShowAddMember(false)}
          onAdded={() => loadRoom()}
        />
      )}

      {viewingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-400" />
                <h2 className="font-semibold text-white">Expense Details</h2>
              </div>
              <button
                onClick={() => setViewingExpense(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {viewingExpense.description}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {viewingExpense.category}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                      {viewingExpense.splitType}
                    </span>
                  </div>
                </div>
                <span className="text-xl font-bold text-emerald-400 shrink-0">
                  {formatCurrency(viewingExpense.amount, currency)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <p className="text-slate-400">Paid By</p>
                  <p className="text-white font-medium mt-0.5">
                    {viewingExpense.paidBy?.name || 'Unknown'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <p className="text-slate-400">Date</p>
                  <p className="text-white font-medium mt-0.5">
                    {formatDate(viewingExpense.date)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Split Breakdown ({viewingExpense.splits?.length || 0})
                </p>
                <div className="divide-y divide-slate-800/80 rounded-xl bg-slate-950 border border-slate-800 max-h-48 overflow-y-auto">
                  {(viewingExpense.splits || []).map((s, idx) => (
                    <div
                      key={s.user?._id || idx}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                    >
                      <span className="text-slate-200">
                        {s.user?.name || 'Member'}
                      </span>
                      <span className="font-semibold text-white">
                        {formatCurrency(s.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setViewingExpense(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEditRoom && (
        <EditRoomModal
          room={room}
          onClose={() => setShowEditRoom(false)}
          onSaved={() => loadRoom()}
        />
      )}

      {showViewMembers && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" />
                <h2 className="font-semibold text-white">
                  Roommates in {room.name} ({room.members.length})
                </h2>
              </div>
              <button
                onClick={() => setShowViewMembers(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 max-h-[70vh] overflow-y-auto">
              {balances.map((b) => {
                const memberMeta = room.members.find(
                  (m) => String(m.user._id) === String(b.user._id)
                );
                const isSelf = String(b.user._id) === String(user._id);
                const isRoomAdmin =
                  String(room.createdBy) === String(b.user._id) ||
                  memberMeta?.role === 'admin';

                return (
                  <div
                    key={b.user._id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-white text-sm">
                            {b.user.name}
                          </span>
                          {isSelf && (
                            <span className="text-[11px] text-emerald-400">(You)</span>
                          )}
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 uppercase">
                            {isRoomAdmin ? 'Admin' : 'Member'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 break-all mt-0.5">
                          {b.user.email}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-bold shrink-0 ${
                          b.net > 0
                            ? 'text-emerald-400'
                            : b.net < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {b.net > 0 ? '+' : ''}
                        {formatCurrency(b.net, currency)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <p className="text-xs text-slate-500">
                        Paid {formatCurrency(b.paid, currency)} · Share{' '}
                        {formatCurrency(b.share, currency)}
                      </p>
                      {isAdmin && !isSelf && (
                        <div className="flex items-center gap-1 shrink-0">
                          {String(room.createdBy) !== String(b.user._id) && (
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleMemberRole(
                                  b.user,
                                  isRoomAdmin ? 'member' : 'admin'
                                )
                              }
                              title={
                                isRoomAdmin ? 'Demote to Member' : 'Promote to Admin'
                              }
                              className={`p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer ${
                                isRoomAdmin
                                  ? 'text-emerald-400 hover:text-slate-300'
                                  : 'text-slate-400 hover:text-emerald-300'
                              }`}
                            >
                              <ShieldCheck className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleResetMemberPassword(b.user)}
                            title={`Reset password for ${b.user.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 cursor-pointer"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          {String(room.createdBy) !== String(b.user._id) && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(b.user)}
                              title={`Remove ${b.user.name} from room`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-800 flex justify-between items-center">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowViewMembers(false);
                    setShowAddMember(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Roommate</span>
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setShowViewMembers(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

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
                  `(You'll be asked to set a new password on login.)`,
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

      {expenseModalState.open && (
        <ExpenseModal
          roomId={roomId}
          members={room.members}
          currentUserId={user._id}
          initialExpense={expenseModalState.expense}
          onClose={() => setExpenseModalState({ open: false, expense: null })}
          onSaved={() => loadRoom()}
        />
      )}

      {settleModalState.open && (
        <SettleUpModal
          roomId={roomId}
          members={room.members}
          preset={settleModalState.preset}
          onClose={() => setSettleModalState({ open: false, preset: null })}
          onSaved={() => loadRoom()}
        />
      )}

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-950/95 backdrop-blur border-t border-slate-800 px-3.5 py-2.5 flex items-center gap-2.5">
        <button
          onClick={() => setSettleModalState({ open: true, preset: null })}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-medium bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
        >
          <ArrowRightLeft className="w-4 h-4 text-sky-400" />
          <span>Settle Up</span>
        </button>
        <button
          onClick={() => setExpenseModalState({ open: true, expense: null })}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500 text-slate-950 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Expense</span>
        </button>
      </div>
    </main>
  );
}

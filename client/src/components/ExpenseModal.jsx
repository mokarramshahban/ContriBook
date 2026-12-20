import { useMemo, useState } from 'react';
import { Receipt, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { toDateInputValue } from '../utils/format';

const CATEGORIES = [
  { value: 'food', label: 'Food & Dining' },
  { value: 'groceries', label: 'Groceries' },
  { value: 'rent', label: 'Rent' },
  { value: 'utilities', label: 'Utilities & Wi-Fi' },
  { value: 'travel', label: 'Travel' },
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'other', label: 'Other' },
];

export function ExpenseModal({
  roomId,
  members,
  currentUserId,
  initialExpense = null,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(initialExpense);
  const allMemberIds = useMemo(
    () => members.map((m) => String(m.user._id)),
    [members]
  );

  const [description, setDescription] = useState(initialExpense?.description || '');
  const [amount, setAmount] = useState(
    initialExpense ? String(initialExpense.amount) : ''
  );
  const [category, setCategory] = useState(initialExpense?.category || 'other');
  const [date, setDate] = useState(toDateInputValue(initialExpense?.date));
  const [paidBy, setPaidBy] = useState(
    String(initialExpense?.paidBy?._id || initialExpense?.paidBy || currentUserId)
  );
  const [splitType, setSplitType] = useState(initialExpense?.splitType || 'equal');

  const [selectedParticipants, setSelectedParticipants] = useState(() => {
    if (initialExpense?.splits?.length) {
      return initialExpense.splits.map((s) => String(s.user?._id || s.user));
    }
    return allMemberIds;
  });

  const [exactAmounts, setExactAmounts] = useState(() => {
    const map = {};
    for (const id of allMemberIds) map[id] = '';
    if (initialExpense?.splits?.length) {
      for (const s of initialExpense.splits) {
        map[String(s.user?._id || s.user)] = String(s.amount);
      }
    }
    return map;
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function toggleParticipant(id) {
    setSelectedParticipants((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const exactSum = useMemo(() => {
    return Object.values(exactAmounts).reduce(
      (sum, val) => sum + (Number(val) || 0),
      0
    );
  }, [exactAmounts]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const numericAmount = Number(amount);
      const payload = {
        description: description.trim(),
        category,
        amount: numericAmount,
        date,
        paidBy,
        splitType,
        participants:
          splitType === 'equal' ? allMemberIds : selectedParticipants,
        splits:
          splitType === 'exact'
            ? allMemberIds
                .map((id) => ({
                  user: id,
                  amount: Number(exactAmounts[id]) || 0,
                }))
                .filter((s) => s.amount > 0)
            : [],
      };

      const url = isEditing
        ? `/api/rooms/${roomId}/expenses/${initialExpense._id}`
        : `/api/rooms/${roomId}/expenses`;

      await apiRequest(url, {
        method: isEditing ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });

      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-emerald-400" />
            <h2 className="font-semibold text-white">
              {isEditing ? 'Edit Expense' : 'Add Expense'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Description
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Groceries, Wi-Fi Bill"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Amount
              </label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Paid By
              </label>
              <div className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-300 text-sm">
                {members.find((m) => String(m.user._id) === String(paidBy))?.user
                  ?.name || 'You'}{' '}
                {String(paidBy) === String(currentUserId) ? '(You)' : ''}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Split Method
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'equal', label: 'Equal (All)' },
                { id: 'custom', label: 'Custom Pick' },
                { id: 'exact', label: 'Exact Amounts' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSplitType(opt.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    splitType === opt.id
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {splitType === 'custom' && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <p className="text-xs text-slate-400">
                Select participants who share this expense equally:
              </p>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const id = String(m.user._id);
                  const active = selectedParticipants.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleParticipant(id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {m.user.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {splitType === 'exact' && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Enter exact share per person</span>
                <span
                  className={
                    Math.abs(exactSum - (Number(amount) || 0)) < 0.01
                      ? 'text-emerald-400 font-medium'
                      : 'text-amber-400 font-medium'
                  }
                >
                  Sum: {exactSum.toFixed(2)} / {(Number(amount) || 0).toFixed(2)}
                </span>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {members.map((m) => {
                  const id = String(m.user._id);
                  return (
                    <div key={id} className="flex items-center justify-between gap-3">
                      <span className="text-sm text-slate-200 truncate">
                        {m.user.name}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={exactAmounts[id] ?? ''}
                        onChange={(e) =>
                          setExactAmounts((prev) => ({
                            ...prev,
                            [id]: e.target.value,
                          }))
                        }
                        placeholder="0.00"
                        className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-right text-sm text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

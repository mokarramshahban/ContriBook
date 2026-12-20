/**
 * Converts major currency amount (e.g., 125.50) to integer minor units (12550).
 */
export function toMinorUnits(amount) {
  return Math.round(Number(amount) * 100);
}

/**
 * Converts integer minor units (12550) back to major currency units (125.50).
 */
export function fromMinorUnits(units) {
  return Math.round(units) / 100;
}

/**
 * Computes validated splits for an expense in integer minor units.
 * Supports:
 *  - 'equal': splits total equally across all room members (or provided participants)
 *  - 'custom': splits total equally across selected participants
 *  - 'exact': validates that user-provided splits sum exactly to total amount
 */
export function buildExpenseSplits({
  amount,
  splitType,
  roomMemberIds,
  participants = [],
  exactSplits = [],
}) {
  const totalUnits = toMinorUnits(amount);
  if (totalUnits <= 0) {
    const err = new Error('Expense amount must be greater than zero');
    err.status = 400;
    throw err;
  }

  const memberSet = new Set(roomMemberIds.map(String));

  if (splitType === 'equal' || splitType === 'custom') {
    const targetIds =
      participants.length > 0
        ? [...new Set(participants.map(String))]
        : [...memberSet];

    if (targetIds.length === 0) {
      const err = new Error('At least one participant is required for splitting');
      err.status = 400;
      throw err;
    }

    for (const id of targetIds) {
      if (!memberSet.has(id)) {
        const err = new Error('All split participants must be members of the room');
        err.status = 400;
        throw err;
      }
    }

    const baseShare = Math.floor(totalUnits / targetIds.length);
    let remainder = totalUnits % targetIds.length;

    return targetIds.map((userId) => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      return {
        user: userId,
        amount: fromMinorUnits(baseShare + extra),
      };
    });
  }

  if (splitType === 'exact') {
    if (!Array.isArray(exactSplits) || exactSplits.length === 0) {
      const err = new Error('Exact splits are required when splitType is exact');
      err.status = 400;
      throw err;
    }

    const mergedByUser = new Map();
    let sumUnits = 0;

    for (const entry of exactSplits) {
      const uid = String(entry.user);
      if (!memberSet.has(uid)) {
        const err = new Error('All split participants must be members of the room');
        err.status = 400;
        throw err;
      }
      const units = toMinorUnits(entry.amount);
      if (units < 0) {
        const err = new Error('Split amounts cannot be negative');
        err.status = 400;
        throw err;
      }
      sumUnits += units;
      mergedByUser.set(uid, (mergedByUser.get(uid) || 0) + units);
    }

    if (sumUnits !== totalUnits) {
      const err = new Error(
        `Exact splits sum (${fromMinorUnits(sumUnits)}) must equal total amount (${fromMinorUnits(totalUnits)})`
      );
      err.status = 400;
      throw err;
    }

    return [...mergedByUser.entries()]
      .filter(([, units]) => units > 0)
      .map(([userId, units]) => ({
        user: userId,
        amount: fromMinorUnits(units),
      }));
  }

  const err = new Error('Unsupported splitType');
  err.status = 400;
  throw err;
}

/**
 * Computes per-member totals (paid, share, net) and runs greedy min-cash-flow
 * debt simplification to produce the minimal list of "Who Owes Whom" transfers.
 */
export function computeRoomBalances({ members, expenses, settlements }) {
  const stats = new Map();

  for (const m of members) {
    const userObj = m.user?._id ? m.user : { _id: m.user };
    const id = String(userObj._id);
    stats.set(id, {
      user: userObj,
      paidUnits: 0,
      shareUnits: 0,
      settlementPaidUnits: 0,
      settlementReceivedUnits: 0,
    });
  }

  let totalRoomSpendUnits = 0;

  for (const exp of expenses) {
    const expUnits = toMinorUnits(exp.amount);
    totalRoomSpendUnits += expUnits;

    const payerId = String(exp.paidBy?._id || exp.paidBy);
    if (stats.has(payerId)) {
      stats.get(payerId).paidUnits += expUnits;
    }

    for (const s of exp.splits || []) {
      const uid = String(s.user?._id || s.user);
      if (stats.has(uid)) {
        stats.get(uid).shareUnits += toMinorUnits(s.amount);
      }
    }
  }

  for (const st of settlements) {
    const units = toMinorUnits(st.amount);
    const fromId = String(st.fromUser?._id || st.fromUser);
    const toId = String(st.toUser?._id || st.toUser);
    if (stats.has(fromId)) {
      stats.get(fromId).settlementPaidUnits += units;
    }
    if (stats.has(toId)) {
      stats.get(toId).settlementReceivedUnits += units;
    }
  }

  const balances = [];
  const creditors = [];
  const debtors = [];

  for (const entry of stats.values()) {
    const netUnits =
      entry.paidUnits -
      entry.shareUnits +
      entry.settlementPaidUnits -
      entry.settlementReceivedUnits;

    balances.push({
      user: entry.user,
      paid: fromMinorUnits(entry.paidUnits),
      share: fromMinorUnits(entry.shareUnits),
      net: fromMinorUnits(netUnits),
    });

    if (netUnits > 0) {
      creditors.push({ user: entry.user, units: netUnits });
    } else if (netUnits < 0) {
      debtors.push({ user: entry.user, units: -netUnits });
    }
  }

  // Greedy min-cash-flow: match largest debtor with largest creditor
  creditors.sort((a, b) => b.units - a.units);
  debtors.sort((a, b) => b.units - a.units);

  const simplifiedDebts = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferUnits = Math.min(debtor.units, creditor.units);

    if (transferUnits > 0) {
      simplifiedDebts.push({
        from: debtor.user,
        to: creditor.user,
        amount: fromMinorUnits(transferUnits),
      });
    }

    debtor.units -= transferUnits;
    creditor.units -= transferUnits;

    if (debtor.units === 0) i += 1;
    if (creditor.units === 0) j += 1;
  }

  return {
    totalRoomSpend: fromMinorUnits(totalRoomSpendUnits),
    balances,
    simplifiedDebts,
  };
}

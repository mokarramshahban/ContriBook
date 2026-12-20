import { Router } from 'express';
import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { requireAuth, requireRoomMember } from '../middleware/auth.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireRoomMember);

router.get('/', async (req, res, next) => {
  try {
    const { memberId, category, startDate, endDate, type = 'all' } = req.query;

    const dateRange = {};
    if (startDate) dateRange.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateRange.$lte = end;
    }

    const validMember = memberId && mongoose.isValidObjectId(memberId) ? memberId : null;

    let expenses = [];
    if (type === 'all' || type === 'expense') {
      const expFilter = { room: req.room._id };
      if (category && category !== 'all') expFilter.category = category;
      if (validMember) {
        expFilter.$or = [{ paidBy: validMember }, { 'splits.user': validMember }];
      }
      if (startDate || endDate) expFilter.date = dateRange;

      expenses = await Expense.find(expFilter)
        .populate('paidBy', 'name email')
        .populate('splits.user', 'name email')
        .populate('createdBy', 'name email')
        .lean();
    }

    let settlements = [];
    if ((type === 'all' || type === 'settlement') && (!category || category === 'all')) {
      const stFilter = { room: req.room._id };
      if (validMember) {
        stFilter.$or = [{ fromUser: validMember }, { toUser: validMember }];
      }
      if (startDate || endDate) stFilter.settledAt = dateRange;

      settlements = await Settlement.find(stFilter)
        .populate('fromUser', 'name email')
        .populate('toUser', 'name email')
        .populate('recordedBy', 'name email')
        .populate('confirmedBy', 'name email')
        .lean();
    }

    const activity = [
      ...expenses.map((e) => ({
        _id: e._id,
        kind: 'expense',
        timestamp: e.date || e.createdAt,
        data: e,
      })),
      ...settlements.map((s) => ({
        _id: s._id,
        kind: 'settlement',
        timestamp: s.settledAt || s.createdAt,
        data: s,
      })),
    ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.json({ activity });
  } catch (err) {
    next(err);
  }
});

export default router;

import { Router } from 'express';
import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { requireAuth, requireRoomMember } from '../middleware/auth.js';
import { expenseSchema } from '../validators/schemas.js';
import { buildExpenseSplits } from '../services/balanceService.js';
import { invalidateCachePrefix } from '../utils/cache.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireRoomMember);

router.get('/', async (req, res, next) => {
  try {
    const { memberId, category, startDate, endDate, search } = req.query;
    const filter = { room: req.room._id };

    if (category && category !== 'all') {
      filter.category = category;
    }

    if (memberId && mongoose.isValidObjectId(memberId)) {
      filter.$or = [{ paidBy: memberId }, { 'splits.user': memberId }];
    }

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }

    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.description = { $regex: escaped, $options: 'i' };
    }

    const expenses = await Expense.find(filter)
      .populate('paidBy', 'name email')
      .populate('splits.user', 'name email')
      .populate('createdBy', 'name email')
      .sort({ date: -1, createdAt: -1 });

    res.json({ expenses });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = expenseSchema.parse(req.body);
    const roomMemberIds = req.room.members.map((m) => String(m.user));

    const splits = buildExpenseSplits({
      amount: data.amount,
      splitType: data.splitType,
      roomMemberIds,
      participants: data.participants,
      exactSplits: data.splits,
    });

    const expense = await Expense.create({
      room: req.room._id,
      description: data.description,
      category: data.category,
      amount: Math.round(data.amount * 100) / 100,
      date: data.date || new Date(),
      paidBy: req.user._id,
      splitType: data.splitType,
      splits,
      createdBy: req.user._id,
    });

    const populated = await Expense.findById(expense._id)
      .populate('paidBy', 'name email')
      .populate('splits.user', 'name email')
      .populate('createdBy', 'name email');

    invalidateCachePrefix(`room:${req.room._id}`);
    invalidateCachePrefix('notif:');
    res.status(201).json({ expense: populated });
  } catch (err) {
    next(err);
  }
});

router.patch('/:expenseId', async (req, res, next) => {
  try {
    const { expenseId } = req.params;
    if (!mongoose.isValidObjectId(expenseId)) {
      return res.status(400).json({ error: 'Invalid expense ID' });
    }

    const expense = await Expense.findOne({
      _id: expenseId,
      room: req.room._id,
    });
    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    const isCreator = String(expense.createdBy) === String(req.user._id);
    const isAdmin =
      String(req.room.createdBy) === String(req.user._id) ||
      req.membership?.role === 'admin';
    if (!isCreator && !isAdmin) {
      return res
        .status(403)
        .json({ error: 'Only the expense creator or room admin can edit it' });
    }

    const data = expenseSchema.parse(req.body);
    const roomMemberIds = req.room.members.map((m) => String(m.user));

    const splits = buildExpenseSplits({
      amount: data.amount,
      splitType: data.splitType,
      roomMemberIds,
      participants: data.participants,
      exactSplits: data.splits,
    });

    expense.description = data.description;
    expense.category = data.category;
    expense.amount = Math.round(data.amount * 100) / 100;
    expense.date = data.date || expense.date;
    expense.splitType = data.splitType;
    expense.splits = splits;
    await expense.save();

    const populated = await Expense.findById(expense._id)
      .populate('paidBy', 'name email')
      .populate('splits.user', 'name email')
      .populate('createdBy', 'name email');

    invalidateCachePrefix(`room:${req.room._id}`);
    invalidateCachePrefix('notif:');
    res.json({ expense: populated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:expenseId', async (req, res, next) => {
  try {
    const { expenseId } = req.params;
    if (!mongoose.isValidObjectId(expenseId)) {
      return res.status(400).json({ error: 'Invalid expense ID' });
    }

    const expense = await Expense.findOne({
      _id: expenseId,
      room: req.room._id,
    });
    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    const isCreator = String(expense.createdBy) === String(req.user._id);
    const isAdmin =
      String(req.room.createdBy) === String(req.user._id) ||
      req.membership?.role === 'admin';
    if (!isCreator && !isAdmin) {
      return res
        .status(403)
        .json({ error: 'Only the expense creator or room admin can delete it' });
    }

    await expense.deleteOne();
    invalidateCachePrefix(`room:${req.room._id}`);
    invalidateCachePrefix('notif:');
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;

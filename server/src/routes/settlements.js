import { Router } from 'express';
import mongoose from 'mongoose';
import { Settlement } from '../models/Settlement.js';
import { requireAuth, requireRoomMember } from '../middleware/auth.js';
import { settlementSchema } from '../validators/schemas.js';
import { invalidateCachePrefix } from '../utils/cache.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireRoomMember);

router.get('/', async (req, res, next) => {
  try {
    const settlements = await Settlement.find({ room: req.room._id })
      .populate('fromUser', 'name email')
      .populate('toUser', 'name email')
      .populate('recordedBy', 'name email')
      .populate('confirmedBy', 'name email')
      .sort({ settledAt: -1, createdAt: -1 });

    res.json({ settlements });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = settlementSchema.parse(req.body);
    if (String(data.fromUser) === String(data.toUser)) {
      return res
        .status(400)
        .json({ error: 'Payer and recipient cannot be the same person' });
    }

    const memberIds = new Set(req.room.members.map((m) => String(m.user)));
    if (!memberIds.has(String(data.fromUser)) || !memberIds.has(String(data.toUser))) {
      return res
        .status(400)
        .json({ error: 'Both users must be members of the room' });
    }

    const settlement = await Settlement.create({
      room: req.room._id,
      fromUser: data.fromUser,
      toUser: data.toUser,
      amount: Math.round(data.amount * 100) / 100,
      note: data.note,
      status: 'recorded',
      recordedBy: req.user._id,
      settledAt: data.settledAt || new Date(),
    });

    const populated = await Settlement.findById(settlement._id)
      .populate('fromUser', 'name email')
      .populate('toUser', 'name email')
      .populate('recordedBy', 'name email');

    invalidateCachePrefix(`room:${req.room._id}`);
    invalidateCachePrefix('notif:');
    res.status(201).json({ settlement: populated });
  } catch (err) {
    next(err);
  }
});

router.patch('/:settlementId/confirm', async (req, res, next) => {
  try {
    const { settlementId } = req.params;
    if (!mongoose.isValidObjectId(settlementId)) {
      return res.status(400).json({ error: 'Invalid settlement ID' });
    }

    const settlement = await Settlement.findOne({
      _id: settlementId,
      room: req.room._id,
    });
    if (!settlement) {
      return res.status(404).json({ error: 'Settlement not found' });
    }

    const isRecipient = String(settlement.toUser) === String(req.user._id);
    const isAdmin =
      String(req.room.createdBy) === String(req.user._id) ||
      req.membership?.role === 'admin';

    if (!isRecipient && !isAdmin) {
      return res
        .status(403)
        .json({ error: 'Only the recipient or room admin can confirm this settlement' });
    }

    settlement.status = 'confirmed';
    settlement.confirmedBy = req.user._id;
    settlement.confirmedAt = new Date();
    await settlement.save();

    const populated = await Settlement.findById(settlement._id)
      .populate('fromUser', 'name email')
      .populate('toUser', 'name email')
      .populate('recordedBy', 'name email')
      .populate('confirmedBy', 'name email');

    invalidateCachePrefix(`room:${req.room._id}`);
    invalidateCachePrefix('notif:');
    res.json({ settlement: populated });
  } catch (err) {
    next(err);
  }
});

export default router;

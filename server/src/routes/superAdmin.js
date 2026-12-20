import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Room } from '../models/Room.js';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { invalidateCachePrefix } from '../utils/cache.js';

const router = Router();
router.use(requireAuth, requireSuperAdmin);

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/overview', async (_req, res, next) => {
  try {
    const [
      totalUsers,
      pendingUsers,
      approvedUsers,
      rejectedUsers,
      totalRooms,
      totalExpenses,
      totalSettlements,
      spendAgg,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ approvalStatus: 'pending' }),
      User.countDocuments({ approvalStatus: 'approved' }),
      User.countDocuments({ approvalStatus: 'rejected' }),
      Room.countDocuments(),
      Expense.countDocuments(),
      Settlement.countDocuments(),
      Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
    ]);

    res.json({
      stats: {
        totalUsers,
        pendingUsers,
        approvedUsers,
        rejectedUsers,
        totalRooms,
        totalExpenses,
        totalSettlements,
        totalSpend: Math.round((spendAgg[0]?.total || 0) * 100) / 100,
      },
      profile: {
        name: 'Super Admin',
        email: env.superAdminEmail,
        dbConnected: mongoose.connection.readyState === 1,
        uptimeSeconds: Math.floor(process.uptime()),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && ['pending', 'approved', 'rejected'].includes(String(status))) {
      filter.approvalStatus = String(status);
    }
    if (search && String(search).trim()) {
      const re = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ name: re }, { email: re }];
    }

    const [users, rooms] = await Promise.all([
      User.find(filter)
        .select('name email approvalStatus mustChangePassword hasRecoveryKey createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      Room.find().select('members.user').lean(),
    ]);

    const roomCountByUser = new Map();
    for (const r of rooms) {
      for (const m of r.members || []) {
        const uid = String(m.user);
        roomCountByUser.set(uid, (roomCountByUser.get(uid) || 0) + 1);
      }
    }

    const enriched = users.map((u) => ({
      ...u,
      roomCount: roomCountByUser.get(String(u._id)) || 0,
    }));

    res.json({ users: enriched });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const status = req.body?.status;
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res
        .status(400)
        .json({ error: 'status must be approved, rejected, or pending' });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { approvalStatus: status },
      { new: true }
    ).select('name email approvalStatus createdAt');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    invalidateCachePrefix(`user:${user._id}`);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.post('/users/:userId/reset-password', async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const tempPassword = crypto.randomBytes(8).toString('base64url').slice(0, 10);
    user.passwordHash = await bcrypt.hash(tempPassword, 10);
    user.mustChangePassword = true;
    await user.save();

    invalidateCachePrefix(`user:${user._id}`);
    res.json({
      resetCredentials: {
        name: user.name,
        email: user.email,
        temporaryPassword: tempPassword,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const rooms = await Room.find({ 'members.user': user._id });
    for (const room of rooms) {
      room.members = room.members.filter((m) => String(m.user) !== String(user._id));
      if (room.members.length === 0) {
        await Promise.all([
          Expense.deleteMany({ room: room._id }),
          Settlement.deleteMany({ room: room._id }),
        ]);
        await room.deleteOne();
      } else {
        if (String(room.createdBy) === String(user._id)) {
          room.createdBy = room.members[0].user;
          room.members[0].role = 'admin';
        }
        await room.save();
      }
      invalidateCachePrefix(`room:${room._id}`);
    }

    await user.deleteOne();
    invalidateCachePrefix(`user:${user._id}`);
    invalidateCachePrefix('notif:');

    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    next(err);
  }
});

router.get('/rooms', async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};
    if (search && String(search).trim()) {
      const re = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ name: re }, { location: re }];
    }

    const rooms = await Room.find(filter)
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 })
      .lean();

    const roomIds = rooms.map((r) => r._id);
    const expenseStats = await Expense.aggregate([
      { $match: { room: { $in: roomIds } } },
      {
        $group: {
          _id: '$room',
          count: { $sum: 1 },
          totalSpend: { $sum: '$amount' },
        },
      },
    ]);

    const statsMap = new Map(expenseStats.map((s) => [String(s._id), s]));

    const enriched = rooms.map((r) => {
      const st = statsMap.get(String(r._id));
      return {
        _id: r._id,
        name: r.name,
        description: r.description,
        location: r.location,
        currency: r.currency,
        createdBy: r.createdBy,
        memberCount: r.members?.length || 0,
        expenseCount: st?.count || 0,
        totalSpend: Math.round((st?.totalSpend || 0) * 100) / 100,
        createdAt: r.createdAt,
      };
    });

    res.json({ rooms: enriched });
  } catch (err) {
    next(err);
  }
});

router.delete('/rooms/:roomId', async (req, res, next) => {
  try {
    const { roomId } = req.params;
    if (!mongoose.isValidObjectId(roomId)) {
      return res.status(400).json({ error: 'Invalid room ID' });
    }

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    await Promise.all([
      Expense.deleteMany({ room: room._id }),
      Settlement.deleteMany({ room: room._id }),
    ]);
    await room.deleteOne();

    invalidateCachePrefix(`room:${room._id}`);
    invalidateCachePrefix('notif:');
    res.json({ message: 'Room deleted successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;

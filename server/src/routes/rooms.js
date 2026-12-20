import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Room } from '../models/Room.js';
import { User } from '../models/User.js';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import {
  requireAuth,
  requireRoomMember,
  requireRoomAdmin,
} from '../middleware/auth.js';
import {
  createRoomSchema,
  updateRoomSchema,
  addParticipantSchema,
} from '../validators/schemas.js';
import { computeRoomBalances } from '../services/balanceService.js';
import {
  getCache,
  setCache,
  invalidateCachePrefix,
} from '../utils/cache.js';

const router = Router();

router.use(requireAuth);

function generateTempPassword() {
  // 10-character readable alphanumeric password
  return crypto.randomBytes(8).toString('base64url').slice(0, 10);
}

router.get('/', async (req, res, next) => {
  try {
    const rooms = await Room.find({ 'members.user': req.user._id })
      .populate('members.user', 'name email')
      .sort({ updatedAt: -1 })
      .lean();

    if (rooms.length === 0) {
      return res.json({ rooms: [] });
    }

    const roomIds = rooms.map((r) => r._id);
    const [allExpenses, allSettlements] = await Promise.all([
      Expense.find({ room: { $in: roomIds } })
        .select('room amount paidBy splits')
        .lean(),
      Settlement.find({ room: { $in: roomIds } })
        .select('room fromUser toUser amount')
        .lean(),
    ]);

    const expByRoom = new Map();
    for (const e of allExpenses) {
      const k = String(e.room);
      if (!expByRoom.has(k)) expByRoom.set(k, []);
      expByRoom.get(k).push(e);
    }

    const stByRoom = new Map();
    for (const s of allSettlements) {
      const k = String(s.room);
      if (!stByRoom.has(k)) stByRoom.set(k, []);
      stByRoom.get(k).push(s);
    }

    const enriched = rooms.map((room) => {
      const k = String(room._id);
      const { totalRoomSpend, balances } = computeRoomBalances({
        members: room.members,
        expenses: expByRoom.get(k) || [],
        settlements: stByRoom.get(k) || [],
      });
      const mine = balances.find(
        (b) => String(b.user._id) === String(req.user._id)
      );
      return {
        _id: room._id,
        name: room.name,
        description: room.description,
        location: room.location,
        currency: room.currency,
        memberCount: room.members.length,
        totalRoomSpend,
        yourNetBalance: mine ? mine.net : 0,
        updatedAt: room.updatedAt,
      };
    });

    res.json({ rooms: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = createRoomSchema.parse(req.body);
    const room = await Room.create({
      name: data.name,
      description: data.description,
      location: data.location,
      currency: data.currency.toUpperCase(),
      createdBy: req.user._id,
      members: [{ user: req.user._id, role: 'admin' }],
    });

    const populated = await Room.findById(room._id).populate(
      'members.user',
      'name email'
    );
    res.status(201).json({ room: populated });
  } catch (err) {
    next(err);
  }
});

router.get('/:roomId', requireRoomMember, async (req, res, next) => {
  try {
    const roomId = String(req.room._id);
    const cacheKey = `room:${roomId}:snapshot`;
    let snapshot = getCache(cacheKey);

    if (!snapshot) {
      const [room, expenses, settlements] = await Promise.all([
        Room.findById(roomId).populate('members.user', 'name email').lean(),
        Expense.find({ room: roomId }).select('amount paidBy splits').lean(),
        Settlement.find({ room: roomId }).select('fromUser toUser amount').lean(),
      ]);
      const computed = computeRoomBalances({
        members: room.members,
        expenses,
        settlements,
      });
      snapshot = { room, ...computed };
      setCache(cacheKey, snapshot, 30_000);
    }

    const mine = snapshot.balances.find(
      (b) => String(b.user._id) === String(req.user._id)
    );

    res.json({
      room: snapshot.room,
      summary: {
        totalRoomSpend: snapshot.totalRoomSpend,
        yourTotalPaid: mine ? mine.paid : 0,
        yourNetBalance: mine ? mine.net : 0,
      },
      balances: snapshot.balances,
      simplifiedDebts: snapshot.simplifiedDebts,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:roomId', requireRoomMember, requireRoomAdmin, async (req, res, next) => {
  try {
    const data = updateRoomSchema.parse(req.body);
    if (data.name !== undefined) req.room.name = data.name;
    if (data.description !== undefined) req.room.description = data.description;
    if (data.location !== undefined) req.room.location = data.location;
    if (data.currency !== undefined) req.room.currency = data.currency.toUpperCase();
    await req.room.save();
    invalidateCachePrefix(`room:${req.room._id}`);

    const populated = await Room.findById(req.room._id).populate(
      'members.user',
      'name email'
    );
    res.json({ room: populated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:roomId', requireRoomMember, requireRoomAdmin, async (req, res, next) => {
  try {
    if (req.room.members.length > 1) {
      return res.status(400).json({
        error: 'All room members must approve room deletion. Initiate a deletion request instead.',
      });
    }
    await Promise.all([
      Expense.deleteMany({ room: req.room._id }),
      Settlement.deleteMany({ room: req.room._id }),
    ]);
      await req.room.deleteOne();
      invalidateCachePrefix(`room:${req.room._id}`);
      invalidateCachePrefix('notif:');
      res.json({ deleted: true, message: 'Room deleted' });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:roomId/deletion-request',
  requireRoomMember,
  requireRoomAdmin,
  async (req, res, next) => {
    try {
      if (req.room.members.length <= 1) {
        await Promise.all([
          Expense.deleteMany({ room: req.room._id }),
          Settlement.deleteMany({ room: req.room._id }),
        ]);
        await req.room.deleteOne();
        return res.json({ deleted: true, message: 'Room deleted' });
      }

      req.room.deletionRequest = {
        requestedBy: req.user._id,
        requestedAt: new Date(),
        approvals: [req.user._id],
      };
      await req.room.save();
      invalidateCachePrefix(`room:${req.room._id}`);
      invalidateCachePrefix('notif:');

      const populated = await Room.findById(req.room._id).populate(
        'members.user',
        'name email'
      );
      res.json({ deleted: false, room: populated });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:roomId/deletion-request/approve',
  requireRoomMember,
  async (req, res, next) => {
    try {
      if (!req.room.deletionRequest?.requestedBy) {
        return res
          .status(400)
          .json({ error: 'No active room deletion request found' });
      }

      const approvals = new Set(
        (req.room.deletionRequest.approvals || []).map(String)
      );
      approvals.add(String(req.user._id));

      const allApproved = req.room.members.every((m) =>
        approvals.has(String(m.user))
      );

      if (allApproved) {
        await Promise.all([
          Expense.deleteMany({ room: req.room._id }),
          Settlement.deleteMany({ room: req.room._id }),
        ]);
        await req.room.deleteOne();
        return res.json({
          deleted: true,
          message: 'All members approved. Room deleted.',
        });
      }

      req.room.deletionRequest.approvals = [...approvals];
      await req.room.save();
      invalidateCachePrefix(`room:${req.room._id}`);
      invalidateCachePrefix('notif:');

      const populated = await Room.findById(req.room._id).populate(
        'members.user',
        'name email'
      );
      res.json({ deleted: false, room: populated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:roomId/deletion-request',
  requireRoomMember,
  async (req, res, next) => {
    try {
      req.room.deletionRequest = {
        requestedBy: null,
        requestedAt: null,
        approvals: [],
      };
      await req.room.save();
      invalidateCachePrefix(`room:${req.room._id}`);
      invalidateCachePrefix('notif:');

      const populated = await Room.findById(req.room._id).populate(
        'members.user',
        'name email'
      );
      res.json({ room: populated });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:roomId/participants',
  requireRoomMember,
  requireRoomAdmin,
  async (req, res, next) => {
    try {
      const data = addParticipantSchema.parse(req.body);
      let user = await User.findOne({ email: data.email });
      let provisionedCredentials = {
        email: data.email,
        name: data.name,
        isNewUser: false,
        temporaryPassword: null,
      };

      if (!user) {
        const tempPassword = data.password || generateTempPassword();
        const passwordHash = await bcrypt.hash(tempPassword, 10);
        user = await User.create({
          name: data.name,
          email: data.email,
          passwordHash,
          mustChangePassword: true,
        });
        provisionedCredentials = {
          email: user.email,
          name: user.name,
          isNewUser: true,
          temporaryPassword: tempPassword,
        };
      }

      const alreadyMember = req.room.members.some(
        (m) => String(m.user) === String(user._id)
      );
      if (alreadyMember) {
        return res
          .status(409)
          .json({ error: 'This user is already a participant in the room' });
      }

      req.room.members.push({ user: user._id, role: 'member' });
      await req.room.save();
      invalidateCachePrefix(`room:${req.room._id}`);
      invalidateCachePrefix('notif:');

      const populated = await Room.findById(req.room._id).populate(
        'members.user',
        'name email'
      );

      res.status(201).json({
        room: populated,
        provisionedCredentials,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:roomId/participants/:userId/reset-password',
  requireRoomMember,
  requireRoomAdmin,
  async (req, res, next) => {
    try {
      const { userId } = req.params;
      const isMember = req.room.members.some(
        (m) => String(m.user) === String(userId)
      );
      if (!isMember) {
        return res.status(404).json({ error: 'Participant not found in room' });
      }

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const tempPassword = generateTempPassword();
      user.passwordHash = await bcrypt.hash(tempPassword, 10);
      user.mustChangePassword = true;
      await user.save();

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
  }
);

router.patch(
  '/:roomId/participants/:userId/role',
  requireRoomMember,
  requireRoomAdmin,
  async (req, res, next) => {
    try {
      const { userId } = req.params;
      const role = req.body?.role === 'admin' ? 'admin' : 'member';

      if (String(req.room.createdBy) === String(userId) && role !== 'admin') {
        return res
          .status(400)
          .json({ error: 'Room creator must remain an admin' });
      }

      const member = req.room.members.find(
        (m) => String(m.user) === String(userId)
      );
      if (!member) {
        return res.status(404).json({ error: 'Participant not found in room' });
      }

      member.role = role;
      await req.room.save();
      invalidateCachePrefix(`room:${req.room._id}`);
      invalidateCachePrefix('notif:');

      const populated = await Room.findById(req.room._id).populate(
        'members.user',
        'name email'
      );
      res.json({ room: populated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:roomId/participants/:userId',
  requireRoomMember,
  requireRoomAdmin,
  async (req, res, next) => {
    try {
      const { userId } = req.params;
      if (String(req.room.createdBy) === String(userId)) {
        return res
          .status(400)
          .json({ error: 'Room creator cannot be removed from the room' });
      }

      const [expenses, settlements] = await Promise.all([
        Expense.find({ room: req.room._id }).lean(),
        Settlement.find({ room: req.room._id }).lean(),
      ]);
      const { balances } = computeRoomBalances({
        members: req.room.members,
        expenses,
        settlements,
      });

      const targetBalance = balances.find(
        (b) => String(b.user._id) === String(userId)
      );
      if (!targetBalance) {
        return res.status(404).json({ error: 'Participant not found in room' });
      }

      if (Math.abs(targetBalance.net) > 0) {
        return res.status(400).json({
          error: 'Participant must have a zero net balance before removal',
        });
      }

      req.room.members = req.room.members.filter(
        (m) => String(m.user) !== String(userId)
      );
      await req.room.save();
      invalidateCachePrefix(`room:${req.room._id}`);
      invalidateCachePrefix('notif:');

      const populated = await Room.findById(req.room._id).populate(
        'members.user',
        'name email'
      );
      res.json({ room: populated });
    } catch (err) {
      next(err);
    }
  }
);

export default router;

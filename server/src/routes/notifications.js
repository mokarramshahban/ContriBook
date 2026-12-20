import { Router } from 'express';
import { Room } from '../models/Room.js';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { requireAuth } from '../middleware/auth.js';
import { getCache, setCache } from '../utils/cache.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    const cacheKey = `notif:${userId}`;
    const cached = getCache(cacheKey);
    if (cached) {
      return res.json({ notifications: cached });
    }
    const rooms = await Room.find({ 'members.user': req.user._id })
      .select('name currency deletionRequest members')
      .lean();

    if (rooms.length === 0) {
      return res.json({ notifications: [] });
    }

    const roomMap = new Map(rooms.map((r) => [String(r._id), r]));
    const roomIds = rooms.map((r) => r._id);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [recentExpenses, recentSettlements] = await Promise.all([
      Expense.find({
        room: { $in: roomIds },
        createdBy: { $ne: req.user._id },
        createdAt: { $gte: sevenDaysAgo },
      })
        .populate('paidBy', 'name')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      Settlement.find({
        room: { $in: roomIds },
        $or: [
          { toUser: req.user._id, status: 'recorded' },
          { fromUser: req.user._id, status: 'confirmed', confirmedAt: { $gte: sevenDaysAgo } },
          { recordedBy: { $ne: req.user._id }, createdAt: { $gte: sevenDaysAgo } },
        ],
      })
        .populate('fromUser', 'name')
        .populate('toUser', 'name')
        .populate('confirmedBy', 'name')
        .sort({ updatedAt: -1 })
        .limit(20)
        .lean(),
    ]);

    const notifications = [];

    for (const room of rooms) {
      if (room.deletionRequest?.requestedBy) {
        const approvals = new Set(
          (room.deletionRequest.approvals || []).map(String)
        );
        if (!approvals.has(userId)) {
          notifications.push({
            id: `del-${room._id}-${room.deletionRequest.requestedAt}`,
            type: 'deletion_request',
            roomId: room._id,
            roomName: room.name,
            title: `Deletion requested in ${room.name}`,
            message: `${approvals.size}/${room.members.length} approved. Your approval is needed.`,
            createdAt: room.deletionRequest.requestedAt,
          });
        }
      }
    }

    for (const st of recentSettlements) {
      const room = roomMap.get(String(st.room));
      if (!room) continue;

      if (st.status === 'confirmed') {
        // Don't notify the person who just clicked Confirm
        if (String(st.confirmedBy?._id || st.confirmedBy) === userId) continue;

        const isPayer = String(st.fromUser?._id || st.fromUser) === userId;
        const confirmerName = st.confirmedBy?.name || st.toUser?.name;

        notifications.push({
          id: `st-${st._id}-confirmed`,
          type: 'settlement_confirmed',
          roomId: room._id,
          roomName: room.name,
          title: isPayer
            ? `${confirmerName} confirmed your ${room.currency} ${st.amount} payment`
            : `${confirmerName} confirmed ${st.fromUser?.name}'s ${room.currency} ${st.amount} payment`,
          message: `Settlement confirmed in ${room.name}`,
          createdAt: st.confirmedAt || st.updatedAt || st.createdAt,
        });
        continue;
      }

      const isToMeUnconfirmed =
        String(st.toUser?._id || st.toUser) === userId && st.status === 'recorded';

      notifications.push({
        id: `st-${st._id}-${st.status}`,
        type: isToMeUnconfirmed ? 'settlement_confirm' : 'settlement',
        roomId: room._id,
        roomName: room.name,
        title: isToMeUnconfirmed
          ? `Confirm ${room.currency} ${st.amount} from ${st.fromUser?.name}`
          : `${st.fromUser?.name} paid ${st.toUser?.name} (${room.currency} ${st.amount})`,
        message: isToMeUnconfirmed
          ? `Tap to confirm receipt in ${room.name}`
          : room.name,
        createdAt: st.createdAt,
      });
    }

    for (const exp of recentExpenses) {
      const room = roomMap.get(String(exp.room));
      if (!room) continue;
      notifications.push({
        id: `exp-${exp._id}`,
        type: 'expense',
        roomId: room._id,
        roomName: room.name,
        title: `${exp.paidBy?.name} added "${exp.description}"`,
        message: `${room.currency} ${exp.amount} in ${room.name}`,
        createdAt: exp.createdAt,
      });
    }

    notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const result = notifications.slice(0, 25);
    setCache(cacheKey, result, 15_000);
    res.json({ notifications: result });
  } catch (err) {
    next(err);
  }
});

export default router;

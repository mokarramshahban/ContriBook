import { Router } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { invalidateCachePrefix } from '../utils/cache.js';

const router = Router();
router.use(requireAuth, requireSuperAdmin);

router.get('/users', async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && ['pending', 'approved', 'rejected'].includes(String(status))) {
      filter.approvalStatus = String(status);
    }

    const users = await User.find(filter)
      .select('name email approvalStatus createdAt')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ users });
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

export default router;

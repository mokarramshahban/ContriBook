import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { invalidateCachePrefix } from '../utils/cache.js';
import {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  updateProfileSchema,
  resetWithKeySchema,
} from '../validators/schemas.js';

const router = Router();
const authLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 5 });

function serializeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    mustChangePassword: Boolean(user.mustChangePassword),
    hasRecoveryKey: Boolean(user.hasRecoveryKey),
    approvalStatus: user.approvalStatus || 'approved',
    isSuperAdmin: Boolean(user.isSuperAdmin),
  };
}

function safeEqualSecret(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function normalizeRecoveryKey(raw) {
  return String(raw || '').replace(/[\s-]+/g, '').toUpperCase();
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    if (env.superAdminEmail && data.email === env.superAdminEmail) {
      return res.status(409).json({ error: 'This email is reserved' });
    }

    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const requiresApproval = Boolean(env.superAdminEmail && env.superAdminPassword);
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      mustChangePassword: false,
      approvalStatus: requiresApproval ? 'pending' : 'approved',
    });

    if (requiresApproval) {
      return res.status(201).json({
        pendingApproval: true,
        message: 'Account created! Your account is awaiting approval before you can sign in.',
      });
    }

    const token = signAuthToken(user._id);
    return res.status(201).json({ token, user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const attemptsLeft = req.rateLimit?.remaining;

    if (
      env.superAdminEmail &&
      env.superAdminPassword &&
      data.email === env.superAdminEmail
    ) {
      if (!safeEqualSecret(data.password, env.superAdminPassword)) {
        return res.status(401).json({
          error:
            attemptsLeft !== undefined
              ? `Invalid email or password (${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left)`
              : 'Invalid email or password',
        });
      }

      const token = signAuthToken('superadmin', { isSuperAdmin: true });
      return res.json({
        token,
        user: {
          _id: 'superadmin',
          name: 'Super Admin',
          email: env.superAdminEmail,
          mustChangePassword: false,
          hasRecoveryKey: false,
          isSuperAdmin: true,
        },
      });
    }

    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        error:
          attemptsLeft !== undefined
            ? `Invalid email or password (${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left)`
            : 'Invalid email or password',
      });
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        error:
          attemptsLeft !== undefined
            ? `Invalid email or password (${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left)`
            : 'Invalid email or password',
      });
    }

    if (user.approvalStatus === 'pending') {
      return res.status(403).json({
        error: 'Your account is pending approval. Please try again later.',
      });
    }

    if (user.approvalStatus === 'rejected') {
      return res.status(403).json({
        error: 'Your account registration was not approved. Please contact the administrator.',
      });
    }

    const token = signAuthToken(user._id);
    return res.json({ token, user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: serializeUser(req.user) });
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const conflict = await User.findOne({
      email: data.email,
      _id: { $ne: req.user._id },
    });
    if (conflict) {
      return res
        .status(409)
        .json({ error: 'Another account is already using this email' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.name = data.name;
    user.email = data.email;
    await user.save();
    invalidateCachePrefix(`user:${user._id}`);

    return res.json({
      message: 'Profile updated successfully',
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const data = changePasswordSchema.parse(req.body);
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const valid = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    user.passwordHash = await bcrypt.hash(data.newPassword, 10);
    user.mustChangePassword = false;
    await user.save();
    invalidateCachePrefix(`user:${user._id}`);

    return res.json({
      message: 'Password updated successfully',
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/recovery-key', requireAuth, async (req, res, next) => {
  try {
    const rawKey = crypto.randomBytes(8).toString('hex').toUpperCase(); // 16 hex chars
    const formattedKey = rawKey.match(/.{1,4}/g).join('-');

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.recoveryKeyHash = await bcrypt.hash(rawKey, 10);
    user.hasRecoveryKey = true;
    await user.save();
    invalidateCachePrefix(`user:${user._id}`);

    return res.json({
      recoveryKey: formattedKey,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-with-key', authLimiter, async (req, res, next) => {
  try {
    const data = resetWithKeySchema.parse(req.body);
    const user = await User.findOne({ email: data.email }).select('+recoveryKeyHash');
    const attemptsLeft = req.rateLimit?.remaining;

    if (!user || !user.recoveryKeyHash) {
      return res.status(400).json({
        error:
          attemptsLeft !== undefined
            ? `Invalid email or secret recovery key (${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left)`
            : 'Invalid email or secret recovery key',
      });
    }

    const normalized = normalizeRecoveryKey(data.recoveryKey);
    const valid = await bcrypt.compare(normalized, user.recoveryKeyHash);
    if (!valid) {
      return res.status(400).json({
        error:
          attemptsLeft !== undefined
            ? `Invalid email or secret recovery key (${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left)`
            : 'Invalid email or secret recovery key',
      });
    }

    user.passwordHash = await bcrypt.hash(data.newPassword, 10);
    user.mustChangePassword = false;
    user.recoveryKeyHash = null;
    user.hasRecoveryKey = false;
    await user.save();
    invalidateCachePrefix(`user:${user._id}`);

    return res.json({
      message: 'Password reset successfully. Sign in and download a new recovery key.',
    });
  } catch (err) {
    next(err);
  }
});

export default router;

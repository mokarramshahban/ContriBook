import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Room } from '../models/Room.js';
import { getCache, setCache } from '../utils/cache.js';

export function signAuthToken(userId, extraClaims = {}) {
  return jwt.sign({ sub: String(userId), ...extraClaims }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    if (payload.isSuperAdmin && env.superAdminEmail) {
      req.user = {
        _id: 'superadmin',
        name: 'Super Admin',
        email: env.superAdminEmail,
        isSuperAdmin: true,
      };
      return next();
    }

    const cacheKey = `user:${payload.sub}`;
    let user = getCache(cacheKey);
    if (!user) {
      user = await User.findById(payload.sub).select('-passwordHash').lean();
      if (!user) {
        return res.status(401).json({ error: 'Invalid or expired token' });
      }
      setCache(cacheKey, user, 30_000);
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export async function requireRoomMember(req, res, next) {
  try {
    const { roomId } = req.params;
    if (!mongoose.isValidObjectId(roomId)) {
      return res.status(400).json({ error: 'Invalid room ID' });
    }

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    const membership = room.members.find(
      (m) => String(m.user) === String(req.user._id)
    );

    if (!membership) {
      return res.status(403).json({ error: 'You are not a member of this room' });
    }

    req.room = room;
    req.membership = membership;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRoomAdmin(req, res, next) {
  const isCreator = String(req.room.createdBy) === String(req.user._id);
  const isAdmin = req.membership?.role === 'admin';

  if (!isCreator && !isAdmin) {
    return res.status(403).json({ error: 'Room admin privileges required' });
  }

  next();
}

export function requireSuperAdmin(req, res, next) {
  if (!req.user?.isSuperAdmin) {
    return res.status(403).json({ error: 'Super Admin privileges required' });
  }
  next();
}

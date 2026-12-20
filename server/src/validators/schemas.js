import { z } from 'zod';
import { EXPENSE_CATEGORIES } from '../models/Expense.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

export const resetWithKeySchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  recoveryKey: z.string().trim().min(16, '16-character secret key is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});

export const createRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(100),
  description: z.string().trim().max(300).optional().default(''),
  location: z.string().trim().max(120).optional().default(''),
  currency: z.string().trim().min(1).max(6).optional().default('INR'),
});

export const updateRoomSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(300).optional(),
  location: z.string().trim().max(120).optional(),
  currency: z.string().trim().min(1).max(6).optional(),
});

export const addParticipantSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128).optional(),
});

export const expenseSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(160),
  category: z.enum(EXPENSE_CATEGORIES).optional().default('other'),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  date: z.coerce.date().optional(),
  paidBy: z.string().optional(),
  splitType: z.enum(['equal', 'exact', 'custom']),
  participants: z.array(z.string()).optional().default([]),
  splits: z
    .array(
      z.object({
        user: z.string().min(1),
        amount: z.coerce.number().min(0),
      })
    )
    .optional()
    .default([]),
});

export const settlementSchema = z.object({
  fromUser: z.string().min(1, 'Payer (fromUser) is required'),
  toUser: z.string().min(1, 'Recipient (toUser) is required'),
  amount: z.coerce.number().positive('Settlement amount must be greater than 0'),
  note: z.string().trim().max(200).optional().default(''),
  settledAt: z.coerce.date().optional(),
});

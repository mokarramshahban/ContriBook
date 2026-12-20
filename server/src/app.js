import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import roomsRouter from './routes/rooms.js';
import expensesRouter from './routes/expenses.js';
import settlementsRouter from './routes/settlements.js';
import activityRouter from './routes/activity.js';
import notificationsRouter from './routes/notifications.js';
import superAdminRouter from './routes/superAdmin.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/super-admin', superAdminRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/rooms', roomsRouter);
  app.use('/api/rooms/:roomId/expenses', expensesRouter);
  app.use('/api/rooms/:roomId/settlements', settlementsRouter);
  app.use('/api/rooms/:roomId/activity', activityRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use(errorHandler);

  return app;
}

import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();
const SERVER_BOOT_ID = process.env.APP_VERSION || Date.now().toString(36);

router.get('/', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.json({
    status: 'ok',
    version: SERVER_BOOT_ID,
    timestamp: new Date().toISOString(),
    db: dbReady ? 'connected' : 'disconnected',
  });
});

export default router;

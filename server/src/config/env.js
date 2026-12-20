import dotenv from 'dotenv';

dotenv.config();

const useInMemoryDb = process.env.USE_IN_MEMORY_DB === 'true';

if (!process.env.JWT_SECRET) {
  throw new Error('Missing required environment variable: JWT_SECRET');
}

if (!useInMemoryDb && !process.env.MONGODB_URI) {
  throw new Error('Missing required environment variable: MONGODB_URI');
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  useInMemoryDb,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  superAdminEmail: (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase(),
  superAdminPassword: process.env.SUPER_ADMIN_PASSWORD || '',
};

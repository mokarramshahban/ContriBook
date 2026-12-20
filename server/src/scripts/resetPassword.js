import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

const email = (process.argv[2] || '').trim().toLowerCase();
const customPass = process.argv[3];

if (!email) {
  console.error('Usage: npm run reset-password -- <user-email> [new-temp-password]');
  process.exit(1);
}

async function main() {
  await connectDB();
  const user = await User.findOne({ email });
  if (!user) {
    console.error(`No user found with email: ${email}`);
    process.exitCode = 1;
    return;
  }

  const tempPassword =
    customPass || crypto.randomBytes(8).toString('base64url').slice(0, 10);
  user.passwordHash = await bcrypt.hash(tempPassword, 10);
  user.mustChangePassword = true;
  await user.save();

  console.log(`Password reset for ${user.name} (${user.email})`);
  console.log(`Temporary Password: ${tempPassword}`);
  console.log('User will be prompted to set a new password on next login.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import { deleteAllPanelAccounts } from '../utils/accountResolver.js';
import Session from '../models/Session.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const confirmed = process.argv.includes('--confirm');

if (!confirmed) {
  console.log('⚠️  This script permanently deletes ALL accounts across all panel collections (users, gym_owners, gym_trainers, fitness_instructors, store_managers, complaint_moderators, admins, super_admins, pending_signups, sessions).');
  console.log('Run with --confirm to proceed:');
  console.log('  node scripts/deleteAllAccounts.js --confirm');
  process.exit(1);
}

async function main() {
  await connectDB();
  const summary = await deleteAllPanelAccounts();
  const sessRes = await Session.deleteMany({});
  summary.sessions = sessRes.deletedCount || 0;

  console.log('✅ All accounts deleted across all panel collections:');
  console.table(summary);

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Failed to delete accounts:', err);
  process.exit(1);
});

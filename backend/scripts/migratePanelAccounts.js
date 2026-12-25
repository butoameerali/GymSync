import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import { getModelByRole, normalizeRole } from '../utils/accountResolver.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

async function migrate() {
  await connectDB();
  const nonUserDocs = await User.collection.find({ role: { $ne: 'User' } }).toArray();
  console.log(`Found ${nonUserDocs.length} non-User account(s) in 'users' collection.`);

  let moved = 0;
  for (const doc of nonUserDocs) {
    const targetRole = normalizeRole(doc.role) || 'User';
    if (targetRole === 'User') continue;

    const TargetModel = getModelByRole(targetRole);
    const existing = await TargetModel.collection.findOne({ _id: doc._id });
    if (!existing) {
      const emailConflict = await TargetModel.collection.findOne({ email: (doc.email || '').toLowerCase() });
      if (emailConflict) {
        console.warn(`⚠️ Skipping ${doc.email} (${targetRole}) — already exists in ${TargetModel.collection.collectionName}`);
        continue;
      }
      await TargetModel.collection.insertOne({ ...doc, role: targetRole });
    }
    await User.collection.deleteOne({ _id: doc._id });
    moved += 1;
    console.log(`✅ Migrated ${doc.email} (${targetRole}) -> ${TargetModel.collection.collectionName}`);
  }

  console.log(`Migration complete. Moved ${moved} account(s) into isolated panel collections.`);
  await mongoose.disconnect();
  process.exit(0);
}

migrate().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});

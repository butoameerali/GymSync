/**
 * Seed Script: Standard Fitness Food Library
 * Reads /backend/data/pkFoods.json, removes legacy seeded Pakistani dishes
 * (preserving trainer/admin-created custom foods with customFields/createdBy),
 * and upserts the clean standard fitness food library into MongoDB PkFood.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import PkFood from '../models/PkFood.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

export async function seedPkFoods({ pruneLegacy = true } = {}) {
  const jsonPath = path.resolve(__dirname, '../data/pkFoods.json');
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`pkFoods.json not found at ${jsonPath}`);
  }

  const raw = fs.readFileSync(jsonPath, 'utf-8');
  const foods = JSON.parse(raw);

  console.log(`📦 Loaded ${foods.length} standard fitness food records from ${jsonPath}`);

  if (pruneLegacy) {
    const newIds = foods.map(f => f.foodId);
    const deleteResult = await PkFood.deleteMany({
      foodId: { $nin: newIds },
      $and: [
        { $or: [{ customFields: { $exists: false } }, { customFields: { $size: 0 } }] },
        { $or: [{ createdBy: { $exists: false } }, { createdBy: '' }] }
      ]
    });
    console.log(`🧹 Removed ${deleteResult.deletedCount} legacy Pakistani dish records from PkFood.`);
  }

  const operations = foods.map(item => ({
    updateOne: {
      filter: { foodId: item.foodId },
      update: { $set: item },
      upsert: true
    }
  }));

  const result = await PkFood.bulkWrite(operations);
  console.log(`✅ Standard Food Library seeding complete: ${result.upsertedCount} inserted, ${result.modifiedCount} modified.`);
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gymsync';
  mongoose.connect(mongoUri)
    .then(async () => {
      console.log('Connected to MongoDB');
      await seedPkFoods({ pruneLegacy: true });
      await mongoose.disconnect();
      console.log('Disconnected from MongoDB');
      process.exit(0);
    })
    .catch(err => {
      console.error('Failed to seed standard food library:', err);
      process.exit(1);
    });
}

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Article from '../models/Article.js';
import PreMadePlan from '../models/PreMadePlan.js';
import { INITIAL_ARTICLES, INITIAL_PLANS } from './initialContentData.js';

dotenv.config();

async function seedInitialContent() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is required to seed initial content.');

  await mongoose.connect(uri);
  try {
    const [articleCount, planCount] = await Promise.all([
      Article.countDocuments(),
      PreMadePlan.countDocuments(),
    ]);

    if (articleCount === 0) {
      await Article.insertMany(INITIAL_ARTICLES, { ordered: false });
      console.log(`Seeded ${INITIAL_ARTICLES.length} starter articles.`);
    } else {
      console.log(`Kept existing articles (${articleCount}); no starter articles inserted.`);
    }

    if (planCount === 0) {
      await PreMadePlan.insertMany(INITIAL_PLANS, { ordered: false });
      console.log(`Seeded ${INITIAL_PLANS.length} starter programs.`);
    } else {
      console.log(`Kept existing plans (${planCount}); no starter programs inserted.`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

seedInitialContent().catch((error) => {
  console.error('Initial content seed failed:', error.message);
  process.exitCode = 1;
});

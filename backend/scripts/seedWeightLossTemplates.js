import dotenv from 'dotenv';
import mongoose from 'mongoose';
import PreMadePlan from '../models/PreMadePlan.js';
import { WEIGHT_LOSS_TEMPLATES } from './weightLossTemplateData.js';
import { expandTemplateWeeks } from '../services/weightLoss/weightLossTemplates.js';

dotenv.config();

const normalizeTemplate = (template) => {
  const durationWeeks = template.durationWeeks || 4;
  const weeks = expandTemplateWeeks(template.weeks, durationWeeks);
  return {
    ...template,
    weeks: weeks.map((week) => ({
      ...week,
      days: (week.days || []).map((day) => ({
        ...day,
        exercises: (day.exercises || []).map((exercise) => ({
          ...exercise,
          exerciseId: exercise.exerciseId || exercise.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        })),
      })),
    })),
    version: 1,
  };
};

async function seedWeightLossTemplates() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required.');
  await mongoose.connect(process.env.MONGO_URI);
  try {
    let inserted = 0;
    for (const template of WEIGHT_LOSS_TEMPLATES) {
      const document = normalizeTemplate(template);
      const result = await PreMadePlan.updateOne(
        { title: document.title },
        { $setOnInsert: document },
        { upsert: true },
      );
      if (result.upsertedCount) inserted += 1;
    }
    console.log(`Inserted ${inserted} weight-loss templates; existing DB content was preserved.`);
  } finally {
    await mongoose.disconnect();
  }
}

seedWeightLossTemplates().catch((error) => {
  console.error('Weight-loss template seed failed:', error.message);
  process.exitCode = 1;
});

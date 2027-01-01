import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import Exercise from '../models/Exercise.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

const DRY_RUN = process.argv.includes('--dry-run');

// Exact semantic duplicates to archive (keeping the canonical, cleanest entry)
// Each entry: [duplicateExerciseIdToArchive, reason]
const DUPLICATES_TO_ARCHIVE = [
  // Push-up duplicates (keep EX-CHEST-03 which has local original GIF)
  ['EX-STD-PUSHUP-01', 'Duplicate of EX-CHEST-03 Standard Push-Up (and has wrong squat GIF)'],
  // Knee Push-up duplicates (keep EX-HOME-CHEST-01 which has real push-up GIF, fix name/desc)
  ['EX-STD-KNEE-PUSHUP-01', 'Duplicate of EX-HOME-CHEST-01 Knee Push-Ups (and has wrong squat GIF)'],
  // Bodyweight Squat duplicates (keep EX-LEGS-02 Bodyweight Air Squat)
  ['EX-STD-SQUAT-01', 'Duplicate of EX-LEGS-02 Bodyweight Air Squat (and has wrong tricep extension GIF)'],
  // Barbell Back Squat duplicate (keep EX-LEGS-01 which is canonical Barbell Back Squat)
  ['EX-H-0121', 'Duplicate of EX-LEGS-01 Barbell Back Squat (same GIF)'],
  // High Knees duplicate (keep EX-CARDIO-03 High Knees In Place)
  ['EX-PT-HIGH-KNEES-01', 'Duplicate of EX-CARDIO-03 High Knees In Place'],
  // Jumping Jacks duplicate (keep EX-HOME-CARDIO-01 renamed cleanly to Jumping Jacks)
  ['EX-PT-JUMPING-JACKS-01', 'Duplicate of EX-HOME-CARDIO-01 Jumping Jacks'],
  // Running duplicate (keep EX-CARDIO-01 Outdoor Running / Jogging, normalize equipment to Bodyweight)
  ['EX-STD-RUN-01', 'Duplicate of EX-CARDIO-01 Running (and has wrong Butt Kicks GIF)'],
  // Romanian Deadlift duplicate (keep EX-H-0183 Barbell Romanian Deadlift)
  ['EX-LEGS-03', 'Duplicate of EX-H-0183 Barbell Romanian Deadlift (same GIF)'],
  // Barbell Bicep Curl duplicate (keep EX-H-0107 Barbell Curl)
  ['EX-ARMS-01', 'Duplicate of EX-H-0107 Barbell Curl (same GIF)'],
  // Seated Cable Row duplicate (keep EX-H-0377 Cable Seated Row)
  ['EX-BACK-03', 'Duplicate of EX-H-0377 Cable Seated Row (same GIF)'],
  // Cable Tricep Rope Pushdown duplicate (keep EX-H-0346)
  ['EX-ARMS-02', 'Duplicate of EX-H-0346 Cable Pushdown (with Rope Attachment) (same GIF)'],
  // Burpee duplicate (keep EX-H-0267 Burpee)
  ['EX-CARDIO-02', 'Duplicate of EX-H-0267 Burpee (same GIF)'],
  // Chest Dip duplicate (keep EX-H-0432 Chest Dip)
  ['EX-CHEST-04', 'Duplicate of EX-H-0432 Chest Dip (same GIF)'],
  // Incline Dumbbell Press duplicate (keep EX-H-0520 Dumbbell Incline Bench Press)
  ['EX-CHEST-02', 'Duplicate of EX-H-0520 Dumbbell Incline Bench Press (same GIF)'],
  // Overhead Barbell Military Press duplicate (keep EX-H-0212)
  ['EX-SHOULDERS-01', 'Duplicate of EX-H-0212 Barbell Standing Close Grip Military Press (same GIF)'],
  // Bench Dip duplicate (keep EX-H-0242)
  ['EX-ARMS-03', 'Duplicate of EX-H-0242 Bench Dip (same GIF)'],
  // Dumbbell Close Grip Press exact spelling duplicate
  ['EX-H-0488', 'Exact duplicate of EX-H-0489 Dumbbell Close-grip Press'],
  // Female/POV redundant duplicates where base exercise exists
  ['EX-H-0122', 'POV variant duplicate of Barbell Back Squat (Back POV)'],
  ['EX-H-0123', 'POV variant duplicate of Barbell Back Squat (Side POV)'],
  ['EX-H-0740', 'POV variant duplicate of EX-H-0739 Dumbbell Upright Row (Back POV)'],
  ['EX-H-0201', 'Gender variant duplicate of EX-H-0200 Barbell Seated Alternate Leg Raise'],
];

// Exercises with blatantly WRONG mismatched GIF URLs (clear until real GIF is generated)
const WRONG_MEDIA_TO_CLEAR = [
  'EX-PT-ARM-CIRCLES-01',    // was Dumbbell Contralateral Forward Lunge
  'EX-PT-SHOULDER-ROLLS-01', // was Assisted Seated Pectoralis Major Stretch
  'EX-PT-HIP-CIRCLES-01',    // was Barbell Lying Tricep Extension
  'EX-PT-TOE-TOUCH-01',      // was Barbell Romanian Deadlift
  'EX-PT-NECK-ROLLS-01',     // was Bodyweight Incline Side Plank
  'EX-PT-WRIST-ANKLE-01',    // was Bodyweight Incline Side Plank
  'EX-PT-BUTT-KICKS-01',     // shared with Running
  'EX-PT-SIDE-BENDS-01',     // was Cable Russian Twists on Stability Ball
  'EX-PT-TORSO-TWISTS-01',   // was Cable Russian Twists on Stability Ball
  'EX-HOME-CORE-01',         // Bird Dog was showing Dead Bug GIF
  'EX-HOME-GLUTE-01',        // Donkey Kicks was showing Cable Kickback GIF
];

// Specific name, category & typo fixes
const NAME_FIXES = {
  'EX-H-0004': 'All Fours Quad Stretch',
  'EX-H-0200': 'Barbell Seated Alternate Leg Raise',
  'EX-HOME-CARDIO-01': 'Jumping Jacks',
  'EX-HOME-CHEST-01': 'Knee Push-Ups',
  'EX-CARDIO-01': 'Outdoor Running / Jogging',
  'EX-HOME-CORE-01': 'Bird Dog',
  'EX-HOME-GLUTE-01': 'Bodyweight Glute Kickback (Donkey Kicks)',
  'EX-HOME-GLUTE-02': 'Fire Hydrants',
  'EX-HOME-GLUTE-03': 'Clamshells',
  'EX-HOME-LEGS-01': 'Wall Sit',
  'EX-HOME-LEGS-02': 'Curtsy Lunges',
  'EX-PT-ARM-CIRCLES-01': 'Arm Circles',
  'EX-PT-BUTT-KICKS-01': 'Butt Kicks',
  'EX-PT-HIP-CIRCLES-01': 'Hip Circles',
  'EX-PT-NECK-ROLLS-01': 'Neck Rotations & Rolls',
  'EX-PT-SHOULDER-ROLLS-01': 'Shoulder Rolls & Shrugs',
  'EX-PT-SIDE-BENDS-01': 'Standing Side Bends',
  'EX-PT-TOE-TOUCH-01': 'Standing Toe Touches',
  'EX-PT-TORSO-TWISTS-01': 'Torso Twists',
  'EX-PT-WRIST-ANKLE-01': 'Wrist & Ankle Rotations',
  'EX-STD-WALK-01': 'Walking (Outdoor & Treadmill)',
};

const CATEGORY_FIXES = {
  'EX-PT-NECK-ROLLS-01': 'Shoulders',
  'EX-PT-WRIST-ANKLE-01': 'Mobility',
};

const EQUIPMENT_NORMALIZATION = {
  'dumbbells': 'Dumbbell',
  'none': 'Bodyweight',
  'no equipment': 'Bodyweight',
  'body weight': 'Bodyweight',
  'ez-barbell': 'Ez Barbell',
  'barbells': 'Barbell',
  'kettlebells': 'Kettlebell',
  'cable': 'Cable Machine',
  'band': 'Resistance Band',
  'bands': 'Resistance Band',
};

// Build a clean, informative, non-placeholder description from real exercise fields
function buildCleanDescription(ex) {
  const name = ex.name;
  const primary = ex.primaryMuscle || (Array.isArray(ex.targetMuscles) && ex.targetMuscles[0]) || ex.category;
  const secondary = Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length > 0
    ? ex.secondaryMuscles.slice(0, 2).join(' and ')
    : '';
  const eq = ex.equipmentRequired || 'Bodyweight';
  const eqPhrase = eq.toLowerCase() === 'bodyweight'
    ? 'using bodyweight only'
    : `using ${eq.toLowerCase()}`;
  const secPhrase = secondary ? ` while engaging the ${secondary.toLowerCase()}` : '';
  const diff = (ex.difficulty || 'Beginner').toLowerCase();
  return `${diff.charAt(0).toUpperCase() + diff.slice(1)} ${(ex.category || 'general').toLowerCase()} exercise targeting the ${primary.toLowerCase()}${secPhrase}, performed ${eqPhrase}.`;
}

async function run() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error('Missing MONGO_URI / MONGODB_URI in backend/.env');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log(`Connected to MongoDB. Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE UPDATE'}`);

  const stats = {
    archived: 0,
    mediaCleared: 0,
    namesFixed: 0,
    categoriesFixed: 0,
    equipmentNormalized: 0,
    descriptionsCleaned: 0,
    homeFlagUpdated: 0,
  };

  // 1. Archive duplicates
  const archiveIds = DUPLICATES_TO_ARCHIVE.map(([id]) => id);
  if (!DRY_RUN) {
    const res = await Exercise.updateMany(
      { exerciseId: { $in: archiveIds }, status: { $ne: 'archived' } },
      { $set: { status: 'archived', updatedBy: 'LibraryCleanupScript' } }
    );
    stats.archived = res.modifiedCount;
  } else {
    stats.archived = await Exercise.countDocuments({ exerciseId: { $in: archiveIds }, status: { $ne: 'archived' } });
  }

  // 2. Clear blatantly wrong mismatched GIF URLs
  if (!DRY_RUN) {
    const res = await Exercise.updateMany(
      { exerciseId: { $in: WRONG_MEDIA_TO_CLEAR } },
      { $set: { gifUrl: '', videoUrl: '', mediaUrl: '', updatedBy: 'LibraryCleanupScript' } }
    );
    stats.mediaCleared = res.modifiedCount;
  } else {
    stats.mediaCleared = await Exercise.countDocuments({ exerciseId: { $in: WRONG_MEDIA_TO_CLEAR }, gifUrl: { $ne: '' } });
  }

  // 3. Per-exercise cleanups on active exercises
  const activeExercises = await Exercise.find({ status: { $ne: 'archived' } });
  const bulkOps = [];

  for (const ex of activeExercises) {
    const updates = {};

    // Fix name / typos
    if (NAME_FIXES[ex.exerciseId] && ex.name !== NAME_FIXES[ex.exerciseId]) {
      updates.name = NAME_FIXES[ex.exerciseId];
      stats.namesFixed++;
    } else if (/^All Fours Squad Stretch$/i.test(ex.name)) {
      updates.name = 'All Fours Quad Stretch';
      stats.namesFixed++;
    } else if (/\bSitted\b/.test(ex.name)) {
      updates.name = ex.name.replace(/\bSitted\b/g, 'Seated');
      stats.namesFixed++;
    }

    // Fix category
    if (CATEGORY_FIXES[ex.exerciseId] && ex.category !== CATEGORY_FIXES[ex.exerciseId]) {
      updates.category = CATEGORY_FIXES[ex.exerciseId];
      stats.categoriesFixed++;
    }

    // Normalize equipment
    const eqKey = (ex.equipmentRequired || '').trim().toLowerCase();
    if (EQUIPMENT_NORMALIZATION[eqKey] && ex.equipmentRequired !== EQUIPMENT_NORMALIZATION[eqKey]) {
      updates.equipmentRequired = EQUIPMENT_NORMALIZATION[eqKey];
      stats.equipmentNormalized++;
    }

    // Sync isHomeWorkout for Bodyweight exercises
    const effectiveEq = (updates.equipmentRequired || ex.equipmentRequired || '').toLowerCase();
    if (effectiveEq === 'bodyweight' && !ex.isHomeWorkout) {
      updates.isHomeWorkout = true;
      stats.homeFlagUpdated++;
    }

    // Fix generic placeholder descriptions ("Studio-quality demonstration for ...")
    if (!ex.description || ex.description.startsWith('Studio-quality demonstration for')) {
      const merged = { ...ex.toObject(), ...updates };
      updates.description = buildCleanDescription(merged);
      stats.descriptionsCleaned++;
    }

    if (Object.keys(updates).length > 0) {
      updates.updatedBy = 'LibraryCleanupScript';
      bulkOps.push({
        updateOne: {
          filter: { _id: ex._id },
          update: { $set: updates }
        }
      });
    }
  }

  if (!DRY_RUN && bulkOps.length > 0) {
    await Exercise.bulkWrite(bulkOps);
  }

  const remainingActive = await Exercise.countDocuments({ status: { $ne: 'archived' } });
  const totalArchived = await Exercise.countDocuments({ status: 'archived' });
  console.log('=== CLEANUP SUMMARY ===');
  console.log(stats);
  console.log(`Active exercises: ${remainingActive} | Archived: ${totalArchived}`);

  await mongoose.disconnect();
}

run().catch(err => {
  console.error('Cleanup failed:', err);
  process.exit(1);
});

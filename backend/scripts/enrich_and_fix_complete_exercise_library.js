import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });
import Exercise from '../models/Exercise.js';
import { createClient } from '@supabase/supabase-js';

async function run() {
  console.log('🚀 Starting Complete Exercise Library Overhaul & Enrichment...');
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'gymsync' });
  console.log('✅ Connected to MongoDB');

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  const supabase = (supabaseUrl && supabaseKey) ? createClient(supabaseUrl, supabaseKey) : null;

  // 1. CLEAN UP JUNK TEST & DUPLICATE ROWS IN SUPABASE
  if (supabase) {
    console.log('🧹 Cleaning up test duplicates and synthetic variations in Supabase...');
    const { data: testExercises, error: fetchErr } = await supabase
      .from('exercises')
      .select('id, name, exercise_id');

    if (!fetchErr && Array.isArray(testExercises)) {
      const junkIds = testExercises.filter(e => {
        const n = (e.name || '').toLowerCase();
        return n.includes('test exercise admin') ||
               n.includes('outdoor track run test') ||
               n.includes('manual treadmill run test') ||
               /\(variation\s+[1-9]\)/i.test(n);
      }).map(e => e.id);

      if (junkIds.length > 0) {
        console.log(`🗑️ Deleting ${junkIds.length} junk test/variation rows from Supabase...`);
        // Batch delete in chunks of 50
        for (let i = 0; i < junkIds.length; i += 50) {
          const chunk = junkIds.slice(i, i + 50);
          await supabase.from('exercises').delete().in('id', chunk);
        }
        console.log('✅ Junk exercises removed from Supabase.');
      }
    }
  }

  // 2. DEFINE AUTHORITATIVE STANDARD & SCHOOL PT EXERCISES WITH FULL 21 FIELDS
  console.log('🌟 Seeding Canonical Push-ups, Running, Walking, and School PT Exercises...');

  const coreCanonicalExercises = [
    {
      exerciseId: 'EX-STD-PUSHUP-01',
      name: 'Push-Up (Standard Floor Push-Up)',
      aliases: ['Push Up', 'Push-up', 'Standard Push-Up', 'Normal Pushup', 'Classic Push-Up', 'Regular Pushup', 'Floor Push-Up'],
      category: 'Chest',
      movementPattern: 'Horizontal Push',
      movementPatterns: ['Horizontal Push', 'Compound Upper'],
      forceType: 'Push',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Pectoralis Major (Chest)',
      targetMuscles: ['Chest', 'Pectoralis Major'],
      secondaryMuscles: ['Triceps Brachii', 'Anterior Deltoids', 'Core / Rectus Abdominis', 'Serratus Anterior'],
      jointsInvolved: ['Shoulder Joint (Glenohumeral)', 'Elbow Joint', 'Wrist Joint', 'Scapulothoracic'],
      setup: 'Floor par high plank position mein aayein. Haath shoulders se thora wide rakhein, fingers spread hon. Feet hip-width apart hon. Core tight aur body head se heels tak ek straight line mein ho.',
      executionSteps: [
        'Core aur glutes brace karein, shoulders ko niche aur peeche pull karein.',
        'Elbows ko 45-degree angle par bend karte hue body ko floor ki taraf lower karein.',
        'Chest ko floor se 1-2 inch upar tak le jayein (elbows taqreeban 90 degrees tak bend hon).',
        'Palms se floor ko strongly push karte hue wapas starting plank position mein aayein.',
        'Har rep mein body ko straight line mein maintain rakhein, hips sag ya pike na hone dein.'
      ],
      breathing: 'Body ko niche late waqt saans andar lein (Inhale on lowering), floor push karke upar aate waqt saans bahar phenkein (Exhale on pressing up).',
      breathingPattern: 'Inhale on eccentric descent, exhale forcefully on concentric press.',
      coachingCues: [
        'Elbows 45-degree angle par hon (arrow shape banayein, T-shape nahi)',
        'Hips sag ya pike na karein, plank rigid rakhein',
        'Neck neutral rakhein, floor ki taraf dekhein',
        'Full range of motion: chest floor ke qareeb aaye'
      ],
      formCues: [
        'Arrow shape elbow angle (45 degrees)',
        'Rigid core plank from crown to heels',
        'Full chest lockout at the top'
      ],
      commonMistakes: [
        'Elbows ko bahar 90 degrees par flaring karna jis se shoulders par excess stress padta hai',
        'Lower back ko collapse / sag hone dena',
        'Neck ko aage jhatka dena rep poora karne ke liye',
        'Half reps kerna aur poora niche na jana'
      ],
      precautions: [
        'Agar wrist pain ho to push-up bars ya flat dumbbells use karein taake wrists neutral rahein.',
        'Shoulder impingement ho to elbows body ke qareeb rakhein ya incline variation karein.'
      ],
      safetyNotes: [
        'Keep wrists stacked directly under elbows or use pushup handles if experiencing wrist discomfort.',
        'Do not let hips dip below torso level to protect lower back.'
      ],
      regressions: ['Knee Push-Ups', 'Incline Push-Ups (Wall / Bench)', 'Elevated Box Push-Ups'],
      easierVariation: ['Knee Push-Ups', 'Incline Push-Ups (Wall / Bench)', 'Elevated Box Push-Ups'],
      progressions: ['Decline Push-Ups', 'Diamond Push-Ups', 'Weighted Push-Up', 'Archer Push-Up'],
      harderVariation: ['Decline Push-Ups', 'Diamond Push-Ups', 'Weighted Push-Up', 'Archer Push-Up'],
      alternatives: ['Dumbbell Bench Press', 'Chest Press Machine', 'Floor Dumbbell Press'],
      alternativeExercise: ['Dumbbell Bench Press', 'Chest Press Machine', 'Floor Dumbbell Press'],
      defaultSets: 3,
      defaultReps: 12,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Upper Body Strength', 'Chest Muscle Growth', 'Core Stability', 'Zero Equipment Required'],
      calorieEstimation: {
        metValue: 4.8,
        intensity: 'moderate',
        estimatedKcalPerMinute: 6.5
      },
      instructions: 'Hands shoulder-width apart floor par rakhein, core tight karein aur body ko control ke sath niche le jayein jab tak chest floor ke qareeb na ho, phir wapas push karein.',
      description: 'The definitive standard bodyweight push-up. The ultimate foundational chest, shoulder, and core exercise that can be performed anywhere without equipment.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0043-qXTaZnJ.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0043-qXTaZnJ.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0043-qXTaZnJ.gif',
      isAiTrackable: true,
      aiDetection: {
        enabled: true,
        detectorId: 'pushup_v1',
        detectorVersion: '1.0'
      }
    },

    {
      exerciseId: 'EX-STD-KNEE-PUSHUP-01',
      name: 'Knee Push-Ups (Beginner Push-Up)',
      aliases: ['Kneeling Push-Up', 'Bent Knee Push-Up', 'Beginner Pushup', 'Modified Push-Up'],
      category: 'Chest',
      movementPattern: 'Horizontal Push',
      movementPatterns: ['Horizontal Push', 'Compound Upper'],
      forceType: 'Push',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Pectoralis Major (Chest)',
      targetMuscles: ['Chest', 'Pectoralis Major'],
      secondaryMuscles: ['Triceps Brachii', 'Anterior Deltoids', 'Core'],
      jointsInvolved: ['Shoulder Joint', 'Elbow Joint', 'Wrist Joint'],
      setup: 'Floor par mat par knees ke bal aayein, hands shoulders se thora wide rakhein. Knees se head tak body ko seedha incline banayein.',
      executionSteps: [
        'Knees par support lete hue core ko tight karein.',
        'Elbows ko 45-degree angle par bend karte hue chest ko floor ki taraf lower karein.',
        'Floor ko strongly push karte hue wapas start position par aayein.'
      ],
      breathing: 'Niche jate waqt inhale, upar push karte waqt exhale.',
      breathingPattern: 'Inhale down, exhale up.',
      coachingCues: ['Keep hips straight, do not leave hips behind in the air', 'Control the descent'],
      formCues: ['Hips move with chest', 'Tuck elbows at 45 degrees'],
      commonMistakes: ['Bending at hips instead of elbows', 'Looking up and straining neck'],
      precautions: ['Use an exercise mat under knees for cushioning.'],
      safetyNotes: ['Knee padding recommended for comfort.'],
      regressions: ['Wall Push-Ups', 'Incline Push-Ups on Table'],
      easierVariation: ['Wall Push-Ups', 'Incline Push-Ups on Table'],
      progressions: ['Standard Push-Up', 'Decline Push-Up'],
      harderVariation: ['Standard Push-Up', 'Decline Push-Up'],
      alternatives: ['Incline Dumbbell Press', 'Seated Machine Chest Press'],
      alternativeExercise: ['Incline Dumbbell Press', 'Seated Machine Chest Press'],
      defaultSets: 3,
      defaultReps: 12,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Beginner Chest Strength', 'Shoulder Endurance', 'Low Wrist Strain'],
      calorieEstimation: { metValue: 3.8, intensity: 'moderate', estimatedKcalPerMinute: 4.8 },
      instructions: 'Knees ground par rakhein aur upper body ko standard push-up ki tarah lower aur push karein.',
      description: 'Modified beginner push-up performed on knees, perfect for developing strength to transition to full push-ups.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0043-qXTaZnJ.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0043-qXTaZnJ.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0043-qXTaZnJ.gif',
      isAiTrackable: true,
      aiDetection: { enabled: true, detectorId: 'pushup_v1', detectorVersion: '1.0' }
    },

    {
      exerciseId: 'EX-STD-WALK-01',
      name: 'Walking (Outdoor & Treadmill Daily Walk)',
      aliases: ['Walk', 'Walking', 'Brisk Walking', 'Daily Walk', 'Outdoor Walk', 'Treadmill Walking', 'Power Walk'],
      category: 'Cardio',
      movementPattern: 'Locomotion / Gait',
      movementPatterns: ['Locomotion / Gait', 'Cardiovascular Endurance'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Quadriceps & Calves',
      targetMuscles: ['Cardio', 'Quadriceps', 'Calves'],
      secondaryMuscles: ['Glutes', 'Hamstrings', 'Cardiovascular System', 'Core / Postural Muscles'],
      jointsInvolved: ['Ankles', 'Knees', 'Hips'],
      setup: 'Seedhe khade hon, chest open aur shoulders relaxed rakhein. Core ko lightly engage karein aur arms ko sides par naturally swing karne ke liye free rakhein.',
      executionSteps: [
        'Heel-to-toe roll ke sath aage kadam badhayein: pehle heel ground ko touch kare phir toe se push karein.',
        'Arms ko 90 degree par bend karke rhythm ke sath aage-peeche swing karein.',
        'Consistent aur brisk pace maintain karein (taqreeban 4-6 km/h).',
        'Posture seedha rakhein aur nazar samne 10-15 feet aage rakhein.'
      ],
      breathing: 'Rhythmic natural deep breathing: 3-4 kadam par saans andar lein aur 3-4 kadam par saans bahar chhorrein.',
      breathingPattern: 'Inhale for 3-4 steps, exhale for 3-4 steps in a relaxed cadence.',
      coachingCues: [
        'Heel strikes first, roll through to toes',
        'Chest lifted, eyes looking forward',
        'Active reciprocal arm swing'
      ],
      formCues: ['Heel to toe smooth roll', 'Upright posture', 'Natural arm rhythm'],
      commonMistakes: [
        'Zameen par pair ghasit kar chalna (shuffling feet)',
        'Aage jhuk kar chalna (forward slouching)',
        'Too slow pace that does not elevate heart rate'
      ],
      precautions: [
        'Comfortable supportive running or walking shoes pehnein taake joints par impact kam ho.',
        'Knee pain wale soft surface (grass / track) par chalein.'
      ],
      safetyNotes: ['Wear supportive cushioned walking footwear.', 'Stay hydrated during long walks.'],
      regressions: ['Slow Stroll', 'Flat Surface Walking'],
      easierVariation: ['Slow Stroll', 'Flat Surface Walking'],
      progressions: ['Incline Treadmill Walk', 'Power Walking with Hand Weights', 'Rucking / Weighted Vest Walk'],
      harderVariation: ['Incline Treadmill Walk', 'Power Walking with Hand Weights', 'Rucking / Weighted Vest Walk'],
      alternatives: ['Elliptical Trainer', 'Stationary Cycling', 'Low-Impact Step March'],
      alternativeExercise: ['Elliptical Trainer', 'Stationary Cycling', 'Low-Impact Step March'],
      defaultSets: 1,
      defaultReps: 1,
      defaultDuration: 1800,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Cardiovascular Health', 'Fat Burning & Weight Management', 'Joint Mobility', 'Low Impact Active Recovery'],
      calorieEstimation: { metValue: 3.5, intensity: 'moderate', estimatedKcalPerMinute: 4.5 },
      instructions: 'Seedhe khade hokar heel-to-toe pattern ke sath brisk walking karein, arms ko rhythm mein swing karein.',
      description: 'The fundamental human locomotion exercise. Excellent for daily cardio, metabolic health, active recovery, and fat burning without putting high stress on knees.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1277-c0e8633c.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1277-c0e8633c.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1277-c0e8633c.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-STD-RUN-01',
      name: 'Running (Outdoor Jogging & Treadmill Run)',
      aliases: ['Run', 'Running', 'Jogging', 'Outdoor Running', 'Treadmill Running', 'Road Run'],
      category: 'Cardio',
      movementPattern: 'Locomotion / Running Gait',
      movementPatterns: ['Locomotion / Running Gait', 'Aerobic & Anaerobic Capacity'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Intermediate',
      primaryMuscle: 'Quadriceps & Calves',
      targetMuscles: ['Cardio', 'Quadriceps', 'Calves', 'Hamstrings'],
      secondaryMuscles: ['Glutes', 'Core', 'Cardiovascular System', 'Hip Flexors'],
      jointsInvolved: ['Ankles', 'Knees', 'Hips'],
      setup: 'Running shoes pehnein. Khade hokar posture seedha rakhein, halka sa ankles se forward lean karein.',
      executionSteps: [
        'Moderate cadence (160-180 steps per min) ke sath jogging start karein.',
        'Midfoot par land karein, heavy heel-strike se bachein.',
        'Arms ko relaxed 90 degree par rakhein aur torso ke parallel swing karein.',
        'Controlled pacing maintain karein jismein saans ka rhythm consistent rahe.'
      ],
      breathing: 'Rhythmic diaphragmatic breathing: 2 kadam par inhale, 2 kadam par exhale (2:2 rhythm).',
      breathingPattern: '2:2 stride-to-breath cadence for aerobic efficiency.',
      coachingCues: [
        'Midfoot landing directly beneath center of gravity',
        'Quick light foot turnover (cadence 160-180)',
        'Shoulders loose and hands unclenched'
      ],
      formCues: ['Light springy steps', 'Relaxed jaw and shoulders', 'Compact arm drive'],
      commonMistakes: [
        'Overstriding: pair ko body se bohat aage land karna jis se knees aur shins par shock padta hai',
        'Hard heel striking on asphalt',
        'Upper body tense rakhna aur fists tight band karna'
      ],
      precautions: [
        'Shin splints se bachne ke liye gradually mileage badhayein (10% rule).',
        'Proper arch support shoes use karein.'
      ],
      safetyNotes: ['Warm up dynamically before running.', 'Gradually build weekly distance.'],
      regressions: ['Brisk Walking', 'Walk-Run Intervals (Couch to 5K)'],
      easierVariation: ['Brisk Walking', 'Walk-Run Intervals (Couch to 5K)'],
      progressions: ['Sprint Intervals (HIIT)', 'Incline Hill Sprints', 'Tempo Run'],
      harderVariation: ['Sprint Intervals (HIIT)', 'Incline Hill Sprints', 'Tempo Run'],
      alternatives: ['Rowing Machine', 'Jump Rope', 'Stationary Cycling'],
      alternativeExercise: ['Rowing Machine', 'Jump Rope', 'Stationary Cycling'],
      defaultSets: 1,
      defaultReps: 1,
      defaultDuration: 1200,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Peak Cardiovascular Fitness', 'High Calorie Burn', 'Endurance & Stamina', 'Mental Health & Endorphins'],
      calorieEstimation: { metValue: 8.5, intensity: 'high', estimatedKcalPerMinute: 11.5 },
      instructions: 'Midfoot landing aur relaxed shoulders ke sath consistent cadence par running karein.',
      description: 'The classic high-efficiency cardiovascular running exercise. Enhances VO2 max, builds lower body tendon resilience, and burns high calories.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0684-TUZLh71.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0684-TUZLh71.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0684-TUZLh71.gif',
      isAiTrackable: true,
      aiDetection: { enabled: true, detectorId: 'running_v1', detectorVersion: '1.0' }
    },

    {
      exerciseId: 'EX-PT-ARM-CIRCLES-01',
      name: 'Arm Circles (School PT Hand Exercise)',
      aliases: ['Arm Circles', 'Arm Rotations', 'Shoulder Circles', 'School PT Hand Exercise', 'Arm Windmills', 'Hand Rotations'],
      category: 'Shoulders',
      movementPattern: 'Circumduction',
      movementPatterns: ['Circumduction', 'Upper Body Mobility'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Deltoids (Shoulders)',
      targetMuscles: ['Shoulders', 'Deltoids'],
      secondaryMuscles: ['Upper Trapezius', 'Rotator Cuff', 'Forearms', 'Upper Back'],
      jointsInvolved: ['Shoulder Joint (Glenohumeral)', 'Scapula', 'Elbow'],
      setup: 'Seedhe khade hon, pair shoulder-width apart hon. Arms ko shoulder level par dono taraf seedha stretch karein taake body T-shape banaye.',
      executionSteps: [
        'Arms ko bilkul seedha rakhte hue chote controlled circles aage ki taraf (clockwise) banayein.',
        '15-20 circles aage banane ke baad direction change karein aur 15-20 circles peeche (counter-clockwise) banayein.',
        'Slow aur controlled movement maintain karein, core tight rakhein.'
      ],
      breathing: 'Continuous calm natural breathing throughout rotations.',
      breathingPattern: 'Smooth natural breathing.',
      coachingCues: ['Keep elbows locked straight', 'Do not shrug shoulders up to ears', 'Make smooth circular sweeps'],
      formCues: ['Elbows fully extended', 'Shoulder level height', 'Consistent circle diameter'],
      commonMistakes: ['Bending elbows', 'Shrugging shoulders and tensing neck', 'Moving torso instead of arms'],
      precautions: ['If shoulder impingement exists, keep circle diameter small.'],
      safetyNotes: ['Avoid sudden jerky movements. Keep pace smooth.'],
      regressions: ['Smaller Arm Circles', 'Single Arm Circles'],
      easierVariation: ['Smaller Arm Circles', 'Single Arm Circles'],
      progressions: ['Arm Circles with Light Dumbbells', 'Faster Cadence Arm Circles'],
      harderVariation: ['Arm Circles with Light Dumbbells', 'Faster Cadence Arm Circles'],
      alternatives: ['Shoulder Dislocates with Band', 'Lateral Dumbbell Raises'],
      alternativeExercise: ['Shoulder Dislocates with Band', 'Lateral Dumbbell Raises'],
      defaultSets: 3,
      defaultReps: 20,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Shoulder Joint Lubrication', 'Deltoid Warmup', 'Improves Posture', 'School PT Classic'],
      calorieEstimation: { metValue: 3.0, intensity: 'low', estimatedKcalPerMinute: 3.5 },
      instructions: 'Dono haath seedhe shoulder level par phailayein aur pehle aage phir peeche circular motion mein ghumaayein.',
      description: 'The quintessential school physical training (PT) arm mobility exercise. Warms up the entire shoulder girdle, rotator cuffs, and upper body.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3635-ecl28tP.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3635-ecl28tP.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3635-ecl28tP.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-JUMPING-JACKS-01',
      name: 'Jumping Jacks (School PT Star Jumps)',
      aliases: ['Jumping Jacks', 'Star Jumps', 'School PT Jumping', 'Daily Cardio Warmup', 'Jacks'],
      category: 'Cardio',
      movementPattern: 'Full Body Dynamic Plyometric',
      movementPatterns: ['Full Body Dynamic Plyometric', 'Cardiovascular Warmup'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Calves & Full Body',
      targetMuscles: ['Cardio', 'Calves', 'Full Body'],
      secondaryMuscles: ['Quadriceps', 'Glutes', 'Deltoids', 'Core'],
      jointsInvolved: ['Ankles', 'Knees', 'Hips', 'Shoulders'],
      setup: 'Seedhe khade hon, pair sath hon aur arms sides par hon.',
      executionSteps: [
        'Halke se jump karein aur pair shoulder-width se bahar phailayein jabke dono arms ko overhead taali bajane ke andaz mein upar le jayein.',
        'Foran doosra jump karke pair wapas sath layein aur arms ko sides par wapas layein.',
        'Continuous springy rhythm maintain karein.'
      ],
      breathing: 'Jump out par inhale, jump back par exhale.',
      breathingPattern: 'Consistent rhythmic breath linked to jumping cycle.',
      coachingCues: ['Stay light on the balls of your feet', 'Soft knees on landing', 'Full arm extension overhead'],
      formCues: ['Springy ankles', 'Synchronized hands and feet'],
      commonMistakes: ['Landing heavily on flat feet or heels', 'Slouching forward'],
      precautions: ['If ankle or knee pain occurs, do low-impact step jacks without jumping.'],
      safetyNotes: ['Perform on a non-slip surface or exercise mat.'],
      regressions: ['Low-Impact Step Jacks', 'Half Jacks'],
      easierVariation: ['Low-Impact Step Jacks', 'Half Jacks'],
      progressions: ['Cross Jacks', 'Squat Jacks', 'Burpees'],
      harderVariation: ['Cross Jacks', 'Squat Jacks', 'Burpees'],
      alternatives: ['Jump Rope', 'High Knees', 'Mountain Climbers'],
      alternativeExercise: ['Jump Rope', 'High Knees', 'Mountain Climbers'],
      defaultSets: 3,
      defaultReps: 25,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Full Body Warmup', 'Heart Rate Elevation', 'Coordination & Agility', 'School PT Classic'],
      calorieEstimation: { metValue: 8.0, intensity: 'high', estimatedKcalPerMinute: 9.5 },
      instructions: 'Jump karte hue pair bahar aur haath sar ke upar layein, phir wapas start position par aayein.',
      description: 'The classic school PT and military calisthenics star jump that warms up the cardiovascular system and full body coordination.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/2612-e1e76I2.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/2612-e1e76I2.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/2612-e1e76I2.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-NECK-ROLLS-01',
      name: 'Neck Rotations & Rolls (PT Neck Mobility)',
      aliases: ['Neck Rolls', 'Neck Circles', 'Gentle Neck Rotations', 'School PT Neck Exercise', 'Neck Stretch'],
      category: 'Other',
      movementPattern: 'Cervical Spine Mobility',
      movementPatterns: ['Cervical Spine Mobility', 'Mobility & Stretching'],
      forceType: 'Static',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Neck Flexors & Extensors',
      targetMuscles: ['Neck', 'Trapezius'],
      secondaryMuscles: ['Upper Trapezius', 'Levator Scapulae', 'Sternocleidomastoid'],
      jointsInvolved: ['Cervical Spine (Atlanto-axial & Atlanto-occipital)'],
      setup: 'Seedhe khade ya baithein, shoulders ko relaxed niche chhorrein.',
      executionSteps: [
        'Aahista se chin ko chest ki taraf jhukayein.',
        'Aahista se sar ko right shoulder ki taraf roll karein, phir peeche aur left shoulder ki taraf circular roll karein.',
        'Gentle aur slow speed rakhein, koi sharp movement na karein.'
      ],
      breathing: 'Slow deep breathing.',
      breathingPattern: 'Gentle inhale and exhale.',
      coachingCues: ['Move slowly', 'Do not force range of motion', 'Keep shoulders still'],
      formCues: ['Smooth circular roll', 'Relaxed jaw'],
      commonMistakes: ['Moving too fast or jerking the neck', 'Shrugging shoulders'],
      precautions: ['Do not hyperextend neck backwards if experiencing cervical dizziness.'],
      safetyNotes: ['Perform slowly with no sudden snaps.'],
      regressions: ['Gentle Side to Side Neck Turns', 'Chin Tucks'],
      easierVariation: ['Gentle Side to Side Neck Turns', 'Chin Tucks'],
      progressions: ['Neck Isometric Holds', 'Resistance Band Neck Flexion'],
      harderVariation: ['Neck Isometric Holds', 'Resistance Band Neck Flexion'],
      alternatives: ['Upper Trapezius Stretch', 'Levator Scapulae Stretch'],
      alternativeExercise: ['Upper Trapezius Stretch', 'Levator Scapulae Stretch'],
      defaultSets: 2,
      defaultReps: 10,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Relieves Desk Neck Stiffness', 'Cervical Spine Health', 'Reduces Tension Headaches'],
      calorieEstimation: { metValue: 2.0, intensity: 'low', estimatedKcalPerMinute: 2.2 },
      instructions: 'Sar ko aahista aahista circular motion mein dono directions mein roll karein.',
      description: 'Gentle cervical spine mobility exercise performed in school PT to release tension in neck and upper traps.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3544-5VXmnV5.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3544-5VXmnV5.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3544-5VXmnV5.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-SHOULDER-ROLLS-01',
      name: 'Shoulder Rolls & Shrugs (PT Warmup)',
      aliases: ['Shoulder Rolls', 'Shoulder Circles', 'Scapular Rolls', 'PT Shoulder Mobility', 'Shoulder Shrugs Warmup'],
      category: 'Shoulders',
      movementPattern: 'Scapular Elevation & Retraction',
      movementPatterns: ['Scapular Elevation & Retraction', 'Upper Body Mobility'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Trapezius (Upper & Mid)',
      targetMuscles: ['Shoulders', 'Trapezius'],
      secondaryMuscles: ['Rhomboids', 'Levator Scapulae', 'Rotator Cuff'],
      jointsInvolved: ['Scapulothoracic Joint', 'Sternoclavicular Joint', 'Acromioclavicular Joint'],
      setup: 'Stand tall with feet hip-width apart and arms relaxed at your sides.',
      executionSteps: [
        'Roll shoulders up toward your ears, pull them backward squeezing shoulder blades, then lower down smoothly.',
        'Complete 10-15 backward rolls, then reverse and roll 10-15 forward.'
      ],
      breathing: 'Inhale on shrugging up, exhale on rolling down.',
      breathingPattern: 'Inhale up, exhale down.',
      coachingCues: ['Full circular scapular glide', 'Keep neck long and relaxed'],
      formCues: ['Exaggerated big circles', 'Fluid motion'],
      commonMistakes: ['Jerky motion', 'Moving head forward instead of moving shoulders'],
      precautions: ['None, universally safe.'],
      safetyNotes: ['Safe for all ages and fitness levels.'],
      regressions: ['Seated Shoulder Rolls'],
      easierVariation: ['Seated Shoulder Rolls'],
      progressions: ['Dumbbell Shrugs', 'Band Pull-Aparts'],
      harderVariation: ['Dumbbell Shrugs', 'Band Pull-Aparts'],
      alternatives: ['Scapular Push-ups', 'Face Pulls'],
      alternativeExercise: ['Scapular Push-ups', 'Face Pulls'],
      defaultSets: 3,
      defaultReps: 15,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Releases Upper Back Tension', 'Improves Posture', 'Prepares Shoulders for Lifting'],
      calorieEstimation: { metValue: 2.5, intensity: 'low', estimatedKcalPerMinute: 2.8 },
      instructions: 'Shoulders ko upar kano ki taraf uthayein, peeche squeeze karein aur niche roll karein.',
      description: 'Foundational shoulder and scapular mobility drill to alleviate upper back tightness and improve overhead movement.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1716-RoV1Rfa.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1716-RoV1Rfa.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1716-RoV1Rfa.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-TORSO-TWISTS-01',
      name: 'Torso Twists (School PT Standing Waist Twist)',
      aliases: ['Torso Twists', 'Standing Trunk Rotations', 'Waist Twists', 'School PT Kamar Exercise', 'Standing Spinal Twist'],
      category: 'Core',
      movementPattern: 'Transverse Plane Rotation',
      movementPatterns: ['Transverse Plane Rotation', 'Thoracic Spine Mobility'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Obliques (Internal & External)',
      targetMuscles: ['Core', 'Obliques'],
      secondaryMuscles: ['Transverse Abdominis', 'Thoracic Spine', 'Erector Spinae'],
      jointsInvolved: ['Thoracic Spine', 'Lumbar Spine', 'Hip Joints'],
      setup: 'Khade hokar feet shoulder-width apart rakhein, knees slightly soft rakhein. Arms ko chest level par bend karein.',
      executionSteps: [
        'Upper body (torso) ko aahista aahista right side twist karein, phir smoothly left side rotate karein.',
        'Hips ko relatively square rakhein taake movement thoracic spine aur obliques se generate ho.',
        'Smooth rhythmic swinging motion banayein.'
      ],
      breathing: 'Inhale center, exhale on each side twist.',
      breathingPattern: 'Exhale as you rotate, inhale as you cross center.',
      coachingCues: ['Let back heel lift slightly to relieve knee pressure', 'Rotate through mid-back'],
      formCues: ['Core engaged', 'Controlled rotational arc'],
      commonMistakes: ['Twisting too fast or aggressively', 'Twisting knees excessively'],
      precautions: ['If history of lumbar disc herniation, keep rotational range moderate.'],
      safetyNotes: ['Avoid forceful snapping at end range of motion.'],
      regressions: ['Seated Torso Twists on Chair'],
      easierVariation: ['Seated Torso Twists on Chair'],
      progressions: ['Standing Cable Woodchopper', 'Medicine Ball Rotational Toss'],
      harderVariation: ['Standing Cable Woodchopper', 'Medicine Ball Rotational Toss'],
      alternatives: ['Russian Twists', 'Bicycle Crunches'],
      alternativeExercise: ['Russian Twists', 'Bicycle Crunches'],
      defaultSets: 3,
      defaultReps: 20,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Thoracic Spine Mobility', 'Oblique Toning', 'Relieves Lower Back Tightness', 'School PT Classic'],
      calorieEstimation: { metValue: 3.5, intensity: 'low', estimatedKcalPerMinute: 4.0 },
      instructions: 'Seedhe khade hokar arms bend karein aur torso ko bari bari right aur left rotate karein.',
      description: 'The classic school PT waist rotation exercise that unglues the mid-back and warms up rotational core muscles.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0211-d9Xaxq6.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0211-d9Xaxq6.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0211-d9Xaxq6.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-HIGH-KNEES-01',
      name: 'High Knees (School PT In-Place Run)',
      aliases: ['High Knees', 'High Knee Runs', 'In-Place High Knee Jogging', 'PT Running Warmup'],
      category: 'Cardio',
      movementPattern: 'Hip Flexion / Plyometric',
      movementPatterns: ['Hip Flexion / Plyometric', 'Cardiovascular Warmup'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Hip Flexors & Quadriceps',
      targetMuscles: ['Cardio', 'Hip Flexors', 'Quadriceps'],
      secondaryMuscles: ['Calves', 'Core', 'Hamstrings', 'Cardiovascular System'],
      jointsInvolved: ['Hips', 'Knees', 'Ankles'],
      setup: 'Seedhe khade hon, feet hip-width apart hon.',
      executionSteps: [
        'Ek knee ko waist level tak tezi se upar uthayein jabke opposite arm aage swing kare.',
        'Quickly switch karein aur doosra knee waist level tak uthayein.',
        'In-place running ke andaz mein continuous rapid pace maintain karein.'
      ],
      breathing: 'Fast rhythmic diaphragmatic breathing.',
      breathingPattern: 'Rapid rhythmic breathing matching foot strike.',
      coachingCues: ['Drive knees up to hip height', 'Land softly on balls of feet', 'Keep torso tall, do not lean back'],
      formCues: ['Hip-height knee drive', 'Active arm pump', 'Light springy feet'],
      commonMistakes: ['Leaning backward excessively', 'Not lifting knees high enough'],
      precautions: ['If knee joint issues, march in place instead of running.'],
      safetyNotes: ['Keep landings soft to cushion knee joints.'],
      regressions: ['High Knee Marching (No Jump)'],
      easierVariation: ['High Knee Marching (No Jump)'],
      progressions: ['High Knees with Resistance Band', 'Sprinting High Knees'],
      harderVariation: ['High Knees with Resistance Band', 'Sprinting High Knees'],
      alternatives: ['Mountain Climbers', 'Jump Rope', 'Butt Kicks'],
      alternativeExercise: ['Mountain Climbers', 'Jump Rope', 'Butt Kicks'],
      defaultSets: 3,
      defaultReps: 30,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Explosive Hip Flexor Power', 'Quick Calorie Burn', 'Athletic Agility', 'School PT Classic'],
      calorieEstimation: { metValue: 9.0, intensity: 'high', estimatedKcalPerMinute: 11.0 },
      instructions: 'Ek jagah khade hokar knees ko waist height tak baari baari tezi se uthayein aur jogging karein.',
      description: 'Energetic school PT drill that elevates heart rate rapidly and strengthens hip flexors and lower body power.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1276-f8a183d2.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1276-f8a183d2.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1276-f8a183d2.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-BUTT-KICKS-01',
      name: 'Butt Kicks (School PT Warmup)',
      aliases: ['Butt Kicks', 'Heel to Glute Runs', 'Jogging Butt Kicks', 'PT Jogging Warmup'],
      category: 'Cardio',
      movementPattern: 'Knee Flexion / Plyometric',
      movementPatterns: ['Knee Flexion / Plyometric', 'Cardiovascular Warmup'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Hamstrings & Quadriceps Stretch',
      targetMuscles: ['Cardio', 'Hamstrings'],
      secondaryMuscles: ['Quadriceps', 'Calves', 'Glutes'],
      jointsInvolved: ['Knees', 'Ankles', 'Hips'],
      setup: 'Stand tall with feet hip-width apart and arms bent at 90 degrees.',
      executionSteps: [
        'Jog in place while kicking your heels up toward your glutes with each step.',
        'Keep thighs pointing generally downward so the movement isolates the hamstrings and stretches quads.'
      ],
      breathing: 'Steady rhythmic breathing.',
      breathingPattern: 'Continuous rhythmic breathing.',
      coachingCues: ['Heels touch or come close to glutes', 'Keep knees pointing down', 'Stay on balls of feet'],
      formCues: ['Quick heel snap', 'Upright posture'],
      commonMistakes: ['Lifting knees forward instead of kicking backward', 'Leaning too far forward'],
      precautions: ['None, suitable for all fitness levels.'],
      safetyNotes: ['Soft landings on forefoot.'],
      regressions: ['Walking Butt Kicks (No Jump)'],
      easierVariation: ['Walking Butt Kicks (No Jump)'],
      progressions: ['Moving Butt Kicks Across Turf', 'High Speed Butt Kicks'],
      harderVariation: ['Moving Butt Kicks Across Turf', 'High Speed Butt Kicks'],
      alternatives: ['High Knees', 'Jumping Jacks', 'Jump Rope'],
      alternativeExercise: ['High Knees', 'Jumping Jacks', 'Jump Rope'],
      defaultSets: 3,
      defaultReps: 30,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Hamstring Activation', 'Quad Flexibility', 'School PT Classic', 'Cardio Warmup'],
      calorieEstimation: { metValue: 8.0, intensity: 'high', estimatedKcalPerMinute: 9.0 },
      instructions: 'Ek jagah jog karte hue heels ko peeche glutes ki taraf kick karein.',
      description: 'Classic school athletics drill that stretches the front thighs while engaging hamstrings in an upbeat cardio rhythm.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0684-TUZLh71.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0684-TUZLh71.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0684-TUZLh71.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-TOE-TOUCH-01',
      name: 'Standing Toe Touches (PT Forward Bend)',
      aliases: ['Toe Touches', 'Standing Forward Bend', 'Toe Touch Stretch', 'School PT Pair Chuna', 'Hamstring Stretch'],
      category: 'Legs',
      movementPattern: 'Hip Hinge / Posterior Chain Stretch',
      movementPatterns: ['Hip Hinge / Posterior Chain Stretch', 'Flexibility'],
      forceType: 'Static',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Hamstrings & Lower Back',
      targetMuscles: ['Legs', 'Hamstrings'],
      secondaryMuscles: ['Erector Spinae', 'Glutes', 'Calves'],
      jointsInvolved: ['Hips', 'Lumbar Spine', 'Knees'],
      setup: 'Stand tall with feet together or hip-width apart, knees soft (not locked stiff).',
      executionSteps: [
        'Hinge at the hips, slowly reach your hands down toward your shins, ankles, or toes.',
        'Hold the stretch gently without bouncing for 15-30 seconds, then slowly roll back up vertebra by vertebra.'
      ],
      breathing: 'Inhale standing tall, exhale slowly as you fold forward.',
      breathingPattern: 'Exhale into the stretch, inhale as you rise.',
      coachingCues: ['Do not lock knees completely straight', 'Let your neck and head hang relaxed'],
      formCues: ['Hinge from hips', 'Relaxed neck and shoulders'],
      commonMistakes: ['Aggressive bouncing which can strain hamstrings', 'Rounding lower back without hip hinge'],
      precautions: ['If you have lower back disc issues, bend knees more generously.'],
      safetyNotes: ['Do not bounce; hold stretch smoothly.'],
      regressions: ['Seated Toe Touches', 'Touching Knees or Shins Only'],
      easierVariation: ['Seated Toe Touches', 'Touching Knees or Shins Only'],
      progressions: ['Palms Flat on Floor', 'Jefferson Curl'],
      harderVariation: ['Palms Flat on Floor', 'Jefferson Curl'],
      alternatives: ['Single Leg Hamstring Stretch', 'Romanian Deadlift Stretch'],
      alternativeExercise: ['Single Leg Hamstring Stretch', 'Romanian Deadlift Stretch'],
      defaultSets: 3,
      defaultReps: 1,
      defaultDuration: 30,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Hamstring Flexibility', 'Lower Back Decompression', 'School PT Daily Staple'],
      calorieEstimation: { metValue: 2.5, intensity: 'low', estimatedKcalPerMinute: 2.8 },
      instructions: 'Seedhe khade hokar aahista aahista aage jhukein aur haathon se paon ki unglion ko chhu kar hold karein.',
      description: 'The timeless school PT stretch that lengthens the entire posterior chain from calves to lower back.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0085-wQ2c4XD.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0085-wQ2c4XD.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0085-wQ2c4XD.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-SIDE-BENDS-01',
      name: 'Standing Side Bends (School PT Stretch)',
      aliases: ['Side Bends', 'Standing Lateral Flexion', 'School PT Side Stretch', 'Oblique Lateral Bend'],
      category: 'Core',
      movementPattern: 'Lateral Trunk Flexion',
      movementPatterns: ['Lateral Trunk Flexion', 'Mobility & Stretching'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Obliques & Quadratus Lumborum',
      targetMuscles: ['Core', 'Obliques'],
      secondaryMuscles: ['Intercostals', 'Latissimus Dorsi', 'Spinal Stabilizers'],
      jointsInvolved: ['Thoracic Spine', 'Lumbar Spine'],
      setup: 'Stand tall with feet shoulder-width apart, one hand on your hip and the other extended overhead.',
      executionSteps: [
        'Slowly bend your torso laterally toward the hip-hand side, reaching your overhead hand across.',
        'Feel the deep stretch along the ribs and waist, hold 2 seconds, then return to center and switch sides.'
      ],
      breathing: 'Inhale at center, exhale into the side stretch.',
      breathingPattern: 'Exhale bending sideways, inhale coming upright.',
      coachingCues: ['Do not rotate or lean forward', 'Keep hips square and stable'],
      formCues: ['Pure side-to-side plane', 'Long reaching arm overhead'],
      commonMistakes: ['Twisting forward instead of pure side bend', 'Holding breath'],
      precautions: ['Avoid sudden jerking sideways.'],
      safetyNotes: ['Stay in comfortable pain-free range.'],
      regressions: ['Gentle Arm at Side Slide'],
      easierVariation: ['Gentle Arm at Side Slide'],
      progressions: ['Dumbbell Side Bends', 'Cable Side Bends'],
      harderVariation: ['Dumbbell Side Bends', 'Cable Side Bends'],
      alternatives: ['Side Plank', 'Bicycle Crunches'],
      alternativeExercise: ['Side Plank', 'Bicycle Crunches'],
      defaultSets: 3,
      defaultReps: 12,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Waist Toning', 'Spinal Lateral Flexibility', 'Relieves Side Torso Stiffness'],
      calorieEstimation: { metValue: 3.0, intensity: 'low', estimatedKcalPerMinute: 3.2 },
      instructions: 'Ek haath kamar par aur doosra sar ke upar stretch karke baari baari dono sides par jhukein.',
      description: 'School PT staple that opens up the ribcage, stretches the obliques, and improves spinal lateral mobility.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0211-d9Xaxq6.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0211-d9Xaxq6.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0211-d9Xaxq6.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-HIP-CIRCLES-01',
      name: 'Hip Circles (PT Pelvic Rotation)',
      aliases: ['Hip Circles', 'Pelvic Rotations', 'Hula Hoop Rotations', 'PT Hip Mobility', 'Kamar Ke Chakkar'],
      category: 'Legs',
      movementPattern: 'Pelvic / Hip Circumduction',
      movementPatterns: ['Pelvic / Hip Circumduction', 'Lower Body Mobility'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Hips & Glutes',
      targetMuscles: ['Legs', 'Glutes', 'Hips'],
      secondaryMuscles: ['Hip Flexors', 'Abductors', 'Adductors', 'Lower Back'],
      jointsInvolved: ['Hip Joint (Femoroacetabular)', 'Pelvis', 'Lumbar Spine'],
      setup: 'Stand with hands on hips and feet slightly wider than shoulder-width apart.',
      executionSteps: [
        'Make large, smooth circular motions with your hips, rotating forward, to the side, backward, and to the other side.',
        'Complete 10-15 clockwise circles, then reverse and perform 10-15 counter-clockwise circles.'
      ],
      breathing: 'Natural rhythmic breathing.',
      breathingPattern: 'Smooth natural breathing.',
      coachingCues: ['Keep feet flat on floor', 'Make smooth continuous circles'],
      formCues: ['Big full circle arc', 'Relaxed upper body'],
      commonMistakes: ['Moving upper shoulders instead of hips', 'Bending knees excessively'],
      precautions: ['None, safe for all.'],
      safetyNotes: ['Safe joint warm-up.'],
      regressions: ['Smaller Hip Circles'],
      easierVariation: ['Smaller Hip Circles'],
      progressions: ['Standing Leg Swings', 'Deep Goblet Squat Hold'],
      harderVariation: ['Standing Leg Swings', 'Deep Goblet Squat Hold'],
      alternatives: ['Cat-Cow Stretch', 'Glute Bridges'],
      alternativeExercise: ['Cat-Cow Stretch', 'Glute Bridges'],
      defaultSets: 3,
      defaultReps: 15,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Hip Joint Lubrication', 'Eases Lower Back Tension', 'Prepares Legs for Squats'],
      calorieEstimation: { metValue: 2.5, intensity: 'low', estimatedKcalPerMinute: 2.8 },
      instructions: 'Haath kamar par rakh kar hips ko hula hoop ki tarah circular motion mein ghumaayein.',
      description: 'Traditional school warm-up exercise that loosens tight hip capsules, relieves lower back compression, and increases synovial fluid in the hip joint.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1720-yg8Totb.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1720-yg8Totb.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1720-yg8Totb.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-PT-WRIST-ANKLE-01',
      name: 'Wrist & Ankle Rotations (PT Joint Mobility)',
      aliases: ['Wrist Circles', 'Ankle Rolls', 'Wrist & Ankle Rotations', 'Joint Mobility Warmup'],
      category: 'Other',
      movementPattern: 'Joint Circumduction',
      movementPatterns: ['Joint Circumduction', 'Mobility & Stretching'],
      forceType: 'Dynamic',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Forearms & Lower Leg Stabilizers',
      targetMuscles: ['Forearms', 'Calves', 'Other'],
      secondaryMuscles: ['Extensor Carpi', 'Flexor Carpi', 'Peroneals', 'Tibialis Anterior'],
      jointsInvolved: ['Radiocarpal (Wrist) Joint', 'Talocrural (Ankle) Joint'],
      setup: 'Stand or sit comfortably.',
      executionSteps: [
        'Roll both wrists smoothly in circles clockwise then counter-clockwise.',
        'Lift one foot off the ground slightly and roll ankle in full circular rotations, then switch feet.'
      ],
      breathing: 'Calm natural breathing.',
      breathingPattern: 'Natural unconstrained breath.',
      coachingCues: ['Full 360-degree joint rotations', 'Slow and controlled'],
      formCues: ['Complete circumference rotation'],
      commonMistakes: ['Rushing the motion'],
      precautions: ['None.'],
      safetyNotes: ['Universally safe.'],
      regressions: ['Wrist Flexion / Extension Flips'],
      easierVariation: ['Wrist Flexion / Extension Flips'],
      progressions: ['Forearm Barbell Curls', 'Calf Raises'],
      harderVariation: ['Forearm Barbell Curls', 'Calf Raises'],
      alternatives: ['Finger Spreads & Clenches', 'Toe Spreads'],
      alternativeExercise: ['Finger Spreads & Clenches', 'Toe Spreads'],
      defaultSets: 2,
      defaultReps: 15,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Prevents Wrist Sprains', 'Ankle Stability', 'Pre-Workout Joint Prep'],
      calorieEstimation: { metValue: 2.0, intensity: 'low', estimatedKcalPerMinute: 2.2 },
      instructions: 'Wrists aur ankles ko bari bari circular motion mein ghumaayein.',
      description: 'Crucial joint warmup for sports, school PT, and resistance training that prevents sprains.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3544-5VXmnV5.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3544-5VXmnV5.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/3544-5VXmnV5.gif',
      isAiTrackable: false
    },

    {
      exerciseId: 'EX-STD-SQUAT-01',
      name: 'Bodyweight Squat (Standard Air Squat)',
      aliases: ['Air Squat', 'Bodyweight Squats', 'Standard Squat', 'Normal Squats', 'Free Squats', 'Deep Squat'],
      category: 'Legs',
      movementPattern: 'Squat / Knee Dominant',
      movementPatterns: ['Squat / Knee Dominant', 'Compound Lower'],
      forceType: 'Push',
      equipmentRequired: 'Bodyweight',
      difficulty: 'Beginner',
      primaryMuscle: 'Quadriceps',
      targetMuscles: ['Legs', 'Quadriceps'],
      secondaryMuscles: ['Gluteus Maximus', 'Hamstrings', 'Calves', 'Core'],
      jointsInvolved: ['Hips', 'Knees', 'Ankles'],
      setup: 'Stand tall with feet shoulder-width apart, toes slightly pointed outward (15-30 degrees). Arms out in front for counter-balance.',
      executionSteps: [
        'Hips ko peeche aur niche bhejein jaise chair par baith rahe hon.',
        'Knees ko toes ki direction mein track karte hue niche jayein jab tak thighs ground ke parallel na hon.',
        'Chest ko upright rakhein aur heels ke zariye drive karte hue wapas khade hon, top par glutes squeeze karein.'
      ],
      breathing: 'Inhale descending down into squat, exhale forcefully driving back up to stand.',
      breathingPattern: 'Inhale down, exhale up.',
      coachingCues: ['Knees track over second toe', 'Weight balanced across whole foot', 'Keep chest proud'],
      formCues: ['Thighs parallel to floor', 'Flat heels on floor', 'Upright spine'],
      commonMistakes: ['Knees collapsing inward (valgus)', 'Heels lifting off ground', 'Excessive forward chest lean'],
      precautions: ['If knee pain occurs, limit depth to 45-60 degrees bend.'],
      safetyNotes: ['Keep feet firmly planted throughout rep.'],
      regressions: ['Chair Squats / Box Squats', 'Assisted Doorframe Squats'],
      easierVariation: ['Chair Squats / Box Squats', 'Assisted Doorframe Squats'],
      progressions: ['Goblet Squat', 'Barbell Back Squat', 'Jump Squats'],
      harderVariation: ['Goblet Squat', 'Barbell Back Squat', 'Jump Squats'],
      alternatives: ['Leg Press Machine', 'Lunges', 'Step-ups'],
      alternativeExercise: ['Leg Press Machine', 'Lunges', 'Step-ups'],
      defaultSets: 3,
      defaultReps: 15,
      isHomeWorkout: true,
      targetGender: 'All',
      primaryBenefits: ['Total Lower Body Strength', 'Functional Knee & Hip Mobility', 'High Calorie Burn'],
      calorieEstimation: { metValue: 5.5, intensity: 'moderate', estimatedKcalPerMinute: 7.0 },
      instructions: 'Shoulder-width feet ke sath chair par baithne ki tarah squat karein, heels se push karke khade hon.',
      description: 'The golden standard lower body compound movement. Builds strong quads, glutes, knees, and functional athleticism.',
      mediaUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1720-yg8Totb.gif',
      gifUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1720-yg8Totb.gif',
      videoUrl: 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/1720-yg8Totb.gif',
      isAiTrackable: false
    }
  ];

  for (const ex of coreCanonicalExercises) {
    // Check if exists in Mongo
    const existing = await Exercise.findOne({ exerciseId: ex.exerciseId });
    if (existing) {
      Object.assign(existing, ex);
      await existing.save();
      console.log(`  🔄 Updated: ${ex.name}`);
    } else {
      await Exercise.create(ex);
      console.log(`  ➕ Created: ${ex.name}`);
    }

    // Mirror / Upsert into Supabase
    if (supabase) {
      try {
        const { data: supaEx } = await supabase.from('exercises').select('id').eq('exercise_id', ex.exerciseId).maybeSingle();
        const payload = {
          exercise_id: ex.exerciseId,
          name: ex.name,
          category: ex.category,
          target_muscles: ex.targetMuscles,
          equipment_required: ex.equipmentRequired,
          difficulty: ex.difficulty,
          media_url: ex.mediaUrl,
          description: ex.description,
          status: 'active',
          is_ai_trackable: Boolean(ex.isAiTrackable),
          ai_detection: ex.aiDetection || { enabled: false }
        };
        if (supaEx) {
          await supabase.from('exercises').update(payload).eq('id', supaEx.id);
        } else {
          await supabase.from('exercises').insert([payload]);
        }
      } catch (sErr) {
        console.warn(`Supabase sync notice for ${ex.name}:`, sErr.message);
      }
    }
  }

  // 3. BACKFILL MISSING 21 FIELDS ON ALL EXISTING MONGO EXERCISES
  console.log('🔄 Backfilling & Enriching all remaining exercises in Mongo...');
  const allExercises = await Exercise.find({});
  let updatedCount = 0;

  for (const ex of allExercises) {
    let changed = false;

    // Primary Muscle
    if (!ex.primaryMuscle && Array.isArray(ex.targetMuscles) && ex.targetMuscles.length > 0) {
      ex.primaryMuscle = ex.targetMuscles[0];
      changed = true;
    }

    // Movement Pattern
    if (!ex.movementPattern) {
      if (Array.isArray(ex.movementPatterns) && ex.movementPatterns.length > 0) {
        ex.movementPattern = ex.movementPatterns[0];
        changed = true;
      } else {
        const cat = (ex.category || '').toLowerCase();
        if (cat.includes('chest')) ex.movementPattern = 'Horizontal Push';
        else if (cat.includes('back')) ex.movementPattern = 'Horizontal / Vertical Pull';
        else if (cat.includes('legs')) ex.movementPattern = 'Squat / Hinge / Lunge';
        else if (cat.includes('shoulders')) ex.movementPattern = 'Vertical Push';
        else if (cat.includes('arms')) ex.movementPattern = 'Elbow Flexion / Extension';
        else if (cat.includes('core')) ex.movementPattern = 'Core Stabilization / Flexion';
        else if (cat.includes('cardio')) ex.movementPattern = 'Locomotion / Dynamic Cardio';
        else ex.movementPattern = 'Compound Dynamic';
        changed = true;
      }
    }

    // Force Type
    if (!ex.forceType || ex.forceType === '') {
      const name = ex.name.toLowerCase();
      const cat = (ex.category || '').toLowerCase();
      if (name.includes('press') || name.includes('push') || cat.includes('chest') || cat.includes('shoulder')) {
        ex.forceType = 'Push';
      } else if (name.includes('pull') || name.includes('row') || name.includes('curl') || cat.includes('back')) {
        ex.forceType = 'Pull';
      } else if (name.includes('plank') || name.includes('hold')) {
        ex.forceType = 'Isometric';
      } else if (name.includes('squat') || name.includes('deadlift') || name.includes('lunge')) {
        ex.forceType = 'Compound';
      } else {
        ex.forceType = 'Dynamic';
      }
      changed = true;
    }

    // Joints Involved
    if (!Array.isArray(ex.jointsInvolved) || ex.jointsInvolved.length === 0) {
      const cat = (ex.category || '').toLowerCase();
      if (cat.includes('chest')) ex.jointsInvolved = ['Shoulders', 'Elbows'];
      else if (cat.includes('back')) ex.jointsInvolved = ['Shoulders', 'Elbows', 'Scapulae'];
      else if (cat.includes('legs')) ex.jointsInvolved = ['Knees', 'Hips', 'Ankles'];
      else if (cat.includes('shoulders')) ex.jointsInvolved = ['Shoulders', 'Elbows'];
      else if (cat.includes('arms')) ex.jointsInvolved = ['Elbows', 'Wrists'];
      else if (cat.includes('core')) ex.jointsInvolved = ['Spine', 'Hips'];
      else if (cat.includes('cardio')) ex.jointsInvolved = ['Ankles', 'Knees', 'Hips'];
      else ex.jointsInvolved = ['Multiple Functional Joints'];
      changed = true;
    }

    // Setup
    if (!ex.setup || ex.setup === '') {
      ex.setup = `Position yourself correctly for ${ex.name}. Maintain stable posture, brace core, and ensure equipment is properly adjusted.`;
      changed = true;
    }

    // Execution Steps
    if (!Array.isArray(ex.executionSteps) || ex.executionSteps.length === 0) {
      if (ex.instructions) {
        ex.executionSteps = ex.instructions.split('.').map(s => s.trim()).filter(s => s.length > 5);
      }
      if (!ex.executionSteps || ex.executionSteps.length === 0) {
        ex.executionSteps = [
          `Initiate the movement for ${ex.name} with controlled tempo.`,
          `Contract target muscles at peak of range of motion.`,
          `Return smoothly to starting position without letting weights or body drop.`
        ];
      }
      changed = true;
    }

    // Breathing Pattern
    if (!ex.breathing && !ex.breathingPattern) {
      ex.breathing = 'Inhale during the eccentric (lowering) phase, exhale forcefully during the concentric (lifting/pushing) phase.';
      ex.breathingPattern = 'Inhale on relaxation/eccentric, exhale on effort/concentric.';
      changed = true;
    }

    // Form Cues
    if (!Array.isArray(ex.coachingCues) || ex.coachingCues.length === 0) {
      ex.coachingCues = [
        'Maintain a neutral spine and braced core throughout the repetition.',
        'Do not use momentum; keep movement slow and controlled.',
        'Focus on full contraction and deliberate eccentric stretch.'
      ];
      ex.formCues = ex.coachingCues;
      changed = true;
    }

    // Common Mistakes
    if (!Array.isArray(ex.commonMistakes) || ex.commonMistakes.length === 0) {
      ex.commonMistakes = [
        'Rushing through reps using excessive momentum.',
        'Sacrificing form and range of motion for heavier weight.',
        'Holding breath during execution instead of maintaining rhythmic breathing.'
      ];
      changed = true;
    }

    // Safety / Injury Notes
    if (!Array.isArray(ex.precautions) || ex.precautions.length === 0) {
      ex.precautions = [
        'Warm up muscles and joints thoroughly before working sets.',
        'Stop immediately if experiencing sharp joint pain.'
      ];
      ex.safetyNotes = ex.precautions;
      changed = true;
    }

    // Variations
    if (!Array.isArray(ex.regressions) || ex.regressions.length === 0) {
      ex.regressions = [`Light weight or assisted version of ${ex.name}`];
      ex.easierVariation = ex.regressions;
      changed = true;
    }
    if (!Array.isArray(ex.progressions) || ex.progressions.length === 0) {
      ex.progressions = [`Heavier load, slower tempo, or pause reps of ${ex.name}`];
      ex.harderVariation = ex.progressions;
      changed = true;
    }
    if (!Array.isArray(ex.alternatives) || ex.alternatives.length === 0) {
      ex.alternatives = [`Similar ${ex.category} movement machine or free-weight variation`];
      ex.alternativeExercise = ex.alternatives;
      changed = true;
    }

    if (changed) {
      await ex.save();
      updatedCount++;
    }
  }

  console.log(`✅ Completed backfill! Updated ${updatedCount} exercises.`);
  const finalMongoCount = await Exercise.countDocuments();
  console.log(`🎉 Total authoritative exercises in MongoDB now: ${finalMongoCount}`);

  process.exit(0);
}

run().catch(err => {
  console.error('❌ Script failed:', err);
  process.exit(1);
});

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import connectDB from '../config/db.js';
import PreMadePlan from '../models/PreMadePlan.js';
import Exercise from '../models/Exercise.js';
import User from '../models/User.js';

// Verified pure zero-equipment exercises (100% bodyweight, no dumbbells, barbells, bands, bars, chairs, or walls)
const EX_CATALOG = {
  // Warmup / Mobility
  neckRolls: 'EX-PT-NECK-ROLLS-01',
  shoulderRolls: 'EX-PT-SHOULDER-ROLLS-01',
  armCircles: 'EX-PT-ARM-CIRCLES-01',
  wristAnkle: 'EX-PT-WRIST-ANKLE-01',
  ankleCircles: 'EX-H-0007',
  wristCircles: 'EX-H-1323',
  kneeCircles: 'EX-H-0439',
  toeTouchCircular: 'EX-H-0012',
  basicToeTouch: 'EX-H-0238',
  dynamicChest: 'EX-H-0747',
  halfKneeBends: 'EX-H-0822',

  // Upper Body - Chest / Push / Shoulders / Arms
  standardPushUp: 'EX-CHEST-03',
  kneelingPushUp: 'EX-H-0919',
  inclinePushUp: 'EX-H-0849',
  declinePushUp: 'EX-H-0457',
  diamondPushUp: 'EX-H-0460',
  closeGripPushUp: 'EX-H-0443',
  closeGripKneePushUp: 'EX-H-0444',
  shoulderTapPushUp: 'EX-H-1132',
  archerPushUp: 'EX-H-0009',
  hinduPushUp: 'EX-H-1021',
  scapulaPushUp: 'EX-H-1115',
  pushUpPlus: 'EX-H-1074',
  plyoPushUp: 'EX-H-1049',
  clapPushUp: 'EX-H-0440',
  sidePushUp: 'EX-H-1141',
  pushUpSidePlank: 'EX-H-1075',

  // Lower Body & Glutes
  airSquat: 'EX-LEGS-02',
  jumpSquat: 'EX-H-0870',
  jumpSquatV2: 'EX-H-0871',
  curtsySquat: 'EX-H-0453',
  curtsyLunge: 'EX-HOME-LEGS-02',
  walkingLunges: 'EX-LEGS-04',
  forwardLunge: 'EX-H-0804',
  lungeWithJump: 'EX-H-1003',
  lungeWithTwist: 'EX-H-1004',
  walkingHighKneeLunge: 'EX-H-1276',
  pistolSquat: 'EX-H-1149',
  gluteBridge: 'EX-H-1001',
  gluteBridgeMarch: 'EX-H-0815',
  fireHydrants: 'EX-HOME-GLUTE-02',
  monsterWalk: 'EX-H-1023',
  donkeyCalfRaise: 'EX-H-0461',
  oneLegCalfRaise: 'EX-H-1040',
  semiSquatJump: 'EX-H-1128',

  // Back / Posterior Chain (Floor-only)
  sphinx: 'EX-H-1221',
  lowerBackCurl: 'EX-H-1002',
  hyperextension: 'EX-H-0841',
  pelvicTilt: 'EX-H-1239',

  // Core
  plank: 'EX-CORE-01',
  bicycleCrunches: 'EX-CORE-02',
  mountainClimbers: 'EX-CORE-03',
  deadBug: 'EX-H-0455',
  crossBodyCrunch: 'EX-H-0447',
  crunchFloor: 'EX-H-0451',
  sitUp34: 'EX-H-0001',
  sideBend45: 'EX-H-0002',
  heelTouchers: 'EX-H-0005',
  flutterKicks: 'EX-H-0802',
  bridgeClimber: 'EX-H-0266',
  cocoons: 'EX-H-0445',
  frogCrunch: 'EX-H-0806',
  curlUp: 'EX-H-0452',
  crabTwistToeTouch: 'EX-H-0446',
  sidePlankHipAdduction: 'EX-H-1139',

  // Cardio / Conditioning / Plyo
  jumpingJacks: 'EX-HOME-CARDIO-01',
  starJumps: 'EX-PT-JUMPING-JACKS-01',
  highKnees: 'EX-CARDIO-03',
  highKneesPT: 'EX-PT-HIGH-KNEES-01',
  burpees: 'EX-CARDIO-02',
  jackBurpee: 'EX-H-0865',
  bearCrawl: 'EX-H-0240',
  skaterHops: 'EX-H-1153',
  skiStep: 'EX-H-1155',
  backAndForthStep: 'EX-H-0037',
  scissorJumps: 'EX-H-1117',
  outdoorJog: 'EX-CARDIO-01',
  shortStrideRun: 'EX-H-1129',

  // Cooldown / Flexibility / Mobility Stretches
  chestShoulderStretch: 'EX-H-0431',
  rearDeltoidStretch: 'EX-H-1081',
  overheadTricepsStretch: 'EX-H-1044',
  tricepsStretch: 'EX-H-1264',
  kneelingLatStretch: 'EX-H-0917',
  seatedLowerBackStretch: 'EX-H-1121',
  upperBackStretch: 'EX-H-1271',
  sideLyingFloorStretch: 'EX-H-1137',
  spineStretch: 'EX-H-1223',
  standingLateralStretch: 'EX-H-1238',
  neckSideStretch: 'EX-H-1028',
  sidePushNeckStretch: 'EX-H-1140',
  quadStretch: 'EX-H-0004',
  butterflyPose: 'EX-H-0269',
  ironCrossStretch: 'EX-H-0862',
  hugKneesChest: 'EX-H-0839',
  bentKneeLyingTwist: 'EX-H-0246',
  wristPullStretch: 'EX-H-1142',
};

// Helper to scale reps string with week progression
const scaleReps = (baseReps, week, totalWeeks, isDeloadWeek) => {
  if (typeof baseReps === 'string' && /sec|s$/i.test(baseReps)) {
    const secs = parseInt(baseReps, 10) || 30;
    if (isDeloadWeek) return `${Math.max(20, Math.round(secs * 0.8))}s`;
    const bump = Math.floor(((week - 1) / Math.max(1, totalWeeks - 1)) * 15);
    return `${secs + bump}s`;
  }
  const match = String(baseReps).match(/^(\d+)(?:\s*-\s*(\d+))?(.*)$/);
  if (!match) return String(baseReps);
  const low = parseInt(match[1], 10);
  const high = match[2] ? parseInt(match[2], 10) : null;
  const suffix = match[3] || '';
  if (isDeloadWeek) {
    const dLow = Math.max(6, Math.round(low * 0.75));
    return high ? `${dLow}-${Math.max(dLow + 2, Math.round(high * 0.75))}${suffix}` : `${dLow}${suffix}`;
  }
  const progStep = week - 1;
  const bonus = Math.min(8, Math.floor(progStep * 1.1));
  return high ? `${low + bonus}-${high + bonus}${suffix}` : `${low + bonus}${suffix}`;
};

const scaleSets = (baseSets, week, totalWeeks, isDeloadWeek) => {
  if (isDeloadWeek) return Math.max(2, baseSets - 1);
  if (totalWeeks >= 8 && week >= Math.ceil(totalWeeks * 0.65)) return Math.min(5, baseSets + 1);
  if (totalWeeks >= 6 && week >= 4 && baseSets < 4) return baseSets + 1;
  return baseSets;
};

const getWeekFocus = (week, totalWeeks) => {
  if (week === 1) return 'Foundation & Form Calibration';
  if (totalWeeks >= 12) {
    if (week <= 3) return 'Phase 1: Habit, Joint Prep & Aerobic Base';
    if (week === 4) return 'Deload & Recovery Assessment';
    if (week <= 7) return 'Phase 2: Volume & Progressive Overload';
    if (week === 8) return 'Mid-Program Deload & Measurements';
    if (week <= 11) return 'Phase 3: Peak Conditioning & Intensity';
    return 'Phase 4: Consolidation, Testing & Next-Level Prep';
  }
  if (totalWeeks >= 8) {
    if (week <= 2) return 'Phase 1: Technique & Consistency';
    if (week === 4) return 'Recovery Deload & Re-assessment';
    if (week <= 6) return 'Phase 2: Overload & Work Capacity';
    if (week === 7) return 'Peak Intensity Week';
    return 'Final Week: Performance Test & Sustainable Habits';
  }
  if (totalWeeks === 6) {
    if (week <= 2) return 'Foundation & Rhythm';
    if (week <= 4) return 'Progressive Volume Build';
    if (week === 5) return 'Peak Output Week';
    return 'Active Deload & Final Check-In';
  }
  // 4-week plan
  if (week === 2) return 'Volume & Endurance Build';
  if (week === 3) return 'Peak Challenge Week';
  return 'Active Consolidation & Habit Lock-In';
};

// Evidence-based meal split generator from min/max calories
const buildMealSplits = (minCal, maxCal, mealsPerDay) => {
  const presets = {
    2: [
      { mealNumber: 1, label: 'First Main Meal (Protein + Complex Carbs)', share: 0.50 },
      { mealNumber: 2, label: 'Second Main Meal (Protein + Fiber + Healthy Fats)', share: 0.50 },
    ],
    3: [
      { mealNumber: 1, label: 'Breakfast (High-Protein Start)', share: 0.28 },
      { mealNumber: 2, label: 'Lunch (Balanced Energy)', share: 0.40 },
      { mealNumber: 3, label: 'Dinner (Recovery & Satiety)', share: 0.32 },
    ],
    4: [
      { mealNumber: 1, label: 'Breakfast', share: 0.25 },
      { mealNumber: 2, label: 'Lunch', share: 0.33 },
      { mealNumber: 3, label: 'Afternoon Snack / Pre-Workout', share: 0.14 },
      { mealNumber: 4, label: 'Dinner (Post-Workout Recovery)', share: 0.28 },
    ],
  };
  const list = presets[mealsPerDay] || presets[3];
  return list.map((m) => ({
    mealNumber: m.mealNumber,
    label: m.label,
    minCalories: Math.round((minCal * m.share) / 10) * 10,
    maxCalories: Math.round((maxCal * m.share) / 10) * 10,
  }));
};

// 20 Complete, Evidence-Based, Zero-Equipment Program Blueprints
const PROGRAM_BLUEPRINTS = [
  {
    key: 'bw-01-fat-loss-walking-kickstart',
    title: 'Fat Loss Kickstart',
    category: 'Weight Loss',
    goal: 'Lose Weight',
    difficulty: 'Beginner',
    durationWeeks: 4,
    durationMonths: 1,
    daysPerWeek: 5,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'Beginners starting a safe, sustainable fat loss habit at home with zero equipment',
    minAge: 18, maxAge: 65, minBMI: 22, maxBMI: 50, minWeightKg: 50, maxWeightKg: 180,
    dailyTimeMinutes: 35,
    dailyStepsTarget: 7500,
    minCalories: 1650, maxCalories: 1950, mealsPerDay: 3, waterTargetLiters: 2.8,
    proteinG: 115, carbsG: 185, fatG: 58,
    cardio: { hasWalking: true, hasRunning: false, description: '25-min brisk walk daily + 40-min Saturday long walk', dailyMinutes: 25, saturdayMinutes: 40, intervalRounds: 0, effortRPE: 'RPE 4 - 6' },
    expectedLoss: { minKg: 1.5, maxKg: 3.0, note: 'Safe 0.4–0.75 kg/week via moderate 400–500 kcal/day deficit + 7,500+ daily steps.' },
    evidenceBase: 'WHO 2020/2024 Physical Activity Guidelines (150–300 min/wk moderate aerobic + 2+ days strength); meta-analyses confirm 7,000–8,500 daily steps drive fat loss maintenance and lower all-cause mortality.',
    inspiredByApps: ['Nike Training Club (Start-Up Calendar)', 'Darebee (30 Days of Change)', 'FitOn'],
    description: '4-week (1 month) zero-equipment beginner fat-loss program combining full-body bodyweight circuits with daily brisk walking and a sustainable moderate calorie deficit. Every workout includes a 5-min dynamic warmup, guided exercises with easier/harder swaps, walking targets, and a 5-min cooldown stretch. Proof it works: meets WHO guidelines (150+ min/wk walking + 3x/wk resistance) while preserving muscle with 1.4–1.6 g/kg protein.',
    nutritionNotes: 'Eat 1,650–1,950 kcal/day (approx. 400–500 kcal below maintenance for most adults; adjust for height/weight). Prioritize 1.4–1.6 g protein/kg body weight (eggs, chicken, fish, daal, yogurt, paneer) and 25–30g fiber daily.',
    whoCanDo: ['Beginners aged 18–65', 'People returning after a long break', 'Anyone wanting zero-equipment home fat loss'],
    whoShouldNotDo: ['People with acute joint/back injuries without doctor clearance', 'Anyone told by a doctor to avoid brisk walking or squats'],
    tags: ['no-equipment', 'bodyweight', 'fat-loss', 'beginner', 'walking', '4-weeks', 'home-workout'],
    days: [
      { title: 'Full Body Starter A + Brisk Walk', focus: 'Legs, Push & Core', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 3, reps: '12', rest: 60, rpe: 6, tempo: '2-1-2', cue: 'Chest proud, knees track over toes', easy: 'Shallow half-squat', hard: 'Pause 2s at bottom' },
        { k: 'inclinePushUp', sets: 3, reps: '10', rest: 60, rpe: 6, tempo: '2-0-2', cue: 'Body straight from head to heels', easy: 'Kneeling push-up', hard: 'Standard push-up' },
        { k: 'gluteBridge', sets: 3, reps: '15', rest: 45, rpe: 6, tempo: '2-1-2', cue: 'Squeeze glutes at top, ribs down', easy: '10 slow reps', hard: 'Single-leg glute bridge' },
        { k: 'deadBug', sets: 2, reps: '8 each', rest: 45, rpe: 6, tempo: '3-1-3', cue: 'Keep lower back pressed flat to floor', easy: 'Bent-knee tap only', hard: 'Pause 3s extended' },
        { k: 'backAndForthStep', sets: 2, reps: '60s', rest: 45, rpe: 6, isCardio: true, cue: 'Light feet, steady nasal breathing', easy: 'March in place', hard: 'Faster lateral pace' },
      ]},
      { title: 'Brisk Walk + Mobility Reset', focus: 'Active Recovery & Steps', dayType: 'active_recovery', exercises: [
        { k: 'shoulderRolls', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Slow full circles backward', easy: 'Seated', hard: 'Add arm sweeps' },
        { k: 'kneeCircles', sets: 2, reps: '30s', rest: 20, rpe: 3, cue: 'Gentle knee lubrication', easy: 'Smaller circles', hard: 'Full range slow' },
        { k: 'standingLateralStretch', sets: 2, reps: '30s each', rest: 20, rpe: 3, cue: 'Breathe deep into side ribs', easy: 'Gentle reach', hard: 'Hold 45s' },
        { k: 'seatedLowerBackStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Relax shoulders and exhale', easy: 'Soft knee bend', hard: 'Reach toward toes' },
      ], note: 'Walk 25–30 minutes at a brisk pace (you can talk, not sing). Target 7,500+ total steps today.'},
      { title: 'Full Body Starter B + Core', focus: 'Balance, Glutes & Upper Body', dayType: 'workout', exercises: [
        { k: 'forwardLunge', sets: 3, reps: '8 each', rest: 60, rpe: 6, tempo: '2-0-2', cue: 'Soft knee landing, torso upright', easy: 'Short step split squat', hard: 'Walking lunges' },
        { k: 'kneelingPushUp', sets: 3, reps: '10', rest: 60, rpe: 6, tempo: '2-1-2', cue: 'Elbows tucked at 45 degrees', easy: 'Incline push-up', hard: 'Standard push-up' },
        { k: 'plank', sets: 3, reps: '25s', rest: 45, rpe: 7, cue: 'Glutes squeezed, neutral neck', easy: 'Knee plank', hard: '45s forearm plank' },
        { k: 'heelTouchers', sets: 3, reps: '14 total', rest: 45, rpe: 6, cue: 'Slide side to side, chin off chest', easy: '10 slow reps', hard: '20 reps' },
        { k: 'skiStep', sets: 2, reps: '45s', rest: 45, rpe: 6, isCardio: true, cue: 'Rhythmic arm drive, soft ankles', easy: 'Step touch only', hard: 'Faster tempo' },
      ]},
      { title: 'Rest & Daily Steps', focus: 'Recovery & Sleep', dayType: 'rest', isRestDay: true, note: 'Complete workout rest. Take two easy 10–15 min walks after meals to aid digestion and blood sugar control. Sleep 7–8 hours.' },
      { title: 'Full Body Starter C + Low-Impact Cardio', focus: 'Stamina & Calorie Burn', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 3, reps: '14', rest: 45, rpe: 7, cue: 'Steady pace, full hip lockout', easy: '10 reps', hard: '20 reps' },
        { k: 'scapulaPushUp', sets: 3, reps: '12', rest: 45, rpe: 6, cue: 'Arms straight, move shoulder blades', easy: 'Kneeling version', hard: 'Push-up plus' },
        { k: 'gluteBridgeMarch', sets: 3, reps: '10 each', rest: 45, rpe: 7, cue: 'Keep hips level while marching', easy: 'Regular glute bridge', hard: 'Slow 2s knee hold' },
        { k: 'mountainClimbers', sets: 3, reps: '30s', rest: 45, rpe: 7, isCardio: true, cue: 'Hips low, wrists under shoulders', easy: 'Slow step climbers', hard: 'Fast pace 45s' },
        { k: 'crunchFloor', sets: 2, reps: '15', rest: 45, rpe: 6, cue: 'Exhale on curl, no neck pulling', easy: '10 reps', hard: 'Bicycle crunches' },
      ]},
      { title: 'Saturday Long Brisk Walk + Stretch', focus: 'Zone-2 Fat Oxidation', dayType: 'active_recovery', exercises: [
        { k: 'ankleCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Loosen ankles before long walk', easy: 'Seated', hard: 'Standing balance' },
        { k: 'butterflyPose', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Sit tall, relax inner thighs', easy: 'Support knees slightly', hard: 'Gentle forward lean' },
        { k: 'quadStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Keep hips tucked gently', easy: 'Partial bend', hard: 'Full stretch' },
      ], note: '40-minute continuous brisk outdoor or indoor walk at conversational pace (Zone 2 fat burn). Drink 500ml water right after.'},
      { title: 'Full Rest & Meal Prep', focus: 'Reset & Weekly Review', dayType: 'rest', isRestDay: true, note: 'Rest completely. Weigh in (same morning time, post-toilet, before food) and note waist measurement + energy levels for the week.' },
    ],
  },

  {
    key: 'bw-02-belly-fat-core-recomp',
    title: 'Belly Fat & Core',
    category: 'Weight Loss',
    goal: 'Lose Weight',
    difficulty: 'Beginner',
    durationWeeks: 8,
    durationMonths: 2,
    daysPerWeek: 5,
    programLevel: 'Steady',
    isExtremeProgram: false,
    targetAudience: 'People wanting to trim waist circumference, reduce visceral fat, and tighten core muscles at home',
    minAge: 18, maxAge: 65, minBMI: 22, maxBMI: 48, minWeightKg: 50, maxWeightKg: 170,
    dailyTimeMinutes: 35,
    dailyStepsTarget: 8500,
    minCalories: 1600, maxCalories: 1900, mealsPerDay: 3, waterTargetLiters: 3.0,
    proteinG: 125, carbsG: 170, fatG: 55,
    cardio: { hasWalking: true, hasRunning: false, description: '30-min brisk walk daily + post-meal 10-min walks', dailyMinutes: 30, saturdayMinutes: 45, intervalRounds: 0, effortRPE: 'RPE 5 - 6' },
    expectedLoss: { minKg: 2.0, maxKg: 3.2, note: 'Month 1: 2–3.2 kg & 2–4 cm waist drop. Spot reduction is a myth—overall deficit + core strength reveals a trimmer waist.' },
    evidenceBase: 'Clinical obesity research proves visceral abdominal fat responds strongly to moderate aerobic walking + whole-body resistance + 1.5 g/kg protein deficit. Core training strengthens abdominal wall tone and posture.',
    inspiredByApps: ['FitOn (Waist & Core Challenge)', 'Nike Training Club (Core Focus)', 'Darebee'],
    description: '8-week (2 month) zero-equipment plan specifically built to reduce overall and visceral belly fat honestly—no gimmicks. Combines full-body calorie-burning circuits, targeted deep-core stability (dead bugs, planks, cross-body crunches), and 8,500 daily steps.',
    nutritionNotes: 'Target 1,600–1,900 kcal/day with zero sugary drinks. High protein (125g/day) and high soluble fiber (oats, daal, apples, vegetables) reduce bloating and help target waist reduction over 8 weeks.',
    whoCanDo: ['Adults aged 18–65', 'People looking to lose belly fat safely', 'Home trainees without gear'],
    whoShouldNotDo: ['Early postpartum without pelvic floor clearance', 'Severe acute lumbar disc injury'],
    tags: ['no-equipment', 'belly-fat', 'core', 'waist-slimming', '8-weeks', 'weight-loss'],
    days: [
      { title: 'Lower Body Burn + Anti-Extension Core', focus: 'Legs & Deep Abs', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 3, reps: '15', rest: 45, rpe: 7, cue: 'Brace core like taking a breath', easy: '10 reps', hard: '20 reps' },
        { k: 'gluteBridge', sets: 3, reps: '16', rest: 45, rpe: 6, cue: 'Posterior pelvic tilt at top', easy: '12 reps', hard: 'Bridge march' },
        { k: 'deadBug', sets: 3, reps: '10 each', rest: 45, rpe: 7, cue: 'Zero arch in lower back', easy: 'Bent knee taps', hard: '3s slow hold' },
        { k: 'plank', sets: 3, reps: '30s', rest: 45, rpe: 7, cue: 'Pull belly button toward spine', easy: 'Knee plank', hard: 'Plank with reach' },
        { k: 'mountainClimbers', sets: 3, reps: '35s', rest: 45, rpe: 7, isCardio: true, cue: 'Controlled knee drive', easy: 'Slow march', hard: 'Cross-body speed' },
      ]},
      { title: 'Upper Push + Oblique Sculpt', focus: 'Upper Body & Waist Lines', dayType: 'workout', exercises: [
        { k: 'kneelingPushUp', sets: 3, reps: '12', rest: 60, rpe: 7, cue: 'Core tight, no hip sag', easy: 'Incline push-up', hard: 'Standard push-up' },
        { k: 'shoulderTapPushUp', sets: 3, reps: '10 total', rest: 60, rpe: 7, cue: 'Zero hip rocking side to side', easy: 'High plank shoulder tap', hard: 'Full push-up + tap' },
        { k: 'crossBodyCrunch', sets: 3, reps: '14 each', rest: 45, rpe: 7, cue: 'Twist ribcage, not just elbows', easy: '10 each', hard: 'Bicycle crunches' },
        { k: 'heelTouchers', sets: 3, reps: '20 total', rest: 40, rpe: 6, cue: 'Feel obliques pinch each side', easy: '14 total', hard: '28 total' },
        { k: 'jumpingJacks', sets: 3, reps: '40s', rest: 40, rpe: 7, isCardio: true, cue: 'Land softly on mid-foot', easy: 'Step jacks', hard: 'Star jumps' },
      ]},
      { title: 'Brisk Walk + Spine Decompression', focus: 'Active Recovery', dayType: 'active_recovery', exercises: [
        { k: 'pelvicTilt', sets: 2, reps: '12', rest: 20, rpe: 3, cue: 'Flatten lower back smoothly', easy: 'Gentle range', hard: 'Hold 3s' },
        { k: 'bentKneeLyingTwist', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Keep both shoulders grounded', easy: 'Partial twist', hard: 'Hold 60s' },
        { k: 'kneelingLatStretch', sets: 2, reps: '40s', rest: 20, rpe: 3, cue: 'Lengthen waist and sides', easy: 'Soft bend', hard: 'Deep breathe 60s' },
      ], note: 'Walk 30 minutes briskly today. Add a 10-minute gentle walk after lunch and dinner to flatten post-meal glucose spikes.'},
      { title: 'Metabolic Full-Body Waist Circuit', focus: 'High Calorie Output', dayType: 'workout', exercises: [
        { k: 'walkingLunges', sets: 3, reps: '10 each', rest: 60, rpe: 7, cue: 'Torso upright, front heel down', easy: 'Stationary lunge', hard: 'Lunge with twist' },
        { k: 'standardPushUp', sets: 3, reps: '10', rest: 60, rpe: 7, cue: 'Tight glutes and abs', easy: 'Kneeling push-up', hard: '15 reps' },
        { k: 'bicycleCrunches', sets: 3, reps: '20 total', rest: 45, rpe: 7, cue: 'Extend heel low, slow twist', easy: '12 total', hard: '30 slow reps' },
        { k: 'flutterKicks', sets: 3, reps: '30s', rest: 45, rpe: 7, cue: 'Hands under hips, lower back down', easy: 'Bend knees slightly', hard: '45s low kicks' },
        { k: 'highKnees', sets: 3, reps: '30s', rest: 45, rpe: 8, isCardio: true, cue: 'Drive knees to hip height', easy: 'High march', hard: 'Fast sprint 40s' },
      ]},
      { title: 'Rest & Recovery Walk', focus: 'Cortisol Reset', dayType: 'rest', isRestDay: true, note: 'Rest from floor workouts. High stress/cortisol promotes belly fat storage—get 7.5+ hours sleep and 8,000 casual steps.' },
      { title: 'Core Endurance + 45-Min Long Walk', focus: 'Abs & Zone-2 Fat Burn', dayType: 'workout', exercises: [
        { k: 'lungeWithTwist', sets: 3, reps: '8 each', rest: 45, rpe: 7, cue: 'Twist toward front knee cleanly', easy: 'Regular lunge', hard: '12 each' },
        { k: 'bridgeClimber', sets: 3, reps: '12 total', rest: 45, rpe: 7, cue: 'Keep hips lifted steady', easy: 'Glute bridge hold', hard: '20 total' },
        { k: 'curlUp', sets: 3, reps: '15', rest: 40, rpe: 7, cue: 'Lift shoulder blades smoothly', easy: '10 reps', hard: 'Pause 2s at top' },
        { k: 'sphinx', sets: 2, reps: '45s', rest: 30, rpe: 3, cue: 'Gentle front-ab stretch', easy: 'Elbows forward', hard: 'Deep calm breaths' },
      ], note: 'Complete a 45-minute brisk walk after the core finisher to maximize fat oxidation.'},
      { title: 'Full Rest & Waist Check-In', focus: 'Recovery & Tracking', dayType: 'rest', isRestDay: true, note: 'Measure waist at navel level every Sunday morning to see real progress alongside the scale.' },
    ],
  },

  {
    key: 'bw-03-steady-fat-shred-steps',
    title: 'Steady Fat Shred',
    category: 'Weight Loss',
    goal: 'Lose Weight',
    difficulty: 'Intermediate',
    durationWeeks: 8,
    durationMonths: 2,
    daysPerWeek: 6,
    programLevel: 'Steady',
    isExtremeProgram: false,
    targetAudience: 'People who want serious, steady fat loss without extreme jumping, using strength + high daily steps',
    minAge: 18, maxAge: 60, minBMI: 23, maxBMI: 45, minWeightKg: 52, maxWeightKg: 165,
    dailyTimeMinutes: 40,
    dailyStepsTarget: 10000,
    minCalories: 1550, maxCalories: 1850, mealsPerDay: 3, waterTargetLiters: 3.2,
    proteinG: 135, carbsG: 155, fatG: 52,
    cardio: { hasWalking: true, hasRunning: false, description: '10,000 daily steps (40–50 min brisk walking split across day)', dailyMinutes: 40, saturdayMinutes: 60, intervalRounds: 0, effortRPE: 'RPE 5 - 7' },
    expectedLoss: { minKg: 2.2, maxKg: 3.5, note: 'Month 1: 2.2–3.5 kg. Pairing 10,000 steps/day with 4x bodyweight resistance preserves lean muscle while driving a reliable deficit.' },
    evidenceBase: 'Meta-analyses of step counts and NEAT show 9,000–10,000 daily steps significantly increase total daily energy expenditure without spiking appetite like exhausting crash cardio.',
    inspiredByApps: ['BetterMe (Walking & Fat Burn)', 'Nike Training Club', 'Darebee'],
    description: '8-week (2 month) zero-equipment fat-shred program built on the highest-compliance fat-loss formula in exercise science: moderate calorie deficit + high protein (1.6 g/kg) + 4x bodyweight strength + 10,000 daily steps.',
    nutritionNotes: '1,550–1,850 kcal/day. Aim for ~500–600 kcal deficit. Keep protein around 135g/day across 3 filling meals. Drink 3.2L water daily.',
    whoCanDo: ['Adults ready for 40 min/day', 'People wanting predictable fat loss', 'Home athletes with no equipment'],
    whoShouldNotDo: ['Individuals with severe foot/ankle pain preventing walking', 'Anyone on medically restricted low-calorie diets without supervision'],
    tags: ['no-equipment', '10k-steps', 'fat-shred', 'intermediate', '8-weeks', 'walking'],
    days: [
      { title: 'Upper Body Strength Circuit', focus: 'Chest, Triceps & Posture', dayType: 'workout', exercises: [
        { k: 'standardPushUp', sets: 4, reps: '12', rest: 60, rpe: 7, cue: 'Full chest depth, controlled lock', easy: 'Kneeling push-up', hard: 'Decline push-up' },
        { k: 'closeGripPushUp', sets: 3, reps: '10', rest: 60, rpe: 7, cue: 'Elbows scrape ribs tightly', easy: 'Close-grip knee push-up', hard: 'Diamond push-up' },
        { k: 'scapulaPushUp', sets: 3, reps: '15', rest: 45, rpe: 6, cue: 'Protract and retract smoothly', easy: 'Kneeling version', hard: 'Push-up plus' },
        { k: 'shoulderTapPushUp', sets: 3, reps: '12 total', rest: 45, rpe: 7, cue: 'Wide feet for zero sway', easy: 'High plank taps', hard: '16 total' },
        { k: 'lowerBackCurl', sets: 3, reps: '12', rest: 45, rpe: 6, cue: 'Squeeze upper back cleanly', easy: '8 reps', hard: 'Pause 2s at top' },
      ]},
      { title: 'Lower Body Volume + Glutes', focus: 'Quads, Hamstrings & Calves', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 4, reps: '18', rest: 60, rpe: 7, cue: 'Hips below knees, drive heels', easy: '12 reps', hard: '25 reps' },
        { k: 'walkingLunges', sets: 3, reps: '12 each', rest: 60, rpe: 8, cue: 'Long controlled stride', easy: 'Stationary lunge', hard: '15 each' },
        { k: 'curtsyLunge', sets: 3, reps: '10 each', rest: 45, rpe: 7, cue: 'Front knee stable', easy: 'Shallow curtsy', hard: 'Add pulse at bottom' },
        { k: 'gluteBridgeMarch', sets: 3, reps: '12 each', rest: 45, rpe: 7, cue: 'Zero hip drop', easy: 'Regular bridge', hard: '16 each' },
        { k: 'oneLegCalfRaise', sets: 3, reps: '15 each', rest: 40, rpe: 7, cue: 'Full pause at top', easy: 'Two-leg calf raise', hard: '20 each' },
      ]},
      { title: '10K Steps + Active Mobility', focus: 'Zone-2 Walking & Joints', dayType: 'active_recovery', exercises: [
        { k: 'dynamicChest', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Open chest gently', easy: 'Smaller arc', hard: 'Slow 3s pause' },
        { k: 'quadStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Gentle thigh lengthening', easy: 'Partial pull', hard: '60s each' },
        { k: 'spineStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Reach smoothly, exhale', easy: 'Bent knees', hard: 'Full fold' },
      ], note: 'Focus on hitting 10,000+ steps today through brisk morning + evening walks.'},
      { title: 'Full Body Metabolic Conditioning', focus: 'Fat Burn & Stamina', dayType: 'workout', exercises: [
        { k: 'jumpingJacks', sets: 4, reps: '45s', rest: 30, rpe: 8, isCardio: true, cue: 'Consistent tempo', easy: 'Step jacks', hard: 'Star jumps' },
        { k: 'airSquat', sets: 4, reps: '20', rest: 45, rpe: 8, cue: 'Quick upright drive', easy: '14 reps', hard: 'Jump squat' },
        { k: 'mountainClimbers', sets: 4, reps: '40s', rest: 30, rpe: 8, isCardio: true, cue: 'Rapid alternate knee drive', easy: 'Slow step climbers', hard: '50s fast' },
        { k: 'pushUpSidePlank', sets: 3, reps: '8 total', rest: 60, rpe: 8, cue: 'Rotate chest cleanly open', easy: 'Knee push-up + side reach', hard: '12 total' },
        { k: 'highKnees', sets: 3, reps: '35s', rest: 40, rpe: 8, isCardio: true, cue: 'Stay tall, pump arms', easy: 'High march', hard: '45s sprint' },
      ]},
      { title: 'Core & Posture Reinforcement', focus: 'Abs & Lower Back', dayType: 'workout', exercises: [
        { k: 'plank', sets: 4, reps: '40s', rest: 45, rpe: 7, cue: 'Solid straight line', easy: '25s plank', hard: '60s plank' },
        { k: 'bicycleCrunches', sets: 3, reps: '24 total', rest: 45, rpe: 7, cue: 'Slow squeeze, zero pulling', easy: '14 total', hard: '32 total' },
        { k: 'deadBug', sets: 3, reps: '12 each', rest: 45, rpe: 7, cue: 'Press lower back down', easy: 'Bent-knee tap', hard: 'Slow 4s out' },
        { k: 'flutterKicks', sets: 3, reps: '35s', rest: 40, rpe: 7, cue: 'Small controlled kicks', easy: 'Higher legs', hard: '45s low' },
        { k: 'hyperextension', sets: 3, reps: '12', rest: 45, rpe: 6, cue: 'Smooth lift, eyes to floor', easy: '8 reps', hard: '2s pause top' },
      ]},
      { title: '60-Min Weekend Long Walk', focus: 'Aerobic Endurance', dayType: 'active_recovery', exercises: [
        { k: 'ankleCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Warm joints pre-walk', easy: 'Seated', hard: 'Standing' },
        { k: 'butterflyPose', sets: 2, reps: '60s', rest: 20, rpe: 3, cue: 'Open hips after long walk', easy: 'Gentle sit', hard: 'Forward hinge' },
      ], note: 'Walk 60 continuous minutes (can split 30+30 if needed) to bank huge weekly calorie burn.'},
      { title: 'Full Rest & Recovery', focus: 'Reset & Reassess', dayType: 'rest', isRestDay: true, note: 'Complete rest from training. Prioritize protein, water, and 8 hours sleep.' },
    ],
  },

  {
    key: 'bw-04-hiit-metabolic-meltdown',
    title: 'HIIT Metabolic Burn',
    category: 'HIIT & Conditioning',
    goal: 'Lose Weight',
    difficulty: 'Intermediate',
    durationWeeks: 6,
    durationMonths: 1.5,
    daysPerWeek: 5,
    programLevel: 'Driven',
    isExtremeProgram: false,
    targetAudience: 'Fit beginners to intermediate trainees wanting maximum calorie burn in 25–30 intense minutes',
    minAge: 18, maxAge: 50, minBMI: 20, maxBMI: 38, minWeightKg: 50, maxWeightKg: 120,
    dailyTimeMinutes: 30,
    dailyStepsTarget: 8000,
    minCalories: 1650, maxCalories: 2000, mealsPerDay: 3, waterTargetLiters: 3.3,
    proteinG: 135, carbsG: 185, fatG: 55,
    cardio: { hasWalking: true, hasRunning: true, description: 'Bodyweight HIIT intervals + easy recovery walks', dailyMinutes: 25, saturdayMinutes: 35, intervalRounds: 8, effortRPE: 'RPE 8 - 9' },
    expectedLoss: { minKg: 2.0, maxKg: 3.5, note: 'High EPOC (afterburn effect) + daily walking drives rapid conditioning and fat loss when paired with a consistent deficit.' },
    evidenceBase: 'Sports science trials show HIIT produces comparable or greater visceral fat reduction and VO2max gains in ~40% less time than steady-state cardio alone (when recovery days are respected).',
    inspiredByApps: ['Freeletics (High-Intensity Bodyweight)', 'Nike Training Club (MetCon)'],
    description: '6-week (1.5 month) zero-equipment metabolic HIIT program inspired by Freeletics-style bodyweight conditioning. Built with work-to-rest intervals (40s work / 20s rest) and mandatory recovery days so joints stay safe.',
    nutritionNotes: '1,650–2,000 kcal/day. Keep carbohydrates slightly higher around HIIT days (banana, oats, rice, roti) so output stays high, plus 1.6 g/kg protein daily.',
    whoCanDo: ['Healthy adults 18–50', 'People comfortable with burpees, jumps, and planks', 'Anyone short on time wanting intense cardio'],
    whoShouldNotDo: ['People with uncontrolled BP, heart disease, or knee/ankle injuries', 'Complete beginners with BMI 38+ (start with Fat Loss Kickstart instead)'],
    tags: ['no-equipment', 'hiit', 'metabolic', 'fat-burn', 'freeletics-style', '6-weeks'],
    days: [
      { title: 'Tabata Total Body Burn', focus: 'EPOC & Conditioning', dayType: 'workout', exercises: [
        { k: 'burpees', sets: 4, reps: '35s', rest: 25, rpe: 9, isCardio: true, cue: 'Chest flat, explosive hop up', easy: 'Step-back burpee (no jump)', hard: 'Jack burpee' },
        { k: 'jumpSquat', sets: 4, reps: '30s', rest: 30, rpe: 8, isCardio: true, cue: 'Land quietly into squat', easy: 'Fast air squat', hard: '40s jump squat' },
        { k: 'mountainClimbers', sets: 4, reps: '40s', rest: 20, rpe: 8, isCardio: true, cue: 'Fast straight knee drive', easy: 'Steady climbers', hard: 'Cross-body fast' },
        { k: 'highKnees', sets: 4, reps: '35s', rest: 25, rpe: 9, isCardio: true, cue: 'Pump arms hard', easy: 'March in place', hard: '45s max speed' },
        { k: 'plank', sets: 3, reps: '45s', rest: 30, rpe: 7, cue: 'Control heart rate breathing', easy: 'Knee plank', hard: '60s plank' },
      ]},
      { title: 'Active Walk & Hip Mobility', focus: 'Lactate Flush & Recovery', dayType: 'active_recovery', exercises: [
        { k: 'butterflyPose', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Slow nasal inhales', easy: 'Gentle hold', hard: 'Forward fold' },
        { k: 'ironCrossStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Release hips and lower back', easy: 'Bent knee', hard: 'Hold 60s' },
        { k: 'upperBackStretch', sets: 2, reps: '40s', rest: 20, rpe: 3, cue: 'Spread shoulder blades wide', easy: 'Gentle hug', hard: 'Deep breathe' },
      ], note: 'Take a relaxing 25–30 min walk. Keep effort easy (RPE 3–4) to recover for tomorrow’s HIIT.'},
      { title: 'Upper Body Speed + Core HIIT', focus: 'Push Conditioning & Abs', dayType: 'workout', exercises: [
        { k: 'standardPushUp', sets: 4, reps: '14', rest: 40, rpe: 8, cue: 'Crisp full reps', easy: 'Kneeling push-up', hard: 'Plyo push-up' },
        { k: 'skaterHops', sets: 4, reps: '40s', rest: 20, rpe: 8, isCardio: true, cue: 'Stick landing 1 beat', easy: 'Side step touch', hard: 'Explosive wide hop' },
        { k: 'bicycleCrunches', sets: 4, reps: '35s', rest: 25, rpe: 8, cue: 'Fast clean rotation', easy: 'Slow 20s', hard: '45s non-stop' },
        { k: 'shoulderTapPushUp', sets: 3, reps: '12 total', rest: 40, rpe: 8, cue: 'Zero hip tilt', easy: 'High plank tap', hard: '16 total' },
        { k: 'starJumps', sets: 3, reps: '30s', rest: 30, rpe: 9, isCardio: true, cue: 'Soft landing, wide arms', easy: 'Jumping jacks', hard: '40s non-stop' },
      ]},
      { title: 'Lower Body Power Intervals', focus: 'Explosive Legs', dayType: 'workout', exercises: [
        { k: 'lungeWithJump', sets: 4, reps: '30s', rest: 30, rpe: 9, isCardio: true, cue: 'Soft shock absorption', easy: 'Alternating lunges', hard: '40s jump lunges' },
        { k: 'scissorJumps', sets: 4, reps: '35s', rest: 25, rpe: 8, isCardio: true, cue: 'Light balls of feet', easy: 'Step jacks', hard: '45s speed' },
        { k: 'bearCrawl', sets: 3, reps: '40s', rest: 30, rpe: 8, isCardio: true, cue: 'Knees 2 inches off floor', easy: 'Bear hold 25s', hard: 'Forward & back 50s' },
        { k: 'gluteBridge', sets: 3, reps: '20', rest: 40, rpe: 7, cue: 'Strong hamstring squeeze', easy: '12 reps', hard: 'Bridge march' },
        { k: 'flutterKicks', sets: 3, reps: '40s', rest: 25, rpe: 8, cue: 'Lower back anchored', easy: 'Bent knees', hard: '50s crisp' },
      ]},
      { title: 'Complete Rest Day', focus: 'CNS Recovery', dayType: 'rest', isRestDay: true, note: 'Zero high-intensity work. Hydrate, stretch 5 minutes, and get 8 hours sleep.' },
      { title: 'Weekend Sweat Finisher', focus: 'Full Body AMRAP Style', dayType: 'workout', exercises: [
        { k: 'jackBurpee', sets: 4, reps: '10', rest: 45, rpe: 9, isCardio: true, cue: 'Steady breathing, crisp form', easy: 'Standard burpee', hard: '15 reps' },
        { k: 'airSquat', sets: 4, reps: '25', rest: 40, rpe: 8, cue: 'Full hip extension', easy: '15 reps', hard: 'Jump squat' },
        { k: 'plank', sets: 3, reps: '50s', rest: 30, rpe: 8, cue: 'Zero sag, steady inhale', easy: '30s plank', hard: 'Push-up to side plank' },
        { k: 'jumpingJacks', sets: 3, reps: '45s', rest: 30, rpe: 8, isCardio: true, cue: 'Smooth rhythm', easy: 'Step jacks', hard: 'Star jumps' },
      ]},
      { title: 'Full Rest & Reset', focus: 'Recovery & Prep', dayType: 'rest', isRestDay: true, note: 'Light walk only. Check weekly weight average and energy.' },
    ],
  },

  {
    key: 'bw-05-extreme-90-day-transformation',
    title: '90-Day Transformation',
    category: 'Weight Loss',
    goal: 'Lose Weight',
    difficulty: 'Advanced',
    durationWeeks: 12,
    durationMonths: 3,
    daysPerWeek: 6,
    programLevel: 'Driven',
    isExtremeProgram: true,
    targetAudience: 'Committed individuals ready for a complete 3-month zero-equipment fat loss & conditioning transformation',
    minAge: 18, maxAge: 48, minBMI: 24, maxBMI: 38, minWeightKg: 58, maxWeightKg: 130,
    dailyTimeMinutes: 45,
    dailyStepsTarget: 10000,
    minCalories: 1650, maxCalories: 2050, mealsPerDay: 4, waterTargetLiters: 3.5,
    proteinG: 145, carbsG: 185, fatG: 55,
    cardio: { hasWalking: true, hasRunning: true, description: '10,000 daily steps + 2x/wk brisk walk/jog intervals + Saturday long walk', dailyMinutes: 35, saturdayMinutes: 55, intervalRounds: 6, effortRPE: 'RPE 7 - 9' },
    expectedLoss: { minKg: 2.5, maxKg: 3.8, note: 'Safe 90-day target: 6–10 kg total fat loss with visible muscle definition, built around 2 scheduled deload weeks (Weeks 4 & 8).' },
    evidenceBase: '12-week periodized mesocycles with scheduled deloads prevent overtraining and cortisol burnout, matching NSCA/ACSM progressive overload principles for maximum body recomposition.',
    inspiredByApps: ['Freeletics (12-Week Journey)', 'Darebee (90-Day Transformation)', 'Nike Training Club'],
    description: 'Complete 12-week (3 month) flagship transformation program with zero equipment. Divided into 3 periodized monthly blocks (Foundation → Overload → Peak Conditioning) with built-in deload weeks (Week 4 & Week 8), daily walking targets, and 4-meal calorie structure.',
    nutritionNotes: '1,650–2,050 kcal/day across 4 protein-anchored meals. Target 1.7–2.0 g/kg protein to protect muscle mass over the full 90 days. Add one maintenance refeed meal every 14 days if feeling deeply fatigued.',
    whoCanDo: ['Healthy adults 18–48 with basic fitness base', 'People able to train 45 min/day, 6 days/week'],
    whoShouldNotDo: ['Heart/BP/asthma/joint conditions without doctor approval', 'Complete beginners (do the 4-Week Kickstart first)'],
    tags: ['no-equipment', '90-day', 'transformation', 'advanced', '12-weeks', 'fat-loss'],
    days: [
      { title: 'Push Strength & Chest Power', focus: 'Chest, Shoulders & Triceps', dayType: 'workout', exercises: [
        { k: 'declinePushUp', sets: 4, reps: '12', rest: 60, rpe: 8, cue: 'Feet elevated, lower chest slow', easy: 'Standard push-up', hard: '15 reps slow tempo' },
        { k: 'standardPushUp', sets: 4, reps: '15', rest: 60, rpe: 8, cue: 'Full ROM, elbows 45°', easy: '10 reps', hard: '20 reps' },
        { k: 'diamondPushUp', sets: 3, reps: '10', rest: 60, rpe: 8, cue: 'Hands form diamond under chest', easy: 'Close-grip knee push-up', hard: '15 reps' },
        { k: 'hinduPushUp', sets: 3, reps: '10', rest: 60, rpe: 8, cue: 'Smooth scoop for shoulders', easy: 'Pike hold + knee push-up', hard: '15 reps' },
        { k: 'pushUpSidePlank', sets: 3, reps: '10 total', rest: 45, rpe: 8, cue: 'Balance top arm vertically', easy: 'Knee push-up + twist', hard: '14 total' },
      ]},
      { title: 'Lower Body Volume & Power', focus: 'Quads, Glutes & Hamstrings', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 4, reps: '25', rest: 60, rpe: 8, cue: 'Deep controlled squat', easy: '15 reps', hard: '30 reps' },
        { k: 'jumpSquat', sets: 3, reps: '12', rest: 60, rpe: 9, isCardio: true, cue: 'Soft landing into next rep', easy: 'Fast air squat', hard: '18 reps' },
        { k: 'walkingLunges', sets: 4, reps: '14 each', rest: 60, rpe: 8, cue: 'Back knee taps lightly', easy: '10 each', hard: 'Lunge with jump' },
        { k: 'gluteBridgeMarch', sets: 3, reps: '14 each', rest: 45, rpe: 7, cue: 'Level hips throughout', easy: 'Regular bridge', hard: 'Single-leg bridge' },
        { k: 'oneLegCalfRaise', sets: 4, reps: '18 each', rest: 40, rpe: 7, cue: 'Full stretch and squeeze', easy: 'Two-leg calf raise', hard: '25 each' },
      ]},
      { title: 'HIIT Cardio + Core Shred', focus: 'Metabolic Burn & Abs', dayType: 'workout', exercises: [
        { k: 'burpees', sets: 4, reps: '40s', rest: 30, rpe: 9, isCardio: true, cue: 'Steady ruthless rhythm', easy: 'Step-back burpee', hard: 'Jack burpee' },
        { k: 'highKnees', sets: 4, reps: '40s', rest: 20, rpe: 8, isCardio: true, cue: 'Drive knees above hips', easy: 'Fast march', hard: '50s max' },
        { k: 'mountainClimbers', sets: 4, reps: '45s', rest: 20, rpe: 8, isCardio: true, cue: 'Flat back, rapid feet', easy: 'Slow climbers', hard: 'Cross-body fast' },
        { k: 'bicycleCrunches', sets: 3, reps: '30 total', rest: 40, rpe: 8, cue: 'Elbow to opposite knee', easy: '20 total', hard: '40 total' },
        { k: 'flutterKicks', sets: 3, reps: '45s', rest: 35, rpe: 8, cue: 'Anchored lower back', easy: '30s bent knee', hard: '60s crisp' },
      ]},
      { title: 'Active Recovery Walk & Mobility', focus: 'Joint Longevity', dayType: 'active_recovery', exercises: [
        { k: 'neckSideStretch', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Relax trapezius', easy: 'Gentle tilt', hard: 'Hold 45s' },
        { k: 'kneelingLatStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Deep slow exhale', easy: 'Gentle reach', hard: '60s' },
        { k: 'ironCrossStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Shoulders grounded', easy: 'Bent knee', hard: '60s' },
        { k: 'quadStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Hips aligned', easy: 'Partial pull', hard: '60s' },
      ], note: 'Take a 35-min easy walk today. 10,000 total steps.'},
      { title: 'Full Body Calisthenics Circuit', focus: 'Stamina & Muscle Retention', dayType: 'workout', exercises: [
        { k: 'archerPushUp', sets: 3, reps: '8 each', rest: 60, rpe: 8, cue: 'One arm straight out to side', easy: 'Wide push-up', hard: '12 each' },
        { k: 'bearCrawl', sets: 4, reps: '40s', rest: 40, rpe: 8, isCardio: true, cue: 'Opposite hand/foot move together', easy: 'Bear hold 30s', hard: '55s continuous' },
        { k: 'skaterHops', sets: 4, reps: '45s', rest: 30, rpe: 8, isCardio: true, cue: 'Lateral power & stability', easy: 'Lateral step touch', hard: 'Wide jump' },
        { k: 'deadBug', sets: 3, reps: '14 each', rest: 40, rpe: 7, cue: 'Core locked tight', easy: '10 each', hard: 'Slow 4s pause' },
        { k: 'hyperextension', sets: 3, reps: '15', rest: 40, rpe: 7, cue: 'Smooth posterior chain lift', easy: '10 reps', hard: 'Hold 3s top' },
      ]},
      { title: '55-Min Endurance Walk/Jog + Core', focus: 'VO2max & Fat Loss', dayType: 'active_recovery', exercises: [
        { k: 'shortStrideRun', sets: 6, reps: '60s', rest: 60, rpe: 8, isCardio: true, cue: 'Alternate 1 min jog / 1 min brisk walk', easy: 'Brisk walk only', hard: '90s jog intervals' },
        { k: 'plank', sets: 3, reps: '60s', rest: 40, rpe: 8, cue: 'Rock-solid core line', easy: '35s plank', hard: '90s plank' },
        { k: 'butterflyPose', sets: 2, reps: '60s', rest: 20, rpe: 3, cue: 'Open hips & breathe', easy: 'Gentle sit', hard: 'Forward fold' },
      ], note: 'Finish with a 35–40 min steady walk so total weekend session reaches ~55 minutes.'},
      { title: 'Complete Rest & Recovery', focus: 'Growth & Weekly Review', dayType: 'rest', isRestDay: true, note: 'Rest fully. Track morning weight trend, waist cm, push-up max, and sleep quality.' },
    ],
  },

  {
    key: 'bw-06-bodyweight-muscle-builder',
    title: 'Bodyweight Muscle',
    category: 'Strength & Muscle',
    goal: 'Build Muscle',
    difficulty: 'Intermediate',
    durationWeeks: 8,
    durationMonths: 2,
    daysPerWeek: 5,
    programLevel: 'Steady',
    isExtremeProgram: false,
    targetAudience: 'People wanting visible lean muscle tone and strength at home without dumbbells or gym machines',
    minAge: 16, maxAge: 60, minBMI: 17, maxBMI: 32, minWeightKg: 45, maxWeightKg: 120,
    dailyTimeMinutes: 40,
    dailyStepsTarget: 7500,
    minCalories: 2300, maxCalories: 2650, mealsPerDay: 4, waterTargetLiters: 3.2,
    proteinG: 145, carbsG: 300, fatG: 72,
    cardio: { hasWalking: true, hasRunning: false, description: 'Easy 20-min walk daily for digestion & recovery (no heavy cardio)', dailyMinutes: 20, saturdayMinutes: 30, intervalRounds: 0, effortRPE: 'RPE 4' },
    expectedLoss: { minKg: 0, maxKg: 0, note: 'Muscle-building surplus plan: expect +0.25 to +0.5 kg/week healthy lean mass gain (+1 to +2 kg/month) with minimal fat.' },
    evidenceBase: 'Peer-reviewed hypertrophy research confirms mechanical tension + close-to-failure sets (RPE 7–9) build equal muscle from bodyweight calisthenics as weights when progressive tempo and leverage variations are used.',
    inspiredByApps: ['Calistree', 'Nike Training Club (Bodyweight Strength)', 'Darebee'],
    description: '8-week (2 month) pure calisthenics hypertrophy program using progressive leverage (incline → standard → decline → archer push-ups), slow eccentric tempos (3-1-1), and structured muscle-group splits—zero equipment required.',
    nutritionNotes: 'Eat in a clean surplus: 2,300–2,650 kcal/day (+250–350 kcal above maintenance). Hit 1.6–2.0 g protein/kg/day (145g+) and plenty of complex carbs (rice, roti, oats, potatoes, bananas) to fuel progressive overload.',
    whoCanDo: ['Teen/adult beginners to intermediates', 'Hardgainers wanting home muscle gain', 'Anyone training strictly bodyweight'],
    whoShouldNotDo: ['People with acute shoulder/wrist/knee injury without rehab clearance'],
    tags: ['no-equipment', 'muscle-building', 'hypertrophy', 'calisthenics', '8-weeks', 'home-workout'],
    days: [
      { title: 'Chest, Shoulders & Triceps (Push A)', focus: 'Upper Body Push', dayType: 'workout', exercises: [
        { k: 'declinePushUp', sets: 4, reps: '10', rest: 75, rpe: 8, tempo: '3-1-1', cue: 'Slow 3s lower for maximum tension', easy: 'Standard push-up', hard: '14 reps slow' },
        { k: 'standardPushUp', sets: 4, reps: '12', rest: 75, rpe: 8, tempo: '3-1-1', cue: 'Full chest touch, explode up', easy: 'Kneeling push-up', hard: '18 reps' },
        { k: 'diamondPushUp', sets: 3, reps: '10', rest: 60, rpe: 8, tempo: '2-1-1', cue: 'Triceps drive straight up', easy: 'Close-grip knee push-up', hard: '15 reps' },
        { k: 'hinduPushUp', sets: 3, reps: '10', rest: 60, rpe: 8, cue: 'Deep shoulder stretch & press', easy: 'Pike press prep', hard: '14 reps' },
        { k: 'scapulaPushUp', sets: 3, reps: '15', rest: 45, rpe: 7, cue: 'Serratus & shoulder health', easy: 'Kneeling', hard: 'Push-up plus' },
      ]},
      { title: 'Quads, Glutes & Calves (Legs A)', focus: 'Lower Body Hypertrophy', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 4, reps: '20', rest: 60, rpe: 8, tempo: '3-1-1', cue: 'Slow down, pause 1s at bottom', easy: '12 reps', hard: '25 slow reps' },
        { k: 'walkingLunges', sets: 4, reps: '12 each', rest: 75, rpe: 8, tempo: '2-1-1', cue: 'Drive hard through front heel', easy: 'Stationary lunge', hard: '16 each' },
        { k: 'curtsyLunge', sets: 3, reps: '12 each', rest: 60, rpe: 8, cue: 'Glute medius burn', easy: 'Shallow curtsy', hard: '16 each' },
        { k: 'gluteBridge', sets: 4, reps: '18', rest: 45, rpe: 8, tempo: '2-2-1', cue: '2s hard glute squeeze at top', easy: '12 reps', hard: 'Bridge march' },
        { k: 'oneLegCalfRaise', sets: 4, reps: '16 each', rest: 45, rpe: 8, tempo: '2-1-2', cue: 'Full calf peak contraction', easy: 'Two-leg raise', hard: '22 each' },
      ]},
      { title: 'Rest + Easy Walk & Posture', focus: 'Muscle Repair', dayType: 'rest', isRestDay: true, note: 'Muscles grow during rest! Eat all 4 protein meals, walk 20 minutes leisurely, and sleep 8 hours.' },
      { title: 'Upper Body Push B + Posterior Chain', focus: 'Arms, Chest & Lower Back', dayType: 'workout', exercises: [
        { k: 'archerPushUp', sets: 3, reps: '8 each', rest: 75, rpe: 9, cue: 'Shift weight onto working pec', easy: 'Wide-grip push-up', hard: '10 each slow' },
        { k: 'closeGripPushUp', sets: 4, reps: '12', rest: 60, rpe: 8, tempo: '3-0-1', cue: 'Elbows tucked to ribs', easy: 'Close-grip knee push-up', hard: '16 reps' },
        { k: 'shoulderTapPushUp', sets: 3, reps: '14 total', rest: 60, rpe: 8, cue: 'Rigid core & shoulder stability', easy: 'High plank tap', hard: '18 total' },
        { k: 'lowerBackCurl', sets: 4, reps: '14', rest: 45, rpe: 7, cue: 'Squeeze upper back tightly', easy: '10 reps', hard: '3s pause top' },
        { k: 'hyperextension', sets: 3, reps: '14', rest: 45, rpe: 7, cue: 'Controlled spinal erector work', easy: '10 reps', hard: 'Hold 3s' },
      ]},
      { title: 'Legs B + Core Thickness', focus: 'Unilateral Legs & Abs', dayType: 'workout', exercises: [
        { k: 'pistolSquat', sets: 3, reps: '6 each', rest: 75, rpe: 9, cue: 'Control the lowering slowly', easy: 'Split squat hold', hard: '10 each' },
        { k: 'forwardLunge', sets: 4, reps: '12 each', rest: 60, rpe: 8, cue: 'Crisp knee track', easy: '8 each', hard: 'Jump lunge' },
        { k: 'gluteBridgeMarch', sets: 3, reps: '14 each', rest: 45, rpe: 8, cue: 'Hamstring & glute tension', easy: 'Regular bridge', hard: '18 each' },
        { k: 'plank', sets: 3, reps: '45s', rest: 45, rpe: 8, cue: 'Brace abs like a shield', easy: '30s plank', hard: '60s plank' },
        { k: 'bicycleCrunches', sets: 3, reps: '24 total', rest: 45, rpe: 8, cue: 'Slow squeeze per rep', easy: '16 total', hard: '32 total' },
      ]},
      { title: 'Active Mobility Walk', focus: 'Joint Recovery', dayType: 'active_recovery', exercises: [
        { k: 'chestShoulderStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Release tight pecs', easy: 'Gentle reach', hard: '60s' },
        { k: 'overheadTricepsStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Soft neck posture', easy: 'Light bend', hard: '60s' },
        { k: 'quadStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Open front thighs', easy: 'Partial pull', hard: '60s' },
      ], note: 'Take a relaxed 30-min outdoor walk. No exhausting cardio so surplus calories go toward muscle repair.'},
      { title: 'Full Rest', focus: 'Growth & Meal Prep', dayType: 'rest', isRestDay: true, note: 'Rest fully and check weekly average body weight (aim +0.25–0.5 kg/wk).' },
    ],
  },

  {
    key: 'bw-07-lean-calisthenics-foundation',
    title: 'Calisthenics Basics',
    category: 'Calisthenics',
    goal: 'General Fitness',
    difficulty: 'Beginner',
    durationWeeks: 12,
    durationMonths: 3,
    daysPerWeek: 4,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'Beginners who want to master true bodyweight control: push-ups, squats, planks, lunges, and mobility',
    minAge: 16, maxAge: 65, minBMI: 17, maxBMI: 36, minWeightKg: 45, maxWeightKg: 130,
    dailyTimeMinutes: 35,
    dailyStepsTarget: 7500,
    minCalories: 1950, maxCalories: 2250, mealsPerDay: 3, waterTargetLiters: 2.8,
    proteinG: 125, carbsG: 240, fatG: 65,
    cardio: { hasWalking: true, hasRunning: false, description: 'Daily 20-min brisk walk + weekend 35-min walk', dailyMinutes: 20, saturdayMinutes: 35, intervalRounds: 0, effortRPE: 'RPE 4 - 5' },
    expectedLoss: { minKg: 0.5, maxKg: 1.5, note: 'Recomposition focus: expect noticeably better strength (double your push-ups & plank time in 12 weeks) and leaner tone.' },
    evidenceBase: 'Structured motor-learning progression (3 months) builds tendon resilience, neuromuscular strength, and lifelong calisthenics habits without joint overload.',
    inspiredByApps: ['Calistree', 'Darebee (Foundation)', 'Nike Training Club'],
    description: '12-week (3 month) step-by-step bodyweight mastery program. Progresses naturally from kneeling/incline push-ups and air squats to archer/diamond push-ups, Hindu push-ups, pistol progressions, and 60s+ planks.',
    nutritionNotes: 'Eat near maintenance (1,950–2,250 kcal/day) with 125g+ protein to build lean functional muscle and lose excess body fat simultaneously.',
    whoCanDo: ['Beginners aged 16–65', 'Anyone wanting true functional strength without a gym'],
    whoShouldNotDo: ['Acute joint injuries without physician clearance'],
    tags: ['no-equipment', 'calisthenics', 'foundation', '12-weeks', 'beginner', 'functional'],
    days: [
      { title: 'Calisthenics Skill A (Push & Core)', focus: 'Push-Up & Plank Progression', dayType: 'workout', exercises: [
        { k: 'inclinePushUp', sets: 3, reps: '12', rest: 60, rpe: 6, cue: 'Perfect straight plank body', easy: '8 reps', hard: 'Standard push-up' },
        { k: 'scapulaPushUp', sets: 3, reps: '12', rest: 45, rpe: 6, cue: 'Lock elbows, glide shoulder blades', easy: 'Kneeling', hard: 'Push-up plus' },
        { k: 'plank', sets: 3, reps: '30s', rest: 45, rpe: 7, cue: 'Glutes & abs 100% locked', easy: '20s knee plank', hard: '45s plank' },
        { k: 'deadBug', sets: 3, reps: '8 each', rest: 45, rpe: 6, cue: 'Zero back arch', easy: 'Bent knees', hard: '12 each' },
      ]},
      { title: 'Walk & Joint Mobility', focus: 'Wrists, Shoulders & Hips', dayType: 'active_recovery', exercises: [
        { k: 'wristCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Warm wrists for floor work', easy: 'Slow gentle', hard: 'Full range' },
        { k: 'armCircles', sets: 2, reps: '40s', rest: 20, rpe: 3, cue: 'Full shoulder circles', easy: 'Small circles', hard: 'Large controlled' },
        { k: 'butterflyPose', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Relax hips completely', easy: 'Gentle sit', hard: 'Lean forward' },
      ], note: 'Walk 20–25 minutes briskly today.'},
      { title: 'Calisthenics Skill B (Legs & Balance)', focus: 'Squat & Lunge Control', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 3, reps: '15', rest: 60, rpe: 7, cue: 'Flat heels, chest proud', easy: '10 reps', hard: '20 slow reps' },
        { k: 'forwardLunge', sets: 3, reps: '8 each', rest: 60, rpe: 7, cue: 'Stepping balance control', easy: 'Shallow split squat', hard: 'Walking lunges' },
        { k: 'gluteBridge', sets: 3, reps: '15', rest: 45, rpe: 6, cue: 'Strong hip lockout', easy: '10 reps', hard: 'Bridge march' },
        { k: 'oneLegCalfRaise', sets: 3, reps: '12 each', rest: 40, rpe: 6, cue: 'Full ankle strength', easy: 'Two-leg raise', hard: '18 each' },
      ]},
      { title: 'Complete Rest', focus: 'Recovery', dayType: 'rest', isRestDay: true, note: 'Rest and hydrate. Take an easy 15-min walk if desired.' },
      { title: 'Calisthenics Flow & Endurance', focus: 'Full Body Control', dayType: 'workout', exercises: [
        { k: 'standardPushUp', sets: 3, reps: '8', rest: 60, rpe: 7, cue: 'Full depth chest to floor', easy: 'Kneeling push-up', hard: '14 reps' },
        { k: 'curtsyLunge', sets: 3, reps: '10 each', rest: 60, rpe: 7, cue: 'Balance & hip control', easy: 'Shallow step', hard: '14 each' },
        { k: 'bearCrawl', sets: 3, reps: '30s', rest: 45, rpe: 7, isCardio: true, cue: 'Total-body coordination', easy: 'Bear hold 20s', hard: '45s crawl' },
        { k: 'hyperextension', sets: 3, reps: '10', rest: 45, rpe: 6, cue: 'Back extension control', easy: '8 reps', hard: '15 reps' },
      ]},
      { title: 'Weekend Core + Long Walk', focus: 'Endurance & Flexibility', dayType: 'workout', exercises: [
        { k: 'bicycleCrunches', sets: 3, reps: '18 total', rest: 45, rpe: 7, cue: 'Controlled rotation', easy: '12 total', hard: '26 total' },
        { k: 'sidePlankHipAdduction', sets: 2, reps: '8 each', rest: 45, rpe: 7, cue: 'Keep top hip stacked', easy: 'Side plank knee hold', hard: '12 each' },
        { k: 'spineStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Cool down gently', easy: 'Soft bend', hard: 'Hold 60s' },
      ], note: 'Complete a 35-min brisk walk after the session.'},
      { title: 'Full Rest', focus: 'Weekly Reset', dayType: 'rest', isRestDay: true, note: 'Rest fully and log your max clean push-ups & plank hold every 4 weeks!' },
    ],
  },

  {
    key: 'bw-08-upper-body-arm-sculpt',
    title: 'Upper Body Sculpt',
    category: 'Strength & Muscle',
    goal: 'Build Muscle',
    difficulty: 'Intermediate',
    durationWeeks: 6,
    durationMonths: 1.5,
    daysPerWeek: 4,
    programLevel: 'Steady',
    isExtremeProgram: false,
    targetAudience: 'Anyone wanting toned arms, broader shoulders, sculpted chest, and strong upper back without weights',
    minAge: 16, maxAge: 60, minBMI: 17, maxBMI: 34, minWeightKg: 45, maxWeightKg: 120,
    dailyTimeMinutes: 30,
    dailyStepsTarget: 7500,
    minCalories: 2050, maxCalories: 2350, mealsPerDay: 3, waterTargetLiters: 2.9,
    proteinG: 130, carbsG: 245, fatG: 65,
    cardio: { hasWalking: true, hasRunning: false, description: 'Daily 20-min brisk walk for recovery & health', dailyMinutes: 20, saturdayMinutes: 30, intervalRounds: 0, effortRPE: 'RPE 4 - 5' },
    expectedLoss: { minKg: 0, maxKg: 0.8, note: 'Upper body toning & strength focus: noticeable arm/chest definition and posture lift in 6 weeks.' },
    evidenceBase: 'Varied grip angles (wide, standard, close, diamond, decline) recruit all heads of the triceps, pectorals, and anterior/medial deltoids effectively without external weights.',
    inspiredByApps: ['FitOn (Arms & Upper Body)', 'Nike Training Club', 'Darebee'],
    description: '6-week (1.5 month) zero-equipment upper body sculpting plan targeting chest, shoulders, triceps, and posture-building upper back muscles using smart push-up angles and isometric holds.',
    nutritionNotes: '2,050–2,350 kcal/day with 130g+ protein daily. Adjust down 300 kcal if aiming for leaner arm definition while keeping protein high.',
    whoCanDo: ['Adults & teens 16–60', 'Home trainees targeting upper body tone'],
    whoShouldNotDo: ['Active rotator cuff tears or wrist fractures'],
    tags: ['no-equipment', 'upper-body', 'arms', 'chest', 'shoulders', '6-weeks'],
    days: [
      { title: 'Chest & Front Shoulder Focus', focus: 'Pecs & Deltoids', dayType: 'workout', exercises: [
        { k: 'declinePushUp', sets: 4, reps: '10', rest: 60, rpe: 8, cue: 'Upper chest target', easy: 'Standard push-up', hard: '14 reps' },
        { k: 'standardPushUp', sets: 4, reps: '12', rest: 60, rpe: 8, cue: 'Full chest stretch at bottom', easy: 'Kneeling push-up', hard: '16 reps' },
        { k: 'hinduPushUp', sets: 3, reps: '10', rest: 60, rpe: 8, cue: 'Strong deltoid press', easy: 'Pike hold', hard: '14 reps' },
        { k: 'scapulaPushUp', sets: 3, reps: '15', rest: 45, rpe: 6, cue: 'Shoulder blade stability', easy: 'Kneeling', hard: 'Push-up plus' },
      ]},
      { title: 'Walk + Shoulder Mobility', focus: 'Active Recovery', dayType: 'active_recovery', exercises: [
        { k: 'armCircles', sets: 2, reps: '45s', rest: 15, rpe: 3, cue: 'Lubricate shoulder joints', easy: 'Small circles', hard: 'Full sweep' },
        { k: 'rearDeltoidStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Release upper back tension', easy: 'Light pull', hard: '60s' },
        { k: 'chestShoulderStretch', sets: 2, reps: '40s', rest: 20, rpe: 3, cue: 'Open chest gently', easy: 'Gentle reach', hard: '60s' },
      ], note: 'Walk 20–25 minutes briskly today.'},
      { title: 'Triceps & Arm Definition', focus: 'Back of Arms & Core', dayType: 'workout', exercises: [
        { k: 'diamondPushUp', sets: 4, reps: '10', rest: 60, rpe: 8, cue: 'Elbows point back', easy: 'Close-grip knee push-up', hard: '14 reps' },
        { k: 'closeGripPushUp', sets: 4, reps: '12', rest: 60, rpe: 8, cue: 'Slow 3s lowering', easy: 'Incline close-grip', hard: '16 reps' },
        { k: 'sidePushUp', sets: 3, reps: '10 each', rest: 45, rpe: 7, cue: 'Unique lateral tricep hit', easy: '6 each', hard: '14 each' },
        { k: 'pushUpSidePlank', sets: 3, reps: '8 total', rest: 45, rpe: 8, cue: 'Shoulder stabilizer burn', easy: 'Knee version', hard: '12 total' },
      ]},
      { title: 'Rest & Recovery', focus: 'Tissue Repair', dayType: 'rest', isRestDay: true, note: 'Complete upper body rest. Eat your protein target and sleep 7.5–8 hours.' },
      { title: 'Upper Back, Posture & Power', focus: 'Balanced Silhouette', dayType: 'workout', exercises: [
        { k: 'archerPushUp', sets: 3, reps: '6 each', rest: 60, rpe: 8, cue: 'Unilateral chest strength', easy: 'Wide push-up', hard: '10 each' },
        { k: 'shoulderTapPushUp', sets: 3, reps: '14 total', rest: 60, rpe: 8, cue: 'Anti-rotation upper body', easy: 'High plank tap', hard: '20 total' },
        { k: 'lowerBackCurl', sets: 4, reps: '14', rest: 45, rpe: 7, cue: 'Squeeze rear delts & mid-back', easy: '10 reps', hard: '2s pause top' },
        { k: 'sphinx', sets: 2, reps: '45s', rest: 30, rpe: 3, cue: 'Posture decompression', easy: 'Gentle lift', hard: '60s' },
      ]},
      { title: 'Weekend Walk & Light Legs', focus: 'Full Body Balance', dayType: 'active_recovery', exercises: [
        { k: 'airSquat', sets: 3, reps: '15', rest: 45, rpe: 6, cue: 'Keep blood flowing to legs', easy: '10 reps', hard: '20 reps' },
        { k: 'overheadTricepsStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Relax arms', easy: 'Gentle', hard: '60s' },
      ], note: '30-minute brisk walk to balance weekly upper body training.'},
      { title: 'Full Rest', focus: 'Reset', dayType: 'rest', isRestDay: true, note: 'Rest fully and prepare for next week’s progression.' },
    ],
  },

  {
    key: 'bw-09-lower-body-glute-tone',
    title: 'Legs & Glute Tone',
    category: 'Strength & Muscle',
    goal: 'Build Muscle',
    difficulty: 'Beginner',
    durationWeeks: 8,
    durationMonths: 2,
    daysPerWeek: 4,
    programLevel: 'Steady',
    isExtremeProgram: false,
    targetAudience: 'People wanting stronger legs, lifted glutes, sculpted thighs, and better hip stability at home',
    minAge: 16, maxAge: 60, minBMI: 17, maxBMI: 36, minWeightKg: 45, maxWeightKg: 130,
    dailyTimeMinutes: 35,
    dailyStepsTarget: 8000,
    minCalories: 1900, maxCalories: 2250, mealsPerDay: 3, waterTargetLiters: 2.9,
    proteinG: 120, carbsG: 230, fatG: 62,
    cardio: { hasWalking: true, hasRunning: false, description: 'Daily 25-min brisk walk (activates glutes naturally)', dailyMinutes: 25, saturdayMinutes: 40, intervalRounds: 0, effortRPE: 'RPE 5' },
    expectedLoss: { minKg: 0.5, maxKg: 2.0, note: 'Lower body recomposition: stronger glutes/thighs and tighter hip shape in 8 weeks.' },
    evidenceBase: 'Unilateral bodyweight exercises (lunges, curtsy lunges, glute bridge marches, fire hydrants) recruit gluteus maximus & medius strongly while improving knee stability.',
    inspiredByApps: ['FitOn (Glute & Leg Tone)', 'Nike Training Club', 'Darebee'],
    description: '8-week (2 month) zero-equipment leg & glute sculpting plan. Combines deep squats, multi-angle lunges, hip abduction (fire hydrants & monster walks), calf work, and core stabilization.',
    nutritionNotes: '1,900–2,250 kcal/day depending on whether you want slight fat loss or glute building (+200 kcal for curve/muscle focus). Protein: 120g/day minimum.',
    whoCanDo: ['Women & men 16–60', 'Home trainees wanting stronger, toned legs & glutes'],
    whoShouldNotDo: ['Acute knee ligament tears or severe hip arthritis without clearance'],
    tags: ['no-equipment', 'glutes', 'legs', 'lower-body', 'toning', '8-weeks'],
    days: [
      { title: 'Glutes & Thigh Shape A', focus: 'Squats & Hip Bridges', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 4, reps: '18', rest: 60, rpe: 7, cue: 'Drive knees outward, squeeze glutes top', easy: '12 reps', hard: '25 reps' },
        { k: 'gluteBridge', sets: 4, reps: '20', rest: 45, rpe: 8, tempo: '2-2-1', cue: '2s pause at top squeeze', easy: '15 reps', hard: 'Glute bridge march' },
        { k: 'fireHydrants', sets: 3, reps: '15 each', rest: 45, rpe: 7, cue: 'Lift knee sideways, spine neutral', easy: '10 each', hard: '20 each' },
        { k: 'curtsyLunge', sets: 3, reps: '12 each', rest: 60, rpe: 7, cue: 'Feel outer glute stretch', easy: '8 each', hard: '16 each' },
        { k: 'oneLegCalfRaise', sets: 3, reps: '15 each', rest: 40, rpe: 7, cue: 'Pause at peak height', easy: 'Two-leg raise', hard: '20 each' },
      ]},
      { title: 'Brisk Walk + Hip Openers', focus: 'Active Recovery', dayType: 'active_recovery', exercises: [
        { k: 'butterflyPose', sets: 2, reps: '60s', rest: 20, rpe: 3, cue: 'Inner thigh & hip release', easy: 'Gentle sit', hard: 'Forward fold' },
        { k: 'quadStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Hips squared forward', easy: 'Partial', hard: '60s' },
        { k: 'ironCrossStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Release lower back & glutes', easy: 'Bent knee', hard: '60s' },
      ], note: 'Walk 25–30 minutes briskly with strong heel-to-toe glute stride.'},
      { title: 'Unilateral Legs & Balance B', focus: 'Lunges & Hamstrings', dayType: 'workout', exercises: [
        { k: 'walkingLunges', sets: 4, reps: '12 each', rest: 60, rpe: 8, cue: 'Chest tall, deep stride', easy: 'Stationary lunge', hard: '16 each' },
        { k: 'monsterWalk', sets: 3, reps: '16 steps', rest: 45, rpe: 7, cue: 'Stay low in quarter-squat', easy: '10 steps', hard: '24 steps' },
        { k: 'gluteBridgeMarch', sets: 3, reps: '12 each', rest: 45, rpe: 8, cue: 'Zero hip drop while switching', easy: 'Standard bridge', hard: '16 each' },
        { k: 'donkeyCalfRaise', sets: 3, reps: '20', rest: 40, rpe: 7, cue: 'Deep calf stretch', easy: '14 reps', hard: '25 reps' },
        { k: 'sidePlankHipAdduction', sets: 2, reps: '10 each', rest: 45, rpe: 7, cue: 'Inner thigh & glute medius', easy: 'Side plank knee hold', hard: '14 each' },
      ]},
      { title: 'Complete Rest', focus: 'Muscle Repair', dayType: 'rest', isRestDay: true, note: 'Rest legs completely. Protein + sleep rebuild firmer glutes & thighs.' },
      { title: 'Glute Burn & Core Finisher', focus: 'Endurance & Definition', dayType: 'workout', exercises: [
        { k: 'forwardLunge', sets: 3, reps: '12 each', rest: 60, rpe: 8, cue: 'Smooth tempo', easy: '8 each', hard: 'Lunge with twist' },
        { k: 'curtsySquat', sets: 3, reps: '14 each', rest: 45, rpe: 7, cue: 'Deep controlled sit back', easy: '10 each', hard: '18 each' },
        { k: 'fireHydrants', sets: 3, reps: '18 each', rest: 40, rpe: 8, cue: 'Slow squeeze top', easy: '12 each', hard: '22 each' },
        { k: 'plank', sets: 3, reps: '40s', rest: 45, rpe: 7, cue: 'Core supports lower back', easy: '25s plank', hard: '60s plank' },
        { k: 'skaterHops', sets: 3, reps: '35s', rest: 40, rpe: 8, isCardio: true, cue: 'Stick outer glute landing', easy: 'Side steps', hard: '45s wide' },
      ]},
      { title: '40-Min Weekend Walk & Stretch', focus: 'Zone-2 Toning', dayType: 'active_recovery', exercises: [
        { k: 'hugKneesChest', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Release lower back', easy: 'Gentle', hard: '60s' },
        { k: 'seatedLowerBackStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Lengthen hamstrings', easy: 'Soft knee', hard: 'Full fold' },
      ], note: 'Walk 40 minutes briskly today.'},
      { title: 'Full Rest', focus: 'Reset', dayType: 'rest', isRestDay: true, note: 'Rest fully and check hip/thigh measurements every 2 weeks.' },
    ],
  },

  {
    key: 'bw-10-six-pack-core-spine',
    title: 'Core & Back Stability',
    category: 'Core & Abs',
    goal: 'General Fitness',
    difficulty: 'Beginner',
    durationWeeks: 6,
    durationMonths: 1.5,
    daysPerWeek: 5,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'People wanting visible abdominal strength, tighter midsection, and bullet-proof lower back stability',
    minAge: 16, maxAge: 65, minBMI: 17, maxBMI: 40, minWeightKg: 45, maxWeightKg: 140,
    dailyTimeMinutes: 25,
    dailyStepsTarget: 7500,
    minCalories: 1800, maxCalories: 2100, mealsPerDay: 3, waterTargetLiters: 2.8,
    proteinG: 120, carbsG: 205, fatG: 60,
    cardio: { hasWalking: true, hasRunning: false, description: 'Daily 20–25 min brisk walk to lower body fat over abs', dailyMinutes: 20, saturdayMinutes: 35, intervalRounds: 0, effortRPE: 'RPE 4 - 5' },
    expectedLoss: { minKg: 1.0, maxKg: 2.0, note: 'Core strength + posture transform midsection appearance. Visible abs also depend on reducing body fat via consistent calories & walking.' },
    evidenceBase: 'Inspired by Dr. Stuart McGill’s "Big 3" spine-sparing core principles (curl-up, side plank, stability bracing) paired with anti-extension dead bugs and dynamic ab endurance.',
    inspiredByApps: ['Nike Training Club (Core Focused)', 'FitOn (Abs)', 'Darebee (Abs)'],
    description: '6-week (1.5 month) zero-equipment complete 360° core program training front abs, obliques, deep transverse abdominis, and lower back—safely protecting the spine instead of doing endless neck-straining sit-ups.',
    nutritionNotes: '1,800–2,100 kcal/day with minimal refined sugar and 120g+ protein to flatten bloating and support lean midsection visibility.',
    whoCanDo: ['All healthy levels 16–65', 'People looking to strengthen core and protect lower back'],
    whoShouldNotDo: ['Acute herniated disc flare-up without physiotherapist clearance'],
    tags: ['no-equipment', 'core', 'abs', 'spine-safe', '6-weeks', 'home-workout'],
    days: [
      { title: 'Anti-Extension & Deep Core', focus: 'Transverse Abs & Plank', dayType: 'workout', exercises: [
        { k: 'deadBug', sets: 3, reps: '10 each', rest: 40, rpe: 7, cue: 'Spine glued to floor', easy: 'Bent knees', hard: 'Slow 4s pause' },
        { k: 'plank', sets: 4, reps: '35s', rest: 40, rpe: 7, cue: 'Hard glute & quad squeeze', easy: 'Knee plank', hard: '60s plank' },
        { k: 'curlUp', sets: 3, reps: '15', rest: 40, rpe: 7, cue: 'McGill-style micro-curl, zero neck tug', easy: '10 reps', hard: '2s pause top' },
        { k: 'mountainClimbers', sets: 3, reps: '35s', rest: 40, rpe: 7, isCardio: true, cue: 'Steady core under motion', easy: 'Slow climbers', hard: '45s fast' },
      ]},
      { title: 'Obliques & Rotational Control', focus: 'Side Abs & Waist', dayType: 'workout', exercises: [
        { k: 'sidePlankHipAdduction', sets: 3, reps: '10 each', rest: 45, rpe: 7, cue: 'Lift hips high, straight neck', easy: 'Side plank hold 25s', hard: '14 each' },
        { k: 'bicycleCrunches', sets: 3, reps: '22 total', rest: 40, rpe: 7, cue: 'Slow twist through ribs', easy: '14 total', hard: '30 total' },
        { k: 'heelTouchers', sets: 3, reps: '22 total', rest: 35, rpe: 7, cue: 'Exhale on reach', easy: '14 total', hard: '30 total' },
        { k: 'sideBend45', sets: 3, reps: '12 each', rest: 35, rpe: 6, cue: 'Controlled side crunch', easy: '8 each', hard: '18 each' },
      ]},
      { title: 'Active Walk & Spine Reset', focus: 'Mobility & Breathing', dayType: 'active_recovery', exercises: [
        { k: 'pelvicTilt', sets: 2, reps: '12', rest: 20, rpe: 3, cue: 'Smooth lumbar roll', easy: 'Gentle', hard: '3s hold' },
        { k: 'bentKneeLyingTwist', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Exhale deep', easy: 'Partial', hard: '60s' },
        { k: 'sphinx', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Stretch abs gently', easy: 'Low elbows', hard: '60s' },
      ], note: 'Walk 25 minutes briskly today.'},
      { title: 'Lower Abs & Posterior Support', focus: 'Lower Core & Back', dayType: 'workout', exercises: [
        { k: 'flutterKicks', sets: 3, reps: '35s', rest: 40, rpe: 8, cue: 'Low controlled kicks', easy: 'Higher angle', hard: '50s crisp' },
        { k: 'bridgeClimber', sets: 3, reps: '14 total', rest: 40, rpe: 7, cue: 'Glutes fired, hips high', easy: 'Glute bridge', hard: '20 total' },
        { k: 'crossBodyCrunch', sets: 3, reps: '14 each', rest: 40, rpe: 7, cue: 'Controlled squeeze', easy: '10 each', hard: '20 each' },
        { k: 'hyperextension', sets: 3, reps: '12', rest: 40, rpe: 7, cue: 'Balances front ab strength', easy: '8 reps', hard: '16 reps' },
      ]},
      { title: 'Rest & Recovery', focus: 'Recovery', dayType: 'rest', isRestDay: true, note: 'Rest core muscles today. Keep steps around 7,500+.' },
      { title: '360° Core Challenge + Long Walk', focus: 'Stamina & Stability', dayType: 'workout', exercises: [
        { k: 'cocoons', sets: 3, reps: '12', rest: 45, rpe: 8, cue: 'Full tuck & controlled extend', easy: 'Single knee tuck', hard: '16 reps' },
        { k: 'frogCrunch', sets: 3, reps: '16', rest: 40, rpe: 7, cue: 'Feet together, smooth curl', easy: '10 reps', hard: '22 reps' },
        { k: 'pushUpSidePlank', sets: 3, reps: '8 total', rest: 45, rpe: 8, cue: 'Dynamic core anti-rotation', easy: 'Knee version', hard: '12 total' },
        { k: 'plank', sets: 2, reps: '45s', rest: 40, rpe: 8, cue: 'Finish strong', easy: '30s', hard: '65s' },
      ], note: 'Walk 35 minutes right after to aid recovery and burn fat.'},
      { title: 'Full Rest', focus: 'Reset', dayType: 'rest', isRestDay: true, note: 'Rest fully and note your longest clean plank time.' },
    ],
  },

  {
    key: 'bw-11-stamina-cardio-endurance',
    title: 'Stamina & Cardio',
    category: 'Cardio & Stamina',
    goal: 'Improve Stamina',
    difficulty: 'Intermediate',
    durationWeeks: 8,
    durationMonths: 2,
    daysPerWeek: 5,
    programLevel: 'Steady',
    isExtremeProgram: false,
    targetAudience: 'People who get winded quickly and want strong heart/lung stamina, daily energy, and running capacity',
    minAge: 18, maxAge: 60, minBMI: 18, maxBMI: 38, minWeightKg: 48, maxWeightKg: 135,
    dailyTimeMinutes: 35,
    dailyStepsTarget: 9000,
    minCalories: 2050, maxCalories: 2350, mealsPerDay: 3, waterTargetLiters: 3.3,
    proteinG: 120, carbsG: 265, fatG: 62,
    cardio: { hasWalking: true, hasRunning: true, description: 'Zone-2 steady cardio + progressive brisk walk/jog intervals', dailyMinutes: 30, saturdayMinutes: 45, intervalRounds: 6, effortRPE: 'RPE 6 - 8' },
    expectedLoss: { minKg: 1.0, maxKg: 2.5, note: 'Primary win: lower resting heart rate, dramatically better breath control, and 2x stamina in 8 weeks.' },
    evidenceBase: '80/20 polarized endurance research shows combining easy conversational Zone-2 aerobic work (~80%) with short vigorous intervals (~20%) produces the fastest VO2max and mitochondrial gains.',
    inspiredByApps: ['Nike Run Club (Endurance)', 'Freeletics', 'ACSM Aerobic Blueprint'],
    description: '8-week (2 month) zero-equipment stamina & heart-health plan. Balances easy Zone-2 brisk walking/jogging, bodyweight aerobic circuits, and controlled interval days so you stop getting out of breath on stairs or sports.',
    nutritionNotes: '2,050–2,350 kcal/day with generous complex carbohydrates (oats, fruit, rice, whole-wheat roti) to fuel aerobic stamina, plus electrolytes and 3.3L water daily.',
    whoCanDo: ['Healthy adults 18–60', 'Sports players wanting match stamina', 'People wanting all-day energy'],
    whoShouldNotDo: ['Heart/BP/asthma patients without doctor clearance'],
    tags: ['no-equipment', 'stamina', 'endurance', 'cardio', 'vo2max', '8-weeks'],
    days: [
      { title: 'Zone-2 Brisk Walk / Easy Jog', focus: 'Aerobic Base Building', dayType: 'workout', exercises: [
        { k: 'outdoorJog', sets: 1, reps: '20 min', rest: 0, rpe: 6, isCardio: true, cue: 'Talk test: speak in full sentences', easy: 'Continuous brisk walk', hard: '30 min steady jog' },
        { k: 'airSquat', sets: 3, reps: '15', rest: 45, rpe: 6, cue: 'Keep legs resilient', easy: '10 reps', hard: '20 reps' },
        { k: 'plank', sets: 3, reps: '35s', rest: 40, rpe: 6, cue: 'Running posture core', easy: '25s', hard: '50s' },
      ]},
      { title: 'Bodyweight Cardio Circuit', focus: 'Heart Rate Conditioning', dayType: 'workout', exercises: [
        { k: 'jumpingJacks', sets: 4, reps: '45s', rest: 30, rpe: 7, isCardio: true, cue: 'Smooth rhythm, steady breath', easy: 'Step jacks', hard: 'Star jumps' },
        { k: 'highKnees', sets: 4, reps: '35s', rest: 30, rpe: 8, isCardio: true, cue: 'Drive knees up cleanly', easy: 'High march', hard: '45s crisp' },
        { k: 'mountainClimbers', sets: 4, reps: '40s', rest: 30, rpe: 8, isCardio: true, cue: 'Keep shoulders over wrists', easy: 'Slow climbers', hard: '50s' },
        { k: 'skaterHops', sets: 3, reps: '40s', rest: 30, rpe: 7, isCardio: true, cue: 'Lateral endurance & ankles', easy: 'Side steps', hard: 'Wide hops' },
      ]},
      { title: 'Rest & Mobility Reset', focus: 'Aerobic Recovery', dayType: 'rest', isRestDay: true, note: 'Rest from structured cardio. Take an easy 15-min walk and stretch calves.' },
      { title: 'Interval Stamina Builder', focus: 'VO2max Boost', dayType: 'workout', exercises: [
        { k: 'shortStrideRun', sets: 6, reps: '60s', rest: 60, rpe: 8, isCardio: true, cue: 'Quick light steps; walk during rest', easy: 'Fast brisk walk intervals', hard: '90s fast run' },
        { k: 'walkingLunges', sets: 3, reps: '10 each', rest: 45, rpe: 7, cue: 'Single-leg stamina', easy: 'Stationary lunge', hard: '14 each' },
        { k: 'standardPushUp', sets: 3, reps: '12', rest: 45, rpe: 7, cue: 'Upper body endurance', easy: 'Kneeling push-up', hard: '16 reps' },
      ]},
      { title: 'Easy Walk + Breathing', focus: 'Recovery & Calves', dayType: 'active_recovery', exercises: [
        { k: 'oneLegCalfRaise', sets: 3, reps: '15 each', rest: 30, rpe: 6, cue: 'Bulletproof ankles/calves', easy: 'Two-leg raise', hard: '20 each' },
        { k: 'quadStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Relax legs', easy: 'Gentle', hard: '60s' },
        { k: 'seatedLowerBackStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Deep nasal exhale', easy: 'Soft knee', hard: '60s' },
      ], note: 'Walk 25 minutes easy today.'},
      { title: '45-Min Long Aerobic Session', focus: 'Endurance Peak', dayType: 'workout', exercises: [
        { k: 'outdoorJog', sets: 1, reps: '30 min', rest: 0, rpe: 6, isCardio: true, cue: 'Easy pace, finish feeling fresh', easy: '45 min brisk walk', hard: '40 min steady jog' },
        { k: 'bicycleCrunches', sets: 3, reps: '20 total', rest: 40, rpe: 7, cue: 'Core for upright posture', easy: '14 total', hard: '28 total' },
        { k: 'butterflyPose', sets: 2, reps: '60s', rest: 20, rpe: 3, cue: 'Full hip cooldown', easy: 'Gentle', hard: 'Forward lean' },
      ]},
      { title: 'Complete Rest', focus: 'Supercompensation', dayType: 'rest', isRestDay: true, note: 'Rest fully and check your morning resting heart rate weekly—watch it drop!' },
    ],
  },

  {
    key: 'bw-12-couch-to-5k-walk-jog',
    title: 'Walk to 5K',
    category: 'Cardio & Stamina',
    goal: 'Improve Stamina',
    difficulty: 'Beginner',
    durationWeeks: 8,
    durationMonths: 2,
    daysPerWeek: 4,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'Complete beginners who want to safely progress from walking to jogging 5 km continuously outdoors',
    minAge: 18, maxAge: 62, minBMI: 18, maxBMI: 36, minWeightKg: 48, maxWeightKg: 130,
    dailyTimeMinutes: 30,
    dailyStepsTarget: 8000,
    minCalories: 1950, maxCalories: 2250, mealsPerDay: 3, waterTargetLiters: 3.0,
    proteinG: 115, carbsG: 250, fatG: 62,
    cardio: { hasWalking: true, hasRunning: true, description: 'Classic progressive walk-to-jog build ending at 30-min continuous 5K', dailyMinutes: 25, saturdayMinutes: 35, intervalRounds: 8, effortRPE: 'RPE 5 - 7' },
    expectedLoss: { minKg: 1.0, maxKg: 2.5, note: 'Zero-injury adaptation for tendons, calves, and lungs to comfortably jog 5 km non-stop by Week 8.' },
    evidenceBase: 'Structured Couch-to-5K interval dosing prevents shin splints and runner’s knee by gradually increasing continuous impact load week over week.',
    inspiredByApps: ['NHS Couch to 5K', 'Nike Run Club (Get Started)'],
    description: '8-week (2 month) beginner-friendly outdoor walk-to-5K blueprint (zero treadmill needed). Includes calf/ankle strengthening, hip mobility, and gentle alternating walk-jog intervals progressing to a full 30-minute continuous run.',
    nutritionNotes: '1,950–2,250 kcal/day. Have 1 small banana or dates 30 min before jog days if hungry. Hydrate well before and after.',
    whoCanDo: ['Healthy beginners aged 18–62', 'Walkers ready to start light jogging safely'],
    whoShouldNotDo: ['People with acute knee/ankle pain or uncontrolled heart/BP conditions'],
    tags: ['no-equipment', 'couch-to-5k', 'running', 'walking', 'beginner', '8-weeks'],
    days: [
      { title: 'Walk-Jog Interval Day 1', focus: 'Rhythm & Easy Breathing', dayType: 'workout', exercises: [
        { k: 'shortStrideRun', sets: 6, reps: '60s', rest: 90, rpe: 6, isCardio: true, cue: 'Jog very slow; walk 90s between rounds', easy: '30s jog / 2 min walk', hard: '90s jog / 60s walk' },
        { k: 'oneLegCalfRaise', sets: 3, reps: '12 each', rest: 40, rpe: 6, cue: 'Prevents shin splints', easy: 'Two-leg raise', hard: '16 each' },
      ]},
      { title: 'Rest + Easy Walk', focus: 'Tendon Adaptation', dayType: 'rest', isRestDay: true, note: 'Rest from running impact. Take an easy 20-min stroll.' },
      { title: 'Walk-Jog Interval Day 2', focus: 'Consistent Cadence', dayType: 'workout', exercises: [
        { k: 'shortStrideRun', sets: 6, reps: '60s', rest: 90, rpe: 6, isCardio: true, cue: 'Light quiet footsteps', easy: '45s jog / 90s walk', hard: '2 min jog / 60s walk' },
        { k: 'gluteBridge', sets: 3, reps: '15', rest: 45, rpe: 6, cue: 'Strong hips protect knees', easy: '10 reps', hard: 'Bridge march' },
        { k: 'plank', sets: 2, reps: '30s', rest: 40, rpe: 6, cue: 'Upright running core', easy: '20s knee plank', hard: '45s' },
      ]},
      { title: 'Runner Strength & Mobility', focus: 'Injury Prevention', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 3, reps: '12', rest: 45, rpe: 6, cue: 'Knee tracking control', easy: '8 reps', hard: '16 reps' },
        { k: 'fireHydrants', sets: 3, reps: '12 each', rest: 40, rpe: 6, cue: 'Hip stabilizer strength', easy: '8 each', hard: '16 each' },
        { k: 'quadStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Keep front thighs loose', easy: 'Gentle', hard: '60s' },
        { k: 'ankleCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Ankle freedom', easy: 'Seated', hard: 'Standing' },
      ]},
      { title: 'Rest', focus: 'Recovery', dayType: 'rest', isRestDay: true, note: 'Complete rest so legs feel bouncy tomorrow.' },
      { title: 'Long Progression Jog/Walk', focus: 'Building 5K Endurance', dayType: 'workout', exercises: [
        { k: 'outdoorJog', sets: 1, reps: '22 min', rest: 0, rpe: 6, isCardio: true, cue: 'Start with 5-min brisk walk, alternate jog/walk easily', easy: 'Mostly brisk walk', hard: 'Continuous slow jog' },
        { k: 'butterflyPose', sets: 2, reps: '60s', rest: 20, rpe: 3, cue: 'Open hips post-run', easy: 'Gentle', hard: 'Forward fold' },
      ]},
      { title: 'Complete Rest', focus: 'Weekly Reset', dayType: 'rest', isRestDay: true, note: 'Rest fully and note how comfortable your breathing felt this week.' },
    ],
  },

  {
    key: 'bw-13-desk-posture-back-relief',
    title: 'Posture & Back Relief',
    category: 'Posture & Mobility',
    goal: 'General Fitness',
    difficulty: 'Beginner',
    durationWeeks: 4,
    durationMonths: 1,
    daysPerWeek: 6,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'Students, programmers, office workers with hunched shoulders, tech-neck, tight hips, or stiff lower back',
    minAge: 16, maxAge: 70, minBMI: 16, maxBMI: 45, minWeightKg: 42, maxWeightKg: 160,
    dailyTimeMinutes: 20,
    dailyStepsTarget: 7000,
    minCalories: 1850, maxCalories: 2150, mealsPerDay: 3, waterTargetLiters: 2.5,
    proteinG: 105, carbsG: 215, fatG: 65,
    cardio: { hasWalking: true, hasRunning: false, description: 'Daily 15–20 min posture walk (eyes forward, shoulders back)', dailyMinutes: 15, saturdayMinutes: 30, intervalRounds: 0, effortRPE: 'RPE 3 - 4' },
    expectedLoss: { minKg: 0, maxKg: 0.5, note: 'Relief-focused plan: less neck/back stiffness, taller posture, and better energy within 14–28 days.' },
    evidenceBase: 'Physical therapy guidelines recommend pairing thoracic extension, chest/hip-flexor stretching, scapular retraction, and deep-core activation to reverse prolonged sitting posture.',
    inspiredByApps: ['FitOn (Desk Relief)', 'Nike Training Club (Mobility)', 'GOWOD'],
    description: '4-week (1 month) daily 20-minute zero-equipment corrective routine for desk workers & students. Unlocks tight chest, hips, and neck while strengthening neglected upper-back, glute, and core stabilizers.',
    nutritionNotes: 'Eat balanced maintenance calories (1,850–2,150 kcal/day) and stay well hydrated (2.5L+ water — spinal discs rely on hydration).',
    whoCanDo: ['Office workers, students, drivers aged 16–70', 'Anyone feeling stiff from sitting 6+ hours daily'],
    whoShouldNotDo: ['People experiencing radiating leg numbness/sciatica pain without seeing a doctor first'],
    tags: ['no-equipment', 'posture', 'back-relief', 'desk-worker', 'mobility', '4-weeks'],
    days: [
      { title: 'Neck, Chest & Upper Back Openers', focus: 'Fix Tech-Neck', dayType: 'mobility', exercises: [
        { k: 'neckRolls', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Slow gentle semi-circles', easy: 'Side-to-side only', hard: 'Pause on tight spots' },
        { k: 'shoulderRolls', sets: 3, reps: '45s', rest: 15, rpe: 2, cue: 'Roll back and down into pockets', easy: 'Seated', hard: 'Add deep breath' },
        { k: 'chestShoulderStretch', sets: 3, reps: '45s', rest: 20, rpe: 3, cue: 'Open tight sitting pecs', easy: 'Gentle reach', hard: '60s hold' },
        { k: 'scapulaPushUp', sets: 3, reps: '12', rest: 40, rpe: 5, cue: 'Strengthens shoulder blades', easy: 'Wall/kneeling', hard: 'Full plank' },
        { k: 'lowerBackCurl', sets: 3, reps: '12', rest: 40, rpe: 5, cue: 'Wakes up upper back muscles', easy: '8 reps', hard: '3s pause top' },
      ]},
      { title: 'Hip Flexors & Lower Back Reset', focus: 'Undo Sitting Tightness', dayType: 'mobility', exercises: [
        { k: 'pelvicTilt', sets: 3, reps: '12', rest: 20, rpe: 3, cue: 'Teaches healthy lumbar neutral', easy: 'Gentle', hard: '3s hold' },
        { k: 'gluteBridge', sets: 3, reps: '15', rest: 40, rpe: 5, cue: 'Wake up sleepy glutes', easy: '10 reps', hard: '2s squeeze top' },
        { k: 'quadStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Opens front hip & thigh', easy: 'Partial', hard: '60s' },
        { k: 'hugKneesChest', sets: 2, reps: '45s', rest: 20, rpe: 2, cue: 'Decompresses lower spine', easy: 'Gentle rock', hard: '60s' },
        { k: 'sphinx', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Reverses slumped desk curve', easy: 'Low elbows', hard: '60s' },
      ]},
      { title: 'Posture Walk & Spine Flow', focus: 'Full Body Unwind', dayType: 'active_recovery', exercises: [
        { k: 'dynamicChest', sets: 2, reps: '45s', rest: 15, rpe: 3, cue: 'Open front body smoothly', easy: 'Gentle', hard: 'Slow hold' },
        { k: 'standingLateralStretch', sets: 2, reps: '40s each', rest: 15, rpe: 3, cue: 'Lengthen cramped waist', easy: 'Light reach', hard: '60s' },
        { k: 'bentKneeLyingTwist', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Gentle thoracic rotation', easy: 'Partial', hard: '60s' },
      ], note: 'Take a 20-minute posture walk—head tall, chin level, gaze ahead (no phone!).'},
      { title: 'Anti-Slouch Core & Back', focus: 'Postural Endurance', dayType: 'workout', exercises: [
        { k: 'deadBug', sets: 3, reps: '10 each', rest: 40, rpe: 6, cue: 'Stabilizes pelvis & spine', easy: 'Bent knees', hard: 'Slow 4s pause' },
        { k: 'plank', sets: 3, reps: '30s', rest: 40, rpe: 6, cue: 'Long spine, ears over shoulders', easy: 'Knee plank', hard: '45s' },
        { k: 'hyperextension', sets: 3, reps: '12', rest: 40, rpe: 5, cue: 'Gently strengthens lower back', easy: '8 reps', hard: '2s pause top' },
        { k: 'rearDeltoidStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Release shoulder blades', easy: 'Gentle', hard: '60s' },
      ]},
      { title: 'Wrist, Neck & Shoulder Flush', focus: 'Screen-Time Recovery', dayType: 'mobility', exercises: [
        { k: 'wristCircles', sets: 2, reps: '40s', rest: 15, rpe: 2, cue: 'Undo keyboard stiffness', easy: 'Slow', hard: '60s' },
        { k: 'wristPullStretch', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Forearm flexor relief', easy: 'Light pull', hard: '45s' },
        { k: 'neckSideStretch', sets: 2, reps: '40s each', rest: 15, rpe: 2, cue: 'Zero shrugging', easy: 'Gentle tilt', hard: '50s' },
        { k: 'kneelingLatStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Decompress shoulders', easy: 'Gentle', hard: '60s' },
      ]},
      { title: 'Weekend Long Walk & Full Stretch', focus: 'Whole Body Reset', dayType: 'active_recovery', exercises: [
        { k: 'butterflyPose', sets: 2, reps: '60s', rest: 20, rpe: 3, cue: 'Open hips deeply', easy: 'Gentle sit', hard: 'Forward lean' },
        { k: 'spineStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Smooth exhale', easy: 'Bent knees', hard: 'Full fold' },
      ], note: '30-minute relaxed outdoor walk.'},
      { title: 'Rest & Ergonomics Check', focus: 'Reset', dayType: 'rest', isRestDay: true, note: 'Rest today and adjust your desk monitor to eye level for the week ahead.' },
    ],
  },

  {
    key: 'bw-14-flexibility-daily-mobility',
    title: 'Flexibility & Mobility',
    category: 'Flexibility & Yoga',
    goal: 'General Fitness',
    difficulty: 'Beginner',
    durationWeeks: 4,
    durationMonths: 1,
    daysPerWeek: 6,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'Anyone feeling stiff, tight, or wanting smoother joint range of motion and better recovery',
    minAge: 14, maxAge: 75, minBMI: 16, maxBMI: 48, minWeightKg: 40, maxWeightKg: 165,
    dailyTimeMinutes: 20,
    dailyStepsTarget: 6500,
    minCalories: 1850, maxCalories: 2150, mealsPerDay: 3, waterTargetLiters: 2.6,
    proteinG: 100, carbsG: 220, fatG: 62,
    cardio: { hasWalking: true, hasRunning: false, description: 'Easy 15-min daily walk to warm tissues', dailyMinutes: 15, saturdayMinutes: 30, intervalRounds: 0, effortRPE: 'RPE 2 - 4' },
    expectedLoss: { minKg: 0, maxKg: 0.5, note: 'Mobility win: measurably deeper toe-touch, freer hips, and less morning stiffness in 30 days.' },
    evidenceBase: 'ACSM flexibility guidelines confirm static stretching held 30–60s at least 2–3 days/week (daily is even better) significantly increases joint range of motion and functional elasticity.',
    inspiredByApps: ['FitOn (Stretch & Yoga)', 'Nike Training Club (Mobility)', 'Bend'],
    description: '4-week (1 month) daily 20-minute zero-equipment flexibility & joint mobility blueprint. Progresses gently through neck, shoulders, thoracic spine, hips, hamstrings, quads, calves, and wrists.',
    nutritionNotes: 'Balanced maintenance intake (1,850–2,150 kcal/day) with omega-3 rich foods (fish, walnuts, flax), hydration, and plenty of vegetables.',
    whoCanDo: ['Everyone aged 14–75', 'Athletes & beginners wanting smoother movement'],
    whoShouldNotDo: ['Never bounce or force a sharp joint pain stretch'],
    tags: ['no-equipment', 'flexibility', 'mobility', 'stretching', 'yoga', '4-weeks'],
    days: [
      { title: 'Hips & Hamstrings Deep Release', focus: 'Lower Body Elasticity', dayType: 'mobility', exercises: [
        { k: 'butterflyPose', sets: 3, reps: '60s', rest: 20, rpe: 3, cue: 'Relax knees softly downward', easy: '30s hold', hard: 'Gentle forward lean' },
        { k: 'seatedLowerBackStretch', sets: 3, reps: '45s', rest: 20, rpe: 3, cue: 'Hinge at hips, breathe slow', easy: 'Bent knees', hard: '60s hold' },
        { k: 'quadStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Keep knees side by side', easy: 'Partial', hard: '60s' },
        { k: 'ironCrossStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Exhale tension away', easy: 'Bent knee', hard: '60s' },
      ]},
      { title: 'Shoulders, Chest & Spine Flow', focus: 'Upper Body Freedom', dayType: 'mobility', exercises: [
        { k: 'dynamicChest', sets: 2, reps: '45s', rest: 15, rpe: 2, cue: 'Slow opening swings', easy: 'Gentle', hard: 'Full arc' },
        { k: 'chestShoulderStretch', sets: 3, reps: '45s', rest: 20, rpe: 3, cue: 'Lift sternum softly', easy: '30s', hard: '60s' },
        { k: 'kneelingLatStretch', sets: 3, reps: '45s', rest: 20, rpe: 3, cue: 'Sink chest gently toward floor', easy: 'Short hold', hard: '60s' },
        { k: 'overheadTricepsStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Tall relaxed neck', easy: 'Gentle', hard: '60s' },
      ]},
      { title: 'Active Dynamic Mobility Flow', focus: 'Joint Lubrication', dayType: 'mobility', exercises: [
        { k: 'neckRolls', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Unhurried calm circles', easy: 'Half circles', hard: '45s' },
        { k: 'armCircles', sets: 2, reps: '45s', rest: 15, rpe: 2, cue: 'Smooth full ROM', easy: 'Small', hard: 'Large slow' },
        { k: 'kneeCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Easy synovial flow', easy: 'Smaller', hard: '45s' },
        { k: 'ankleCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Draw alphabet with toes', easy: 'Seated', hard: 'Standing' },
        { k: 'toeTouchCircular', sets: 2, reps: '40s', rest: 20, rpe: 3, cue: 'Full body fluid sweep', easy: 'Soft knees', hard: '60s' },
      ]},
      { title: 'Lower Back & Core Unwind', focus: 'Spinal Decompression', dayType: 'mobility', exercises: [
        { k: 'pelvicTilt', sets: 3, reps: '12', rest: 20, rpe: 2, cue: 'Gentle lumbar articulation', easy: 'Small range', hard: '3s hold' },
        { k: 'bentKneeLyingTwist', sets: 3, reps: '45s each', rest: 20, rpe: 3, cue: 'Relax shoulders heavy', easy: 'Partial', hard: '60s' },
        { k: 'sphinx', sets: 3, reps: '45s', rest: 20, rpe: 3, cue: 'Soft belly breathing', easy: 'Low elbows', hard: '60s' },
        { k: 'hugKneesChest', sets: 2, reps: '60s', rest: 20, rpe: 2, cue: 'Gentle side-to-side rock', easy: '30s', hard: '90s' },
      ]},
      { title: 'Full Body Evening Stretch', focus: 'Sleep & Elasticity', dayType: 'mobility', exercises: [
        { k: 'sideLyingFloorStretch', sets: 2, reps: '45s each', rest: 20, rpe: 2, cue: 'Long calm exhales', easy: 'Gentle', hard: '60s' },
        { k: 'standingLateralStretch', sets: 2, reps: '40s each', rest: 20, rpe: 2, cue: 'Side-body decompression', easy: 'Partial', hard: '60s' },
        { k: 'spineStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Relax neck and jaw', easy: 'Bent knees', hard: '60s' },
        { k: 'neckSideStretch', sets: 2, reps: '35s each', rest: 15, rpe: 2, cue: 'Pure calm release', easy: 'Gentle', hard: '50s' },
      ]},
      { title: '30-Min Easy Walk & Total Mobility', focus: 'Weekend Flow', dayType: 'active_recovery', exercises: [
        { k: 'basicToeTouch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Track your weekly depth progress!', easy: 'Bent knees', hard: '60s' },
        { k: 'butterflyPose', sets: 2, reps: '60s', rest: 20, rpe: 3, cue: 'Open hips & breathe', easy: 'Gentle', hard: 'Lean forward' },
      ], note: 'Walk 30 minutes comfortably outdoors.'},
      { title: 'Complete Rest', focus: 'Integration', dayType: 'rest', isRestDay: true, note: 'Rest fully and notice how much looser your joints feel each morning.' },
    ],
  },

  {
    key: 'bw-15-busy-20min-express',
    title: '20-Min Express Fit',
    category: 'General Fitness',
    goal: 'General Fitness',
    difficulty: 'Intermediate',
    durationWeeks: 6,
    durationMonths: 1.5,
    daysPerWeek: 5,
    programLevel: 'Steady',
    isExtremeProgram: false,
    targetAudience: 'Busy workers, parents, and students who only have 20 minutes per day to stay lean and energized',
    minAge: 18, maxAge: 60, minBMI: 18, maxBMI: 38, minWeightKg: 48, maxWeightKg: 140,
    dailyTimeMinutes: 20,
    dailyStepsTarget: 7500,
    minCalories: 1850, maxCalories: 2150, mealsPerDay: 3, waterTargetLiters: 2.8,
    proteinG: 120, carbsG: 210, fatG: 62,
    cardio: { hasWalking: true, hasRunning: false, description: 'Two 10-min brisk walks (e.g., lunch & evening) + 20-min workouts', dailyMinutes: 20, saturdayMinutes: 30, intervalRounds: 0, effortRPE: 'RPE 7' },
    expectedLoss: { minKg: 1.0, maxKg: 2.2, note: 'High-consistency plan: short 20-min sessions deliver ~80% of the health/tone benefits of hour-long workouts.' },
    evidenceBase: 'WHO 2020/2024 update confirms every minute counts—short 15–20 min vigorous/circuit bouts deliver major cardiovascular, strength, and metabolic benefits.',
    inspiredByApps: ['Freeletics (15-Min Fitness)', 'FitOn (Express)', '7-Minute Workout Research'],
    description: '6-week (1.5 month) zero-equipment express plan designed for packed schedules. Every session takes just 20 minutes total (3-min warmup + 14-min dense compound circuit + 3-min stretch) to build tone, energy, and consistency.',
    nutritionNotes: '1,850–2,150 kcal/day (drop 300 kcal if targeting fat loss). Prep simple high-protein breakfasts/lunches so busy days stay on track.',
    whoCanDo: ['Busy adults 18–60', 'Home or travel workouts with zero gear'],
    whoShouldNotDo: ['People needing supervised cardiac rehab'],
    tags: ['no-equipment', '20-minutes', 'busy', 'express', '6-weeks', 'home-workout'],
    days: [
      { title: 'Express Full Body A', focus: 'Strength & Energy', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 3, reps: '15', rest: 35, rpe: 7, cue: 'Fast clean pace', easy: '10 reps', hard: '20 reps' },
        { k: 'standardPushUp', sets: 3, reps: '12', rest: 35, rpe: 7, cue: 'Tight core', easy: 'Kneeling push-up', hard: '16 reps' },
        { k: 'gluteBridge', sets: 3, reps: '16', rest: 30, rpe: 7, cue: 'Glutes squeeze top', easy: '12 reps', hard: 'Bridge march' },
        { k: 'plank', sets: 2, reps: '40s', rest: 30, rpe: 7, cue: 'Solid breath', easy: '25s', hard: '55s' },
      ]},
      { title: 'Express Cardio & Core', focus: 'Quick Sweat', dayType: 'workout', exercises: [
        { k: 'jumpingJacks', sets: 3, reps: '40s', rest: 25, rpe: 8, isCardio: true, cue: 'Steady pace', easy: 'Step jacks', hard: 'Star jumps' },
        { k: 'mountainClimbers', sets: 3, reps: '35s', rest: 25, rpe: 8, isCardio: true, cue: 'Hips down', easy: 'Slow climbers', hard: '45s' },
        { k: 'bicycleCrunches', sets: 3, reps: '20 total', rest: 25, rpe: 7, cue: 'Smooth twist', easy: '14 total', hard: '28 total' },
        { k: 'highKnees', sets: 2, reps: '30s', rest: 30, rpe: 8, isCardio: true, cue: 'Tall posture', easy: 'March', hard: '40s' },
      ]},
      { title: 'Rest + Lunch Walk', focus: 'Recharge', dayType: 'rest', isRestDay: true, note: 'Take two 10-minute brisk walks during work breaks today.' },
      { title: 'Express Lower Body & Posture', focus: 'Legs & Upper Back', dayType: 'workout', exercises: [
        { k: 'walkingLunges', sets: 3, reps: '10 each', rest: 40, rpe: 8, cue: 'Front heel drive', easy: 'Stationary lunge', hard: '14 each' },
        { k: 'curtsyLunge', sets: 3, reps: '10 each', rest: 35, rpe: 7, cue: 'Outer glute focus', easy: '8 each', hard: '14 each' },
        { k: 'lowerBackCurl', sets: 3, reps: '12', rest: 30, rpe: 6, cue: 'Anti-desk squeeze', easy: '8 reps', hard: '16 reps' },
        { k: 'deadBug', sets: 2, reps: '10 each', rest: 30, rpe: 7, cue: 'Back flat', easy: 'Bent knees', hard: '14 each' },
      ]},
      { title: 'Express Upper & Metabolic', focus: 'Push + Heart Rate', dayType: 'workout', exercises: [
        { k: 'closeGripPushUp', sets: 3, reps: '10', rest: 40, rpe: 7, cue: 'Triceps & chest', easy: 'Knee close-grip', hard: 'Diamond push-up' },
        { k: 'shoulderTapPushUp', sets: 3, reps: '12 total', rest: 35, rpe: 8, cue: 'Zero hip rock', easy: 'High plank tap', hard: '16 total' },
        { k: 'skaterHops', sets: 3, reps: '35s', rest: 30, rpe: 8, isCardio: true, cue: 'Light lateral landings', easy: 'Side steps', hard: '45s' },
        { k: 'flutterKicks', sets: 2, reps: '30s', rest: 30, rpe: 7, cue: 'Core locked', easy: 'Bent knee', hard: '45s' },
      ]},
      { title: 'Weekend Walk & Unwind', focus: 'Mental Reset', dayType: 'active_recovery', exercises: [
        { k: 'chestShoulderStretch', sets: 2, reps: '40s', rest: 20, rpe: 3, cue: 'Release workweek tension', easy: 'Gentle', hard: '60s' },
        { k: 'seatedLowerBackStretch', sets: 2, reps: '40s', rest: 20, rpe: 3, cue: 'Calm breathing', easy: 'Soft knee', hard: '60s' },
      ], note: '30-minute walk outdoors without screens.'},
      { title: 'Full Rest', focus: 'Reset', dayType: 'rest', isRestDay: true, note: 'Rest completely and prep simple meals for the busy week.' },
    ],
  },

  {
    key: 'bw-16-low-impact-joint-friendly',
    title: 'Low-Impact Fit',
    category: 'Low-Impact',
    goal: 'Lose Weight',
    difficulty: 'Beginner',
    durationWeeks: 8,
    durationMonths: 2,
    daysPerWeek: 5,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'Beginners, heavier individuals (BMI 30+), adults 40+, or anyone with sensitive knees/ankles',
    minAge: 18, maxAge: 70, minBMI: 22, maxBMI: 50, minWeightKg: 55, maxWeightKg: 190,
    dailyTimeMinutes: 30,
    dailyStepsTarget: 6500,
    minCalories: 1700, maxCalories: 2000, mealsPerDay: 3, waterTargetLiters: 2.8,
    proteinG: 115, carbsG: 195, fatG: 60,
    cardio: { hasWalking: true, hasRunning: false, description: 'Zero-jumping low-impact cardio + steady comfortable walking', dailyMinutes: 25, saturdayMinutes: 35, intervalRounds: 0, effortRPE: 'RPE 4 - 5' },
    expectedLoss: { minKg: 1.5, maxKg: 3.0, note: 'Month 1: 1.5–3.0 kg safely with ZERO knee-pounding jumps, burpees, or running.' },
    evidenceBase: 'Clinical orthopedic & obesity guidelines show low-impact resistance + brisk walking achieves identical long-term fat loss as high-impact HIIT with dramatically lower dropout and injury rates.',
    inspiredByApps: ['FitOn (Low Impact)', 'Nike Training Club (Gentle Strength)', 'Darebee'],
    description: '8-week (2 month) zero-equipment, ZERO-jumping program designed for comfort and joint safety. Great for apartments (quiet!), heavier beginners, or sensitive knees and backs.',
    nutritionNotes: '1,700–2,000 kcal/day with 115g+ protein. Focus on steady daily habits over strict crash dieting.',
    whoCanDo: ['Adults 18–70', 'Heavier individuals wanting knee-safe fat loss', 'Apartment dwellers needing silent workouts'],
    whoShouldNotDo: ['Anyone advised by a doctor to avoid walking or gentle bodyweight exercises'],
    tags: ['no-equipment', 'low-impact', 'zero-jumping', 'knee-safe', '8-weeks', 'beginner'],
    days: [
      { title: 'Silent Full Body Strength A', focus: 'Legs, Push & Glutes', dayType: 'workout', exercises: [
        { k: 'halfKneeBends', sets: 3, reps: '12', rest: 60, rpe: 5, cue: 'Gentle controlled depth, zero pain', easy: 'Shallow quarter squat', hard: 'Full air squat' },
        { k: 'inclinePushUp', sets: 3, reps: '10', rest: 60, rpe: 5, cue: 'Easy on wrists and shoulders', easy: 'Standing wall angle', hard: 'Kneeling push-up' },
        { k: 'gluteBridge', sets: 3, reps: '14', rest: 45, rpe: 5, cue: 'Zero knee impact hip strength', easy: '10 reps', hard: 'Bridge march' },
        { k: 'backAndForthStep', sets: 3, reps: '45s', rest: 45, rpe: 5, isCardio: true, cue: 'Smooth stepping, zero jumping', easy: 'Slow march', hard: '60s brisk step' },
      ]},
      { title: 'Easy Brisk Walk + Stretch', focus: 'Heart Health', dayType: 'active_recovery', exercises: [
        { k: 'shoulderRolls', sets: 2, reps: '40s', rest: 15, rpe: 2, cue: 'Relax neck & shoulders', easy: 'Seated', hard: 'Standing' },
        { k: 'kneeCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Very gentle joint lube', easy: 'Smaller', hard: '40s' },
        { k: 'seatedLowerBackStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Calm breathing', easy: 'Soft knee', hard: '60s' },
      ], note: 'Walk 25 minutes on flat ground at a comfortable brisk pace.'},
      { title: 'Low-Impact Core & Posture', focus: 'Back Protection & Stability', dayType: 'workout', exercises: [
        { k: 'pelvicTilt', sets: 3, reps: '12', rest: 30, rpe: 4, cue: 'Strengthens lower core gently', easy: '8 reps', hard: '3s pause' },
        { k: 'deadBug', sets: 3, reps: '8 each', rest: 45, rpe: 5, cue: 'Zero neck/back strain', easy: 'Heel taps only', hard: '12 each' },
        { k: 'heelTouchers', sets: 3, reps: '16 total', rest: 40, rpe: 5, cue: 'Gentle oblique work', easy: '10 total', hard: '24 total' },
        { k: 'skiStep', sets: 3, reps: '45s', rest: 45, rpe: 5, isCardio: true, cue: 'Step smoothly side to side', easy: 'Gentle step', hard: '60s brisk' },
      ]},
      { title: 'Complete Rest', focus: 'Joint Recovery', dayType: 'rest', isRestDay: true, note: 'Rest completely. Light gentle walking only.' },
      { title: 'Silent Full Body Strength B', focus: 'Balance & Endurance', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 3, reps: '12', rest: 60, rpe: 6, cue: 'Comfortable depth', easy: 'Half knee bends', hard: '16 reps' },
        { k: 'kneelingPushUp', sets: 3, reps: '10', rest: 60, rpe: 6, cue: 'Smooth controlled lower', easy: 'Incline push-up', hard: '14 reps' },
        { k: 'fireHydrants', sets: 3, reps: '10 each', rest: 45, rpe: 5, cue: 'Great for hip/knee stability', easy: '8 each', hard: '15 each' },
        { k: 'oneLegCalfRaise', sets: 2, reps: '12 each', rest: 40, rpe: 5, cue: 'Hold steady near wall if needed', easy: 'Two-leg raise', hard: '16 each' },
      ]},
      { title: '35-Min Comfortable Walk', focus: 'Zone-2 Fat Loss', dayType: 'active_recovery', exercises: [
        { k: 'butterflyPose', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Open hips softly', easy: 'Gentle', hard: '60s' },
        { k: 'ankleCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Keep ankles happy', easy: 'Seated', hard: 'Standing' },
      ], note: 'Walk 35 minutes on flat comfortable ground.'},
      { title: 'Full Rest', focus: 'Reset', dayType: 'rest', isRestDay: true, note: 'Rest fully and check how energized and pain-free your joints feel.' },
    ],
  },

  {
    key: 'bw-17-senior-active-longevity',
    title: 'Active Longevity 50+',
    category: 'Longevity & Wellness',
    goal: 'General Fitness',
    difficulty: 'Beginner',
    durationWeeks: 8,
    durationMonths: 2,
    daysPerWeek: 5,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'Adults aged 50+ wanting independence, fall prevention, joint health, bone density, and daily vitality',
    minAge: 45, maxAge: 80, minBMI: 17, maxBMI: 42, minWeightKg: 42, maxWeightKg: 150,
    dailyTimeMinutes: 25,
    dailyStepsTarget: 6500,
    minCalories: 1750, maxCalories: 2050, mealsPerDay: 3, waterTargetLiters: 2.5,
    proteinG: 110, carbsG: 200, fatG: 60,
    cardio: { hasWalking: true, hasRunning: false, description: 'Daily 20-min steady walk + balance practice', dailyMinutes: 20, saturdayMinutes: 30, intervalRounds: 0, effortRPE: 'RPE 3 - 5' },
    expectedLoss: { minKg: 0.5, maxKg: 1.5, note: 'Healthspan focus: stronger legs, sharper balance, preserved muscle (fights sarcopenia), and steady daily energy.' },
    evidenceBase: 'WHO & geriatric medicine guidelines strongly recommend 2–3x/wk multi-component balance + strength training + daily walking for adults 50+ to prevent falls and sarcopenia.',
    inspiredByApps: ['SilverSneakers', 'NHS Active 10', 'WHO Healthy Ageing Guidelines'],
    description: '8-week (2 month) gentle, respectful, zero-equipment longevity program for adults 50+ (or any beginner preferring calm pacing). Focuses on leg strength, posture, hip mobility, balance, and daily walking.',
    nutritionNotes: '1,750–2,050 kcal/day with slightly higher protein (~1.2–1.4 g/kg) to actively protect muscle mass and bone strength with age. Ensure adequate Vitamin D3 & Calcium foods (yogurt, milk, fish, greens).',
    whoCanDo: ['Adults aged 45–80', 'Anyone prioritizing long-term mobility and fall prevention'],
    whoShouldNotDo: ['Individuals with dizziness/severe osteoporosis without doctor approval'],
    tags: ['no-equipment', 'longevity', '50-plus', 'balance', 'bone-health', '8-weeks'],
    days: [
      { title: 'Functional Strength & Posture', focus: 'Legs & Upper Back', dayType: 'workout', exercises: [
        { k: 'halfKneeBends', sets: 3, reps: '10', rest: 60, rpe: 5, cue: 'Smooth controlled sit-back', easy: 'Shallow bend', hard: 'Full air squat' },
        { k: 'inclinePushUp', sets: 2, reps: '10', rest: 60, rpe: 5, cue: 'Gentle chest & arm strength', easy: '8 reps', hard: 'Kneeling push-up' },
        { k: 'gluteBridge', sets: 3, reps: '12', rest: 45, rpe: 5, cue: 'Supports hips and lower back', easy: '8 reps', hard: '16 reps' },
        { k: 'oneLegCalfRaise', sets: 2, reps: '10 each', rest: 45, rpe: 5, cue: 'Stand steady, builds ankle balance', easy: 'Two-leg raise', hard: '14 each' },
      ]},
      { title: 'Daily Walk & Joint Flow', focus: 'Heart & Flexibility', dayType: 'active_recovery', exercises: [
        { k: 'neckRolls', sets: 2, reps: '30s', rest: 15, rpe: 2, cue: 'Gentle slow movement', easy: 'Side-to-side', hard: 'Full semi-circle' },
        { k: 'shoulderRolls', sets: 2, reps: '40s', rest: 15, rpe: 2, cue: 'Open chest gently', easy: 'Seated', hard: 'Standing' },
        { k: 'ankleCircles', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: 'Improves walking stability', easy: 'Seated', hard: 'Standing' },
      ], note: 'Enjoy a comfortable 20–25 minute morning or evening walk.'},
      { title: 'Balance & Core Stability', focus: 'Fall Prevention', dayType: 'workout', exercises: [
        { k: 'pelvicTilt', sets: 2, reps: '10', rest: 30, rpe: 4, cue: 'Gentle lower back control', easy: '8 reps', hard: '15 reps' },
        { k: 'deadBug', sets: 2, reps: '8 each', rest: 45, rpe: 5, cue: 'Brain-body coordination', easy: 'Gentle heel tap', hard: '10 each' },
        { k: 'backAndForthStep', sets: 2, reps: '45s', rest: 45, rpe: 4, isCardio: true, cue: 'Crisp balance stepping', easy: 'Slow march', hard: '60s' },
        { k: 'standingLateralStretch', sets: 2, reps: '30s each', rest: 20, rpe: 3, cue: 'Stay tall & breathe', easy: 'Gentle', hard: '45s' },
      ]},
      { title: 'Rest & Easy Leisure', focus: 'Recovery', dayType: 'rest', isRestDay: true, note: 'Rest completely. Keep hydrated and enjoy light household movement.' },
      { title: 'Lower Body Vitality', focus: 'Daily Independence', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 2, reps: '10', rest: 60, rpe: 5, cue: 'Rise tall with pride', easy: 'Half knee bends', hard: '14 reps' },
        { k: 'lowerBackCurl', sets: 2, reps: '10', rest: 45, rpe: 4, cue: 'Keeps spine upright', easy: '8 reps', hard: '14 reps' },
        { k: 'fireHydrants', sets: 2, reps: '10 each', rest: 45, rpe: 5, cue: 'Protects hip joints', easy: '8 each', hard: '14 each' },
        { k: 'butterflyPose', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Gentle hip openness', easy: 'Short hold', hard: '60s' },
      ]},
      { title: '30-Min Weekend Walk', focus: 'Aerobic Health', dayType: 'active_recovery', exercises: [
        { k: 'chestShoulderStretch', sets: 2, reps: '40s', rest: 20, rpe: 3, cue: 'Stand tall post-walk', easy: 'Gentle', hard: '60s' },
        { k: 'hugKneesChest', sets: 2, reps: '40s', rest: 20, rpe: 2, cue: 'Relax lower back', easy: 'Gentle', hard: '60s' },
      ], note: 'Walk 30 minutes at a pleasant, steady pace.'},
      { title: 'Complete Rest', focus: 'Reset', dayType: 'rest', isRestDay: true, note: 'Rest fully and celebrate completing another active week!' },
    ],
  },

  {
    key: 'bw-18-athletic-power-plyometrics',
    title: 'Athletic Power',
    category: 'Athletic Performance',
    goal: 'Improve Stamina',
    difficulty: 'Advanced',
    durationWeeks: 6,
    durationMonths: 1.5,
    daysPerWeek: 5,
    programLevel: 'Driven',
    isExtremeProgram: true,
    targetAudience: 'Athletes (football, cricket, basketball, combat sports) wanting explosive speed, vertical jump, and agility',
    minAge: 16, maxAge: 42, minBMI: 18, maxBMI: 30, minWeightKg: 52, maxWeightKg: 110,
    dailyTimeMinutes: 35,
    dailyStepsTarget: 8500,
    minCalories: 2300, maxCalories: 2700, mealsPerDay: 4, waterTargetLiters: 3.5,
    proteinG: 145, carbsG: 310, fatG: 72,
    cardio: { hasWalking: true, hasRunning: true, description: 'Explosive plyo circuits + sprint-style short intervals + recovery walks', dailyMinutes: 25, saturdayMinutes: 35, intervalRounds: 8, effortRPE: 'RPE 8 - 9' },
    expectedLoss: { minKg: 0.5, maxKg: 1.5, note: 'Performance win: faster first-step acceleration, higher jump power, and elite athletic conditioning.' },
    evidenceBase: 'NSCA plyometric training guidelines show low-volume, high-intent explosive reps with full rest maximize fast-twitch fiber recruitment and reactive tendon stiffness.',
    inspiredByApps: ['Nike Training Club (Athlete)', 'Freeletics (Explosive)', 'Darebee (Hero)'],
    description: '6-week (1.5 month) zero-equipment athletic performance plan. Combines explosive plyometric push-ups, jump squats, lunge jumps, skater hops, bear crawls, and short-rest agility drills.',
    nutritionNotes: '2,300–2,700 kcal/day with high carbohydrates (~310g) to keep glycogen full for explosive power output, plus 145g+ protein for tendon/muscle repair.',
    whoCanDo: ['Healthy athletes aged 16–42', 'Experienced trainees comfortable with jumping/sprinting'],
    whoShouldNotDo: ['Anyone with knee/ankle/Achilles tendonitis or heart conditions'],
    tags: ['no-equipment', 'athletic', 'plyometrics', 'power', 'agility', 'advanced', '6-weeks'],
    days: [
      { title: 'Lower Body Explosive Power', focus: 'Jump Height & Force', dayType: 'workout', exercises: [
        { k: 'jumpSquat', sets: 4, reps: '8', rest: 90, rpe: 9, isCardio: true, cue: 'Max height every single rep, soft landing', easy: 'Fast air squat', hard: 'Jump squat V2' },
        { k: 'lungeWithJump', sets: 4, reps: '10 total', rest: 75, rpe: 9, isCardio: true, cue: 'Explosive switch, upright chest', easy: 'Walking lunges', hard: '14 total' },
        { k: 'skaterHops', sets: 4, reps: '12 total', rest: 60, rpe: 8, isCardio: true, cue: 'Stick lateral landing silently', easy: 'Controlled side hops', hard: 'Max distance hop' },
        { k: 'oneLegCalfRaise', sets: 3, reps: '15 each', rest: 45, rpe: 7, cue: 'Fast up, slow controlled down', easy: 'Two-leg', hard: '20 each' },
      ]},
      { title: 'Upper Body Speed & Core', focus: 'Explosive Push & Anti-Rotation', dayType: 'workout', exercises: [
        { k: 'plyoPushUp', sets: 4, reps: '8', rest: 75, rpe: 9, cue: 'Hands leave ground cleanly', easy: 'Fast standard push-up', hard: 'Clap push-up' },
        { k: 'archerPushUp', sets: 3, reps: '6 each', rest: 60, rpe: 8, cue: 'Single-arm power', easy: 'Wide push-up', hard: '10 each' },
        { k: 'pushUpSidePlank', sets: 3, reps: '10 total', rest: 60, rpe: 8, cue: 'Athletic rotational control', easy: 'Knee version', hard: '14 total' },
        { k: 'bearCrawl', sets: 3, reps: '35s', rest: 45, rpe: 8, isCardio: true, cue: 'Fast tight athletic crawl', easy: 'Slow crawl', hard: '50s crisp' },
      ]},
      { title: 'Mobility & Tissue Flush', focus: 'Tendon Recovery', dayType: 'active_recovery', exercises: [
        { k: 'ankleCircles', sets: 2, reps: '40s each', rest: 15, rpe: 2, cue: 'Keep ankles elastic', easy: 'Seated', hard: 'Standing' },
        { k: 'ironCrossStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Release hips', easy: 'Bent knee', hard: '60s' },
        { k: 'quadStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Loosen jumping quads', easy: 'Partial', hard: '60s' },
      ], note: 'Take an easy 25-min walk. Let fast-twitch muscles recover fully.'},
      { title: 'Agility & Match Conditioning', focus: 'Multi-Directional Speed', dayType: 'workout', exercises: [
        { k: 'scissorJumps', sets: 4, reps: '35s', rest: 35, rpe: 8, isCardio: true, cue: 'Quick reactive footwork', easy: 'Fast march', hard: '45s max' },
        { k: 'jackBurpee', sets: 4, reps: '10', rest: 60, rpe: 9, isCardio: true, cue: 'Zero hesitation off the floor', easy: 'Standard burpee', hard: '14 reps' },
        { k: 'highKnees', sets: 4, reps: '30s', rest: 30, rpe: 9, isCardio: true, cue: 'Sprinting arm action', easy: 'Fast march', hard: '40s max' },
        { k: 'mountainClimbers', sets: 4, reps: '40s', rest: 30, rpe: 8, isCardio: true, cue: 'Rapid knee drive', easy: 'Steady pace', hard: '50s fast' },
      ]},
      { title: 'Complete Rest', focus: 'CNS Reload', dayType: 'rest', isRestDay: true, note: 'Explosive power demands full CNS rest. Sleep 8+ hours.' },
      { title: 'Sprint Intervals + Core Armor', focus: 'Peak Game Output', dayType: 'workout', exercises: [
        { k: 'shortStrideRun', sets: 8, reps: '30s', rest: 60, rpe: 9, isCardio: true, cue: '85–90% fast athletic stride', easy: 'Brisk jog', hard: '40s sprint' },
        { k: 'plank', sets: 3, reps: '50s', rest: 40, rpe: 8, cue: 'Solid athlete brace', easy: '35s', hard: '70s' },
        { k: 'bicycleCrunches', sets: 3, reps: '26 total', rest: 40, rpe: 8, cue: 'Rotational sport core', easy: '18 total', hard: '34 total' },
      ]},
      { title: 'Full Rest', focus: 'Reset', dayType: 'rest', isRestDay: true, note: 'Rest fully and keep hydration + carbs topped up.' },
    ],
  },

  {
    key: 'bw-19-stress-relief-breathwork-flow',
    title: 'Stress Relief Flow',
    category: 'Longevity & Wellness',
    goal: 'General Fitness',
    difficulty: 'Beginner',
    durationWeeks: 4,
    durationMonths: 1,
    daysPerWeek: 6,
    programLevel: 'Starter',
    isExtremeProgram: false,
    targetAudience: 'People dealing with anxiety, mental fatigue, poor sleep, burnout, or high daily stress',
    minAge: 16, maxAge: 75, minBMI: 16, maxBMI: 48, minWeightKg: 42, maxWeightKg: 165,
    dailyTimeMinutes: 25,
    dailyStepsTarget: 7000,
    minCalories: 1850, maxCalories: 2150, mealsPerDay: 3, waterTargetLiters: 2.6,
    proteinG: 105, carbsG: 220, fatG: 62,
    cardio: { hasWalking: true, hasRunning: false, description: 'Daily 20-min mindful outdoor walk (lowers cortisol naturally)', dailyMinutes: 20, saturdayMinutes: 35, intervalRounds: 0, effortRPE: 'RPE 2 - 4' },
    expectedLoss: { minKg: 0, maxKg: 1.0, note: 'Wellbeing win: calmer nervous system, deeper sleep, fewer stress cravings, and lifted mood.' },
    evidenceBase: 'Systematic reviews show 20–30 min of walking + gentle stretching/slow breathwork reduces cortisol, elevates endorphins/serotonin, and improves sleep quality within 2–4 weeks.',
    inspiredByApps: ['FitOn (Mindful Flow)', 'Nike Training Club (Restorative)', 'Calm Move'],
    description: '4-week (1 month) zero-equipment restorative fitness routine designed to burn off nervous stress without exhausting the body. Combines mindful walking, nasal breathing drills, slow mobility stretches, and gentle strength.',
    nutritionNotes: '1,850–2,150 kcal/day with regular meals (don’t skip meals under stress), magnesium-rich foods (banana, oats, spinach, nuts), and limit caffeine after 2 PM.',
    whoCanDo: ['Anyone aged 16–75 feeling stressed, burned out, or sleeping poorly'],
    whoShouldNotDo: ['Not a replacement for professional medical/mental health care when needed'],
    tags: ['no-equipment', 'stress-relief', 'sleep', 'mindful', 'walking', '4-weeks'],
    days: [
      { title: 'Calm Morning Flow & Walk', focus: 'Cortisol Reset', dayType: 'mobility', exercises: [
        { k: 'neckRolls', sets: 2, reps: '30s each', rest: 15, rpe: 2, cue: '4s inhale, 6s slow exhale', easy: 'Seated', hard: 'Eyes closed calm' },
        { k: 'shoulderRolls', sets: 2, reps: '40s', rest: 15, rpe: 2, cue: 'Drop jaw & shoulders', easy: 'Seated', hard: 'Standing' },
        { k: 'standingLateralStretch', sets: 2, reps: '45s each', rest: 20, rpe: 2, cue: 'Breathe wide into ribs', easy: 'Gentle', hard: '60s' },
        { k: 'butterflyPose', sets: 2, reps: '60s', rest: 20, rpe: 2, cue: 'Quiet your mind', easy: '30s', hard: '90s' },
      ], note: 'Walk 20 minutes outdoors without headphones—notice trees, sky, and calm breathing.'},
      { title: 'Gentle Endorphin Activation', focus: 'Mood Lift', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 2, reps: '12', rest: 45, rpe: 5, cue: 'Slow grounded rhythm', easy: 'Half knee bends', hard: '16 reps' },
        { k: 'inclinePushUp', sets: 2, reps: '10', rest: 45, rpe: 5, cue: 'Feel steady strength', easy: '8 reps', hard: 'Standard push-up' },
        { k: 'gluteBridge', sets: 2, reps: '14', rest: 40, rpe: 5, cue: 'Calm exhale at top', easy: '10 reps', hard: '18 reps' },
        { k: 'sphinx', sets: 2, reps: '60s', rest: 20, rpe: 2, cue: 'Soften face & chest', easy: '30s', hard: '90s' },
      ]},
      { title: 'Evening Unwind & Sleep Prep', focus: 'Deep Relaxation', dayType: 'mobility', exercises: [
        { k: 'hugKneesChest', sets: 2, reps: '60s', rest: 20, rpe: 2, cue: 'Gentle lower back rock', easy: '30s', hard: '90s' },
        { k: 'bentKneeLyingTwist', sets: 2, reps: '60s each', rest: 20, rpe: 2, cue: 'Slow nasal sighs', easy: '30s', hard: '90s' },
        { k: 'neckSideStretch', sets: 2, reps: '40s each', rest: 15, rpe: 2, cue: 'Let stress melt off traps', easy: 'Gentle', hard: '60s' },
      ]},
      { title: 'Rest & Mindful Walk', focus: 'Mental Space', dayType: 'active_recovery', exercises: [
        { k: 'seatedLowerBackStretch', sets: 2, reps: '45s', rest: 20, rpe: 2, cue: 'Zero forcing', easy: 'Soft knee', hard: '60s' },
        { k: 'sideLyingFloorStretch', sets: 2, reps: '45s each', rest: 20, rpe: 2, cue: 'Easy full breath', easy: 'Gentle', hard: '60s' },
      ], note: 'Take a 25-min unhurried evening walk.'},
      { title: 'Light Strength & Breath', focus: 'Confidence & Calm', dayType: 'workout', exercises: [
        { k: 'pelvicTilt', sets: 2, reps: '12', rest: 20, rpe: 3, cue: 'Match motion to breath', easy: '8 reps', hard: '16 reps' },
        { k: 'deadBug', sets: 2, reps: '8 each', rest: 40, rpe: 4, cue: 'Slow mindful control', easy: 'Bent knees', hard: '12 each' },
        { k: 'chestShoulderStretch', sets: 2, reps: '45s', rest: 20, rpe: 2, cue: 'Open posture, open mood', easy: '30s', hard: '60s' },
        { k: 'kneelingLatStretch', sets: 2, reps: '45s', rest: 20, rpe: 2, cue: 'Long calm exhale', easy: '30s', hard: '60s' },
      ]},
      { title: '35-Min Nature / Outdoor Walk', focus: 'Stress Flush', dayType: 'active_recovery', exercises: [
        { k: 'spineStretch', sets: 2, reps: '45s', rest: 20, rpe: 2, cue: 'Relax shoulders completely', easy: 'Gentle', hard: '60s' },
      ], note: '35-minute peaceful outdoor walk at an easy pace.'},
      { title: 'Full Rest & Digital Detox', focus: 'Deep Recovery', dayType: 'rest', isRestDay: true, note: 'Rest fully. Aim for 8+ hours sleep and 30 min screen-free before bed.' },
    ],
  },

  {
    key: 'bw-20-total-body-recomposition',
    title: 'Body Recomposition',
    category: 'Strength & Muscle',
    goal: 'General Fitness',
    difficulty: 'Intermediate',
    durationWeeks: 12,
    durationMonths: 3,
    daysPerWeek: 5,
    programLevel: 'Steady',
    isExtremeProgram: false,
    targetAudience: 'People who look "skinny-fat" or want to simultaneously drop body fat and build firm lean muscle over 3 months',
    minAge: 18, maxAge: 58, minBMI: 20, maxBMI: 34, minWeightKg: 50, maxWeightKg: 125,
    dailyTimeMinutes: 40,
    dailyStepsTarget: 8500,
    minCalories: 1900, maxCalories: 2200, mealsPerDay: 4, waterTargetLiters: 3.1,
    proteinG: 145, carbsG: 220, fatG: 62,
    cardio: { hasWalking: true, hasRunning: false, description: '8,500 daily steps + 25–30 min brisk walking daily', dailyMinutes: 25, saturdayMinutes: 45, intervalRounds: 0, effortRPE: 'RPE 5 - 6' },
    expectedLoss: { minKg: 1.0, maxKg: 2.2, note: 'Recomp magic: scale may drop slowly, but waist shrinks 4–7 cm while chest, arms, glutes & core visibly firm up over 12 weeks.' },
    evidenceBase: 'Body recomposition research proves eating near maintenance or slight deficit (-200 kcal) with high protein (1.8–2.2 g/kg) and progressive resistance builds lean mass while oxidizing fat simultaneously.',
    inspiredByApps: ['Nike Training Club (Lean & Strong)', 'Calistree', 'Evidence-Based Recomp Literature'],
    description: '12-week (3 month) flagship zero-equipment body recomposition program. Balances progressive bodyweight strength (4x/wk), metabolic conditioning/core (1x/wk), 8,500 daily steps, and high-protein near-maintenance calories to transform body shape permanently.',
    nutritionNotes: '1,900–2,200 kcal/day (slight ~200 kcal deficit or exact maintenance). Non-negotiable target: 145g+ protein daily across 4 meals to drive simultaneous fat loss and lean muscle gain.',
    whoCanDo: ['Adults 18–58 seeking sustainable athletic shape', 'Home trainees with zero equipment'],
    whoShouldNotDo: ['Individuals with acute orthopedic injury without clearance'],
    tags: ['no-equipment', 'recomposition', 'lean-muscle', 'fat-loss', '12-weeks', 'intermediate'],
    days: [
      { title: 'Upper Body Push & Posture A', focus: 'Chest, Shoulders & Arms', dayType: 'workout', exercises: [
        { k: 'declinePushUp', sets: 4, reps: '10', rest: 60, rpe: 8, tempo: '3-1-1', cue: 'Controlled tension', easy: 'Standard push-up', hard: '14 reps' },
        { k: 'standardPushUp', sets: 4, reps: '12', rest: 60, rpe: 8, cue: 'Full depth clean rep', easy: 'Kneeling push-up', hard: '16 reps' },
        { k: 'diamondPushUp', sets: 3, reps: '10', rest: 60, rpe: 8, cue: 'Sculpted triceps', easy: 'Close-grip knee', hard: '14 reps' },
        { k: 'lowerBackCurl', sets: 3, reps: '14', rest: 45, rpe: 7, cue: 'Rear upper back balance', easy: '10 reps', hard: '3s pause top' },
        { k: 'shoulderTapPushUp', sets: 3, reps: '12 total', rest: 45, rpe: 8, cue: 'Rigid midline', easy: 'High plank tap', hard: '16 total' },
      ]},
      { title: 'Lower Body Strength & Glutes A', focus: 'Quads, Glutes & Hamstrings', dayType: 'workout', exercises: [
        { k: 'airSquat', sets: 4, reps: '20', rest: 60, rpe: 8, tempo: '3-1-1', cue: 'Pause 1s at bottom', easy: '12 reps', hard: '25 reps' },
        { k: 'walkingLunges', sets: 4, reps: '12 each', rest: 60, rpe: 8, cue: 'Upright athletic stride', easy: 'Stationary lunge', hard: '16 each' },
        { k: 'gluteBridgeMarch', sets: 4, reps: '12 each', rest: 45, rpe: 8, cue: 'High level hips', easy: 'Regular bridge', hard: '16 each' },
        { k: 'curtsyLunge', sets: 3, reps: '12 each', rest: 45, rpe: 7, cue: 'Glute shaping angle', easy: '8 each', hard: '16 each' },
        { k: 'oneLegCalfRaise', sets: 3, reps: '16 each', rest: 40, rpe: 7, cue: 'Full calf stretch & lock', easy: 'Two-leg raise', hard: '22 each' },
      ]},
      { title: '8.5K Steps + Mobility Reset', focus: 'Active Recovery', dayType: 'active_recovery', exercises: [
        { k: 'chestShoulderStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Open chest', easy: 'Gentle', hard: '60s' },
        { k: 'butterflyPose', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Open hips', easy: 'Gentle', hard: '60s' },
        { k: 'ironCrossStretch', sets: 2, reps: '40s each', rest: 20, rpe: 3, cue: 'Release spine & glutes', easy: 'Bent knee', hard: '60s' },
      ], note: 'Hit 8,500+ steps today through brisk walking.'},
      { title: 'Full Body Sculpt & Core', focus: 'Strength + Midsection', dayType: 'workout', exercises: [
        { k: 'archerPushUp', sets: 3, reps: '6 each', rest: 60, rpe: 8, cue: 'Progressive unilateral push', easy: 'Wide push-up', hard: '10 each' },
        { k: 'hinduPushUp', sets: 3, reps: '10', rest: 60, rpe: 8, cue: 'Shoulders & mobility', easy: 'Pike prep', hard: '14 reps' },
        { k: 'plank', sets: 3, reps: '45s', rest: 45, rpe: 8, cue: 'Rock-solid core', easy: '30s', hard: '60s' },
        { k: 'bicycleCrunches', sets: 3, reps: '24 total', rest: 45, rpe: 8, cue: 'Slow crisp twist', easy: '16 total', hard: '32 total' },
        { k: 'deadBug', sets: 3, reps: '12 each', rest: 40, rpe: 7, cue: 'Lower back anchored', easy: '8 each', hard: 'Slow 4s' },
      ]},
      { title: 'Conditioning & Lower Tone B', focus: 'Lean Fat Oxidation', dayType: 'workout', exercises: [
        { k: 'jumpingJacks', sets: 3, reps: '45s', rest: 30, rpe: 8, isCardio: true, cue: 'Smooth rhythm', easy: 'Step jacks', hard: 'Star jumps' },
        { k: 'forwardLunge', sets: 3, reps: '12 each', rest: 45, rpe: 8, cue: 'Strong quad drive', easy: '8 each', hard: 'Lunge with twist' },
        { k: 'mountainClimbers', sets: 3, reps: '40s', rest: 30, rpe: 8, isCardio: true, cue: 'Steady pace', easy: 'Slow climbers', hard: '50s' },
        { k: 'fireHydrants', sets: 3, reps: '15 each', rest: 40, rpe: 7, cue: 'Glute medius burn', easy: '10 each', hard: '20 each' },
        { k: 'hyperextension', sets: 3, reps: '14', rest: 40, rpe: 7, cue: 'Strong back posture', easy: '10 reps', hard: '2s pause top' },
      ]},
      { title: '45-Min Long Brisk Walk', focus: 'Zone-2 Fat Loss', dayType: 'active_recovery', exercises: [
        { k: 'quadStretch', sets: 2, reps: '45s each', rest: 20, rpe: 3, cue: 'Recover thighs', easy: 'Partial', hard: '60s' },
        { k: 'seatedLowerBackStretch', sets: 2, reps: '45s', rest: 20, rpe: 3, cue: 'Lengthen hamstrings', easy: 'Soft knee', hard: '60s' },
      ], note: 'Walk 45 minutes briskly today to drive recomposition without burning out.'},
      { title: 'Complete Rest & Measurements', focus: 'Recomp Tracking', dayType: 'rest', isRestDay: true, note: 'Rest fully. Track waist cm, chest/arm measurements, photos, and push-up count every 2 weeks—recomp shows in measurements faster than the scale!' },
    ],
  },
];

const buildProgramDocument = (bp, exMap, trainer) => {
  const weeks = [];
  for (let w = 1; w <= bp.durationWeeks; w++) {
    const isDeloadWeek = (bp.durationWeeks >= 8 && (w === 4 || w === 8)) || (bp.durationWeeks === 6 && w === 6);
    const focus = getWeekFocus(w, bp.durationWeeks);
    const days = bp.days.map((d, idx) => {
      const dayNumber = idx + 1;
      const isRest = Boolean(d.isRestDay);
      const warmup = isRest
        ? []
        : [
            { text: 'Neck rotations, shoulder rolls & arm circles', duration: 2 },
            { text: 'Torso twists, hip circles, ankle rotations & easy march in place', duration: 3 },
          ];
      const cooldown = isRest
        ? []
        : [
            { text: 'Easy breathing walk to bring heart rate down', duration: 2 },
            { text: 'Static stretches: chest opener, quads, hamstrings & lower back', duration: 3 },
          ];

      const exercises = (d.exercises || []).map((item, i) => {
        const refId = EX_CATALOG[item.k];
        const dbEx = exMap.get(refId);
        if (!dbEx) {
          throw new Error(`Missing verified exercise in DB for key "${item.k}" -> "${refId}" (program: ${bp.key})`);
        }
        const scaledReps = scaleReps(item.reps, w, bp.durationWeeks, isDeloadWeek);
        const isDuration = /sec|s$|min/i.test(String(scaledReps));
        const durationSec = /min/i.test(String(scaledReps))
          ? (parseInt(scaledReps, 10) || 20) * 60
          : isDuration
            ? parseInt(scaledReps, 10) || 30
            : 0;

        return {
          exerciseId: dbEx.exerciseId,
          name: dbEx.name,
          order: i + 1,
          sets: scaleSets(item.sets, w, bp.durationWeeks, isDeloadWeek),
          reps: scaledReps,
          duration: durationSec,
          prescriptionMode: isDuration ? 'duration' : 'sets_reps',
          restSeconds: isDeloadWeek ? Math.min(90, (item.rest || 45) + 15) : (item.rest || 45),
          intensity: isDeloadWeek ? 'Light (Deload)' : item.rpe >= 8 ? 'High' : item.rpe >= 6 ? 'Moderate' : 'Low',
          rpe: isDeloadWeek ? Math.max(4, (item.rpe || 6) - 2) : (item.rpe || 6),
          tempo: item.tempo || '2-0-2',
          notes: `${item.cue || ''}${isDeloadWeek ? ' [Deload week: crisp easy form]' : ''}`.trim(),
          isWarmup: false,
          isCooldown: false,
          isCardio: Boolean(item.isCardio),
          easierOption: item.easy || 'Reduce reps/duration by 25%',
          harderOption: item.hard || 'Slow tempo to 3-1-2 or add 2–4 reps',
          keyCue: item.cue || 'Control every rep with steady breathing',
          targetMuscle: (dbEx.targetMuscles && dbEx.targetMuscles[0]) || dbEx.category || 'Full Body',
          gifUrl: dbEx.gifUrl || '',
          mediaUrl: dbEx.mediaUrl || dbEx.gifUrl || '',
          videoUrl: dbEx.videoUrl || '',
        };
      });

      return {
        dayNumber,
        title: d.title,
        focus: d.focus,
        isRestDay: isRest,
        dayType: isRest ? 'rest' : isDeloadWeek && d.dayType === 'workout' ? 'deload' : (d.dayType || 'workout'),
        warmup,
        exercises,
        cooldown,
        notes: d.note
          ? `${d.note} | Target steps: ${bp.dailyStepsTarget.toLocaleString()}/day.`
          : isRest
            ? `Recovery day. Target steps: ${Math.max(5000, bp.dailyStepsTarget - 1500).toLocaleString()}/day. Drink ${bp.waterTargetLiters}L water.`
            : `Est. time: ${bp.dailyTimeMinutes} min (includes 5-min warmup & 5-min cooldown) + ${bp.cardio.dailyMinutes}-min walk. Target: ${bp.dailyStepsTarget.toLocaleString()} steps.`,
      };
    });

    weeks.push({ weekNumber: w, focus, days });
  }

  return {
    key: bp.key,
    title: bp.title,
    type: 'Workout',
    category: bp.category,
    description: bp.description,
    goal: bp.goal,
    difficulty: bp.difficulty,
    durationWeeks: bp.durationWeeks,
    durationMonths: bp.durationMonths,
    daysPerWeek: bp.daysPerWeek,
    targetAudience: bp.targetAudience,
    equipmentTrack: 'Home (No Equipment)',
    equipmentRequired: ['None - Bodyweight Only'],
    programLevel: bp.programLevel,
    isExtremeProgram: bp.isExtremeProgram,
    minAge: bp.minAge,
    maxAge: bp.maxAge,
    minBMI: bp.minBMI,
    maxBMI: bp.maxBMI,
    minWeightKg: bp.minWeightKg,
    maxWeightKg: bp.maxWeightKg,
    whoCanDo: bp.whoCanDo,
    whoShouldNotDo: bp.whoShouldNotDo,
    medicalWarningRequired: true,
    medicalWarningText: 'Do NOT start without doctor approval if you have heart disease, BP issues, diabetes, asthma, joint/back injury, or take regular medication.',
    missedDayPolicy: {
      rule1To3Days: 'Never double up. Missed 1 to 3 days, carry on with the next scheduled day.',
      rule4To7Days: 'Missed 4 to 7 days, repeat the current week.',
      ruleMoreThan7Days: 'Missed more than 7 days, restart Week 1 to rebuild safe conditioning.',
    },
    cardioPrescription: bp.cardio,
    expectedLossMonth1: bp.expectedLoss,
    ageRange: `${bp.minAge} - ${bp.maxAge} years`,
    fitnessGoals: [bp.goal, 'Zero Equipment', 'Daily Walking'],
    status: 'published',
    version: 2,
    dietRules: {
      minCalories: bp.minCalories,
      maxCalories: bp.maxCalories,
      mealsPerDay: bp.mealsPerDay,
      waterTargetLiters: bp.waterTargetLiters,
      mealSplits: buildMealSplits(bp.minCalories, bp.maxCalories, bp.mealsPerDay),
      notes: bp.nutritionNotes,
    },
    calories: Math.round((bp.minCalories + bp.maxCalories) / 2),
    protein: bp.proteinG,
    carbs: bp.carbsG,
    fat: bp.fatG,
    weeks,
    details: {
      equipmentPolicy: '100% Zero Equipment (Bodyweight Only — no dumbbells, machines, bands, or bars)',
      evidenceBase: bp.evidenceBase,
      inspiredByApps: bp.inspiredByApps,
      dailyTimeMinutes: bp.dailyTimeMinutes,
      dailyStepsTarget: bp.dailyStepsTarget,
      weeklyWorkoutDays: bp.daysPerWeek,
      proofSummary: `${bp.evidenceBase} Structured with built-in warmup, cooldown, easier/harder regressions, progressive week-over-week scaling, daily walking targets, and clear calorie/protein rules.`,
      progressionModel: 'Linear week-over-week set/rep/duration progression with scheduled deload weeks for 6–12 week programs.',
    },
    createdBy: trainer?.name || 'Captain Farhan (Fitness Trainer)',
    createdById: trainer?._id || null,
    authorRole: 'FitnessInstructor',
    isShared: true,
    sharedScope: 'public',
    tags: bp.tags,
  };
};

const run = async () => {
  const isDryRun = process.argv.includes('--dry-run');
  try {
    await connectDB();
    const trainer = await User.findOne({ role: 'FitnessInstructor' }).select('_id name').lean();

    // Load all verified exercises needed in one query
    const ids = Array.from(new Set(Object.values(EX_CATALOG)));
    const dbExercises = await Exercise.find({ exerciseId: { $in: ids } }).lean();
    const exMap = new Map(dbExercises.map((e) => [e.exerciseId, e]));
    console.log(`Loaded ${exMap.size}/${ids.length} verified zero-equipment exercises from DB.`);

    const missing = ids.filter((id) => !exMap.has(id));
    if (missing.length > 0) {
      throw new Error(`Missing exercise IDs in DB: ${missing.join(', ')}`);
    }

    const docs = PROGRAM_BLUEPRINTS.map((bp) => buildProgramDocument(bp, exMap, trainer));
    console.log(`Built ${docs.length} complete bodyweight programs successfully.`);

    if (isDryRun) {
      docs.forEach((d, i) => {
        console.log(`${i + 1}. ${d.title} | ${d.durationWeeks}w | ${d.daysPerWeek}d/wk | ${d.dietRules.minCalories}-${d.dietRules.maxCalories} kcal | ${d.details.dailyStepsTarget} steps`);
      });
      return;
    }

    // Remove ALL old Workout / Exercise programs
    const deleted = await PreMadePlan.deleteMany({
      type: { $in: ['Workout', 'Exercise', 'workout', 'exercise'] },
    });
    console.log(`🗑️ Removed ${deleted.deletedCount} old Workout/Exercise programs.`);

    // Insert all 20 brand-new evidence-based zero-equipment programs
    const inserted = await PreMadePlan.insertMany(docs);
    console.log(`✅ Inserted ${inserted.length} new zero-equipment fitness programs!`);

    const finalCounts = await PreMadePlan.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);
    console.log('📊 Final PreMadePlan collection counts:', finalCounts);

    inserted.forEach((p, i) => {
      console.log(
        `${String(i + 1).padStart(2, '0')}. ${p.title} (${p.durationWeeks}w / ${p.durationMonths}m | ${p.difficulty} | ${p.dietRules.minCalories}-${p.dietRules.maxCalories} kcal | ${p.details.dailyTimeMinutes} min/day)`
      );
    });
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exitCode = 1;
});

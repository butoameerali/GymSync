import ActivityLog from '../models/ActivityLog.js';
import UserWorkoutProgram from '../models/UserWorkoutProgram.js';
import UserDietPlan from '../models/UserDietPlan.js';
import GoalGroup from '../models/GoalGroup.js';
import WorkoutProgress from '../models/WorkoutProgress.js';
import { computeTodaysEnergy } from '../services/nutrition/dailyEnergyAggregator.js';

/**
 * Updates the user's Fitness Day Streak on any fitness activity (NEAT, Run, or Workout)
 * and awards points proportionally to calories burned (1 pt per 10 kcal burned).
 */
const awardActivityStreakAndPoints = async (userName, caloriesDelta = 0) => {
  if (!userName) return;
  try {
    let prog = await WorkoutProgress.findOne({ userId: userName });
    if (!prog) {
      prog = new WorkoutProgress({ userId: userName, streak: 0, totalPoints: 0 });
    }

    const now = new Date();
    const lastCompletion = prog.lastWorkoutCompletionTime ? new Date(prog.lastWorkoutCompletionTime) : null;
    if (!lastCompletion) {
      prog.streak = 1;
    } else {
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const startOfLast = new Date(lastCompletion.getFullYear(), lastCompletion.getMonth(), lastCompletion.getDate()).getTime();
      const diffDays = Math.round((startOfToday - startOfLast) / (24 * 60 * 60 * 1000));
      if (diffDays === 1) {
        prog.streak = (prog.streak || 0) + 1;
      } else if (diffDays > 1) {
        prog.streak = 1;
      }
      // diffDays === 0: same day, keep existing streak
    }

    const cal = Math.max(0, Number(caloriesDelta) || 0);
    const pointsDelta = cal >= 5 ? Math.max(1, Math.round(cal / 10)) : 0;
    prog.totalPoints = (prog.totalPoints || 0) + pointsDelta;
    prog.lastWorkoutCompletionTime = now;
    await prog.save();
  } catch (err) {
    console.warn('awardActivityStreakAndPoints warning:', err.message);
  }
};

export const syncActivity = async (req, res) => {
  try {
    const { date, stepsDelta = 0, distanceKmDelta = 0, activeMinutesDelta = 0 } = req.body;
    
    // Strict date format validation (YYYY-MM-DD)
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Valid Date (YYYY-MM-DD) is required' });
    }

    // Defensive validation against metric manipulation and negative value injection
    const rawSteps = Number(stepsDelta) || 0;
    const rawDistance = Number(distanceKmDelta) || 0;
    const rawMinutes = Number(activeMinutesDelta) || 0;

    if (rawSteps < 0 || rawDistance < 0 || rawMinutes < 0) {
      return res.status(400).json({ error: 'Activity delta metrics cannot be negative.' });
    }

    // Clamp to realistic maximum single-sync bounds
    const safeSteps = Math.min(Math.floor(rawSteps), 50000);
    const safeDistance = Math.min(Number(rawDistance.toFixed(3)), 100);
    const safeMinutes = Math.min(Math.floor(rawMinutes), 1440);

    // Estimate walking calories server-side (approx 0.04 kcal per step)
    const estimatedCaloriesDelta = Math.round(safeSteps * 0.04);

    const log = await ActivityLog.findOneAndUpdate(
      { userId: req.user._id, date },
      { 
        $inc: { 
          steps: safeSteps, 
          distanceKm: safeDistance, 
          activeMinutes: safeMinutes,
          estimatedWalkingCalories: estimatedCaloriesDelta
        },
        $set: { lastSyncedAt: new Date() } 
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // Keep totalCaloriesBurned unified
    log.totalCaloriesBurned = (log.estimatedWalkingCalories || 0) + (log.workoutCalories || 0);
    await log.save();

    if (safeSteps > 0 || safeDistance > 0 || safeMinutes > 0) {
      await awardActivityStreakAndPoints(req.user.name, estimatedCaloriesDelta);
    }

    return res.status(200).json(log);
  } catch (error) {
    console.error('syncActivity error:', error);
    return res.status(500).json({ error: 'Failed to sync activity data' });
  }
};

export const getDailyHistory = async (req, res) => {
  try {
    const history = await ActivityLog.find({ userId: req.user._id })
      .sort({ date: -1 })
      .limit(90);

    return res.status(200).json(history);
  } catch (error) {
    console.error('getDailyHistory error:', error);
    return res.status(500).json({ error: 'Failed to fetch activity history' });
  }
};

export const logWorkoutExercise = async (req, res) => {
  try {
    const {
      date = new Date().toISOString().split('T')[0],
      exerciseName,
      sets = 1,
      reps = 10,
      caloriesBurned = 25,
      mode = 'manual'
    } = req.body;

    if (!exerciseName) {
      return res.status(400).json({ error: 'Exercise name is required' });
    }

    const calculatedCalories = Number(caloriesBurned) > 0 
      ? Number(caloriesBurned) 
      : Math.max(15, Math.round((Number(sets) || 1) * (Number(reps) || 10) * 0.4));

    let log = await ActivityLog.findOne({ userId: req.user._id, date });
    if (!log) {
      log = new ActivityLog({
        userId: req.user._id,
        date,
        steps: 0,
        distanceKm: 0,
        activeMinutes: 0,
        estimatedWalkingCalories: 0,
        workoutCalories: 0,
        totalCaloriesBurned: 0,
        exercises: []
      });
    }

    log.exercises.push({
      name: exerciseName,
      sets: Number(sets) || 1,
      reps: Number(reps) || 10,
      caloriesBurned: calculatedCalories,
      mode: mode === 'ai' ? 'ai' : 'manual',
      completedAt: new Date()
    });

    log.workoutCalories = (log.workoutCalories || 0) + calculatedCalories;
    log.totalCaloriesBurned = (log.estimatedWalkingCalories || 0) + log.workoutCalories;
    log.lastSyncedAt = new Date();

    await log.save();
    await awardActivityStreakAndPoints(req.user.name, calculatedCalories);
    return res.status(201).json(log);
  } catch (error) {
    console.error('logWorkoutExercise error:', error);
    return res.status(500).json({ error: 'Failed to log workout exercise' });
  }
};

export const deleteDailyHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const log = await ActivityLog.findOne({ _id: id, userId: req.user._id });
    if (!log) {
      return res.status(404).json({ error: 'Activity record not found' });
    }

    await ActivityLog.findByIdAndDelete(id);
    return res.status(200).json({ success: true, message: 'Activity record deleted successfully' });
  } catch (error) {
    console.error('deleteDailyHistory error:', error);
    return res.status(500).json({ error: 'Failed to delete activity record' });
  }
};

export const getTodayEnergy = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ error: 'Date (YYYY-MM-DD) query parameter is required' });
    }

    const energy = await computeTodaysEnergy(req.user._id, date, {
      UserWorkoutProgram,
      ActivityLog,
      UserDietPlan
    });

    // Also get GoalGroup progress data
    const activeGoalGroup = await GoalGroup.findOne({ userId: req.user._id, status: 'Active' });
    
    return res.status(200).json({
      energy,
      goal: activeGoalGroup ? {
        title: activeGoalGroup.title,
        startWeightKg: activeGoalGroup.startWeightKg,
        targetWeightKg: activeGoalGroup.targetWeightKg,
        currentWeightKg: req.user.bioData?.weight || activeGoalGroup.startWeightKg
      } : null
    });
  } catch (error) {
    console.error('getTodayEnergy error:', error);
    return res.status(500).json({ error: 'Failed to fetch energy data' });
  }
};

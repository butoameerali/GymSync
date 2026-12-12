import User from '../models/User.js';
import WorkoutProgress from '../models/WorkoutProgress.js';
import ExerciseRecord from '../models/ExerciseRecord.js';
import ActivityLog from '../models/ActivityLog.js';

const PERIOD_DAYS = {
  weekly: 7,
  monthly: 30,
  yearly: 365,
};

function getPeriodWindow(period = 'weekly') {
  const now = new Date();
  let start;
  let end;
  let label;

  if (period === 'monthly') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    label = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  } else if (period === 'yearly') {
    start = new Date(now.getFullYear(), 0, 1);
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    label = `${now.getFullYear()} Season`;
  } else {
    // Weekly: Monday to Sunday of current week
    const day = now.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    start = new Date(now);
    start.setDate(now.getDate() + diffToMon);
    start.setHours(0, 0, 0, 0);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    label = 'This Week';
  }

  const msRemaining = Math.max(0, end.getTime() - now.getTime());
  const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

  return { start, end, label, daysRemaining };
}

function getLeagueFromScore(score, rank) {
  if (rank === 1 && score >= 100) return { name: 'Legend', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.16)' };
  if (score >= 800) return { name: 'Diamond', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)' };
  if (score >= 400) return { name: 'Platinum', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.16)' };
  if (score >= 200) return { name: 'Gold', color: '#eab308', bg: 'rgba(234, 179, 8, 0.16)' };
  if (score >= 75) return { name: 'Silver', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)' };
  return { name: 'Bronze', color: '#d97706', bg: 'rgba(217, 119, 6, 0.14)' };
}

/**
 * GET /api/users/rankings?period=weekly|monthly|yearly&userName=...
 * Computes live user rankings from daily XP points, exercise records, streak,
 * and missed-day penalties.
 */
export const getRankingsController = async (req, res) => {
  try {
    const rawPeriod = String(req.query.period || 'weekly').toLowerCase();
    const period = ['weekly', 'monthly', 'yearly'].includes(rawPeriod) ? rawPeriod : 'weekly';
    const targetUserName = req.query.userName ? String(req.query.userName).trim().toLowerCase() : null;

    const { start, end, label, daysRemaining } = getPeriodWindow(period);
    const now = new Date();
    const maxWindowDays = PERIOD_DAYS[period];

    const startStr = start.toISOString().split('T')[0];

    const [users, progressDocs, periodRecords, periodActivityLogs] = await Promise.all([
      User.find({
        role: 'User',
        isDeleted: { $ne: true },
        isBanned: { $ne: true },
        isDeactivated: { $ne: true },
      })
        .select('name profilePic bioData createdAt')
        .lean(),
      WorkoutProgress.find({})
        .select('userId totalPoints streak lastWorkoutCompletionTime completedExercises')
        .lean(),
      ExerciseRecord.find({ createdAt: { $gte: start } })
        .select('userId userName pointsEarned createdAt')
        .lean(),
      ActivityLog.find({ date: { $gte: startStr } })
        .select('userId totalCaloriesBurned')
        .lean(),
    ]);

    const caloriesByUserId = new Map();
    for (const log of periodActivityLogs) {
      if (!log.userId) continue;
      const key = String(log.userId).toLowerCase();
      caloriesByUserId.set(key, (caloriesByUserId.get(key) || 0) + (Number(log.totalCaloriesBurned) || 0));
    }

    const progressByKey = new Map();
    for (const p of progressDocs) {
      if (p.userId) progressByKey.set(String(p.userId).toLowerCase(), p);
    }

    const recordsByUser = new Map();
    for (const rec of periodRecords) {
      const idKey = rec.userId ? String(rec.userId).toLowerCase() : null;
      const nameKey = rec.userName ? String(rec.userName).toLowerCase() : null;
      if (idKey) {
        if (!recordsByUser.has(idKey)) recordsByUser.set(idKey, []);
        recordsByUser.get(idKey).push(rec);
      }
      if (nameKey && nameKey !== idKey) {
        if (!recordsByUser.has(nameKey)) recordsByUser.set(nameKey, []);
        recordsByUser.get(nameKey).push(rec);
      }
    }

    const scored = users.map((u) => {
      const idKey = String(u._id).toLowerCase();
      const nameKey = String(u.name || '').toLowerCase();
      const prog = progressByKey.get(idKey) || progressByKey.get(nameKey) || null;
      const recs = recordsByUser.get(idKey) || recordsByUser.get(nameKey) || [];

      const exercisePoints = recs.reduce((sum, r) => sum + (Number(r.pointsEarned) || 10), 0);
      const exercisesCount = recs.length;

      // Active streak (resets to 0 if > 1 calendar day missed)
      let activeStreak = 0;
      let missedDays = 0;
      if (prog?.lastWorkoutCompletionTime) {
        const last = new Date(prog.lastWorkoutCompletionTime);
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const lastMidnight = new Date(last.getFullYear(), last.getMonth(), last.getDate());
        const diffDays = Math.round((todayMidnight - lastMidnight) / (1000 * 60 * 60 * 24));
        if (diffDays <= 1) {
          activeStreak = prog.streak || 0;
        } else {
          missedDays = Math.min(maxWindowDays, diffDays - 1);
        }
      }

      // Base points: calories-based points (1 pt per 10 kcal burned from NEAT + workouts) + exercise XP
      const periodCalories = caloriesByUserId.get(idKey) || 0;
      const caloriePoints = Math.round(periodCalories / 10);
      const lifetimePoints = Number(prog?.totalPoints) || 0;
      const basePoints = (caloriePoints > 0 || exercisePoints > 0)
        ? caloriePoints + exercisePoints
        : (period === 'yearly' ? lifetimePoints : Math.round(lifetimePoints * (period === 'monthly' ? 0.5 : 0.25)));

      const streakBonus = activeStreak * 10;
      const penaltyPoints = missedDays * 15;
      const rankScore = Math.max(0, basePoints + streakBonus - penaltyPoints);

      return {
        userId: String(u._id),
        name: u.name,
        profilePic: u.profilePic || '',
        rankScore,
        points: basePoints,
        exercisesCount,
        streak: activeStreak,
        missedDays,
        penaltyPoints,
      };
    });

    scored.sort((a, b) => {
      if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
      if (b.exercisesCount !== a.exercisesCount) return b.exercisesCount - a.exercisesCount;
      return b.streak - a.streak;
    });

    const leaderboard = scored.map((entry, idx) => {
      const rank = idx + 1;
      const league = getLeagueFromScore(entry.rankScore, rank);
      return {
        ...entry,
        rank,
        league: league.name,
        leagueColor: league.color,
        leagueBg: league.bg,
      };
    });

    const currentUserRank = targetUserName
      ? leaderboard.find(u => u.name.toLowerCase() === targetUserName) || null
      : null;

    res.json({
      period,
      periodLabel: label,
      endsAt: end.toISOString(),
      daysRemaining,
      totalRanked: leaderboard.length,
      topWinners: leaderboard.slice(0, 3),
      leaderboard: leaderboard.slice(0, 50),
      currentUserRank,
    });
  } catch (err) {
    console.error('getRankingsController error:', err);
    res.status(500).json({ message: 'Failed to compute rankings' });
  }
};

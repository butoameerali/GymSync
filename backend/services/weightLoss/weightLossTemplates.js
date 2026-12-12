import PreMadePlan from '../../models/PreMadePlan.js';

/** Select an existing database template matching the user's equipment and level. */
export async function getMatchingWeightLossTemplate({ equipmentAccess = '', trainingDaysPerWeek = 3, level = 'Starter' } = {}) {
  const equipmentText = (Array.isArray(equipmentAccess) ? equipmentAccess.join(' ') : String(equipmentAccess || '')).toLowerCase();
  const isGym = /gym|barbell|cable|machine/.test(equipmentText);
  const equipmentTrack = isGym ? /gym/i : /home|bodyweight|walk/i;
  const levelText = String(level || 'Starter');
  const plans = await PreMadePlan.find({
    type: 'Workout',
    status: 'published',
    $or: [{ goal: /weight loss/i }, { category: /weight loss/i }],
    equipmentTrack
  }).sort({ daysPerWeek: 1, createdAt: 1 }).lean();

  if (!plans.length) return null;
  return plans.find(plan => String(plan.programLevel || plan.difficulty || '').toLowerCase() === levelText.toLowerCase())
    || plans.find(plan => Number(plan.daysPerWeek || 0) === Number(trainingDaysPerWeek))
    || plans[0];
}

/**
 * Expands a program template's weeks array to cover full duration (e.g. 4 weeks),
 * applying progressive overload principles (stamina, volume, and intensity).
 */
export function expandTemplateWeeks(templateWeeks = [], durationWeeks = 4) {
  if (!Array.isArray(templateWeeks) || templateWeeks.length === 0) return [];
  if (templateWeeks.length >= durationWeeks) return templateWeeks;

  const baseWeek = templateWeeks[0];
  const weeklyThemes = [
    { num: 1, suffix: 'Foundation & Baseline Form', rpeAdd: 0, repAdd: 0, setAdd: 0 },
    { num: 2, suffix: 'Volume & Core Stability', rpeAdd: 0.5, repAdd: 2, setAdd: 0 },
    { num: 3, suffix: 'Peak Intensity & Muscular Endurance', rpeAdd: 1.0, repAdd: 2, setAdd: 1 },
    { num: 4, suffix: 'Consolidation & Peak Shred', rpeAdd: 1.0, repAdd: 4, setAdd: 1 }
  ];

  const resultWeeks = [];
  for (let w = 1; w <= durationWeeks; w++) {
    const existing = templateWeeks.find(x => x.weekNumber === w);
    if (existing) {
      resultWeeks.push(existing);
      continue;
    }

    const theme = weeklyThemes[w - 1] || {
      num: w,
      suffix: `Phase ${w} Progression`,
      rpeAdd: Math.min(1.5, (w - 1) * 0.5),
      repAdd: (w - 1) * 2,
      setAdd: w > 2 ? 1 : 0
    };

    const newDays = (baseWeek.days || []).map(day => {
      const newExercises = (day.exercises || []).map(ex => {
        if (ex.isWarmup || ex.isCooldown) return { ...ex };

        let sets = ex.sets;
        if (typeof sets === 'number' && theme.setAdd > 0 && sets < 4) {
          sets += theme.setAdd;
        }

        let rpe = ex.rpe;
        if (typeof rpe === 'number') {
          rpe = Math.min(9, Math.round((rpe + theme.rpeAdd) * 10) / 10);
        }

        return {
          ...ex,
          sets,
          rpe,
          notes: ex.notes
            ? `${ex.notes} (Week ${w}: crisp control, higher metabolic demand)`
            : `Week ${w} progressive target`
        };
      });

      return {
        ...day,
        exercises: newExercises
      };
    });

    resultWeeks.push({
      weekNumber: w,
      focus: `Week ${w}: ${theme.suffix} - Progressive overload & stamina adaptation`,
      days: newDays
    });
  }

  return resultWeeks;
}


export default { getMatchingWeightLossTemplate, expandTemplateWeeks };

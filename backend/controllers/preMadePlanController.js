import PreMadePlan from '../models/PreMadePlan.js';
import UserWorkoutProgram from '../models/UserWorkoutProgram.js';
import UserDietPlan from '../models/UserDietPlan.js';
import SavedAIPlan from '../models/SavedAIPlan.js';
import WeightLossEnrollment from '../models/WeightLossEnrollment.js';
import WorkoutProgress from '../models/WorkoutProgress.js';
import User from '../models/User.js';
import Gym from '../models/Gym.js';
import GymPlan from '../models/GymPlan.js';
import Notification from '../models/Notification.js';
import { estimateExerciseCalories } from '../services/workout/exerciseRegistry.js';
import { paginateQuery } from '../utils/pagination.js';
import { evaluateProgramBioMatch } from '../utils/bioMatcher.js';
import { apiCache } from '../utils/cache.js';
import { safeRegex, safeExactRegex } from '../utils/validation.js';
import { hasAnyRole } from '../utils/roleUtils.js';
import { programGate } from '../services/workout/programGate.js';
import { evaluateProgramOutcome } from '../services/ai/programOutcomeEvaluator.js';
import { expandTemplateWeeks } from '../services/weightLoss/weightLossTemplates.js';

// Seed starter data with structured weeks & meals if database is fresh


// GET /api/plans/premade
export const getPreMadePlans = async (req, res) => {
  try {
    const { type, status, goal, difficulty, dietaryType, search, cursor, page, limit = 12, paginate, myPlans, matchBio } = req.query;
    let query = {};

    if (typeof type === 'string' && type.trim()) {
      const escapedType = type.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.type = { $regex: new RegExp(`^${escapedType}$`, 'i') };
    }

    // Role-based visibility: Normal users & unauthenticated callers only get published content
    const userRole = req.user?.role;
    const isStaff = hasAnyRole(userRole, ['FitnessInstructor', 'Admin', 'SuperAdmin']);
    const isGymStaffOwner = hasAnyRole(userRole, ['GymTrainer', 'GymOwner']) && myPlans === 'true' && req.user?._id;

    if (status && status !== 'all' && (isStaff || isGymStaffOwner)) {
      query.status = status;
    } else if (!isStaff && !isGymStaffOwner) {
      query.status = 'published';
    }

    if (myPlans === 'true' && req.user?._id) {
      query.createdById = req.user._id;
    }

    const andConditions = [];

    if (goal && goal !== 'All') {
      const gRegex = safeRegex(goal);
      if (gRegex) {
        andConditions.push({
          $or: [
            { goal: gRegex },
            { category: gRegex }
          ]
        });
      }
    }

    if (difficulty && difficulty !== 'All') {
      query.difficulty = difficulty;
    }

    if (dietaryType && dietaryType !== 'All') {
      if (dietaryType.toLowerCase().includes('keto') || dietaryType.toLowerCase().includes('low-carb')) {
        query.dietaryType = /keto|low-carb/i;
      } else {
        const dRegex = safeExactRegex(dietaryType);
        if (dRegex) query.dietaryType = dRegex;
      }
    }

    if (search && search.trim()) {
      const sRegex = safeRegex(search.trim());
      if (sRegex) {
        andConditions.push({
          $or: [
            { title: sRegex },
            { description: sRegex },
            { sportTags: sRegex }
          ]
        });
      }
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    // Cache key for non-search public queries (skip cache when bio-matching for a specific user)
    const shouldCache = !search && myPlans !== 'true' && matchBio !== 'true' && (!req.user || req.user.role === 'User') && !req.user;
    const cacheKey = `plans:${type || 'all'}:${query.status || 'all'}:${goal || 'all'}:${difficulty || 'all'}:${dietaryType || 'all'}:${cursor || page || '0'}:${limit}`;

    if (shouldCache) {
      const cached = await apiCache.get(cacheKey);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        return res.status(200).json(cached);
      }
    }

    // Lightweight projection for list cards (omits heavy nested week/exercise matrices)
    const cardProjection = '_id title type category goal difficulty durationWeeks daysPerWeek description createdBy createdById authorRole gymId gymName isShared sharedScope status sportTags equipmentRequired version calories protein carbs fat dietaryType allergies createdAt updatedAt equipmentTrack programLevel isExtremeProgram minAge maxAge minBMI maxBMI minWeightKg maxWeightKg eligibilityRules dietRules';

    // Check if client requested pagination or provided cursor/page
    const isPaginated = paginate === 'true' || Boolean(cursor) || Boolean(page);

    if (isPaginated) {
      const paginatedResult = await paginateQuery(PreMadePlan, query, {
        cursor,
        page,
        limit: Number(limit) || 12,
        cursorField: '_id',
        direction: -1,
        select: cardProjection
      });

      let annotatedItems = (paginatedResult.items || []).map((p) => {
        const obj = typeof p.toObject === 'function' ? p.toObject() : p;
        if (req.user) {
          const bioRes = evaluateProgramBioMatch(obj, req.user);
          return { ...obj, bioMatched: bioRes.matched, bioMismatchReasons: bioRes.reasons };
        }
        return { ...obj, bioMatched: true, bioMismatchReasons: [] };
      });
      if (matchBio === 'true' && req.user) {
        annotatedItems = annotatedItems.filter((p) => p.bioMatched);
      }
      const responsePayload = { ...paginatedResult, items: annotatedItems };

      if (shouldCache) {
        await apiCache.set(cacheKey, responsePayload, 300);
      }
      res.setHeader('X-Cache', 'MISS');
      return res.status(200).json(responsePayload);
    }

    // Legacy unpaginated fallback
    let plans = await PreMadePlan.find(query).select(cardProjection).sort({ createdAt: -1 });


    // Annotate bioMatch status for authenticated users; filter if matchBio=true
    let resultPlans = plans.map((p) => {
      const obj = typeof p.toObject === 'function' ? p.toObject() : p;
      if (req.user) {
        const bioRes = evaluateProgramBioMatch(obj, req.user);
        return { ...obj, bioMatched: bioRes.matched, bioMismatchReasons: bioRes.reasons };
      }
      return { ...obj, bioMatched: true, bioMismatchReasons: [] };
    });

    if (matchBio === 'true' && req.user) {
      resultPlans = resultPlans.filter((p) => p.bioMatched);
    }

    if (shouldCache) {
      await apiCache.set(cacheKey, resultPlans, 300);
    }
    res.setHeader('X-Cache', 'MISS');
    res.status(200).json(resultPlans);
  } catch (error) {
    if (error.name === 'InvalidCursorError' || error.statusCode === 400) {
      return res.status(400).json({ error: 'Invalid cursor', message: 'The provided pagination cursor is invalid or malformed.' });
    }
    console.error('getPreMadePlans Error:', error);
    res.status(500).json({ error: 'Failed to fetch pre-made plans', message: 'An internal error occurred while fetching pre-made plans.' });
  }
};


// GET /api/plans/premade/:id
export const getPreMadePlanById = async (req, res) => {
  try {
    const plan = await PreMadePlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const isPublic = plan.status === 'published' && plan.isShared !== false;
    if (!isPublic) {
      const caller = req.user;
      const isGlobalStaff = caller && hasAnyRole(caller.role, ['Admin', 'SuperAdmin', 'FitnessInstructor']);
      const isOwner = caller && (
        (plan.createdById && String(plan.createdById) === String(caller._id)) ||
        (plan.createdBy && plan.createdBy === caller.name)
      );
      if (!isGlobalStaff && !isOwner) {
        return res.status(403).json({ error: 'Not authorized to view this unpublished or private plan' });
      }
    }

    const planObj = plan.toObject();
    if (planObj.type === 'Workout' && planObj.weeks && planObj.weeks.length < (planObj.durationWeeks || 4)) {
      planObj.weeks = expandTemplateWeeks(planObj.weeks, planObj.durationWeeks || 4);
    }
    res.status(200).json(planObj);
  } catch (error) {
    console.error('getPreMadePlanById Error:', error);
    res.status(500).json({ error: 'Failed to fetch plan', message: 'An internal error occurred while fetching the plan.' });
  }
};


// POST /api/plans/premade
export const createPreMadePlan = async (req, res) => {
  try {
    const {
      title,
      type,
      category,
      description,
      goal,
      difficulty,
      durationWeeks,
      daysPerWeek,
      targetAudience,
      sportTags,
      equipmentRequired,
      fitnessGoals,
      status,
      weeks,
      calories,
      protein,
      carbs,
      fat,
      dietaryType,
      allergies,
      dietaryRestrictions,
      meals,
      details,
      tags,
      connectedDietPlanId,
      connectedDietPlanTitle,
      equipmentTrack,
      programLevel,
      isExtremeProgram,
      minAge,
      maxAge,
      minBMI,
      maxBMI,
      minWeightKg,
      maxWeightKg,
      whoCanDo,
      whoShouldNotDo,
      medicalWarningRequired,
      medicalWarningText,
      missedDayPolicy,
      cardioPrescription,
      expectedLossMonth1,
      gymId,
      gymName,
      isShared,
      sharedScope,
      eligibilityRules,
      dietRules,
      completionQuestions
    } = req.body;

    const createdBy = req.user?.name || 'Fitness Instructor';
    const createdById = req.user?._id;

    if (!title || !type) {
      return res.status(400).json({ error: 'Title and type are required' });
    }

    const userRole = req.user?.role || 'FitnessInstructor';
    let resolvedGymId = gymId || req.user?.assignedBranch || null;
    let resolvedGymName = gymName || req.user?.assignedGymName || '';
    if (!resolvedGymId && userRole === 'GymOwner' && createdById) {
      const ownerGym = await Gym.findOne({ $or: [{ owner: createdById }, { ownerName: createdBy }] }).select('_id name').lean();
      if (ownerGym) {
        resolvedGymId = ownerGym._id;
        resolvedGymName = ownerGym.name;
      }
    }

    let resolvedStatus = 'pending_review';
    if (['Admin', 'SuperAdmin'].includes(userRole)) {
      resolvedStatus = status || 'published';
    } else if (hasAnyRole(userRole, ['GymTrainer', 'GymOwner'])) {
      resolvedStatus = (status === 'draft' || isShared === false || sharedScope === 'private') ? 'draft' : 'published';
    } else {
      resolvedStatus = status === 'draft' ? 'draft' : 'pending_review';
    }

    const newPlan = await PreMadePlan.create({
      title: title.trim(),
      type,
      category: category || 'General Fitness',
      description: description || '',
      goal: goal || category || 'General Fitness',
      difficulty: difficulty || 'Beginner',
      durationWeeks: Number(durationWeeks) || 4,
      daysPerWeek: Number(daysPerWeek) || 4,
      targetAudience: targetAudience || 'All athletes',
      equipmentTrack: equipmentTrack || 'Home (No Equipment)',
      programLevel: programLevel || 'Starter',
      isExtremeProgram: Boolean(isExtremeProgram),
      minAge: minAge !== undefined ? Number(minAge) : 18,
      maxAge: maxAge !== undefined ? Number(maxAge) : 65,
      minBMI: minBMI !== undefined ? Number(minBMI) : 23,
      maxBMI: maxBMI !== undefined ? Number(maxBMI) : 50,
      minWeightKg: minWeightKg !== undefined ? Number(minWeightKg) : 50,
      maxWeightKg: maxWeightKg !== undefined ? Number(maxWeightKg) : 180,
      whoCanDo: Array.isArray(whoCanDo) ? whoCanDo : (whoCanDo ? [whoCanDo] : []),
      whoShouldNotDo: Array.isArray(whoShouldNotDo) ? whoShouldNotDo : (whoShouldNotDo ? [whoShouldNotDo] : []),
      medicalWarningRequired: medicalWarningRequired !== undefined ? Boolean(medicalWarningRequired) : true,
      medicalWarningText: medicalWarningText || 'Do NOT start without doctor approval if you have heart disease, BP issues, diabetes, asthma, joint/back injury, or take regular medication.',
      missedDayPolicy: missedDayPolicy || {
        rule1To3Days: 'Never double up. Missed 1 to 3 days, carry on.',
        rule4To7Days: 'Missed 4 to 7 days, repeat the week.',
        ruleMoreThan7Days: 'Missed more than 7 days, restart week 1.'
      },
      cardioPrescription: cardioPrescription || {
        hasWalking: true,
        hasRunning: false,
        description: 'Daily Walk + Saturday Long Walk',
        dailyMinutes: 20,
        saturdayMinutes: 35,
        intervalRounds: 0,
        effortRPE: 'RPE 5 - 6'
      },
      expectedLossMonth1: expectedLossMonth1 || {
        minKg: 1.0,
        maxKg: 3.5,
        note: 'Planning band: 0.25% to 0.75% body weight/week, hard cap 1%/week. Depends on food, sleep, consistency and health.'
      },
      sportTags: Array.isArray(sportTags) ? sportTags : [],
      equipmentRequired: Array.isArray(equipmentRequired) ? equipmentRequired : [],
      fitnessGoals: Array.isArray(fitnessGoals) ? fitnessGoals : [],
      status: resolvedStatus,
      version: 1,
      weeks: Array.isArray(weeks) ? weeks : [],
      calories: Number(calories) || 2000,
      protein: Number(protein) || 150,
      carbs: Number(carbs) || 200,
      fat: Number(fat) || 65,
      dietaryType: dietaryType || 'Balanced',
      allergies: Array.isArray(allergies) ? allergies : [],
      dietaryRestrictions: Array.isArray(dietaryRestrictions) ? dietaryRestrictions : [],
      meals: Array.isArray(meals) ? meals : [],
      details: details || {},
      tags: Array.isArray(tags) ? tags : [],
      connectedDietPlanId: connectedDietPlanId || null,
      connectedDietPlanTitle: connectedDietPlanTitle || '',
      createdBy,
      createdById,
      authorRole: userRole,
      gymId: resolvedGymId,
      gymName: resolvedGymName,
      isShared: isShared !== undefined ? Boolean(isShared) : resolvedStatus === 'published',
      sharedScope: sharedScope || (resolvedStatus === 'published' ? 'public' : 'private'),
      ...(eligibilityRules !== undefined ? { eligibilityRules } : {}),
      ...(dietRules !== undefined ? { dietRules } : {}),
      ...(Array.isArray(completionQuestions) ? { completionQuestions } : {})
    });

    apiCache.invalidatePattern('plans:*');
    res.status(201).json(newPlan);
  } catch (error) {
    console.error('createPreMadePlan Error:', error);
    res.status(500).json({ error: 'Failed to create pre-made plan', message: 'An internal error occurred while creating the pre-made plan.' });
  }
};

// PUT /api/plans/premade/:id
export const updatePreMadePlan = async (req, res) => {
  try {
    const plan = await PreMadePlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    // Authorization check
    const isOwner = plan.createdById && req.user?._id && plan.createdById.toString() === req.user._id.toString();
    const isAuthor = plan.createdBy === req.user?.name;
    const isAdmin = ['Admin', 'SuperAdmin'].includes(req.user?.role);
    const isTrainer = req.user?.role === 'FitnessInstructor' && (!plan.authorRole || plan.authorRole === 'FitnessInstructor');

    if (!isOwner && !isAuthor && !isAdmin && !isTrainer) {
      return res.status(403).json({ error: 'Not authorized to edit this plan' });
    }

    const previousStatus = plan.status;
    const updates = req.body;

    // Increment version if updating an already published plan with new weeks/meals
    if (plan.status === 'published' && (updates.weeks || updates.meals)) {
      plan.version = (plan.version || 1) + 1;
    }

    Object.keys(updates).forEach(key => {
      if (key !== '_id' && key !== 'createdAt' && key !== 'createdBy') {
        plan[key] = updates[key];
      }
    });

    await plan.save();

    // If an administrator just approved and published an instructor program, notify the instructor
    if (isAdmin && previousStatus === 'pending_review' && plan.status === 'published' && plan.createdById) {
      try {
        await Notification.create({
          userId: String(plan.createdById),
          recipientId: plan.createdById,
          senderId: req.user?._id || null,
          type: 'system',
          title: 'Program Approved & Published! 🎉',
          message: `Your program "${plan.title}" has been reviewed, approved, and is now live for all GymSync trainees!`,
          link: '/programs'
        });
      } catch (notifErr) {
        console.warn('Failed to send program approval notification:', notifErr.message);
      }
    }

    apiCache.invalidatePattern('plans:*');
    res.status(200).json(plan);
  } catch (error) {
    console.error('updatePreMadePlan Error:', error);
    res.status(500).json({ error: 'Failed to update plan', message: 'An internal error occurred while updating the plan.' });
  }
};

// DELETE /api/plans/premade/:id
export const deletePreMadePlan = async (req, res) => {
  try {
    const plan = await PreMadePlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const isOwner = plan.createdById && req.user?._id && plan.createdById.toString() === req.user._id.toString();
    const isAuthor = plan.createdBy === req.user?.name;
    const isAdmin = ['Admin', 'SuperAdmin'].includes(req.user?.role);

    if (!isOwner && !isAuthor && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to delete this plan' });
    }

    await plan.deleteOne();
    apiCache.invalidatePattern('plans:*');
    res.status(200).json({ message: 'Pre-made plan deleted successfully', id: req.params.id });
  } catch (error) {
    console.error('deletePreMadePlan Error:', error);
    res.status(500).json({ error: 'Failed to delete pre-made plan', message: 'An internal error occurred while deleting the pre-made plan.' });
  }
};

// Shared helper to enroll/assign a PreMadePlan snapshot to any trainee without duplicating snapshot creation code
const enrollUserInPreMadePlan = async ({ program, targetUserId, targetUserName, assignedByInstructorName }) => {
  const targetDurationWeeks = Number(program.durationWeeks) || (Array.isArray(program.weeks) && program.weeks.length > 0 ? program.weeks.length : 4);
  const finalWeeks = expandTemplateWeeks(Array.isArray(program.weeks) ? program.weeks : [], targetDurationWeeks);

  // Deactivate previous active programs (preserves them as history)
  await UserWorkoutProgram.updateMany({ userId: targetUserId, isActive: true }, { isActive: false });
  await SavedAIPlan.updateMany({ userId: targetUserId, isActive: true }, { isActive: false });
  await WeightLossEnrollment.updateMany({ userId: targetUserId, isActive: true }, { isActive: false, status: 'Replaced' });

  const userProgram = await UserWorkoutProgram.create({
    userId: targetUserId,
    userName: targetUserName,
    sourceProgramId: program._id,
    programVersion: program.version || 1,
    title: program.title,
    goal: program.goal || program.category,
    difficulty: program.difficulty,
    durationWeeks: targetDurationWeeks,
    daysPerWeek: program.daysPerWeek || 4,
    instructorName: assignedByInstructorName || program.createdBy || 'Fitness Instructor',
    equipmentTrack: program.equipmentTrack || 'Home (No Equipment)',
    programLevel: program.programLevel || 'Starter',
    isExtremeProgram: program.isExtremeProgram || false,
    missedDayPolicy: program.missedDayPolicy || undefined,
    cardioPrescription: program.cardioPrescription || undefined,
    weeks: finalWeeks,
    startDate: new Date(),
    isActive: true,
    progress: {
      currentWeek: 1,
      currentDay: 1,
      completedSessions: []
    }
  });

  // Automatically activate connected diet plan if linked by trainer
  let connectedDiet = null;
  if (program.connectedDietPlanId) {
    try {
      const diet = await PreMadePlan.findById(program.connectedDietPlanId);
      if (diet && ['Diet', 'diet'].includes(diet.type)) {
        await UserDietPlan.updateMany({ userId: targetUserId, isActive: true }, { isActive: false });
        connectedDiet = await UserDietPlan.create({
          userId: targetUserId,
          userName: targetUserName,
          sourceDietId: diet._id,
          dietVersion: diet.version || 1,
          title: diet.title,
          goal: diet.goal || diet.category,
          dietaryType: diet.dietaryType || 'Balanced',
          calories: diet.calories || 2000,
          protein: diet.protein || 150,
          carbs: diet.carbs || 200,
          fat: diet.fat || 65,
          allergies: diet.allergies || [],
          instructorName: diet.createdBy || 'Fitness Instructor',
          meals: diet.meals || [],
          startDate: new Date(),
          isActive: true,
          adherenceLogs: []
        });
      }
    } catch (dietErr) {
      console.warn('Failed to auto-apply connected diet:', dietErr);
    }
  }

  return { userProgram, connectedDiet };
};

// POST /api/plans/premade/:id/clone — Duplicate a saved program cleanly as a new customizable copy
export const clonePreMadePlan = async (req, res) => {
  try {
    const source = await PreMadePlan.findById(req.params.id).lean();
    if (!source) return res.status(404).json({ error: 'Source program not found' });

    const isPublic = source.status === 'published' && source.isShared !== false;
    const isGlobalStaff = hasAnyRole(req.user?.role, ['Admin', 'SuperAdmin', 'FitnessInstructor']);
    const isOwner = (source.createdById && String(source.createdById) === String(req.user?._id)) ||
      (source.createdBy && source.createdBy === req.user?.name);
    if (!isPublic && !isGlobalStaff && !isOwner) {
      return res.status(403).json({ error: 'Not authorized to clone this private or unpublished plan' });
    }

    const { _id, createdAt, updatedAt, __v, ...rest } = source;
    const isSharedCopy = req.body?.isShared !== undefined ? Boolean(req.body.isShared) : false;

    const cloned = await PreMadePlan.create({
      ...rest,
      title: req.body?.title?.trim() || `${source.title} (Copy)`,
      createdBy: req.user?.name || 'Trainer',
      createdById: req.user?._id,
      authorRole: req.user?.role || 'GymTrainer',
      version: 1,
      status: isSharedCopy ? 'published' : 'draft',
      isShared: isSharedCopy,
      sharedScope: isSharedCopy ? 'public' : 'private'
    });

    apiCache.invalidatePattern('plans:*');
    return res.status(201).json(cloned);
  } catch (error) {
    console.error('clonePreMadePlan Error:', error);
    return res.status(500).json({ error: 'Failed to clone program' });
  }
};

// POST /api/plans/premade/:id/assign-member — GymTrainer/GymOwner/FitnessInstructor assigns saved program to a member
export const assignPreMadePlanToMember = async (req, res) => {
  try {
    const { memberId, memberName, gymId } = req.body || {};
    if (!memberId && !memberName) {
      return res.status(400).json({ error: 'Target memberId or memberName is required' });
    }

    const program = await PreMadePlan.findById(req.params.id);
    if (!program || program.type !== 'Workout') {
      return res.status(404).json({ error: 'Workout program template not found' });
    }

    let member = null;
    if (memberId && /^[a-f\d]{24}$/i.test(String(memberId))) {
      member = await User.findById(memberId).select('_id name subscribedGymName futureSubscribedGymName');
    }
    if (!member && memberName) {
      member = await User.findOne({ name: memberName.trim() }).select('_id name subscribedGymName futureSubscribedGymName');
    }
    if (!member) {
      return res.status(404).json({ error: 'Target member account not found' });
    }

    // Verify caller authorization when GymOwner or GymTrainer
    const callerRole = req.user?.role;
    if (hasAnyRole(callerRole, ['GymOwner', 'GymTrainer'])) {
      const targetGymName = member.subscribedGymName || member.futureSubscribedGymName || '';
      const callerGymName = req.user?.assignedGymName || '';
      if (callerRole === 'GymTrainer' && callerGymName && targetGymName && callerGymName.toLowerCase() !== targetGymName.toLowerCase()) {
        return res.status(403).json({ error: 'Not authorized to assign programs to members outside your assigned gym' });
      }
    }

    const { userProgram, connectedDiet } = await enrollUserInPreMadePlan({
      program,
      targetUserId: member._id,
      targetUserName: member.name,
      assignedByInstructorName: req.user?.name || program.createdBy
    });

    // Also mirror into GymPlan so it appears in member's Your Gym portal if associated with a gym
    let assignedGymPlan = null;
    try {
      const targetGymId = gymId || program.gymId || req.user?.assignedBranch;
      let resolvedGym = null;
      if (targetGymId && /^[a-f\d]{24}$/i.test(String(targetGymId))) {
        resolvedGym = await Gym.findById(targetGymId).select('_id name').lean();
      } else if (member.subscribedGymName) {
        resolvedGym = await Gym.findOne({ name: member.subscribedGymName }).select('_id name').lean();
      }

      if (resolvedGym) {
        const week0Days = program.weeks?.[0]?.days || [];
        assignedGymPlan = await GymPlan.create({
          gymId: resolvedGym._id.toString(),
          memberId: member._id.toString(),
          memberName: member.name,
          assignedBy: req.user?.name || 'Trainer',
          planType: 'Workout',
          title: program.title,
          description: program.description || `${program.goal} • ${program.durationWeeks} weeks`,
          schedule: week0Days.slice(0, 7).map((d, idx) => ({
            day: d.dayName || `Day ${d.dayNumber || idx + 1}`,
            routine: d.focus || d.title || 'Workout Session',
            exercises: (d.exercises || []).map(e => ({
              name: e.name,
              sets: String(e.sets || 3),
              reps: String(e.reps || '10'),
              notes: e.coachingNotes || ''
            }))
          }))
        });
      }
    } catch (gpErr) {
      console.warn('Mirror GymPlan warning:', gpErr.message);
    }

    // Notify member
    await Notification.create({
      userId: String(member._id),
      recipientId: member._id,
      senderId: req.user?._id || null,
      type: 'system',
      title: 'New Program Assigned to You! 🏋️',
      message: `${req.user?.name || 'Your trainer'} assigned the workout program "${program.title}" to your routine.`,
      link: '/ai-trainer',
      relatedId: String(userProgram._id),
      sender: req.user?.name || 'Trainer'
    }).catch(() => {});

    return res.status(201).json({
      message: `Program "${program.title}" assigned to ${member.name}! Your reusable template remains saved.`,
      userProgram,
      gymPlan: assignedGymPlan,
      connectedDiet
    });
  } catch (error) {
    console.error('assignPreMadePlanToMember Error:', error);
    return res.status(500).json({ error: 'Failed to assign program to member' });
  }
};

// POST /api/plans/premade/:id/apply — Trainee applies instructor program to their routine
export const applyProgramToUser = async (req, res) => {
  try {
    const programId = req.params.id;
    const userId = req.user?._id;
    const userName = req.user?.name;

    if (!userId || !userName) {
      return res.status(401).json({ error: 'User must be authenticated to apply a program' });
    }

    const program = await PreMadePlan.findById(programId);
    if (!program || program.type !== 'Workout') {
      return res.status(404).json({ error: 'Workout program not found' });
    }

    if (program.status !== 'published') {
      return res.status(400).json({ error: 'Cannot apply an unpublished or draft program' });
    }

    // Dynamic Trainer Rule Enforcement: block enrollment if user's bio doesn't match
    const bioResult = evaluateProgramBioMatch(program, req.user);
    if (!bioResult.matched) {
      return res.status(400).json({
        error: 'Bio Not Matched — Please select another program',
        message: 'Bio Not Matched — Please select another program',
        code: 'BIO_NOT_MATCHED',
        reasons: bioResult.reasons
      });
    }

    // Enforce R3: Exactly ONE active program per user until finished or removed
    const gate = await programGate.canJoin(userId);
    if (!gate.canJoin) {
      if (
        gate.activeProgram &&
        (String(gate.activeProgram.sourceProgramId) === String(program._id) ||
         String(gate.activeProgram.id) === String(program._id))
      ) {
        return res.status(200).json({
          message: 'You are already enrolled in this program.',
          alreadyEnrolled: true,
          userProgram: gate.activeProgram
        });
      }

      return res.status(409).json({
        error: `You already have an active program ('${gate.activeProgram?.title || 'Current Program'}'). You cannot enroll in another program until it is finished or removed.`,
        message: `You already have an active program ('${gate.activeProgram?.title || 'Current Program'}'). You cannot enroll in another program until it is finished or removed.`,
        activeProgram: gate.activeProgram
      });
    }

    const { userProgram, connectedDiet } = await enrollUserInPreMadePlan({
      program,
      targetUserId: userId,
      targetUserName: userName,
      assignedByInstructorName: program.createdBy || 'Fitness Instructor'
    });

    res.status(201).json({
      message: `Successfully applied "${program.title}" to your routine!${connectedDiet ? ` Connected diet "${connectedDiet.title}" has also been activated.` : ''}`,
      userProgram,
      connectedDiet
    });
  } catch (error) {
    console.error('applyProgramToUser Error:', error);
    res.status(500).json({ error: 'Failed to apply program to user routine', message: 'An internal error occurred while applying the program.' });
  }
};

// GET /api/plans/user-programs/active — Retrieve user's active applied routine
export const getUserActiveProgram = async (req, res) => {
  try {
    const userId = req.user?._id;
    const userName = req.user?.name;

    if (!userId && !userName) {
      return res.status(401).json({ error: 'User must be authenticated' });
    }

    const activeProgram = await UserWorkoutProgram.findOne({
      $or: [{ userId }, { userName }],
      isActive: true,
      isCompleted: { $ne: true }
    }).sort({ createdAt: -1 });

    if (activeProgram && activeProgram.durationWeeks > (activeProgram.weeks || []).length && (activeProgram.weeks || []).length > 0) {
      const templateWeeks = [...activeProgram.weeks];
      const targetDurationWeeks = activeProgram.durationWeeks;
      while (activeProgram.weeks.length < targetDurationWeeks) {
        const nextWeekIndex = activeProgram.weeks.length;
        const sourceWeek = templateWeeks[nextWeekIndex % templateWeeks.length];
        const newWeekNumber = nextWeekIndex + 1;
        const clonedWeek = {
          ...JSON.parse(JSON.stringify(sourceWeek)),
          weekNumber: newWeekNumber,
          focus: sourceWeek.focus ? `${sourceWeek.focus} (Progression Week ${newWeekNumber})` : `Week ${newWeekNumber} Progression`
        };
        activeProgram.weeks.push(clonedWeek);
      }
      const totalSessions = activeProgram.weeks.reduce((acc, w) => acc + (w.days || []).filter(d => !d.isRestDay).length, 0);
      const doneSessions = (activeProgram.progress?.completedSessions || []).length;
      if (doneSessions < totalSessions) {
        activeProgram.isCompleted = false;
      }
      await activeProgram.save();
    }

    res.status(200).json(activeProgram || null);
  } catch (error) {
    console.error('getUserActiveProgram Error:', error);
    res.status(500).json({ error: 'Failed to fetch active program', message: 'An internal error occurred while fetching the active program.' });
  }
};

// POST /api/plans/user-programs/:id/progress — Log completed workout session in user's program
export const logUserProgramProgress = async (req, res) => {
  try {
    const { id } = req.params;
    const { weekNumber, dayNumber, exerciseLogs = [] } = req.body;
    const userId = req.user?._id;
    const userName = req.user?.name;

    const userProgram = await UserWorkoutProgram.findById(id);
    if (!userProgram) {
      return res.status(404).json({ error: 'User program not found' });
    }

    if (userProgram.userId.toString() !== userId.toString() && userProgram.userName !== userName) {
      return res.status(403).json({ error: 'Not authorized to log progress on this program' });
    }

    // Expand weeks if durationWeeks > weeks.length so user can progress through all weeks
    if (userProgram.durationWeeks > (userProgram.weeks || []).length && (userProgram.weeks || []).length > 0) {
      const templateWeeks = [...userProgram.weeks];
      const targetDurationWeeks = userProgram.durationWeeks;
      while (userProgram.weeks.length < targetDurationWeeks) {
        const nextWeekIndex = userProgram.weeks.length;
        const sourceWeek = templateWeeks[nextWeekIndex % templateWeeks.length];
        const newWeekNumber = nextWeekIndex + 1;
        const clonedWeek = {
          ...JSON.parse(JSON.stringify(sourceWeek)),
          weekNumber: newWeekNumber,
          focus: sourceWeek.focus ? `${sourceWeek.focus} (Progression Week ${newWeekNumber})` : `Week ${newWeekNumber} Progression`
        };
        userProgram.weeks.push(clonedWeek);
      }
    }

    const requestedWeek = Number(weekNumber);
    const requestedDay = Number(dayNumber);

    if (!requestedWeek || !requestedDay || requestedWeek < 1 || requestedDay < 1) {
      return res.status(400).json({ error: 'Invalid weekNumber or dayNumber provided' });
    }

    // Retrieve authoritative user bodyweight for ACSM calorie calculation
    let bodyweightKg = req.user?.bioData?.weight;
    if (!bodyweightKg && userId) {
      const userRecord = await User.findById(userId).select('bioData.weight').lean();
      bodyweightKg = userRecord?.bioData?.weight;
    }
    bodyweightKg = Number(bodyweightKg) > 0 ? Number(bodyweightKg) : 70;

    // Helper: Calculate calories for an exercise log item with duration and bodyweight fallbacks
    const calculateLogCalories = (log, defaultDuration = 10) => {
      const rawDuration = Number(log.durationMinutes || log.duration);
      const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : defaultDuration;
      return estimateExerciseCalories(log.name || log.exerciseId, duration, bodyweightKg);
    };

    // 1. Idempotency Check: Avoid double logging and prevent duplicate streak/points
    const completedList = userProgram.progress.completedSessions || [];
    const alreadyCompletedIndex = completedList.findIndex(
      s => s.weekNumber === requestedWeek && s.dayNumber === requestedDay
    );

    if (alreadyCompletedIndex !== -1) {
      if (exerciseLogs && exerciseLogs.length > 0) {
        const totalSessionMinutes = Number(req.body.durationMinutes) || (exerciseLogs.length * 10) || 45;
        const defaultDuration = Math.max(5, Math.round(totalSessionMinutes / exerciseLogs.length));
        const updatedLogs = exerciseLogs.map(log => ({
          ...log,
          caloriesBurned: Number(log.caloriesBurned) > 0
            ? Number(log.caloriesBurned)
            : calculateLogCalories(log, defaultDuration)
        }));
        userProgram.progress.completedSessions[alreadyCompletedIndex].exerciseLogs = updatedLogs;
        userProgram.progress.completedSessions[alreadyCompletedIndex].caloriesBurned = updatedLogs.reduce(
          (sum, l) => sum + (Number(l.caloriesBurned) || 0), 0
        );
        await userProgram.save();
      }
      return res.status(200).json({
        ...userProgram.toObject(),
        message: `Session Week ${requestedWeek} Day ${requestedDay} was already completed. Exercise logs updated idempotently.`,
        alreadyCompleted: true,
        progress: userProgram.progress
      });
    }

    // 2. Server-side Progression Validation (Anti-cheating)
    // Trainee cannot arbitrarily jump ahead into the future
    const isSessionDone = (wNum, dNum) => {
      return (userProgram.progress.completedSessions || []).some(
        s => Number(s.weekNumber) === Number(wNum) && Number(s.dayNumber) === Number(dNum)
      );
    };

    let effectiveCurrentWeek = 1;
    let effectiveCurrentDay = 1;
    let foundFirstIncomplete = false;

    for (const w of (userProgram.weeks || [])) {
      const workoutDays = (w.days || []).filter(d => !d.isRestDay);
      for (const d of workoutDays) {
        if (!isSessionDone(w.weekNumber, d.dayNumber)) {
          effectiveCurrentWeek = w.weekNumber;
          effectiveCurrentDay = d.dayNumber;
          foundFirstIncomplete = true;
          break;
        }
      }
      if (foundFirstIncomplete) break;
    }

    if (!foundFirstIncomplete && (userProgram.weeks || []).length > 0) {
      effectiveCurrentWeek = userProgram.durationWeeks || userProgram.weeks.length;
      effectiveCurrentDay = 999;
    }

    if (requestedWeek > effectiveCurrentWeek || (requestedWeek === effectiveCurrentWeek && requestedDay > effectiveCurrentDay)) {
      return res.status(400).json({
        error: `Cannot skip ahead! You must complete Week ${effectiveCurrentWeek}, Day ${effectiveCurrentDay} before attempting future sessions.`
      });
    }

    // Resolve exercises from program schedule if not explicitly provided in request
    const targetWeek = (userProgram.weeks || []).find(w => w.weekNumber === requestedWeek);
    const targetDay = (targetWeek?.days || []).find(d => d.dayNumber === requestedDay);
    let finalExerciseLogs = Array.isArray(exerciseLogs) && exerciseLogs.length > 0 ? [...exerciseLogs] : [];

    if (finalExerciseLogs.length === 0 && targetDay?.exercises?.length > 0) {
      const totalSessionMinutes = Number(req.body.durationMinutes) || 45;
      const durationPerEx = Math.max(5, Math.round(totalSessionMinutes / targetDay.exercises.length));
      finalExerciseLogs = targetDay.exercises.map(ex => {
        const exId = ex.exerciseId?._id || ex.exerciseId || ex.name || 'EX-GEN';
        const exName = ex.exerciseId?.name || ex.name || 'Exercise';
        const duration = Number(ex.duration) || durationPerEx;
        return {
          exerciseId: String(exId),
          name: exName,
          completedSets: Number(ex.sets) || 3,
          reps: String(ex.reps || '10'),
          weightKg: 0,
          caloriesBurned: estimateExerciseCalories(exName || exId, duration, bodyweightKg),
          notes: ''
        };
      });
    } else {
      const totalSessionMinutes = Number(req.body.durationMinutes) || (finalExerciseLogs.length * 10) || 45;
      const defaultDuration = Math.max(5, Math.round(totalSessionMinutes / (finalExerciseLogs.length || 1)));
      finalExerciseLogs = finalExerciseLogs.map(log => ({
        ...log,
        caloriesBurned: Number(log.caloriesBurned) > 0
          ? Number(log.caloriesBurned)
          : calculateLogCalories(log, defaultDuration)
      }));
    }

    const sessionCaloriesBurned = finalExerciseLogs.reduce((sum, item) => sum + (Number(item.caloriesBurned) || 0), 0);

    // 3. Add session to completed sessions
    userProgram.progress.completedSessions.push({
      weekNumber: requestedWeek,
      dayNumber: requestedDay,
      completedAt: new Date(),
      caloriesBurned: sessionCaloriesBurned,
      exerciseLogs: finalExerciseLogs
    });

    // 4. Advance current day & week pointers to next uncompleted session
    const updatedCompletedSessions = userProgram.progress.completedSessions;
    let nextIncompleteWeek = 1;
    let nextIncompleteDay = 1;
    let allFinished = true;

    for (const w of (userProgram.weeks || [])) {
      const workoutDays = (w.days || []).filter(d => !d.isRestDay);
      for (const d of workoutDays) {
        const isDone = updatedCompletedSessions.some(
          s => Number(s.weekNumber) === Number(w.weekNumber) && Number(s.dayNumber) === Number(d.dayNumber)
        );
        if (!isDone) {
          nextIncompleteWeek = w.weekNumber;
          nextIncompleteDay = d.dayNumber;
          allFinished = false;
          break;
        }
      }
      if (!allFinished) break;
    }

    if (allFinished && (userProgram.weeks || []).length >= (userProgram.durationWeeks || 1)) {
      userProgram.isCompleted = true;
      userProgram.isActive = false;
      userProgram.progress.currentWeek = userProgram.weeks?.length || userProgram.durationWeeks || 1;
      userProgram.progress.currentDay = 1;

      // Also mark any connected weight loss enrollment as completed
      await WeightLossEnrollment.updateMany(
        { userId, userWorkoutProgramId: userProgram._id },
        { $set: { status: 'Completed', isActive: false } }
      ).catch(() => {});

      // Trigger review notification if not already reviewed and not disabled
      if (!userProgram.outcomeReport && !userProgram.reviewRemindersDisabled) {
        try {
          const existingNotif = await Notification.findOne({
            userId,
            type: 'program_review',
            relatedId: String(userProgram._id),
            isDismissed: { $ne: true }
          });
          if (!existingNotif) {
            await Notification.create({
              userId,
              type: 'program_review',
              title: '🎉 Program Completed: Share Your AI Review',
              message: `Congratulations on finishing "${userProgram.title}"! Tell your AI Coach how it went to generate your official performance report.`,
              link: `/ai-trainer?reviewProgramId=${userProgram._id}`,
              relatedId: String(userProgram._id),
              sender: 'GymSync AI Coach'
            });
          }
        } catch (notifErr) {
          console.warn('Could not create program_review notification:', notifErr.message);
        }
      }
    } else {
      userProgram.isCompleted = false;
      userProgram.progress.currentWeek = nextIncompleteWeek;
      userProgram.progress.currentDay = nextIncompleteDay;
    }

    await userProgram.save();

    // 5. Calendar-based streak calculation and calories-based points award
    let streakIncremented = false;
    const sessionCalories = Math.max(
      20,
      Number(req.body?.caloriesBurned) ||
        (Array.isArray(req.body?.completedExercises) ? req.body.completedExercises.length * 35 : 150)
    );
    const pointsAwarded = Math.max(1, Math.round(sessionCalories / 10));

    try {
      let prog = await WorkoutProgress.findOne({ userId: userName });
      if (!prog) {
        prog = new WorkoutProgress({ userId: userName, streak: 0, totalPoints: 0 });
      }

      const now = new Date();
      const lastCompletion = prog.lastWorkoutCompletionTime ? new Date(prog.lastWorkoutCompletionTime) : null;

      if (!lastCompletion) {
        prog.streak = 1;
        streakIncremented = true;
      } else {
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfLast = new Date(lastCompletion.getFullYear(), lastCompletion.getMonth(), lastCompletion.getDate()).getTime();
        const oneDayMs = 24 * 60 * 60 * 1000;
        const diffDays = Math.round((startOfToday - startOfLast) / oneDayMs);

        if (diffDays === 0) {
          // Completed an additional workout session on the same day: Keep streak intact
          streakIncremented = false;
        } else if (diffDays === 1) {
          // Consecutive calendar day: Increment streak
          prog.streak = (prog.streak || 0) + 1;
          streakIncremented = true;
        } else {
          // Missed 1 or more full calendar days: Reset streak to 1
          prog.streak = 1;
          streakIncremented = true;
        }
      }

      prog.totalPoints = (prog.totalPoints || 0) + pointsAwarded;
      prog.lastWorkoutCompletionTime = now;
      await prog.save();
    } catch (pe) {
      console.warn('Sync WorkoutProgress error:', pe.message);
    }

    res.status(200).json({
      ...userProgram.toObject(),
      message: 'Workout session completed & logged!',
      streakIncremented,
      progress: userProgram.progress
    });
  } catch (error) {
    console.error('logUserProgramProgress Error:', error);
    res.status(500).json({ error: 'Failed to log program progress', message: 'An internal error occurred while logging program progress.' });
  }
};

// POST /api/plans/premade/:id/apply-diet — Trainee applies instructor diet template to their active routine
export const applyDietToUser = async (req, res) => {
  try {
    const dietId = req.params.id;
    const userId = req.user?._id;
    const userName = req.user?.name;

    if (!userId || !userName) {
      return res.status(401).json({ error: 'User must be authenticated to apply a diet template' });
    }

    const diet = await PreMadePlan.findById(dietId);
    if (!diet || !['Diet', 'diet'].includes(diet.type)) {
      return res.status(404).json({ error: 'Diet template not found' });
    }

    if (diet.status !== 'published') {
      return res.status(400).json({ error: 'Cannot apply an unpublished diet template' });
    }

    // Deactivate previous active diet templates for this user
    await UserDietPlan.updateMany(
      { userId, isActive: true },
      { isActive: false }
    );

    // Create user-specific instance (preserves snapshot of meals at current version)
    const userDiet = await UserDietPlan.create({
      userId,
      userName,
      sourceDietId: diet._id,
      dietVersion: diet.version || 1,
      title: diet.title,
      goal: diet.goal || diet.category,
      dietaryType: diet.dietaryType || 'Balanced',
      calories: diet.calories || 2000,
      protein: diet.protein || 150,
      carbs: diet.carbs || 200,
      fat: diet.fat || 65,
      allergies: diet.allergies || [],
      instructorName: diet.createdBy || 'Fitness Instructor',
      meals: diet.meals || [],
      startDate: new Date(),
      isActive: true,
      adherenceLogs: []
    });

    res.status(201).json({
      message: `Successfully adopted "${diet.title}" into your nutrition routine!`,
      userDiet
    });
  } catch (error) {
    console.error('applyDietToUser Error:', error);
    res.status(500).json({ error: 'Failed to apply diet template', message: 'An internal error occurred while applying the diet template.' });
  }
};

// GET /api/plans/user-diets/active — Retrieve user's active applied diet template
export const getUserActiveDiet = async (req, res) => {
  try {
    const userId = req.user?._id;
    const userName = req.user?.name;

    if (!userId && !userName) {
      return res.status(401).json({ error: 'User must be authenticated' });
    }

    // 1. Check if user currently has an ACTIVE, INCOMPLETE workout program
    const activeProgram = await UserWorkoutProgram.findOne({
      $or: [{ userId }, { userName }],
      isActive: true,
      isCompleted: false
    }).sort({ createdAt: -1 });

    // "training finishing diet finish" & "jab program chalo hei nhi kya toh remove kero"
    // If NO active workout program is currently in progress, any diet is inactive / null!
    if (!activeProgram) {
      await UserDietPlan.updateMany(
        { $or: [{ userId }, { userName }], isActive: true },
        { $set: { isActive: false } }
      ).catch(() => {});
      return res.status(200).json(null);
    }

    // 2. Check if user has an active diet plan
    let activeDiet = await UserDietPlan.findOne({
      $or: [{ userId }, { userName }],
      isActive: true
    }).sort({ createdAt: -1 });

    if (activeDiet) {
      return res.status(200).json(activeDiet);
    }

    // 3. If no active diet plan yet, check if the Fitness Trainer explicitly provided one for this program:
    let templateDiet = null;
    if (activeProgram.sourceProgramId) {
      const sourceProg = await PreMadePlan.findById(activeProgram.sourceProgramId);
      if (sourceProg?.connectedDietPlanId) {
        templateDiet = await PreMadePlan.findById(sourceProg.connectedDietPlanId);
      }
    }

    // "ager fitness trainer nay nhi lgai toh smajhao nhi hai koi diet"
    // If the trainer did NOT link/set a diet plan, do NOT auto-assign random diets! Return null.
    if (!templateDiet) {
      return res.status(200).json(null);
    }

    // If the trainer DID set a diet plan, activate it:
    activeDiet = await UserDietPlan.create({
      userId,
      userName,
      sourceDietId: templateDiet._id,
      dietVersion: templateDiet.version || 1,
      title: `${activeProgram.title} - Nutrition Plan`,
      goal: activeProgram.goal || templateDiet.goal,
      dietaryType: templateDiet.dietaryType || 'Balanced',
      calories: templateDiet.calories || 2000,
      protein: templateDiet.protein || 140,
      carbs: templateDiet.carbs || 210,
      fat: templateDiet.fat || 60,
      vitamins: templateDiet.vitamins || 'Multivitamin (Vitamin C, D3, B-Complex & Zinc)',
      allergies: templateDiet.allergies || [],
      instructorName: activeProgram.instructorName || templateDiet.createdBy || 'Fitness Instructor',
      meals: templateDiet.meals || [],
      startDate: activeProgram.startDate || new Date(),
      isActive: true
    });

    res.status(200).json(activeDiet);
  } catch (error) {
    console.error('getUserActiveDiet Error:', error);
    res.status(500).json({ error: 'Failed to fetch active diet', message: 'An internal error occurred while fetching the active diet.' });
  }
};

// POST /api/plans/user-diets/:id/meal-log — Log meal consumption adherence against adopted template
export const logUserDietMeal = async (req, res) => {
  try {
    const { id } = req.params;
    const { mealName, mealType, caloriesConsumed, adherenceNote } = req.body;
    const userId = req.user?._id;
    const userName = req.user?.name;

    const userDiet = await UserDietPlan.findById(id);
    if (!userDiet) {
      return res.status(404).json({ error: 'User diet plan not found' });
    }

    if (userDiet.userId.toString() !== userId.toString() && userDiet.userName !== userName) {
      return res.status(403).json({ error: 'Not authorized to log meals on this diet plan' });
    }

    userDiet.adherenceLogs.push({
      date: new Date(),
      loggedMealName: mealName || 'Scheduled Meal',
      loggedMealType: mealType || 'Meal',
      caloriesConsumed: Number(caloriesConsumed) || 0,
      adherenceNote: adherenceNote || ''
    });

    await userDiet.save();

    res.status(200).json({
      message: 'Meal adherence logged successfully!',
      adherenceLogs: userDiet.adherenceLogs
    });
  } catch (error) {
    console.error('logUserDietMeal Error:', error);
    res.status(500).json({ error: 'Failed to log diet meal adherence', message: 'An internal error occurred while logging meal adherence.' });
  }
};

// DELETE /api/plans/user-programs/:id — Unenroll/Delete user's applied program
export const deleteUserProgram = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?._id;
    const userName = req.user?.name;

    if (!userId && !userName) {
      return res.status(401).json({ error: 'User must be authenticated' });
    }

    const userProgram = await UserWorkoutProgram.findById(id);
    if (!userProgram) {
      return res.status(404).json({ error: 'User program not found' });
    }

    if (
      userProgram.userId &&
      userId &&
      userProgram.userId.toString() !== userId.toString() &&
      userProgram.userName !== userName
    ) {
      return res.status(403).json({ error: 'Not authorized to delete this program' });
    }

    await UserWorkoutProgram.findByIdAndDelete(id);
    await WeightLossEnrollment.updateMany(
      { $or: [{ userId }, { userName }], userWorkoutProgramId: id },
      { $set: { isActive: false, status: 'Cancelled' } }
    ).catch(() => {});
    // Deactivate user diet plan when program is unenrolled ("training finishing diet finish")
    await UserDietPlan.updateMany(
      { $or: [{ userId }, { userName }], isActive: true },
      { $set: { isActive: false } }
    ).catch(() => {});
    res.status(200).json({ message: 'Program successfully un-enrolled and removed' });
  } catch (error) {
    console.error('deleteUserProgram Error:', error);
    res.status(500).json({ error: 'Failed to delete user program', message: 'An internal error occurred.' });
  }
};

// POST /api/plans/user-programs/:id/review — AI Outcome Evaluation & Debrief
export const reviewUserProgramOutcome = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?._id;
    const userName = req.user?.name;

    if (!userId && !userName) {
      return res.status(401).json({ error: 'User must be authenticated' });
    }

    const userProgram = await UserWorkoutProgram.findById(id);
    if (!userProgram) {
      return res.status(404).json({ error: 'User program not found' });
    }

    if (
      userProgram.userId &&
      userId &&
      userProgram.userId.toString() !== userId.toString() &&
      userProgram.userName !== userName
    ) {
      return res.status(403).json({ error: 'Not authorized to review this program' });
    }

    const outcomeReport = await evaluateProgramOutcome({
      userProgram,
      userFeedback: req.body || {}
    });

    userProgram.outcomeReport = outcomeReport;
    userProgram.isCompleted = true;
    userProgram.isActive = false;
    await userProgram.save();

    // Deactivate user diet plan when program finishes ("training finishing diet finish")
    await UserDietPlan.updateMany(
      { $or: [{ userId }, { userName }], isActive: true },
      { $set: { isActive: false } }
    ).catch(() => {});

    // Record measurement changes & history if provided
    const measurements = req.body?.measurements || (req.body?.weight ? req.body : null);
    if (measurements && (measurements.weight || measurements.height || measurements.waist)) {
      try {
        const user = await User.findById(userId);
        if (user) {
          const prevW = user.bioData?.weight ?? null;
          const prevH = user.bioData?.height ?? null;
          const newW = measurements.weight !== undefined && measurements.weight !== '' && measurements.weight !== null ? Number(measurements.weight) : prevW;
          const newH = measurements.height !== undefined && measurements.height !== '' && measurements.height !== null ? Number(measurements.height) : prevH;
          const delta = (prevW != null && newW != null) ? Number((newW - prevW).toFixed(1)) : 0;
          
          if (!user.bioData) user.bioData = {};
          if (newW != null) user.bioData.weight = newW;
          if (newH != null) user.bioData.height = newH;

          if (!user.measurementHistory) user.measurementHistory = [];
          user.measurementHistory.unshift({
            date: new Date(),
            weight: newW,
            height: newH,
            waist: measurements.waist ? Number(measurements.waist) : null,
            chest: measurements.chest ? Number(measurements.chest) : null,
            hips: measurements.hips ? Number(measurements.hips) : null,
            arms: measurements.arms ? Number(measurements.arms) : null,
            previousWeight: prevW,
            changeDeltaKg: delta,
            source: 'program_completion_review',
            programTitle: userProgram.title || '',
            notes: measurements.notes || req.body?.userFeedback?.notes || 'Program completed review update'
          });
          await user.save();
        }
      } catch (measErr) {
        console.warn('Could not record measurements on program review:', measErr);
      }
    }

    res.status(200).json({
      message: 'Program outcome reviewed & evaluated successfully',
      outcomeReport,
      userProgram
    });
  } catch (error) {
    console.error('reviewUserProgramOutcome Error:', error);
    res.status(500).json({ error: 'Failed to evaluate program outcome' });
  }
};

// GET /api/plans/user-programs/:id/review — Retrieve existing outcome report
export const getUserProgramReview = async (req, res) => {
  try {
    const { id } = req.params;
    const userProgram = await UserWorkoutProgram.findById(id).select('title goal durationWeeks outcomeReport isCompleted');
    if (!userProgram) {
      return res.status(404).json({ error: 'User program not found' });
    }
    res.status(200).json(userProgram.outcomeReport || null);
  } catch (error) {
    console.error('getUserProgramReview Error:', error);
    res.status(500).json({ error: 'Failed to fetch review report' });
  }
};

// GET /api/plans/user-programs — Retrieve all programs for user (active + completed history)
export const getUserPrograms = async (req, res) => {
  try {
    const userId = req.user?._id;
    const userName = req.user?.name;

    if (!userId && !userName) {
      return res.status(401).json({ error: 'User must be authenticated' });
    }

    const programs = await UserWorkoutProgram.find({
      $or: [{ userId }, { userName }]
    }).sort({ createdAt: -1 });

    // Enforce Rule R3: Only 1 active program at a time, plus completed history
    const seenActive = new Set();
    const cleanedPrograms = [];

    for (const prog of (programs || [])) {
      const totalWorkoutDays = (prog.weeks || []).reduce(
        (acc, w) => acc + (w.days || []).filter(d => !d.isRestDay).length,
        0
      );
      const completedSessionsCount = (prog.progress?.completedSessions || []).length;
      const isFullyCompleted = Boolean(
        prog.isCompleted ||
        (totalWorkoutDays > 0 && completedSessionsCount >= totalWorkoutDays)
      );

      if (isFullyCompleted) {
        // Fully completed programs belong in workout history
        cleanedPrograms.push(prog);
      } else if (prog.isActive) {
        // Enforce exactly ONE active program
        if (seenActive.size === 0) {
          seenActive.add(prog._id.toString());
          cleanedPrograms.push(prog);
        } else {
          // Extra active program found! Deactivate it in DB
          await UserWorkoutProgram.findByIdAndUpdate(prog._id, { isActive: false }).catch(() => {});
        }
      }
      // Stale / abandoned programs that are neither completed nor active are excluded
    }

    res.status(200).json(cleanedPrograms);
  } catch (error) {
    console.error('getUserPrograms Error:', error);
    res.status(500).json({ error: 'Failed to fetch user programs' });
  }
};

// PATCH /api/plans/premade/:id/status — Hold/Pause, Hide, Publish, or Draft a program
export const updatePreMadePlanStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['draft', 'pending_review', 'published', 'paused', 'hidden', 'archived'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
    }

    const plan = await PreMadePlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const isOwner = plan.createdById && req.user?._id && plan.createdById.toString() === req.user._id.toString();
    const isAuthor = plan.createdBy === req.user?.name;
    const isAdmin = ['Admin', 'SuperAdmin'].includes(req.user?.role);
    const isTrainer = req.user?.role === 'FitnessInstructor' && (!plan.authorRole || plan.authorRole === 'FitnessInstructor');

    if (!isOwner && !isAuthor && !isAdmin && !isTrainer) {
      return res.status(403).json({ error: 'Not authorized to change status of this plan' });
    }

    plan.status = status;
    plan.isShared = status === 'published';
    await plan.save();
    apiCache.invalidatePattern('plans:*');

    res.status(200).json({ message: `Program status updated to ${status}`, plan });
  } catch (error) {
    console.error('updatePreMadePlanStatus Error:', error);
    res.status(500).json({ error: 'Failed to update program status' });
  }
};

// POST /api/plans/premade/:id/view — Increment viewCount when a user views/watches a program
export const trackPreMadePlanView = async (req, res) => {
  try {
    const updated = await PreMadePlan.findByIdAndUpdate(
      req.params.id,
      { $inc: { viewCount: 1 } },
      { new: true, select: '_id viewCount' }
    );
    if (!updated) return res.status(404).json({ error: 'Plan not found' });
    res.status(200).json({ viewCount: updated.viewCount });
  } catch (error) {
    console.error('trackPreMadePlanView Error:', error);
    res.status(500).json({ error: 'Failed to track view' });
  }
};

// POST /api/plans/premade/:id/report — User reports an issue with a program
export const reportPreMadePlan = async (req, res) => {
  try {
    const { reason, details } = req.body;
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ error: 'Report reason is required' });
    }

    const plan = await PreMadePlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    plan.reports.push({
      reporterId: req.user?._id || null,
      reporterName: req.user?.name || 'Trainee',
      reason: String(reason).trim(),
      details: String(details || '').trim(),
      status: 'open',
      createdAt: new Date()
    });

    await plan.save();
    apiCache.invalidatePattern('plans:*');

    // Notify trainer if available
    if (plan.createdById) {
      await Notification.create({
        userId: String(plan.createdById),
        recipientId: plan.createdById,
        senderId: req.user?._id || null,
        type: 'system',
        title: `Program Report: ${plan.title}`,
        message: `${req.user?.name || 'A user'} reported an issue: "${String(reason).trim()}"`,
        link: '/instructor-tasks'
      }).catch(() => {});
    }

    res.status(201).json({ message: 'Report submitted successfully', reportCount: plan.reports.length });
  } catch (error) {
    console.error('reportPreMadePlan Error:', error);
    res.status(500).json({ error: 'Failed to submit report' });
  }
};

// PATCH /api/plans/premade/:id/reports/:reportId/resolve — Trainer or Admin resolves a report
export const resolvePreMadePlanReport = async (req, res) => {
  try {
    const { resolutionNote } = req.body || {};
    const plan = await PreMadePlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const report = plan.reports.id(req.params.reportId);
    if (!report) return res.status(404).json({ error: 'Report not found' });

    report.status = 'resolved';
    report.resolvedAt = new Date();
    report.resolutionNote = String(resolutionNote || 'Reviewed and resolved by Fitness Trainer').trim();

    await plan.save();
    apiCache.invalidatePattern('plans:*');
    res.status(200).json({ message: 'Report marked as resolved', report });
  } catch (error) {
    console.error('resolvePreMadePlanReport Error:', error);
    res.status(500).json({ error: 'Failed to resolve report' });
  }
};

// POST /api/plans/premade/:id/completion-feedback — User submits answers to trainer's completionQuestions
export const submitProgramCompletionFeedback = async (req, res) => {
  try {
    const { answers } = req.body;
    const plan = await PreMadePlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const cleanedAnswers = Array.isArray(answers)
      ? answers.map(a => ({
          questionId: String(a.questionId || ''),
          questionText: String(a.questionText || ''),
          questionType: String(a.questionType || 'yes_no'),
          answer: String(a.answer ?? '').trim()
        }))
      : [];

    plan.completionResponses.push({
      userId: req.user?._id || null,
      userName: req.user?.name || 'Trainee',
      answers: cleanedAnswers,
      submittedAt: new Date()
    });

    await plan.save();
    res.status(201).json({ message: 'Completion report submitted successfully' });
  } catch (error) {
    console.error('submitProgramCompletionFeedback Error:', error);
    res.status(500).json({ error: 'Failed to submit completion feedback' });
  }
};

// GET /api/plans/trainer/analytics — Trainer dashboard analytics: views, enrollments, reports, completion responses
export const getTrainerAnalytics = async (req, res) => {
  try {
    const isGlobalAdmin = hasAnyRole(req.user?.role, ['Admin', 'SuperAdmin']);
    const filter = { type: { $in: ['Workout', 'workout', 'Exercise', 'exercise'] } };
    if (!isGlobalAdmin) {
      filter.$or = [
        { createdById: req.user._id },
        { createdBy: req.user.name }
      ];
    }

    const plans = await PreMadePlan.find(filter)
      .select('title status difficulty durationWeeks viewCount reports completionQuestions completionResponses createdBy createdById createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const planIds = plans.map(p => p._id);
    const enrollmentAgg = await UserWorkoutProgram.aggregate([
      { $match: { sourcePlanId: { $in: planIds } } },
      { $group: { _id: '$sourcePlanId', count: { $sum: 1 } } }
    ]).catch(() => []);

    const enrollmentMap = new Map(
      (enrollmentAgg || []).map(item => [String(item._id), item.count])
    );

    const enrichedPlans = plans.map(p => {
      const openReports = (p.reports || []).filter(r => r.status !== 'resolved');
      return {
        ...p,
        enrolledCount: enrollmentMap.get(String(p._id)) || 0,
        openReportsCount: openReports.length,
        totalReportsCount: (p.reports || []).length,
        responsesCount: (p.completionResponses || []).length
      };
    });

    const totalViews = enrichedPlans.reduce((sum, p) => sum + (p.viewCount || 0), 0);
    const totalEnrolled = enrichedPlans.reduce((sum, p) => sum + (p.enrolledCount || 0), 0);
    const openReports = enrichedPlans.flatMap(p =>
      (p.reports || [])
        .filter(r => r.status !== 'resolved')
        .map(r => ({ ...r, programId: p._id, programTitle: p.title }))
    );

    res.status(200).json({
      totalPrograms: enrichedPlans.length,
      totalViews,
      totalEnrolled,
      openReportsCount: openReports.length,
      openReports,
      programs: enrichedPlans
    });
  } catch (error) {
    console.error('getTrainerAnalytics Error:', error);
    res.status(500).json({ error: 'Failed to load trainer analytics' });
  }
};

// GET /api/plans/trainer/users?q= — Search users by name or email for Trainer Chat (never dumps full user table)
export const getTrainerUsers = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.status(200).json([]);
    }
    const regex = safeRegex(q);
    if (!regex) return res.status(200).json([]);

    const callerRole = req.user?.role;
    const isGlobalStaff = hasAnyRole(callerRole, ['Admin', 'SuperAdmin', 'FitnessInstructor']);
    const userFilter = {
      isSuspended: { $ne: true },
      $or: [
        { name: regex },
        { email: regex }
      ]
    };

    if (!isGlobalStaff) {
      // GymOwner / GymTrainer: strictly scope user search to their own gym's members
      let gymNames = [];
      if (hasAnyRole(callerRole, ['GymOwner'])) {
        const ownerGyms = await Gym.find({
          $or: [{ owner: req.user._id }, { ownerName: req.user.name }]
        }).select('name').lean();
        gymNames = ownerGyms.map(g => g.name).filter(Boolean);
      } else if (req.user?.assignedGymName) {
        gymNames = [req.user.assignedGymName];
      }
      if (gymNames.length === 0) {
        return res.status(200).json([]);
      }
      userFilter.subscribedGymName = { $in: gymNames };
    }

    const users = await User.find(userFilter)
      .select(isGlobalStaff ? '_id name email role' : '_id name role subscribedGymName')
      .sort({ name: 1 })
      .limit(15)
      .lean();
    res.status(200).json(users);
  } catch (error) {
    console.error('getTrainerUsers Error:', error);
    res.status(500).json({ error: 'Failed to search users' });
  }
};



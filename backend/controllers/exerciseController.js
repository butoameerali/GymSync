import Exercise from '../models/Exercise.js';
import { fetchAllExercises, insertExercise } from '../services/supabaseService.js';
import { uploadToSupabaseStorage } from '../config/supabase.js';
import exerciseRegistry from '../services/workout/exerciseRegistry.js';
import { paginateQuery } from '../utils/pagination.js';
import { apiCache } from '../utils/cache.js';
import { safeRegex, safeExactRegex } from '../utils/validation.js';
import { getOllamaChatUrl } from '../services/ai/ollamaCoachService.js';

// Helper for smart exercise search: normalizes spaces/hyphens and respects word boundaries for short terms
const buildExerciseSearchRegex = (term) => {
  if (!term || !term.trim()) return null;
  const clean = term.trim();
  let pattern = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Match both spaces and hyphens interchangeably (e.g. "push up" <-> "push-up" <-> "pushup")
  pattern = pattern.replace(/[- ]+/g, '[- ]?');
  
  // For short tokens (e.g. "run", "walk", "jog", "dip"), require word boundary or start of word
  // so that "run" does not erroneously match "Band Bicycle Crunch"
  if (/^(run|runs|running|jog|jogging|walk|walks|walking|dip|dips|row|rows|fly|flys)$/i.test(clean)) {
    pattern = `(?:\\b|^)${pattern}`;
  }
  return new RegExp(pattern, 'i');
};

// All 21-point specification fields for comprehensive card and detail views
const FULL_EXERCISE_PROJECTION = '_id exerciseId name aliases category movementPattern movementPatterns forceType equipmentRequired difficulty primaryMuscle targetMuscles secondaryMuscles jointsInvolved setup executionSteps breathing breathingPattern coachingCues formCues commonMistakes safetyNotes precautions regressions easierVariation progressions harderVariation alternatives alternativeExercise mediaUrl gifUrl videoUrl status isAiTrackable aiDetection calorieEstimation targetGender isHomeWorkout primaryBenefits description customFields';

// GET /api/exercises - Public / User fetch with search, filters and optional cursor pagination
export const getAllExercises = async (req, res) => {
  try {
    const { search, category, equipment, difficulty, gender, isHomeWorkout, aiTrackable, ids, status, includeArchived, cursor, page, limit = 24, paginate } = req.query;

    const isPaginated = paginate === 'true' || Boolean(cursor) || Boolean(page);

    if (isPaginated) {
      const mongoQuery = {};
      const andConditions = [];

      if (search && search.trim()) {
        const cleanSearch = search.trim();
        const sRegex = buildExerciseSearchRegex(cleanSearch);
        const words = cleanSearch.split(/\s+/).filter(w => w.length > 2);
        const tokenRegexes = words.map(w => buildExerciseSearchRegex(w.replace(/(es|s)$/i, ''))).filter(Boolean);

        const searchOr = [
          { name: sRegex },
          { aliases: sRegex },
          { targetMuscles: sRegex },
          { primaryMuscle: sRegex },
          { category: sRegex },
          { movementPatterns: sRegex },
          { description: sRegex }
        ];

        if (tokenRegexes.length > 1) {
          searchOr.push({ $and: tokenRegexes.map(r => ({ name: r })) });
        }

        andConditions.push({ $or: searchOr });
      }

      if (category && category !== 'All' && category !== 'Favorites') {
        const cRegexExact = safeExactRegex(category);
        const cRegex = safeRegex(category);
        if (cRegexExact && cRegex) {
          andConditions.push({
            $or: [
              { category: cRegexExact },
              { targetMuscles: cRegex },
              { primaryMuscle: cRegex }
            ]
          });
        }
      }

      if (equipment && equipment !== 'All') {
        if (equipment === 'No Equipment' || equipment === 'Bodyweight') {
          mongoQuery.equipmentRequired = { $regex: 'bodyweight|none', $options: 'i' };
        } else if (equipment === 'With Equipment') {
          mongoQuery.equipmentRequired = { $not: /bodyweight|none/i, $nin: [null, ''] };
        } else {
          const eqRegex = safeRegex(equipment);
          if (eqRegex) mongoQuery.equipmentRequired = eqRegex;
        }
      }

      if (gender && gender !== 'All') {
        mongoQuery.targetGender = gender;
      }

      if (difficulty && difficulty !== 'All') {
        const dRegex = safeExactRegex(difficulty);
        if (dRegex) mongoQuery.difficulty = dRegex;
      }

      if (isHomeWorkout === 'true') {
        mongoQuery.isHomeWorkout = true;
      }

      if (aiTrackable === 'true') {
        mongoQuery.isAiTrackable = true;
      }

      if (ids && ids.trim()) {
        const idList = ids.split(',').map(s => s.trim()).filter(Boolean);
        const validObjIds = idList.filter(id => /^[a-f\d]{24}$/i.test(id));
        const idOr = [{ exerciseId: { $in: idList } }];
        if (validObjIds.length > 0) idOr.push({ _id: { $in: validObjIds } });
        andConditions.push({ $or: idOr });
      }

      if (andConditions.length > 0) {
        mongoQuery.$and = andConditions;
      }

      if (status) {
        mongoQuery.status = status;
      } else if (includeArchived !== 'true' && includeArchived !== true) {
        mongoQuery.status = { $ne: 'archived' };
      }

      const paginatedResult = await paginateQuery(Exercise, mongoQuery, {
        cursor,
        page,
        limit: Number(limit) || 24,
        cursorField: '_id',
        direction: -1,
        select: FULL_EXERCISE_PROJECTION
      });

      return res.status(200).json(paginatedResult);
    }

    // Non-paginated query (Admin or bulk fetch): Use MongoDB authoritative collection
    const mongoQuery = {};
    const andConditions = [];

    if (search && search.trim()) {
      const sRegex = buildExerciseSearchRegex(search.trim());
      andConditions.push({
        $or: [
          { name: sRegex },
          { aliases: sRegex },
          { targetMuscles: sRegex },
          { primaryMuscle: sRegex },
          { category: sRegex },
          { description: sRegex }
        ]
      });
    }

    if (category && category !== 'All' && category !== 'Favorites') {
      const cRegexExact = safeExactRegex(category);
      if (cRegexExact) mongoQuery.category = cRegexExact;
    }

    if (equipment && equipment !== 'All') {
      if (equipment === 'No Equipment' || equipment === 'Bodyweight') {
        mongoQuery.equipmentRequired = { $regex: 'bodyweight|none', $options: 'i' };
      } else if (equipment === 'With Equipment') {
        mongoQuery.equipmentRequired = { $not: /bodyweight|none/i, $nin: [null, ''] };
      } else {
        const eqRegex = safeRegex(equipment);
        if (eqRegex) mongoQuery.equipmentRequired = eqRegex;
      }
    }

    if (status) {
      mongoQuery.status = status;
    } else if (includeArchived !== 'true' && includeArchived !== true) {
      mongoQuery.status = { $ne: 'archived' };
    }

    if (andConditions.length > 0) {
      mongoQuery.$and = andConditions;
    }

    const queryLimit = Number(limit) > 0 ? Number(limit) : 3000;
    const exercises = await Exercise.find(mongoQuery)
      .select(FULL_EXERCISE_PROJECTION)
      .sort({ name: 1 })
      .limit(queryLimit)
      .lean();

    res.status(200).json(exercises);
  } catch (error) {
    if (error.name === 'InvalidCursorError' || error.statusCode === 400) {
      return res.status(400).json({ error: 'Invalid cursor', message: 'The provided pagination cursor is invalid or malformed.' });
    }
    console.error('getAllExercises Error:', error);
    res.status(500).json({ error: 'Failed to fetch exercises', message: 'An internal error occurred while fetching exercises.' });
  }
};

// GET /api/exercises/facets - Dynamic filter options & counts from live DB
export const getExerciseFacets = async (req, res) => {
  try {
    const cacheKey = 'exercises:facets:active';
    const cached = await apiCache?.get?.(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    const matchStage = { $match: { status: { $ne: 'archived' } } };
    const [result] = await Exercise.aggregate([
      matchStage,
      {
        $facet: {
          total: [{ $count: 'count' }],
          categories: [
            { $match: { category: { $nin: [null, ''] } } },
            { $group: { _id: '$category', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } }
          ],
          equipment: [
            { $match: { equipmentRequired: { $nin: [null, ''] } } },
            { $group: { _id: '$equipmentRequired', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } }
          ],
          difficulties: [
            { $match: { difficulty: { $nin: [null, ''] } } },
            { $group: { _id: '$difficulty', count: { $sum: 1 } } }
          ],
          homeCount: [
            {
              $match: {
                $or: [
                  { isHomeWorkout: true },
                  { equipmentRequired: { $regex: 'bodyweight|none', $options: 'i' } }
                ]
              }
            },
            { $count: 'count' }
          ],
          withEquipmentCount: [
            {
              $match: {
                equipmentRequired: { $not: /bodyweight|none/i, $nin: [null, ''] }
              }
            },
            { $count: 'count' }
          ],
          aiTrackableCount: [
            { $match: { isAiTrackable: true } },
            { $count: 'count' }
          ]
        }
      }
    ]);

    const diffOrder = { Beginner: 1, Intermediate: 2, Advanced: 3 };
    const payload = {
      total: result?.total?.[0]?.count || 0,
      homeCount: result?.homeCount?.[0]?.count || 0,
      withEquipmentCount: result?.withEquipmentCount?.[0]?.count || 0,
      aiTrackableCount: result?.aiTrackableCount?.[0]?.count || 0,
      categories: (result?.categories || []).map(c => ({ value: c._id, count: c.count })),
      equipment: (result?.equipment || []).map(e => ({ value: e._id, count: e.count })),
      difficulties: (result?.difficulties || [])
        .map(d => ({ value: d._id, count: d.count }))
        .sort((a, b) => (diffOrder[a.value] || 99) - (diffOrder[b.value] || 99))
    };

    if (apiCache?.set) {
      await apiCache.set(cacheKey, payload, 30);
    }

    return res.status(200).json(payload);
  } catch (error) {
    console.error('getExerciseFacets Error:', error);
    return res.status(500).json({ error: 'Failed to load exercise filters' });
  }
};

// GET /api/exercises/export?format=csv|json - Download the entire exercise library with all 21 fields
export const exportExercises = async (req, res) => {
  try {
    const { format = 'csv' } = req.query;
    const exercises = await Exercise.find({ status: { $ne: 'archived' } })
      .sort({ name: 1 })
      .lean();

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="gymsync_exercises_library.json"');
      return res.status(200).send(JSON.stringify(exercises, null, 2));
    }

    // 21-Field Definitive CSV Specification
    const headers = [
      'Exercise ID',
      'Exercise Name',
      'Alternative Names',
      'Category',
      'Movement Pattern',
      'Force Type',
      'Equipment',
      'Difficulty Level',
      'Primary Muscle',
      'Secondary Muscles',
      'Joints Involved',
      'Setup',
      'Execution Steps',
      'Breathing Pattern',
      'Form Cues',
      'Common Mistakes',
      'Safety / Injury Notes',
      'Easier Variation',
      'Harder Variation',
      'Alternative Exercise',
      'Video URL'
    ];

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      let str = Array.isArray(val) ? val.join(' | ') : String(val);
      str = str.replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = exercises.map(ex => [
      escapeCsv(ex.exerciseId),
      escapeCsv(ex.name),
      escapeCsv(ex.aliases || []),
      escapeCsv(ex.category || ''),
      escapeCsv(ex.movementPattern || (ex.movementPatterns && ex.movementPatterns[0]) || ''),
      escapeCsv(ex.forceType || 'Dynamic'),
      escapeCsv(ex.equipmentRequired || 'Bodyweight'),
      escapeCsv(ex.difficulty || 'Beginner'),
      escapeCsv(ex.primaryMuscle || (ex.targetMuscles && ex.targetMuscles[0]) || ''),
      escapeCsv(ex.secondaryMuscles || []),
      escapeCsv(ex.jointsInvolved || []),
      escapeCsv(ex.setup || ''),
      escapeCsv(ex.executionSteps || (ex.instructions ? [ex.instructions] : [])),
      escapeCsv(ex.breathingPattern || ex.breathing || ''),
      escapeCsv(ex.formCues || ex.coachingCues || []),
      escapeCsv(ex.commonMistakes || []),
      escapeCsv(ex.safetyNotes || ex.precautions || []),
      escapeCsv(ex.easierVariation || ex.regressions || []),
      escapeCsv(ex.harderVariation || ex.progressions || []),
      escapeCsv(ex.alternativeExercise || ex.alternatives || []),
      escapeCsv(ex.videoUrl || ex.mediaUrl || ex.gifUrl || '')
    ]);

    const csvContent = [headers.map(h => `"${h}"`).join(','), ...rows.map(r => r.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="gymsync_exercises_library.csv"');
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error('exportExercises Error:', error);
    res.status(500).json({ error: 'Failed to export exercises', message: 'An internal error occurred while exporting exercises.' });
  }
};


// GET /api/exercises/:id
export const getExerciseById = async (req, res) => {
  try {
    const exercise = await Exercise.findById(req.params.id);
    if (!exercise) return res.status(404).json({ error: 'Exercise not found' });
    res.status(200).json(exercise);
  } catch (error) {
    console.error('getExerciseById Error:', error);
    res.status(500).json({ error: 'Failed to fetch exercise', message: 'An internal error occurred while fetching the exercise.' });
  }
};

// Safe certified detector allowlist matching central detector registry
const SAFE_DETECTORS = {
  'pushup_v1': '1.0',
  'running_v1': '1.0'
};

const parseArrayField = (val) => {
  if (Array.isArray(val)) return val.map(v => typeof v === 'string' ? v.trim() : v).filter(Boolean);
  if (typeof val === 'string') return val.split(',').map(s => s.trim()).filter(Boolean);
  return [];
};

// POST /api/exercises (FitnessInstructor, Admin, SuperAdmin)
export const createExercise = async (req, res) => {
  try {
    const {
      exerciseId,
      name,
      category,
      targetMuscles,
      secondaryMuscles,
      equipmentRequired,
      difficulty,
      defaultSets,
      defaultReps,
      defaultDuration,
      instructions,
      fitnessPaths,
      medicalAvoidIf,
      jointPainAvoidIf,
      mediaUrl,
      thumbnailUrl,
      videoUrl,
      gifUrl,
      description,
      status,
      aiDetection,
      aliases,
      tags,
      movementPatterns,
      trainingGoals,
      trainingQualities,
      sportTags,
      experienceLevels,
      primaryPurpose,
      secondaryPurpose,
      recommendedFor,
      notRecommendedFor,
      contraindications,
      precautions,
      commonMistakes,
      regressions,
      progressions,
      alternatives,
      coachingCues,
      breathing,
      setup,
      executionSteps,
      programming,
      calorieEstimation,
      aiGeneratedMetadata,
      instructorApproved,
      reviewStatus,
      customFields
    } = req.body;

    if (!name) return res.status(400).json({ error: 'Exercise name is required' });

    let parsedAiDetection = { enabled: false, detectorId: null, detectorVersion: null };
    if (aiDetection && aiDetection.enabled) {
      const detId = aiDetection.detectorId;
      if (!detId || !SAFE_DETECTORS[detId]) {
        return res.status(400).json({ error: `Invalid or unregistered detectorId '${detId}'` });
      }
      parsedAiDetection = {
        enabled: true,
        detectorId: detId,
        detectorVersion: aiDetection.detectorVersion || SAFE_DETECTORS[detId]
      };
    }

    const newId = exerciseId || `EX-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    const userIdentifier = req.user?.name || req.user?.email || 'FitnessInstructor';

    const exercisePayload = {
      exerciseId: newId,
      name: name.trim(),
      category: category || 'Chest',
      targetMuscles: parseArrayField(targetMuscles),
      secondaryMuscles: parseArrayField(secondaryMuscles),
      equipmentRequired: equipmentRequired || 'Bodyweight',
      difficulty: difficulty || 'Beginner',
      defaultSets: Number(defaultSets) || 3,
      defaultReps: Number(defaultReps) || 10,
      defaultDuration: Number(defaultDuration) || 0,
      instructions: instructions || description || '',
      description: description || instructions || '',
      fitnessPaths: parseArrayField(fitnessPaths),
      medicalAvoidIf: parseArrayField(medicalAvoidIf),
      jointPainAvoidIf: parseArrayField(jointPainAvoidIf),
      mediaUrl: mediaUrl || '',
      thumbnailUrl: thumbnailUrl || '',
      videoUrl: videoUrl || '',
      gifUrl: gifUrl || '',
      aliases: parseArrayField(aliases),
      tags: parseArrayField(tags),
      movementPatterns: parseArrayField(movementPatterns),
      trainingGoals: parseArrayField(trainingGoals),
      trainingQualities: parseArrayField(trainingQualities),
      sportTags: parseArrayField(sportTags),
      experienceLevels: parseArrayField(experienceLevels),
      primaryPurpose: primaryPurpose || '',
      secondaryPurpose: secondaryPurpose || '',
      recommendedFor: parseArrayField(recommendedFor),
      notRecommendedFor: parseArrayField(notRecommendedFor),
      contraindications: parseArrayField(contraindications),
      precautions: parseArrayField(precautions),
      commonMistakes: parseArrayField(commonMistakes),
      regressions: parseArrayField(regressions),
      progressions: parseArrayField(progressions),
      alternatives: parseArrayField(alternatives),
      coachingCues: parseArrayField(coachingCues),
      breathing: breathing || '',
      setup: setup || '',
      executionSteps: parseArrayField(executionSteps),
      programming: programming || undefined,
      calorieEstimation: calorieEstimation || undefined,
      aiGeneratedMetadata: Boolean(aiGeneratedMetadata),
      instructorApproved: instructorApproved !== undefined ? Boolean(instructorApproved) : true,
      reviewStatus: reviewStatus || 'approved',
      status: status === 'archived' ? 'archived' : 'active',
      aiDetection: parsedAiDetection,
      isAiTrackable: parsedAiDetection.enabled,
      createdBy: userIdentifier,
      createdById: req.user?._id || null,
      authorRole: req.user?.role || 'FitnessInstructor',
      customFields: Array.isArray(customFields)
        ? customFields
            .map(f => ({ label: String(f?.label || '').trim(), value: String(f?.value ?? '').trim() }))
            .filter(f => f.label.length > 0)
        : [],
      updatedBy: userIdentifier
    };

    const exercise = await insertExercise(exercisePayload);
    // Auto-sync into in-memory AI exercise registry
    exerciseRegistry.syncDatabaseExercises({ force: true }).catch(e => console.warn('AI registry sync warning:', e.message));
    apiCache.invalidatePattern('exercises:*');
    res.status(201).json(exercise);
  } catch (error) {
    console.error('createExercise Error:', error);
    res.status(500).json({ error: 'Failed to create exercise', message: 'An internal error occurred while creating the exercise.' });
  }
};

const canModifyExercise = (exercise, user) => {
  if (!exercise || !user) return false;
  if (['Admin', 'SuperAdmin', 'FitnessInstructor'].includes(user.role)) return true;
  const isOwnerId = exercise.createdById && String(exercise.createdById) === String(user._id);
  const isOwnerName = exercise.createdBy && user.name && exercise.createdBy === user.name;
  return Boolean(isOwnerId || isOwnerName);
};

// PUT /api/exercises/:id (FitnessInstructor, GymTrainer, GymOwner, Admin, SuperAdmin)
export const updateExercise = async (req, res) => {
  try {
    const existing = await Exercise.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Exercise not found' });
    if (!canModifyExercise(existing, req.user)) {
      return res.status(403).json({ error: 'Not authorized to modify this exercise' });
    }
    const {
      name,
      category,
      targetMuscles,
      secondaryMuscles,
      equipmentRequired,
      difficulty,
      defaultSets,
      defaultReps,
      defaultDuration,
      instructions,
      fitnessPaths,
      medicalAvoidIf,
      jointPainAvoidIf,
      mediaUrl,
      thumbnailUrl,
      videoUrl,
      gifUrl,
      description,
      status,
      aiDetection,
      aliases,
      tags,
      movementPatterns,
      trainingGoals,
      trainingQualities,
      sportTags,
      experienceLevels,
      primaryPurpose,
      secondaryPurpose,
      recommendedFor,
      notRecommendedFor,
      contraindications,
      precautions,
      commonMistakes,
      regressions,
      progressions,
      alternatives,
      coachingCues,
      breathing,
      setup,
      executionSteps,
      programming,
      calorieEstimation,
      aiGeneratedMetadata,
      instructorApproved,
      reviewStatus,
      customFields
    } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name.trim();
    if (category !== undefined) updateData.category = category;
    if (equipmentRequired !== undefined) updateData.equipmentRequired = equipmentRequired;
    if (difficulty !== undefined) updateData.difficulty = difficulty;
    if (defaultSets !== undefined) updateData.defaultSets = Number(defaultSets) || 3;
    if (defaultReps !== undefined) updateData.defaultReps = Number(defaultReps) || 10;
    if (defaultDuration !== undefined) updateData.defaultDuration = Number(defaultDuration) || 0;
    if (instructions !== undefined) updateData.instructions = instructions;
    if (description !== undefined) updateData.description = description;
    if (mediaUrl !== undefined) updateData.mediaUrl = mediaUrl;
    if (thumbnailUrl !== undefined) updateData.thumbnailUrl = thumbnailUrl;
    if (videoUrl !== undefined) updateData.videoUrl = videoUrl;
    if (gifUrl !== undefined) updateData.gifUrl = gifUrl;
    if (status !== undefined) updateData.status = status;

    if (targetMuscles !== undefined) updateData.targetMuscles = parseArrayField(targetMuscles);
    if (secondaryMuscles !== undefined) updateData.secondaryMuscles = parseArrayField(secondaryMuscles);
    if (fitnessPaths !== undefined) updateData.fitnessPaths = parseArrayField(fitnessPaths);
    if (medicalAvoidIf !== undefined) updateData.medicalAvoidIf = parseArrayField(medicalAvoidIf);
    if (jointPainAvoidIf !== undefined) updateData.jointPainAvoidIf = parseArrayField(jointPainAvoidIf);

    if (aliases !== undefined) updateData.aliases = parseArrayField(aliases);
    if (tags !== undefined) updateData.tags = parseArrayField(tags);
    if (movementPatterns !== undefined) updateData.movementPatterns = parseArrayField(movementPatterns);
    if (trainingGoals !== undefined) updateData.trainingGoals = parseArrayField(trainingGoals);
    if (trainingQualities !== undefined) updateData.trainingQualities = parseArrayField(trainingQualities);
    if (sportTags !== undefined) updateData.sportTags = parseArrayField(sportTags);
    if (experienceLevels !== undefined) updateData.experienceLevels = parseArrayField(experienceLevels);

    if (primaryPurpose !== undefined) updateData.primaryPurpose = primaryPurpose;
    if (secondaryPurpose !== undefined) updateData.secondaryPurpose = secondaryPurpose;
    if (recommendedFor !== undefined) updateData.recommendedFor = parseArrayField(recommendedFor);
    if (notRecommendedFor !== undefined) updateData.notRecommendedFor = parseArrayField(notRecommendedFor);
    if (contraindications !== undefined) updateData.contraindications = parseArrayField(contraindications);
    if (precautions !== undefined) updateData.precautions = parseArrayField(precautions);
    if (commonMistakes !== undefined) updateData.commonMistakes = parseArrayField(commonMistakes);
    if (regressions !== undefined) updateData.regressions = parseArrayField(regressions);
    if (progressions !== undefined) updateData.progressions = parseArrayField(progressions);
    if (alternatives !== undefined) updateData.alternatives = parseArrayField(alternatives);
    if (coachingCues !== undefined) updateData.coachingCues = parseArrayField(coachingCues);
    if (breathing !== undefined) updateData.breathing = breathing;
    if (setup !== undefined) updateData.setup = setup;
    if (executionSteps !== undefined) updateData.executionSteps = parseArrayField(executionSteps);

    if (programming !== undefined) updateData.programming = programming;
    if (calorieEstimation !== undefined) updateData.calorieEstimation = calorieEstimation;
    if (aiGeneratedMetadata !== undefined) updateData.aiGeneratedMetadata = Boolean(aiGeneratedMetadata);
    if (instructorApproved !== undefined) updateData.instructorApproved = Boolean(instructorApproved);
    if (reviewStatus !== undefined) updateData.reviewStatus = reviewStatus;
    if (Array.isArray(customFields)) {
      updateData.customFields = customFields
        .map(f => ({ label: String(f?.label || '').trim(), value: String(f?.value ?? '').trim() }))
        .filter(f => f.label.length > 0);
    }

    if (aiDetection !== undefined) {
      if (aiDetection && aiDetection.enabled) {
        const detId = aiDetection.detectorId;
        if (!detId || !SAFE_DETECTORS[detId]) {
          return res.status(400).json({ error: `Invalid or unregistered detectorId '${detId}'` });
        }
        updateData.aiDetection = {
          enabled: true,
          detectorId: detId,
          detectorVersion: aiDetection.detectorVersion || SAFE_DETECTORS[detId]
        };
        updateData.isAiTrackable = true;
      } else {
        updateData.aiDetection = { enabled: false, detectorId: null, detectorVersion: null };
        updateData.isAiTrackable = false;
      }
    }

    updateData.updatedBy = req.user?.name || req.user?.email || 'System';

    const updated = await Exercise.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!updated) return res.status(404).json({ error: 'Exercise not found' });

    // Auto-sync into in-memory AI exercise registry
    exerciseRegistry.syncDatabaseExercises({ force: true }).catch(e => console.warn('AI registry sync warning:', e.message));
    apiCache.invalidatePattern('exercises:*');

    res.status(200).json(updated);
  } catch (error) {
    console.error('updateExercise Error:', error);
    res.status(500).json({ error: 'Failed to update exercise', message: 'An internal error occurred while updating the exercise.' });
  }
};

// PUT /api/exercises/:id/archive (FitnessInstructor, GymTrainer, GymOwner, Admin, SuperAdmin)
export const archiveExercise = async (req, res) => {
  try {
    const exercise = await Exercise.findById(req.params.id);
    if (!exercise) return res.status(404).json({ error: 'Exercise not found' });
    if (!canModifyExercise(exercise, req.user)) {
      return res.status(403).json({ error: 'Not authorized to modify this exercise' });
    }

    const newStatus = req.body.status || (exercise.status === 'archived' ? 'active' : 'archived');
    exercise.status = newStatus;
    exercise.updatedBy = req.user?.name || req.user?.email || 'System';
    await exercise.save();

    exerciseRegistry.syncDatabaseExercises({ force: true }).catch(e => console.warn('AI registry sync warning:', e.message));
    apiCache.invalidatePattern('exercises:*');

    res.status(200).json({
      message: `Exercise successfully ${newStatus === 'archived' ? 'archived' : 'restored'}`,
      exercise
    });
  } catch (error) {
    console.error('archiveExercise Error:', error);
    res.status(500).json({ error: 'Failed to archive/restore exercise', message: 'An internal error occurred while updating exercise status.' });
  }
};

// DELETE /api/exercises/:id (Admin, SuperAdmin, FitnessInstructor, or creator GymTrainer/GymOwner)
export const deleteExercise = async (req, res) => {
  try {
    const existing = await Exercise.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Exercise not found' });
    if (!canModifyExercise(existing, req.user)) {
      return res.status(403).json({ error: 'Not authorized to delete this exercise' });
    }

    await existing.deleteOne();

    exerciseRegistry.syncDatabaseExercises({ force: true }).catch(e => console.warn('AI registry sync warning:', e.message));
    apiCache.invalidatePattern('exercises:*');

    res.status(200).json({ message: 'Exercise deleted successfully', id: req.params.id });
  } catch (error) {
    console.error('deleteExercise Error:', error);
    res.status(500).json({ error: 'Failed to delete exercise', message: 'An internal error occurred while deleting the exercise.' });
  }
};


// POST /api/exercises/ai-assist (FitnessInstructor, Admin, SuperAdmin)
export const aiAssistExercise = async (req, res) => {
  try {
    const { name = '', category = 'Chest', equipmentRequired = 'Bodyweight', difficulty = 'Beginner' } = req.body;
    if (!name.trim()) {
      return res.status(400).json({ error: 'Exercise name is required for AI analysis' });
    }

    let aiDraft = null;

    // 1. Try local Ollama Qwen if enabled
    if (process.env.ENABLE_OLLAMA === 'true') {
      try {
        const ollamaHost = getOllamaChatUrl(process.env.OLLAMA_HOST);
        const ollamaModel = process.env.OLLAMA_MODEL || 'qwen2.5:7b';

        const prompt = `You are a certified sports science & biomechanics specialist.
Analyze this exercise:
Name: "${name}"
Category: "${category}"
Equipment: "${equipmentRequired}"
Difficulty: "${difficulty}"

Respond ONLY with a valid raw JSON object (no markdown, no backticks, no text) containing:
{
  "movementPatterns": ["squat"|"hinge"|"lunge"|"horizontal push"|"vertical push"|"horizontal pull"|"vertical pull"|"rotation"|"anti-rotation"|"anti-extension"|"carry"|"locomotion"|"sprinting"|"jumping"|"mobility"|"activation"|"conditioning"],
  "targetMuscles": ["string", "string"],
  "secondaryMuscles": ["string", "string"],
  "tags": ["compound"|"isolation", "hypertrophy"|"strength"|"endurance"|"power"],
  "trainingGoals": ["strength", "hypertrophy"],
  "sportTags": ["cricket", "football", "running", "combat", "general"],
  "primaryPurpose": "One concise sentence on what this exercise builds.",
  "secondaryPurpose": "One concise sentence on secondary athletic/rehab benefit.",
  "coachingCues": ["cue 1", "cue 2", "cue 3"],
  "commonMistakes": ["mistake 1", "mistake 2"],
  "regressions": ["easier variation 1"],
  "progressions": ["harder variation 1"],
  "contraindications": ["joint or injury caution e.g. acute shoulder impingement"],
  "precautions": ["technique precaution"],
  "metValue": 5.0,
  "instructions": "Step-by-step setup and execution instructions."
}`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);

        const aiRes = await fetch(ollamaHost, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true',
            'Bypass-Tunnel-Reminder': 'true',
            'User-Agent': 'GymSync-AI-Client'
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: ollamaModel,
            messages: [
              { role: 'system', content: 'You are an elite sports scientist. Output valid JSON only.' },
              { role: 'user', content: prompt }
            ],
            stream: false
          })
        });
        clearTimeout(timeout);

        if (aiRes.ok) {
          const data = await aiRes.json();
          let rawText = data.message?.content?.trim() || '';
          rawText = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(rawText);
          if (parsed && typeof parsed === 'object') {
            aiDraft = parsed;
          }
        }
      } catch (ollamaErr) {
        console.warn('Ollama AI Assist fallback triggered:', ollamaErr.message);
      }
    }

    // 2. Deterministic sports-science heuristic fallback
    if (!aiDraft) {
      const lowerName = name.toLowerCase();
      const isPush = lowerName.includes('press') || lowerName.includes('push');
      const isPull = lowerName.includes('pull') || lowerName.includes('row') || lowerName.includes('chin');
      const isLeg = lowerName.includes('squat') || lowerName.includes('lunge') || lowerName.includes('leg') || lowerName.includes('deadlift');
      const isCardio = lowerName.includes('run') || lowerName.includes('jump') || lowerName.includes('burpee') || category === 'Cardio';

      let movementPattern = 'horizontal push';
      let primaryMuscles = ['Chest'];
      let secondaryMuscles = ['Triceps', 'Shoulders'];
      let met = 5.0;

      if (isCardio) {
        movementPattern = lowerName.includes('sprint') ? 'sprinting' : 'locomotion';
        primaryMuscles = ['Cardiovascular System', 'Quadriceps', 'Calves'];
        secondaryMuscles = ['Hamstrings', 'Core'];
        met = 8.5;
      } else if (isLeg) {
        movementPattern = lowerName.includes('deadlift') ? 'hinge' : lowerName.includes('lunge') ? 'lunge' : 'squat';
        primaryMuscles = ['Quadriceps', 'Glutes'];
        secondaryMuscles = ['Hamstrings', 'Calves', 'Core'];
        met = 6.0;
      } else if (isPull) {
        movementPattern = lowerName.includes('pulldown') || lowerName.includes('pull-up') ? 'vertical pull' : 'horizontal pull';
        primaryMuscles = ['Latissimus Dorsi', 'Upper Back'];
        secondaryMuscles = ['Biceps', 'Rear Deltoids'];
        met = 5.0;
      } else if (category === 'Shoulders' || lowerName.includes('overhead')) {
        movementPattern = 'vertical push';
        primaryMuscles = ['Anterior Deltoid', 'Lateral Deltoid'];
        secondaryMuscles = ['Triceps', 'Upper Trapezius'];
        met = 4.5;
      } else if (category === 'Core' || lowerName.includes('plank')) {
        movementPattern = 'anti-extension';
        primaryMuscles = ['Rectus Abdominis', 'Transverse Abdominis'];
        secondaryMuscles = ['Obliques', 'Glutes'];
        met = 4.0;
      }

      aiDraft = {
        movementPatterns: [movementPattern],
        targetMuscles: primaryMuscles,
        secondaryMuscles: secondaryMuscles,
        tags: [equipmentRequired === 'Bodyweight' ? 'bodyweight' : 'hypertrophy', 'strength'],
        trainingGoals: ['strength', 'hypertrophy'],
        sportTags: ['general', 'cricket', 'football'],
        primaryPurpose: `Targeted ${primaryMuscles.join(', ')} activation and progressive mechanical tension.`,
        secondaryPurpose: `Strengthen structural joint integrity and motor pattern coordination.`,
        coachingCues: [
          'Maintain a braced core with neutral spine alignment',
          'Control the eccentric (lowering) phase for 2-3 seconds',
          'Drive forcefully through the full active range of motion'
        ],
        commonMistakes: [
          'Cutting range of motion short',
          'Using excessive momentum or jerking the weight'
        ],
        regressions: equipmentRequired === 'Bodyweight' ? ['Assisted variation', 'Reduced range of motion'] : ['Dumbbell Floor Press', 'Push-ups'],
        progressions: ['Pause at sticking point', 'Increased loading'],
        contraindications: ['Acute local joint pain or active inflammation'],
        precautions: ['Perform dynamic joint mobility prior to heavy loading'],
        metValue: met,
        instructions: `Set up with stable posture. Inhale on the eccentric descent, hold stability briefly, and exhale forcefully through concentric exertion.`
      };
    }

    return res.status(200).json({
      success: true,
      draft: {
        ...aiDraft,
        name,
        category,
        equipmentRequired,
        difficulty,
        aiGeneratedMetadata: true,
        instructorApproved: false,
        reviewStatus: 'draft'
      }
    });
  } catch (err) {
    console.error('aiAssistExercise error:', err);
    res.status(500).json({ error: 'AI exercise analysis failed', message: 'An internal error occurred during exercise analysis.' });
  }
};

// POST /api/exercises/upload-media (FitnessInstructor, Admin, SuperAdmin)
export const uploadExerciseMedia = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No media file provided' });
    }

    let mediaUrl = '';
    if (req.file.buffer) {
      const supaUrl = await uploadToSupabaseStorage({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        originalName: req.file.originalname,
        folder: 'exercises'
      });
      if (supaUrl) {
        mediaUrl = supaUrl;
      } else {
        mediaUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      }
    } else if (req.file.filename) {
      mediaUrl = `/uploads/${req.file.filename}`;
    }

    return res.status(200).json({
      success: true,
      mediaUrl,
      fileName: req.file.originalname || req.file.filename
    });
  } catch (err) {
    console.error('uploadExerciseMedia error:', err);
    res.status(500).json({ error: 'Media upload failed', message: 'An internal error occurred while uploading media.' });
  }
};

import express from 'express';
import {
  getPreMadePlans,
  getPreMadePlanById,
  createPreMadePlan,
  updatePreMadePlan,
  deletePreMadePlan,
  clonePreMadePlan,
  assignPreMadePlanToMember,
  applyProgramToUser,
  getUserActiveProgram,
  logUserProgramProgress,
  applyDietToUser,
  getUserActiveDiet,
  logUserDietMeal,
  deleteUserProgram,
  reviewUserProgramOutcome,
  getUserProgramReview,
  getUserPrograms,
  updatePreMadePlanStatus,
  trackPreMadePlanView,
  reportPreMadePlan,
  resolvePreMadePlanReport,
  submitProgramCompletionFeedback,
  getTrainerAnalytics,
  getTrainerUsers
} from '../controllers/preMadePlanController.js';
import { protect, authorizeRoles, optionalProtect } from '../middleware/authMiddleware.js';
import { findRelevantPrograms, rankProgramCandidates } from '../services/fitnessContentService.js';
import { forwardProgramSuggestionToInstructors } from '../services/workout/programDiscoveryService.js';

const router = express.Router();

// Part 17 — Program search endpoint (reuses existing ranking engine, same logic as AI auto-suggest)
router.get('/programs/search', optionalProtect, async (req, res) => {
  try {
    const { query = '', goal = '', equipment = '', fitnessLevel = '' } = req.query;
    const results = await findRelevantPrograms({ query, goal, equipment, fitnessLevel, limit: 20 });
    return res.status(200).json({ programs: results });
  } catch (err) {
    console.error('programs/search error:', err);
    return res.status(500).json({ error: 'Failed to search programs' });
  }
});

// Forward missing program suggestion directly to Fitness Trainers
router.post('/programs/request', protect, async (req, res) => {
  try {
    const { topic, description } = req.body || {};
    const topicText = String(topic || description || '').trim();
    if (!topicText || topicText.length < 3) {
      return res.status(400).json({ message: 'Please describe the fitness program you want to request.' });
    }
    const result = await forwardProgramSuggestionToInstructors({
      userId: req.user._id,
      userName: req.user.name || 'GymSync Member',
      topicSummary: topicText,
      explanationText: String(description || topicText),
      bioContext: req.user.bioData || {}
    });
    return res.status(201).json({
      message: result.alreadySubmitted
        ? 'Your program suggestion is already with our Fitness Trainers!'
        : 'Your program suggestion has been forwarded to our Fitness Trainers!',
      request: result.request,
      alreadySubmitted: result.alreadySubmitted
    });
  } catch (err) {
    console.error('programs/request error:', err);
    return res.status(500).json({ message: 'Failed to submit program request.' });
  }
});

// User program & diet execution & tracking routes (placed before parameterized /:id routes)
router.get('/user-programs', protect, getUserPrograms);
router.get('/user-programs/active', protect, getUserActiveProgram);
router.post('/user-programs/:id/progress', protect, logUserProgramProgress);
router.post('/user-programs/:id/review', protect, reviewUserProgramOutcome);
router.get('/user-programs/:id/review', protect, getUserProgramReview);
router.delete('/user-programs/:id', protect, deleteUserProgram);
router.get('/user-diets/active', protect, getUserActiveDiet);
router.post('/user-diets/:id/meal-log', protect, logUserDietMeal);

// Trainer Analytics & User Directory for Chat/Notifications
router.get('/trainer/analytics', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), getTrainerAnalytics);
router.get('/trainer/users', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), getTrainerUsers);

// Public / Trainee discovery (with optional authentication for staff drafts/reviews)
router.get('/premade', optionalProtect, getPreMadePlans);
router.get('/premade/:id', optionalProtect, getPreMadePlanById);
router.post('/premade/:id/view', optionalProtect, trackPreMadePlanView);
router.post('/premade/:id/report', protect, reportPreMadePlan);
router.post('/premade/:id/completion-feedback', protect, submitProgramCompletionFeedback);

// Apply instructor programs and diet templates to user routine
router.post('/premade/:id/apply', protect, applyProgramToUser);
router.post('/premade/:id/apply-diet', protect, applyDietToUser);


// Instructor / GymTrainer / GymOwner / Admin management
router.post('/premade', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), createPreMadePlan);
router.put('/premade/:id', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), updatePreMadePlan);
router.patch('/premade/:id/status', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), updatePreMadePlanStatus);
router.patch('/premade/:id/reports/:reportId/resolve', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), resolvePreMadePlanReport);
router.delete('/premade/:id', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), deletePreMadePlan);
router.post('/premade/:id/clone', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), clonePreMadePlan);
router.post('/premade/:id/assign-member', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), assignPreMadePlanToMember);

export default router;

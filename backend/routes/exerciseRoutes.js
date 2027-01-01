import express from 'express';
import {
  getAllExercises,
  getExerciseFacets,
  exportExercises,
  getExerciseById,
  createExercise,
  updateExercise,
  archiveExercise,
  deleteExercise,
  aiAssistExercise,
  uploadExerciseMedia
} from '../controllers/exerciseController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.get('/', getAllExercises);
router.get('/facets', getExerciseFacets);
router.get('/export', protect, authorizeRoles('Admin', 'SuperAdmin'), exportExercises);
router.get('/:id', getExerciseById);

// AI-Assisted Exercise Authoring Draft
router.post('/ai-assist', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), aiAssistExercise);

// Real Media Upload (Image/Video/GIF)
router.post('/upload-media', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), upload.single('media'), uploadExerciseMedia);

router.post('/', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), createExercise);
router.put('/:id', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), updateExercise);
router.put('/:id/archive', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), archiveExercise);
router.delete('/:id', protect, authorizeRoles('Admin', 'SuperAdmin', 'FitnessInstructor', 'GymTrainer', 'GymOwner'), deleteExercise);

export default router;


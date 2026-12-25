import express from 'express';
import {
  getCategories,
  searchFoods,
  getFoodById,
  getFieldSuggestions,
  createFood,
  updateFood,
  deleteFood
} from '../controllers/foodLogController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/categories', getCategories);
router.get('/field-suggestions', getFieldSuggestions);
router.get('/search', searchFoods);
router.post('/', protect, authorizeRoles('FitnessInstructor', 'GymTrainer', 'GymOwner', 'Admin', 'SuperAdmin'), createFood);
router.put('/:id', protect, authorizeRoles('FitnessInstructor', 'GymTrainer', 'GymOwner', 'Admin', 'SuperAdmin'), updateFood);
router.delete('/:id', protect, authorizeRoles('FitnessInstructor', 'GymTrainer', 'GymOwner', 'Admin', 'SuperAdmin'), deleteFood);
router.get('/:id', getFoodById);

export default router;

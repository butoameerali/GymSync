import express from 'express';
import { globalSearch } from '../controllers/searchController.js';
import { optionalProtect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', optionalProtect, globalSearch);

export default router;

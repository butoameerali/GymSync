import express from 'express';
import { globalSearch, aiParseSearchFilter, aiSyncSearchFilters } from '../controllers/searchController.js';
import { optionalProtect, protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', optionalProtect, globalSearch);
router.post('/ai-parse', optionalProtect, aiParseSearchFilter);
router.post('/ai-sync-filters', protect, authorizeRoles('Admin', 'SuperAdmin'), aiSyncSearchFilters);

export default router;

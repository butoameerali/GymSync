import express from 'express';
import {
  deleteCardTheme,
  getBootstrapConfig,
  getCardThemes,
  getRoleConfigs,
  getSiteContent,
  upsertCardTheme,
  upsertRoleConfig,
  upsertSiteContent,
} from '../controllers/appConfigController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public read endpoints for web & mobile apps
router.get('/bootstrap', getBootstrapConfig);
router.get('/card-themes', getCardThemes);
router.get('/site-content/:key', getSiteContent);
router.get('/role-configs', getRoleConfigs);

// Admin & SuperAdmin write endpoints for themes & content
router.post('/card-themes', protect, authorizeRoles('Admin', 'SuperAdmin'), upsertCardTheme);
router.put('/card-themes/:id', protect, authorizeRoles('Admin', 'SuperAdmin'), upsertCardTheme);
router.delete('/card-themes/:id', protect, authorizeRoles('Admin', 'SuperAdmin'), deleteCardTheme);
router.put('/site-content/:key', protect, authorizeRoles('Admin', 'SuperAdmin'), upsertSiteContent);

// SuperAdmin-only write endpoint for role permissions & navigation
router.put('/role-configs/:role', protect, authorizeRoles('SuperAdmin'), upsertRoleConfig);

export default router;

import express from 'express';
import {
  createPayment,
  getPaymentConfigs,
  updatePaymentConfig,
  getPendingPayments,
  getPaymentHistory,
  approvePayment,
  rejectPayment,
  createPaymentIntent,
  trackPaymentByCode
} from '../controllers/paymentController.js';
import { protect, optionalProtect, authorizeRoles } from '../middleware/authMiddleware.js';
import { rateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();
const trackLimiter = rateLimiter({ windowMs: 10 * 60 * 1000, max: 30, scope: 'payment_track' });

router.get('/config', getPaymentConfigs);
router.get('/track/:code', trackLimiter, trackPaymentByCode);
router.post('/', protect, createPayment);
router.post('/create-intent', protect, createPaymentIntent);

router.put('/config/:method', protect, authorizeRoles('SuperAdmin', 'Admin'), updatePaymentConfig);
router.get('/pending', protect, authorizeRoles('SuperAdmin', 'Admin'), getPendingPayments);
router.get('/admin/history', protect, authorizeRoles('SuperAdmin', 'Admin'), getPaymentHistory);
router.put('/:id/approve', protect, authorizeRoles('SuperAdmin', 'Admin'), approvePayment);
router.put('/:id/reject', protect, authorizeRoles('SuperAdmin', 'Admin'), rejectPayment);

export default router;

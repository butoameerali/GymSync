import express from 'express';
import { upload } from '../middleware/uploadMiddleware.js';
import { 
  getGymOwnerDashboard, 
  updateGymProfile, 
  deleteGymProfile,
  uploadGymPhoto,
  checkInMember, 
  checkOutMember,
  getDailyAttendance,
  getTrainerWorkspace,
  createMemberPlan,
  getGymPlans,
  createGymTrainer,
  getGymTrainers,
  getGymTourRequests,
  updateTourRequestStatus,
  updateEquipmentStatus,
  payAnnualGymFee,
  getGymOwnerPayments,
  confirmMemberPayment,
  rejectMemberPayment,
  getGymOwnerMembers,
  toggleFacilitySlotLock
} from '../controllers/gymOwnerController.js';
import { createCoupon, getCoupons, deactivateCoupon } from '../controllers/couponController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

// Apply protection to all gym owner endpoints
router.use(protect);

router.route('/coupons')
  .post(authorizeRoles('GymOwner', 'Admin', 'SuperAdmin'), createCoupon)
  .get(authorizeRoles('GymOwner', 'Admin', 'SuperAdmin'), getCoupons);
router.route('/coupons/:id/deactivate').put(authorizeRoles('GymOwner', 'Admin', 'SuperAdmin'), deactivateCoupon);

router.route('/equipment').put(authorizeRoles('GymOwner', 'Admin', 'SuperAdmin'), updateEquipmentStatus);

// Attendance, plans, trainer directory, and trainer workspace (GymOwner, GymTrainer, Admin)
router.get('/trainer-workspace', authorizeRoles('GymTrainer', 'GymOwner', 'gym_owner', 'Admin', 'SuperAdmin'), getTrainerWorkspace);
router.get('/attendance', authorizeRoles('GymOwner', 'gym_owner', 'GymTrainer', 'Admin', 'SuperAdmin'), getDailyAttendance);
router.post('/attendance/check-in', authorizeRoles('GymOwner', 'gym_owner', 'GymTrainer', 'Admin', 'SuperAdmin'), checkInMember);
router.put('/attendance/check-out/:id', authorizeRoles('GymOwner', 'gym_owner', 'GymTrainer', 'Admin', 'SuperAdmin'), checkOutMember);
router.get('/trainers/:gymName', authorizeRoles('GymOwner', 'gym_owner', 'GymTrainer', 'Admin', 'SuperAdmin'), getGymTrainers);

router.route('/plans')
  .get(authorizeRoles('GymOwner', 'gym_owner', 'Admin', 'SuperAdmin', 'GymTrainer'), getGymPlans)
  .post(authorizeRoles('GymOwner', 'gym_owner', 'Admin', 'SuperAdmin', 'GymTrainer'), createMemberPlan);

router.use(authorizeRoles('GymOwner', 'gym_owner', 'Admin', 'SuperAdmin'));

router.get('/dashboard/:ownerName', getGymOwnerDashboard);
router.put('/gym/:id', updateGymProfile);
router.delete('/gym/:id', deleteGymProfile);
router.post('/gym/:id/upload-photo', upload.single('photo'), uploadGymPhoto);
router.post('/trainers', createGymTrainer);
router.get('/tour-requests/:gymId', getGymTourRequests);
router.put('/tour-requests/:id/status', updateTourRequestStatus);
router.post('/gym/:id/pay-annual-fee', payAnnualGymFee);
router.get('/payments', getGymOwnerPayments);
router.post('/payments/:id/confirm', confirmMemberPayment);
router.post('/payments/:id/reject', rejectMemberPayment);
router.put('/gym/:id/slots/:slotId/lock', toggleFacilitySlotLock);
router.get('/members', getGymOwnerMembers);

export default router;

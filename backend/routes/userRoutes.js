import express from 'express';
import { 
  getUsers, 
  getTrainers,
  getUserByName, 
  updateProfilePic, 
  updateGymMembershipSettings,
  sendFriendRequest, 
  acceptFriendRequest, 
  unfriend, 
  followUser, 
  unfollowUser,
  getUserDashboardData,
  getGymMembers,
  deleteCurrentUser,
  deactivateCurrentUser,
  sendVerificationOTP,
  verifyEmailOTP,
  verifyCurrentPassword,
  saveWorkoutProgressController,
  getWorkoutProgressController,
  saveExerciseRecordController,
  getExerciseRecordsController,
  exportWorkoutHistoryPdfController,
  saveUserBioController,
  getUserBioController,
  updateUserProfileController,
  updatePrivacySettingsController,
  updateCardSettingsController,
  acceptDisclaimerController,
  recordUserMeasurementController,
  getUserMeasurementsController
} from '../controllers/userController.js';
import { getRankingsController } from '../controllers/rankingController.js';
import { protect, optionalProtect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/rankings', optionalProtect, getRankingsController);

router.route('/measurements')
  .post(protect, recordUserMeasurementController)
  .get(protect, getUserMeasurementsController);

router.route('/accept-disclaimer')
  .post(protect, acceptDisclaimerController);

router.route('/profile')
  .put(protect, updateUserProfileController);

router.route('/privacy')
  .put(protect, updatePrivacySettingsController);

router.route('/card-settings')
  .put(protect, updateCardSettingsController);

router.route('/bio')
  .put(protect, saveUserBioController)
  .get(protect, getUserBioController);

router.route('/workout-progress')
  .post(protect, saveWorkoutProgressController)
  .get(protect, getWorkoutProgressController);

router.route('/exercise-record')
  .post(protect, saveExerciseRecordController);

router.route('/exercise-records')
  .get(protect, getExerciseRecordsController);

router.get('/workout-history/export-pdf', protect, exportWorkoutHistoryPdfController);

router.route('/verify-password')
  .post(protect, verifyCurrentPassword);

router.route('/send-verification-otp')
  .post(protect, sendVerificationOTP);

router.route('/verify-email-otp')
  .put(protect, verifyEmailOTP);

router.route('/')
  .get(protect, getUsers);

router.route('/dashboard/:name')
  .get(protect, getUserDashboardData);

router.route('/gym-members/:gymName')
  .get(protect, authorizeRoles('GymOwner', 'gym_owner', 'GymTrainer', 'Admin', 'SuperAdmin'), getGymMembers);

router.route('/profile-pic')
  .put(protect, updateProfilePic);

router.route('/membership-settings')
  .put(protect, updateGymMembershipSettings);

router.route('/me')
  .delete(protect, deleteCurrentUser);

router.route('/deactivate')
  .put(protect, deactivateCurrentUser);

router.route('/request')
  .post(protect, sendFriendRequest);

router.route('/accept')
  .post(protect, acceptFriendRequest);

router.route('/unfriend')
  .post(protect, unfriend);

router.route('/follow')
  .post(protect, followUser);

router.route('/unfollow')
  .post(protect, unfollowUser);

router.route('/trainers')
  .get(protect, getTrainers);

router.route('/:name')
  .get(optionalProtect, getUserByName);

export default router;

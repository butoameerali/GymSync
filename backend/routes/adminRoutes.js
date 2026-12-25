import express from 'express';
import { 
  getAdminStats, 
  getAllUsers, 
  updateUserRole, 
  updateUserDetails,
  deleteUserByAdmin,
  toggleUserBan,
  getPendingGymApprovals,
  updateGymApprovalStatus,
  getReportedPosts,
  moderateReportedPost,
  createCashbackPost,
  getPendingCashbackPosts,
  reviewCashbackPost,
  addComplaintChatMessage,
  getComplaintChatsInspection,
  getAuditLogs,
  removePostWithReason,
  getModerationAppeals,
  resolvePostAppeal,
  requestRefundCashback,
  approveRefundCashback,
  sendSubscriberBroadcast,
  getBroadcastHistory,
  createInstructor,
  createDiscountCampaign,
  getDiscountCampaigns,
  restoreUserByAdmin,
  permanentlyPurgeUserByAdmin,
  createStoreManager,
  getStoreManagers,
  updateStoreManager,
  deleteStoreManager
} from '../controllers/adminController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

// Apply protection to all admin endpoints
router.use(protect);

router.post('/create-instructor', authorizeRoles('SuperAdmin', 'Admin'), createInstructor);
router.get('/stats', authorizeRoles('SuperAdmin', 'Admin', 'ComplaintModerator'), getAdminStats);
router.get('/users', authorizeRoles('SuperAdmin', 'Admin'), getAllUsers);
router.put('/users/:id/role', authorizeRoles('SuperAdmin', 'Admin'), updateUserRole);
router.put('/users/:id', authorizeRoles('SuperAdmin', 'Admin'), updateUserDetails);
router.delete('/users/:id', authorizeRoles('SuperAdmin', 'Admin'), deleteUserByAdmin);
router.put('/users/:id/restore', authorizeRoles('SuperAdmin', 'Admin'), restoreUserByAdmin);
router.delete('/users/:id/permanent', authorizeRoles('SuperAdmin'), permanentlyPurgeUserByAdmin);
router.put('/users/:id/ban', authorizeRoles('SuperAdmin', 'Admin', 'ComplaintModerator'), toggleUserBan);

// Gym Approvals
router.get('/gyms/pending', authorizeRoles('SuperAdmin', 'Admin'), getPendingGymApprovals);
router.put('/gyms/:id/approval', authorizeRoles('SuperAdmin', 'Admin'), updateGymApprovalStatus);

// Reported Posts & Admin Post Removal with Reason
router.get('/posts/reported', authorizeRoles('SuperAdmin', 'Admin', 'ComplaintModerator'), getReportedPosts);
router.put('/posts/:id/moderate', authorizeRoles('SuperAdmin', 'Admin', 'ComplaintModerator'), moderateReportedPost);
router.delete('/posts/:id/remove-with-reason', authorizeRoles('SuperAdmin', 'Admin', 'ComplaintModerator'), removePostWithReason);
router.get('/posts/moderation-appeals', authorizeRoles('SuperAdmin', 'Admin', 'ComplaintModerator'), getModerationAppeals);
router.put('/posts/:id/resolve-appeal', authorizeRoles('SuperAdmin', 'Admin', 'ComplaintModerator'), resolvePostAppeal);

// Cashback & Subscription Refund Approval Workflow
router.post('/posts/cashback', authorizeRoles('SuperAdmin', 'Admin'), createCashbackPost);
router.get('/posts/pending-cashback', authorizeRoles('SuperAdmin'), getPendingCashbackPosts);
router.put('/posts/:id/review-cashback', authorizeRoles('SuperAdmin'), reviewCashbackPost);

router.post('/complaints/:id/request-refund', authorizeRoles('SuperAdmin', 'Admin'), requestRefundCashback);
router.put('/complaints/:id/approve-refund', authorizeRoles('SuperAdmin'), approveRefundCashback);

// Admin Platform Broadcasts
router.post('/broadcast', authorizeRoles('SuperAdmin', 'Admin', 'FitnessInstructor'), sendSubscriberBroadcast);
router.get('/broadcasts', authorizeRoles('SuperAdmin', 'Admin', 'FitnessInstructor'), getBroadcastHistory);

// Complaint Chat Thread & Senior Audit Inspection
router.post('/complaints/:id/chat', authorizeRoles('SuperAdmin', 'Admin', 'ComplaintModerator'), addComplaintChatMessage);
router.get('/complaints/chats-inspection', authorizeRoles('SuperAdmin'), getComplaintChatsInspection);

// Senior Admin Audit Logs
router.get('/audit-logs', authorizeRoles('SuperAdmin'), getAuditLogs);

// Discount Campaigns
router.post('/discount-campaigns', authorizeRoles('SuperAdmin', 'Admin'), createDiscountCampaign);
router.get('/discount-campaigns', authorizeRoles('SuperAdmin', 'Admin'), getDiscountCampaigns);

// Store Manager Provisioning & Lifecycle (Admin-only invitation/creation/edit/delete)
router.post('/store-managers', authorizeRoles('SuperAdmin', 'Admin'), createStoreManager);
router.get('/store-managers', authorizeRoles('SuperAdmin', 'Admin'), getStoreManagers);
router.put('/store-managers/:id', authorizeRoles('SuperAdmin', 'Admin'), updateStoreManager);
router.delete('/store-managers/:id', authorizeRoles('SuperAdmin', 'Admin'), deleteStoreManager);

export default router;


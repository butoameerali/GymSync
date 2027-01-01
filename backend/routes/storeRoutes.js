import express from 'express';
import { 
  getProducts, 
  getCategories,
  createProduct, 
  updateProductStatus, 
  updateProduct,
  deleteProduct,
  createOrder, 
  getOrders, 
  updateOrderStatus,
  getMyOrders,
  cancelMyOrder,
  requestOrderRefund,
  trackOrderByCode,
  getAdminStoreOverview
} from '../controllers/storeController.js';
import { protect, optionalProtect, authorizeRoles } from '../middleware/authMiddleware.js';
import { rateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();
const trackLimiter = rateLimiter({ windowMs: 10 * 60 * 1000, max: 30, scope: 'store_track' });

router.get('/admin/overview', protect, authorizeRoles('Admin', 'SuperAdmin'), getAdminStoreOverview);
router.get('/categories', getCategories);
router.get('/track/:code', trackLimiter, trackOrderByCode);

router.route('/products')
  .get(optionalProtect, getProducts)
  .post(protect, authorizeRoles('StoreManager', 'Admin', 'SuperAdmin'), createProduct);

router.route('/products/:id')
  .put(protect, authorizeRoles('StoreManager', 'Admin', 'SuperAdmin'), updateProduct)
  .delete(protect, authorizeRoles('StoreManager', 'Admin', 'SuperAdmin'), deleteProduct);

router.route('/products/:id/status')
  .put(protect, authorizeRoles('Admin', 'SuperAdmin'), updateProductStatus);

router.route('/admin/products/:id/status')
  .put(protect, authorizeRoles('Admin', 'SuperAdmin'), updateProductStatus);

router.route('/orders')
  .get(protect, authorizeRoles('StoreManager', 'Admin', 'SuperAdmin'), getOrders)
  .post(optionalProtect, createOrder);

router.get('/orders/mine', protect, getMyOrders);
router.put('/orders/:id/cancel', protect, cancelMyOrder);
router.put('/orders/:id/refund', protect, requestOrderRefund);

router.route('/orders/:id/status')
  .put(protect, authorizeRoles('StoreManager', 'Admin', 'SuperAdmin'), updateOrderStatus);

export default router;

import crypto from 'crypto';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import { logAuditTrail } from '../middleware/securityMiddleware.js';
import { isValidObjectId } from '../utils/validation.js';

// @desc    Get all store products
// @route   GET /api/store/products
// @access  Public
export const getProducts = async (req, res) => {
  try {
    const { category, status } = req.query;
    let filter = {};
    const canViewNonApproved = req.user && ['StoreManager', 'Admin', 'SuperAdmin'].includes(req.user.role);

    if (category && category !== 'All') {
      const cats = String(category).split(',').map((c) => c.trim()).filter(Boolean);
      if (cats.length === 1) filter.category = cats[0];
      else if (cats.length > 1) filter.category = { $in: cats };
    }
    if (canViewNonApproved) {
      if (status && status.toLowerCase() !== 'all') filter.status = status;
      else if (!status) filter.status = 'Approved';
    } else {
      filter.status = 'Approved';
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });

    res.json(products);
  } catch (error) {
    console.error('getProducts error:', error);
    res.status(500).json({ message: 'Failed to fetch store products' });
  }
};

// @desc    Get dynamic store categories derived from live inventory
// @route   GET /api/store/categories
// @access  Public
export const getCategories = async (req, res) => {
  try {
    const includeAll = String(req.query.status || '').toLowerCase() === 'all';
    const filter = includeAll ? {} : { status: 'Approved' };
    const agg = await Product.aggregate([
      { $match: filter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    const categories = agg
      .filter((row) => row._id && String(row._id).trim())
      .map((row) => ({ name: String(row._id).trim(), count: row.count }));

    res.json({ categories });
  } catch (error) {
    console.error('getCategories error:', error);
    res.status(500).json({ message: 'Failed to fetch store categories' });
  }
};

// @desc    Create new product
// @route   POST /api/store/products
// @access  Private / StoreManager, Admin
export const createProduct = async (req, res) => {
  try {
    const { name, category, price, stock, image, badge } = req.body;
    const actorName = req.user?.name || 'Store Manager';
    const actorRole = req.user?.role || 'StoreManager';

    if (!name || !category || price === undefined || price === null || price === '') {
      return res.status(400).json({ message: 'Name, category, and price are required' });
    }

    const numericPrice = Number(price);
    const numericStock = stock !== undefined ? Number(stock) : 50;
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ message: 'Product price must be a positive number' });
    }
    if (!Number.isFinite(numericStock) || numericStock < 0 || !Number.isInteger(numericStock)) {
      return res.status(400).json({ message: 'Product stock must be a non-negative integer' });
    }

    const defaultImage = 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?q=80&w=1470&auto=format&fit=crop';
    const isDirectApproved = ['Admin', 'SuperAdmin'].includes(actorRole);
    const product = await Product.create({
      name,
      category,
      price: numericPrice,
      stock: numericStock,
      image: image || defaultImage,
      badge: badge || '',
      status: isDirectApproved ? 'Approved' : 'Pending',
      createdBy: actorName,
      approvedBy: isDirectApproved ? actorName : '',
      approvedAt: isDirectApproved ? new Date() : null
    });

    logAuditTrail(actorName, actorRole, 'Created Product', name, `Price: $${price}, Status: ${product.status}`, req);
    res.status(201).json(product);
  } catch (error) {
    console.error('createProduct error:', error);
    res.status(500).json({ message: 'Failed to create product' });
  }
};

// @desc    Approve or Reject Product
// @route   PUT /api/store/products/:id/status
// @access  Private / StoreManager, Admin
export const updateProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason, rejectionReason } = req.body;
    const actorName = req.user?.name || 'Store Manager';
    const actorRole = req.user?.role || 'StoreManager';

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (status === 'Approved') {
      product.status = 'Approved';
      product.approvedBy = actorName;
      product.approvedAt = new Date();
      product.rejectionReason = '';
    } else if (status === 'Rejected') {
      product.status = 'Rejected';
      product.rejectionReason = reason || rejectionReason || 'Rejected during administrative catalog review';
    } else {
      product.status = status;
    }

    await product.save();

    logAuditTrail(actorName, actorRole, 'Updated Product Status', product.name, `New Status: ${status}`, req);
    res.json(product);
  } catch (error) {
    console.error('updateProductStatus error:', error);
    res.status(500).json({ message: 'Failed to update product status' });
  }
};

// @desc    Get Comprehensive Admin Store Oversight (Analytics, Pending Queue, Sales by Manager)
// @route   GET /api/store/admin/overview
// @access  Private / Admin, SuperAdmin
export const getAdminStoreOverview = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    const orders = await Order.find().sort({ createdAt: -1 });

    const totalProducts = products.length;
    const pendingProducts = products.filter(p => p.status === 'Pending');
    const approvedProducts = products.filter(p => p.status === 'Approved');
    const rejectedProducts = products.filter(p => p.status === 'Rejected');

    const totalSales = orders.reduce((sum, o) => sum + (o.paymentStatus === 'Paid' ? (o.totalAmount || 0) : 0), 0);
    const totalUnitsSold = products.reduce((sum, p) => sum + (p.unitsSold || 0), 0);

    // Sales and product breakdown per store manager
    const managerStatsMap = {};
    products.forEach(p => {
      const mgr = p.createdBy || 'Unknown';
      if (!managerStatsMap[mgr]) {
        managerStatsMap[mgr] = {
          managerName: mgr,
          totalListed: 0,
          pending: 0,
          approved: 0,
          rejected: 0,
          unitsSold: 0,
          revenueGenerated: 0
        };
      }
      managerStatsMap[mgr].totalListed += 1;
      if (p.status === 'Pending') managerStatsMap[mgr].pending += 1;
      if (p.status === 'Approved') managerStatsMap[mgr].approved += 1;
      if (p.status === 'Rejected') managerStatsMap[mgr].rejected += 1;
      managerStatsMap[mgr].unitsSold += (p.unitsSold || 0);
      managerStatsMap[mgr].revenueGenerated += (p.revenueGenerated || 0);
    });

    const storeManagerStats = Object.values(managerStatsMap);

    res.json({
      metrics: {
        totalProducts,
        pendingCount: pendingProducts.length,
        approvedCount: approvedProducts.length,
        rejectedCount: rejectedProducts.length,
        totalSales: Number(totalSales.toFixed(2)),
        totalUnitsSold,
        totalOrders: orders.length
      },
      pendingProducts,
      allProducts: products,
      storeManagerStats,
      managerPerformance: storeManagerStats,
      recentOrders: orders.slice(0, 10)
    });
  } catch (error) {
    console.error('getAdminStoreOverview error:', error);
    res.status(500).json({ message: 'Failed to fetch store oversight data' });
  }
};

// @desc    Update product details (price, stock, name, category, etc.)
// @route   PUT /api/store/products/:id
// @access  Private / StoreManager, Admin
export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, price, stock, image, badge, status } = req.body;
    const actorName = req.user?.name || 'Store Manager';
    const actorRole = req.user?.role || 'StoreManager';

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    const isAdmin = ['Admin', 'SuperAdmin'].includes(actorRole);
    if (!isAdmin && product.createdBy && product.createdBy !== actorName) {
      return res.status(403).json({ message: 'Not authorized to modify another manager\'s product' });
    }

    if (name) product.name = name;
    if (category) product.category = category;
    if (price !== undefined) {
      const numericPrice = Number(price);
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        return res.status(400).json({ message: 'Product price must be a positive number' });
      }
      product.price = numericPrice;
    }
    if (stock !== undefined) {
      const numericStock = Number(stock);
      if (!Number.isFinite(numericStock) || numericStock < 0 || !Number.isInteger(numericStock)) {
        return res.status(400).json({ message: 'Product stock must be a non-negative integer' });
      }
      product.stock = numericStock;
    }
    if (image) product.image = image;
    if (badge !== undefined) product.badge = badge;
    if (status) {
      if (['Admin', 'SuperAdmin'].includes(actorRole)) {
        product.status = status;
      } else if (status === 'Pending') {
        product.status = 'Pending';
      }
    }

    await product.save();
    logAuditTrail(actorName, actorRole, 'Updated Product Details', product.name, `Stock: ${product.stock}, Price: $${product.price}`, req);
    res.json(product);
  } catch (error) {
    console.error('updateProduct error:', error);
    res.status(500).json({ message: 'Failed to update product details' });
  }
};

// @desc    Delete product
// @route   DELETE /api/store/products/:id
// @access  Private / StoreManager, Admin
export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const actorName = req.user?.name || 'Store Manager';
    const actorRole = req.user?.role || 'StoreManager';

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    const isAdmin = ['Admin', 'SuperAdmin'].includes(actorRole);
    if (!isAdmin && product.createdBy && product.createdBy !== actorName) {
      return res.status(403).json({ message: 'Not authorized to delete another manager\'s product' });
    }

    await Product.findByIdAndDelete(id);
    logAuditTrail(actorName, actorRole, 'Deleted Product', product.name, `ID: ${id}`, req);
    res.json({ message: 'Product deleted successfully', id });
  } catch (error) {
    console.error('deleteProduct error:', error);
    res.status(500).json({ message: 'Failed to delete product' });
  }
};

// @desc    Create Order
// @route   POST /api/store/orders
// @access  Public / User
export const createOrder = async (req, res) => {
  try {
    const { items, totalAmount, shippingAddress, paymentId, guestName, guestEmail, guestPhone } = req.body;
    const userName = req.user?.name || guestName || req.body.userName || 'Guest User';
    const isGuestOrder = !req.user;

    if (!userName || !Array.isArray(items) || items.length === 0 || typeof totalAmount !== 'number' || !shippingAddress || !paymentId) {
      return res.status(400).json({ message: 'Required order details missing' });
    }

    const isObjectId = isValidObjectId(paymentId);
    const payment = await Payment.findOne(
      isObjectId ? { $or: [{ _id: paymentId }, { paymentId }] } : { paymentId }
    );

    if (!payment) {
      return res.status(400).json({ message: 'Valid payment record is required before creating an order' });
    }

    if (req.user) {
      const ownsById = payment.userId && String(payment.userId) === String(req.user._id);
      const ownsByName = !payment.userId && payment.userName === userName;
      if (!ownsById && !ownsByName) {
        return res.status(403).json({ message: 'Payment record does not belong to the authenticated user' });
      }
    }

    if (payment.paymentType !== 'StoreOrder') {
      return res.status(400).json({ message: 'Payment record is not linked to a store order' });
    }

    // Prevent payment replay: one Payment record can only fulfill one Order
    const existingOrderForPayment = await Order.findOne({ paymentId: payment.paymentId }).lean();
    if (existingOrderForPayment) {
      return res.status(409).json({ message: 'This payment has already been used for another order' });
    }

    // Verify item prices server-side against Product database catalog (never trust client price)
    let verifiedTotal = 0;
    const verifiedItems = [];

    for (const item of items) {
      const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const itemId = item.productId || item.id || item._id;

      if (!itemId || !isValidObjectId(itemId)) {
        return res.status(400).json({ message: 'Invalid item payload' });
      }

      const dbProduct = await Product.findById(itemId);
      if (!dbProduct) {
        return res.status(400).json({ message: `Product ${item.name || itemId} not found` });
      }

      const itemPrice = Number(dbProduct.price);
      if (!Number.isFinite(itemPrice) || itemPrice < 0) {
        return res.status(400).json({ message: `Invalid catalog price for '${dbProduct.name}'` });
      }

      if (typeof dbProduct.stock === 'number' && dbProduct.stock < quantity) {
        return res.status(400).json({
          message: `Insufficient stock for '${dbProduct.name}'. Available: ${dbProduct.stock}, requested: ${quantity}`
        });
      }

      const lineTotal = itemPrice * quantity;
      verifiedTotal += lineTotal;
      verifiedItems.push({
        productId: String(itemId),
        id: String(itemId),
        name: dbProduct.name,
        price: itemPrice,
        image: dbProduct.image,
        quantity
      });
    }

    // Ensure payment amount matches verified total
    const roundedVerifiedTotal = Math.round(verifiedTotal * 100) / 100;
    if (Math.abs(payment.amount - roundedVerifiedTotal) > 0.05) {
      return res.status(400).json({ message: `Payment amount ($${payment.amount}) does not match catalog item total ($${roundedVerifiedTotal})` });
    }

    // Atomically reserve stock BEFORE creating order (rollback on failure)
    const reservedItems = [];
    for (const item of verifiedItems) {
      const itemRev = (Number(item.price) || 0) * (Number(item.quantity) || 1);
      const stockResult = await Product.updateOne(
        { _id: item.id, stock: { $gte: item.quantity } },
        {
          $inc: {
            stock: -item.quantity,
            unitsSold: item.quantity,
            revenueGenerated: itemRev
          }
        }
      );
      if (stockResult.modifiedCount === 0) {
        for (const r of reservedItems) {
          const rRev = (Number(r.price) || 0) * (Number(r.quantity) || 1);
          await Product.updateOne(
            { _id: r.id },
            { $inc: { stock: r.quantity, unitsSold: -r.quantity, revenueGenerated: -rRev } }
          );
        }
        return res.status(409).json({ message: `Insufficient stock for '${item.name}'. Please update your cart.` });
      }
      reservedItems.push(item);
    }

    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const trackingCode = `GS-ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    let order;
    try {
      order = await Order.create({
        orderId,
        trackingCode,
        userName,
        guestEmail: guestEmail || payment.customerEmail || '',
        guestPhone: guestPhone || payment.customerPhone || '',
        isGuestOrder,
        paymentId: payment.paymentId,
        items: verifiedItems,
        totalAmount: roundedVerifiedTotal,
        shippingAddress,
        paymentStatus: payment.status === 'Completed' ? 'Paid' : 'Pending',
        // All new orders (including Stripe-paid orders) start at 'Pending' (Order Placed)
        // until the Store Manager confirms/receives the order (or Cash/Wallet payment is approved).
        orderStatus: 'Pending'
      });
    } catch (createErr) {
      for (const r of reservedItems) {
        const rRev = (Number(r.price) || 0) * (Number(r.quantity) || 1);
        await Product.updateOne(
          { _id: r.id },
          { $inc: { stock: r.quantity, unitsSold: -r.quantity, revenueGenerated: -rRev } }
        );
      }
      throw createErr;
    }

    res.status(201).json(order);
  } catch (error) {
    console.error('createOrder error:', error);
    res.status(500).json({ message: 'Failed to create order' });
  }
};

// @desc    Get all orders for Store Manager / Admin
// @route   GET /api/store/orders
// @access  Private / StoreManager, Admin
export const getOrders = async (req, res) => {
  try {
    const isAdmin = ['Admin', 'SuperAdmin'].includes(req.user?.role);
    if (isAdmin) {
      const orders = await Order.find().sort({ createdAt: -1 });
      return res.json(orders);
    }
    // StoreManager: scope orders to those containing at least one product created by this manager
    const myProducts = await Product.find({ createdBy: req.user?.name }).select('_id name').lean();
    const myProductIds = myProducts.map(p => String(p._id));
    const myProductNames = myProducts.map(p => p.name);
    if (myProductIds.length === 0) {
      return res.json([]);
    }
    const orders = await Order.find({
      $or: [
        { 'items.productId': { $in: myProductIds } },
        { 'items.name': { $in: myProductNames } }
      ]
    }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error('getOrders error:', error);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
};

// @desc    Get orders belonging to the signed-in customer
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userName: req.user.name }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error('getMyOrders error:', error);
    res.status(500).json({ message: 'Failed to fetch customer orders' });
  }
};

// @desc    Customer cancellation before dispatch/delivery
export const cancelMyOrder = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Order not found' });
    }
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, userName: req.user.name, orderStatus: { $in: ['Pending', 'Processing'] } },
      { $set: { orderStatus: 'Cancelled' } },
      { returnDocument: 'after' }
    );
    if (!order) {
      const exists = await Order.findOne({ _id: req.params.id, userName: req.user.name }).lean();
      if (!exists) return res.status(404).json({ message: 'Order not found' });
      return res.status(400).json({ message: 'This order can no longer be cancelled.' });
    }

    // Restock inventory
    if (Array.isArray(order.items)) {
      for (const item of order.items) {
        const pId = item.productId || item.id;
        if (pId && item.quantity) {
          await Product.findByIdAndUpdate(pId, { $inc: { stock: item.quantity } });
        }
      }
    }

    res.json(order);
  } catch (error) {
    console.error('cancelMyOrder error:', error);
    res.status(500).json({ message: 'Failed to cancel order' });
  }
};

export const requestOrderRefund = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Order not found' });
    }
    const order = await Order.findOne({ _id: req.params.id, userName: req.user.name });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.refundStatus === 'Approved') return res.status(400).json({ message: 'This order has already been refunded.' });
    order.refundStatus = 'Requested';
    order.refundReason = (req.body.reason || '').trim();
    await order.save();
    res.json(order);
  } catch (error) {
    console.error('requestOrderRefund error:', error);
    res.status(500).json({ message: 'Failed to request refund' });
  }
};

// @desc    Update Order Status
// @route   PUT /api/store/orders/:id/status
// @access  Private / StoreManager, Admin
export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { orderStatus, handledBy, courierName, trackingNumber, estimatedDeliveryDate, refundStatus } = req.body;

    const validOrderStatuses = ['Pending', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Refunded'];
    if (orderStatus && !validOrderStatuses.includes(orderStatus)) {
      return res.status(400).json({ message: `Invalid order status '${orderStatus}'` });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const fulfillmentStatuses = ['Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];
    if (orderStatus && fulfillmentStatuses.includes(orderStatus) && order.paymentStatus !== 'Paid') {
      return res.status(400).json({
        message: 'Payment must be confirmed (Paid) before moving this order to Processing or beyond.'
      });
    }

    const actorName = req.user?.name || 'Store Manager';
    if (orderStatus) order.orderStatus = orderStatus;
    order.handledBy = actorName;
    if (typeof courierName === 'string') order.courierName = courierName;
    if (typeof trackingNumber === 'string') order.trackingNumber = trackingNumber;
    if (estimatedDeliveryDate !== undefined) order.estimatedDeliveryDate = estimatedDeliveryDate || null;
    if (['Approved', 'Rejected'].includes(refundStatus) && order.refundStatus === 'Requested') {
      order.refundStatus = refundStatus;
      order.refundReviewedBy = actorName;
    }
    await order.save();

    logAuditTrail(actorName, req.user?.role || 'StoreManager', 'Updated Order Status', order.orderId, `Status: ${order.orderStatus}; Refund: ${order.refundStatus}`, req);
    res.json(order);
  } catch (error) {
    console.error('updateOrderStatus error:', error);
    res.status(500).json({ message: 'Failed to update order status' });
  }
};

// @desc    Track Order status publicly by trackingCode or orderId
// @route   GET /api/store/track/:code
// @access  Public
export const trackOrderByCode = async (req, res) => {
  try {
    const { code } = req.params;
    if (!code) return res.status(400).json({ message: 'Tracking code is required' });

    const cleanCode = code.trim();
    const order = await Order.findOne({
      $or: [
        { trackingCode: cleanCode },
        { orderId: cleanCode }
      ]
    });

    if (!order) {
      return res.status(404).json({ message: 'No order found with this tracking code' });
    }

    // Return non-PII tracking summary publicly
    res.json({
      type: 'StoreOrder',
      orderId: order.orderId,
      trackingCode: order.trackingCode || order.orderId,
      items: (order.items || []).map(i => ({ name: i.name, quantity: i.quantity, price: i.price })),
      totalAmount: order.totalAmount,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      courierName: order.courierName,
      trackingNumber: order.trackingNumber,
      estimatedDeliveryDate: order.estimatedDeliveryDate,
      createdAt: order.createdAt
    });
  } catch (err) {
    console.error('trackOrderByCode error:', err);
    res.status(500).json({ message: 'Failed to track order' });
  }
};

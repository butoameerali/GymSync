import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  ShoppingCart,
  DollarSign,
  Plus,
  Edit2,
  Trash2,
  Search,
  RefreshCw,
  AlertCircle,
  Truck,
  Box,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAdminAuth } from '../../context/AdminAuthContext';
import useMasterOptions from '../../hooks/useMasterOptions';
import Modal from '../../components/common/Modal';

const StoreManagerPage = ({ view = 'overview' }) => {
  const { authHeaders, user } = useAdminAuth();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');

  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    category: 'Proteins',
    price: 49.99,
    stock: 50,
    image: '',
    badge: 'New',
  });

  const [fulfillingOrder, setFulfillingOrder] = useState(null);
  const [fulfillmentForm, setFulfillmentForm] = useState({
    orderStatus: 'Processing',
    courierName: '',
    trackingNumber: '',
    estimatedDeliveryDate: '',
    refundStatus: 'None',
  });

  const [deletingProduct, setDeletingProduct] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchStoreData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = authHeaders();
      const [prodRes, ordRes] = await Promise.all([
        fetch('/api/store/products?status=all', { headers }),
        fetch('/api/store/orders', { headers }),
      ]);

      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(Array.isArray(prodData) ? prodData : []);
      }
      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setOrders(Array.isArray(ordData) ? ordData : []);
      }
      const failedParts = [];
      if (!prodRes.ok) failedParts.push('products');
      if (!ordRes.ok) failedParts.push('orders');
      if (failedParts.length === 2) {
        setError('Could not load store inventory or orders.');
      } else if (failedParts.length === 1) {
        setError(`Partial load failure: could not load ${failedParts[0]}.`);
      }
    } catch (err) {
      console.error('Failed to load store data:', err);
      setError('Could not connect to store services.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchStoreData();
  }, [fetchStoreData]);

  const handleOpenProductModal = (prod = null) => {
    if (prod) {
      setEditingProduct(prod);
      setProductForm({
        name: prod.name || '',
        category: prod.category || 'Proteins',
        price: prod.price || 29.99,
        stock: prod.stock !== undefined ? prod.stock : 50,
        image: prod.image || '',
        badge: prod.badge || '',
      });
    } else {
      setEditingProduct(null);
      setProductForm({
        name: '',
        category: 'Proteins',
        price: 49.99,
        stock: 50,
        image: '',
        badge: 'New',
      });
    }
    setShowProductModal(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editingProduct
        ? `/api/store/products/${editingProduct._id}`
        : '/api/store/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify({
          ...productForm,
          price: Number(productForm.price),
          stock: Number(productForm.stock),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save product');

      toast.success(editingProduct ? 'Product updated' : 'Product added to store');
      setShowProductModal(false);
      fetchStoreData();
    } catch (err) {
      toast.error(err.message || 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjustStock = async (prod, delta) => {
    const newStock = Math.max(0, (prod.stock || 0) + delta);
    try {
      const res = await fetch(`/api/store/products/${prod._id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ stock: newStock }),
      });
      if (!res.ok) throw new Error('Failed to update stock');
      setProducts((prev) =>
        prev.map((p) => (p._id === prod._id ? { ...p, stock: newStock } : p))
      );
      toast.success(`Stock updated to ${newStock}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteProduct = async () => {
    if (!deletingProduct) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/store/products/${deletingProduct._id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Failed to delete product');
      toast.success('Product removed');
      setDeletingProduct(null);
      fetchStoreData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenFulfill = (order) => {
    setFulfillingOrder(order);
    setFulfillmentForm({
      orderStatus: order.orderStatus || 'Processing',
      courierName: order.courierName || '',
      trackingNumber: order.trackingNumber || '',
      estimatedDeliveryDate: order.estimatedDeliveryDate
        ? String(order.estimatedDeliveryDate).slice(0, 10)
        : '',
      refundStatus: order.refundStatus || 'None',
    });
  };

  const handleSaveFulfillment = async (e) => {
    e.preventDefault();
    if (!fulfillingOrder) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/store/orders/${fulfillingOrder._id}/status`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(fulfillmentForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update order');
      toast.success('Order fulfillment updated');
      setFulfillingOrder(null);
      fetchStoreData();
    } catch (err) {
      toast.error(err.message || 'Failed to update order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmOrder = async (order) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/store/orders/${order._id}/status`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ orderStatus: 'Processing' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to confirm order');
      toast.success(`Order ${order.orderId || ''} confirmed & moved to Processing`);
      fetchStoreData();
    } catch (err) {
      toast.error(err.message || 'Failed to confirm order');
    } finally {
      setSubmitting(false);
    }
  };

  const totalStock = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
  const pendingOrders = orders.filter((o) =>
    ['Pending', 'Processing'].includes(o.orderStatus)
  );
  const fulfilledRevenue = orders
    .filter((o) => o.orderStatus !== 'Cancelled')
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

  const filteredProducts = products.filter((p) => {
    const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
    const matchesSearch =
      !search ||
      (p.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.category || '').toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const filteredOrders = orders.filter((o) => {
    const matchesStatus =
      orderStatusFilter === 'All' || o.orderStatus === orderStatusFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !search ||
      (o.userName || '').toLowerCase().includes(q) ||
      (o.orderId || '').toLowerCase().includes(q) ||
      (o.trackingCode || '').toLowerCase().includes(q) ||
      (o._id || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category).filter(Boolean))).sort()];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: 0, color: '#f3f4f6' }}>
            {view === 'inventory'
              ? 'Product Inventory'
              : view === 'orders'
              ? 'Order Processing'
              : `Store Operations — ${user?.name || 'Store Manager'}`}
          </h2>
          <p style={{ margin: '4px 0 0', color: '#9ca3af', fontSize: '0.88rem' }}>
            {view === 'inventory'
              ? 'Manage store catalog items, pricing, and stock levels.'
              : view === 'orders'
              ? 'Track customer orders, couriers, and fulfillment status.'
              : 'Company e-commerce catalog, stock, and order fulfillment overview.'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className="btn-admin btn-admin-secondary"
            onClick={fetchStoreData}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          {view !== 'orders' && (
            <button
              className="btn-admin btn-admin-primary"
              onClick={() => handleOpenProductModal(null)}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Plus size={15} />
              <span>Add Product</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="glass-panel" style={{ padding: '14px 18px', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {view === 'overview' && (
        <>
          <div className="stats-grid">
            <div className="stat-card glass-panel" style={{ cursor: 'pointer' }} onClick={() => navigate('/store-inventory')}>
              <div className="stat-icon blue"><Package size={22} /></div>
              <div>
                <span className="stat-label">Total Catalog Products</span>
                <h3 className="stat-value">{products.length}</h3>
              </div>
            </div>
            <div className="stat-card glass-panel" style={{ cursor: 'pointer' }} onClick={() => navigate('/store-inventory')}>
              <div className="stat-icon purple"><Box size={22} /></div>
              <div>
                <span className="stat-label">Total Stock Units</span>
                <h3 className="stat-value">{totalStock}</h3>
              </div>
            </div>
            <div className="stat-card glass-panel" style={{ cursor: 'pointer' }} onClick={() => navigate('/store-orders')}>
              <div className="stat-icon amber"><ShoppingCart size={22} /></div>
              <div>
                <span className="stat-label">Pending Orders</span>
                <h3 className="stat-value">{pendingOrders.length}</h3>
              </div>
            </div>
            <div className="stat-card glass-panel" style={{ cursor: 'pointer' }} onClick={() => navigate('/store-orders')}>
              <div className="stat-icon green"><DollarSign size={22} /></div>
              <div>
                <span className="stat-label">Store Revenue</span>
                <h3 className="stat-value">${fulfilledRevenue.toFixed(2)}</h3>
              </div>
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '20px', borderRadius: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, color: '#f3f4f6' }}>Urgent Orders to Fulfill</h3>
              <button className="btn-admin btn-admin-secondary" onClick={() => navigate('/store-orders')}>
                View All Orders
              </button>
            </div>
            {loading ? (
              <p style={{ color: '#9ca3af' }}>Loading orders...</p>
            ) : pendingOrders.length === 0 ? (
              <p style={{ color: '#9ca3af', margin: 0 }}>No pending orders right now.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingOrders.slice(0, 6).map((o) => (
                      <tr key={o._id}>
                        <td style={{ whiteSpace: 'nowrap' }}><strong>{o.orderId || `#${o._id?.slice(-6)}`}</strong></td>
                        <td>{o.userName || 'Guest User'}</td>
                        <td>${Number(o.totalAmount || 0).toFixed(2)}</td>
                        <td>{o.orderStatus}</td>
                        <td>
                          <button className="btn-admin btn-admin-primary" onClick={() => handleOpenFulfill(o)}>
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {view === 'inventory' && (
        <div className="glass-panel" style={{ padding: '20px', borderRadius: '14px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="admin-input"
                style={{ paddingLeft: '34px', width: '100%' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`btn-admin ${categoryFilter === cat ? 'btn-admin-primary' : 'btn-admin-secondary'}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p style={{ color: '#9ca3af' }}>Loading inventory...</p>
          ) : filteredProducts.length === 0 ? (
            <p style={{ color: '#9ca3af' }}>No products found.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => (
                    <tr key={p._id}>
                      <td>{p.name}</td>
                      <td>{p.category}</td>
                      <td>${Number(p.price || 0).toFixed(2)}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button className="btn-admin btn-admin-secondary" onClick={() => handleAdjustStock(p, -5)}>-5</button>
                          <span style={{ minWidth: '32px', textAlign: 'center', fontWeight: 600 }}>{p.stock ?? 0}</span>
                          <button className="btn-admin btn-admin-secondary" onClick={() => handleAdjustStock(p, 10)}>+10</button>
                          <button className="btn-admin btn-admin-secondary" onClick={() => handleAdjustStock(p, 50)}>+50</button>
                        </div>
                      </td>
                      <td>{p.approvalStatus || p.status || 'Approved'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button className="btn-admin btn-admin-secondary" onClick={() => handleOpenProductModal(p)} title="Edit">
                            <Edit2 size={14} />
                          </button>
                          <button className="btn-admin btn-admin-danger" onClick={() => setDeletingProduct(p)} title="Delete">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {view === 'orders' && (
        <div className="glass-panel" style={{ padding: '20px', borderRadius: '14px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              <input
                type="text"
                placeholder="Search orders by customer or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="admin-input"
                style={{ paddingLeft: '34px', width: '100%' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((st) => (
                <button
                  key={st}
                  className={`btn-admin ${orderStatusFilter === st ? 'btn-admin-primary' : 'btn-admin-secondary'}`}
                  onClick={() => setOrderStatusFilter(st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p style={{ color: '#9ca3af' }}>Loading orders...</p>
          ) : filteredOrders.length === 0 ? (
            <p style={{ color: '#9ca3af' }}>No orders match the current filter.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Tracking</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((o) => (
                    <tr key={o._id}>
                      <td style={{ whiteSpace: 'nowrap' }}><strong>{o.orderId || `#${o._id?.slice(-6)}`}</strong></td>
                      <td>
                        <div>{o.userName || 'Guest User'}</div>
                        {o.shippingAddress && (
                          <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{o.shippingAddress}</div>
                        )}
                      </td>
                      <td>
                        <span title={(o.items || []).map((i) => `${i.name} x${i.quantity}`).join(', ')}>
                          {o.items?.length || 0} item{(o.items?.length || 0) === 1 ? '' : 's'}
                        </span>
                      </td>
                      <td>${Number(o.totalAmount || 0).toFixed(2)}</td>
                      <td>{o.paymentStatus || 'Pending'}</td>
                      <td>
                        {o.orderStatus === 'Pending' ? 'Order Placed' : o.orderStatus === 'Processing' ? 'Order Received (Processing)' : o.orderStatus}
                        {o.refundStatus === 'Requested' && (
                          <div style={{ fontSize: '0.72rem', color: '#f87171', marginTop: '2px' }}>Refund Requested</div>
                        )}
                      </td>
                      <td>{o.trackingNumber || o.trackingCode || '—'}</td>
                      <td style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {o.orderStatus === 'Pending' && o.paymentStatus === 'Paid' && (
                          <button
                            className="btn-admin btn-admin-secondary"
                            disabled={submitting}
                            onClick={() => handleConfirmOrder(o)}
                            title="Confirm order received and move to Processing"
                          >
                            Confirm Order
                          </button>
                        )}
                        <button className="btn-admin btn-admin-primary" onClick={() => handleOpenFulfill(o)}>
                          <Truck size={14} style={{ marginRight: '4px' }} />
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={showProductModal}
        onClose={() => setShowProductModal(false)}
        title={editingProduct ? 'Edit Store Product' : 'Add Store Product'}
      >
        <form onSubmit={handleSaveProduct} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
            Product Name
            <input
              type="text"
              required
              className="admin-input"
              style={{ width: '100%', marginTop: '4px' }}
              value={productForm.name}
              onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
            />
          </label>
          <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
            Category
            <input
              type="text"
              required
              list="admin-dynamic-categories"
              placeholder="Type or choose a category"
              className="admin-input"
              style={{ width: '100%', marginTop: '4px' }}
              value={productForm.category}
              onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
            />
            <datalist id="admin-dynamic-categories">
              {categories.filter((c) => c !== 'All').map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
              Price ($)
              <input
                type="number"
                step="0.01"
                min="0"
                required
                className="admin-input"
                style={{ width: '100%', marginTop: '4px' }}
                value={productForm.price}
                onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
              />
            </label>
            <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
              Stock
              <input
                type="number"
                min="0"
                required
                className="admin-input"
                style={{ width: '100%', marginTop: '4px' }}
                value={productForm.stock}
                onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
              />
            </label>
          </div>
          <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
            Image URL
            <input
              type="text"
              className="admin-input"
              style={{ width: '100%', marginTop: '4px' }}
              value={productForm.image}
              onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
            />
          </label>
          <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
            Badge (optional)
            <input
              type="text"
              placeholder="e.g. New, Best Seller, Sale"
              className="admin-input"
              style={{ width: '100%', marginTop: '4px' }}
              value={productForm.badge}
              onChange={(e) => setProductForm({ ...productForm, badge: e.target.value })}
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button type="button" className="btn-admin btn-admin-secondary" onClick={() => setShowProductModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-admin btn-admin-primary" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(fulfillingOrder)}
        onClose={() => setFulfillingOrder(null)}
        title={`Fulfill Order ${fulfillingOrder?.orderId || `#${fulfillingOrder?._id?.slice(-6) || ''}`}`}
      >
        <form onSubmit={handleSaveFulfillment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
            Order Status
            <select
              className="admin-input"
              style={{ width: '100%', marginTop: '4px' }}
              value={fulfillmentForm.orderStatus}
              onChange={(e) => setFulfillmentForm({ ...fulfillmentForm, orderStatus: e.target.value })}
            >
              {['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
            Courier Name
            <input
              type="text"
              className="admin-input"
              style={{ width: '100%', marginTop: '4px' }}
              value={fulfillmentForm.courierName}
              onChange={(e) => setFulfillmentForm({ ...fulfillmentForm, courierName: e.target.value })}
            />
          </label>
          <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
            Tracking Number
            <input
              type="text"
              className="admin-input"
              style={{ width: '100%', marginTop: '4px' }}
              value={fulfillmentForm.trackingNumber}
              onChange={(e) => setFulfillmentForm({ ...fulfillmentForm, trackingNumber: e.target.value })}
            />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
              Estimated Delivery Date
              <input
                type="date"
                className="admin-input"
                style={{ width: '100%', marginTop: '4px' }}
                value={fulfillmentForm.estimatedDeliveryDate}
                onChange={(e) => setFulfillmentForm({ ...fulfillmentForm, estimatedDeliveryDate: e.target.value })}
              />
            </label>
            <label style={{ color: '#d1d5db', fontSize: '0.85rem' }}>
              Refund Status
              <select
                className="admin-input"
                style={{ width: '100%', marginTop: '4px' }}
                value={fulfillmentForm.refundStatus}
                onChange={(e) => setFulfillmentForm({ ...fulfillmentForm, refundStatus: e.target.value })}
              >
                {['None', 'Requested', 'Approved', 'Rejected'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
          {fulfillingOrder?.refundReason && (
            <div style={{ fontSize: '0.82rem', color: '#fca5a5', background: 'rgba(239,68,68,0.1)', padding: '8px 10px', borderRadius: '8px' }}>
              <strong>Customer Refund Reason:</strong> {fulfillingOrder.refundReason}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button type="button" className="btn-admin btn-admin-secondary" onClick={() => setFulfillingOrder(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-admin btn-admin-primary" disabled={submitting}>
              {submitting ? 'Updating...' : 'Save Fulfillment'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        title="Delete Product"
      >
        <p style={{ color: '#d1d5db' }}>
          Are you sure you want to delete <strong>{deletingProduct?.name}</strong>?
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
          <button type="button" className="btn-admin btn-admin-secondary" onClick={() => setDeletingProduct(null)}>
            Cancel
          </button>
          <button type="button" className="btn-admin btn-admin-danger" onClick={handleDeleteProduct} disabled={submitting}>
            {submitting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default StoreManagerPage;

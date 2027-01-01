import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShoppingCart,
  Heart,
  Search,
  Filter,
  SlidersHorizontal,
  Sparkles,
  Plus,
  Minus,
  Check,
  Trash2,
  PlusCircle,
  Truck,
  Package,
  Store as StoreIcon,
  Star,
  Copy,
  ChevronDown,
  ClipboardList,
  X,
  Send
} from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '../../components/common/Modal';
import PaymentModal from '../../components/common/PaymentModal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import TrackingModal from '../../components/common/TrackingModal';
import { can } from '../../config/permissions';
import './Store.css';

const ORDER_STATUS_TABS = ['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

const getStatusClass = (status) => {
  switch (status) {
    case 'Pending': return 'pending';
    case 'Processing': return 'processing';
    case 'Shipped': return 'shipped';
    case 'Delivered': return 'delivered';
    case 'Cancelled': return 'cancelled';
    default: return 'processing';
  }
};

const Store = () => {
  const [products, setProducts] = useState([]);
  const [dynamicCategories, setDynamicCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Organized primary view tab: 'shop' | 'orders' | 'wishlist'
  const [activeView, setActiveView] = useState('shop');

  // Shop filters & sorting (multi-select categories + suggested filters inside Filter popover)
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedSuggested, setSelectedSuggested] = useState([]);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterPopoverRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  const [adminOrderFilter, setAdminOrderFilter] = useState('All');

  // Cart & Wishlist
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('gymsync_store_cart') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('gymsync_store_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);
  const [wishlistIds, setWishlistIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('gymsync_store_wishlist') || '[]');
    } catch {
      return [];
    }
  });

  // Modals & menus
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutFormOpen, setIsCheckoutFormOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isOrderConfirmed, setIsOrderConfirmed] = useState(false);
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);
  const [trackingInitialCode, setTrackingInitialCode] = useState('');
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [quickViewQty, setQuickViewQty] = useState(1);

  // Checkout state
  const [shippingAddress, setShippingAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastOrderPayment, setLastOrderPayment] = useState(null);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [guestInfo, setGuestInfo] = useState({ name: '', email: '', phone: '' });

  // Orders state
  const [myOrders, setMyOrders] = useState([]);
  const [adminOrders, setAdminOrders] = useState([]);
  const [isAdminOrdersOpen, setIsAdminOrdersOpen] = useState(false);
  const [isManagerMenuOpen, setIsManagerMenuOpen] = useState(false);
  const managerMenuRef = useRef(null);

  // Manage / Cancel / Refund / Delete dialogs
  const [orderToManage, setOrderToManage] = useState(null);
  const [manageForm, setManageForm] = useState({
    orderStatus: 'Pending',
    courierName: '',
    trackingNumber: '',
    estimatedDeliveryDate: ''
  });
  const [isSavingManageOrder, setIsSavingManageOrder] = useState(false);

  const [orderToCancel, setOrderToCancel] = useState(null);
  const [isCancellingOrder, setIsCancellingOrder] = useState(false);

  const [orderToRefund, setOrderToRefund] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);

  const [productToDelete, setProductToDelete] = useState(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [productForm, setProductForm] = useState({
    name: '',
    category: '',
    price: 29.99,
    stock: 50,
    image: '',
    badge: ''
  });

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    setAppliedSearch(searchTerm.trim());
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setAppliedSearch('');
  };

  const userName = localStorage.getItem('gymsync_user_name') || 'Guest User';
  const userRole = localStorage.getItem('gymsync_role') || 'User';
  const authToken = localStorage.getItem('gymsync_token');
  const canPurchase = can(userRole, 'store', 'purchase');
  const canManageStore = can(userRole, 'store_management', 'create_product');

  // Purely dynamic categories from Store Manager backend + live catalog (zero hardcoded list)
  const categoryItems = useMemo(() => {
    const map = new Map();
    dynamicCategories.forEach((c) => {
      if (c?.name) map.set(c.name, c.count || 0);
    });
    products.forEach((p) => {
      if (p?.category && !map.has(p.category)) {
        const count = products.filter((x) => x.category === p.category).length;
        map.set(p.category, count);
      }
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [dynamicCategories, products]);

  // Dynamic suggested filters derived from actual catalog data
  const suggestedFilters = useMemo(() => {
    const list = [];
    if (products.some((p) => (p.stock ?? 0) > 0)) {
      list.push({ id: 'in_stock', label: 'In Stock Only' });
    }
    if (products.some((p) => Number(p.rating) >= 4.5)) {
      list.push({ id: 'top_rated', label: 'Top Rated (4.5+)' });
    }
    if (products.some((p) => p.badge && String(p.badge).trim())) {
      list.push({ id: 'featured', label: 'Featured / Badge' });
    }
    const prices = products.map((p) => Number(p.price) || 0).filter((n) => n > 0).sort((a, b) => a - b);
    if (prices.length >= 2) {
      const budgetCutoff = Math.ceil(prices[Math.floor(prices.length / 2)]);
      list.push({ id: 'budget', label: `Under $${budgetCutoff}`, maxPrice: budgetCutoff });
    }
    return list;
  }, [products]);

  // Wishlist matched against live products so tab badge is always accurate
  const wishlistProducts = useMemo(() => {
    return products.filter((p) => wishlistIds.includes(p._id || p.id));
  }, [products, wishlistIds]);

  const activeFilterCount = selectedCategories.length + selectedSuggested.length;

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    if (authToken && canPurchase) fetchMyOrders();
    if (canManageStore && authToken) fetchAdminOrders();
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (managerMenuRef.current && !managerMenuRef.current.contains(e.target)) {
        setIsManagerMenuOpen(false);
      }
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(e.target)) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/store/categories');
      if (res.ok) {
        const data = await res.json();
        setDynamicCategories(Array.isArray(data?.categories) ? data.categories : []);
      }
    } catch (err) {
      console.error('Error fetching store categories:', err);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/store/products');
      if (res.ok) {
        const data = await res.json();
        setProducts(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching store products:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyOrders = async () => {
    try {
      const res = await fetch('/api/store/orders/mine', {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMyOrders(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Unable to load orders', err);
    }
  };

  const fetchAdminOrders = async () => {
    try {
      const res = await fetch('/api/store/orders', {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAdminOrders(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Unable to load store orders', err);
    }
  };

  const toggleWishlist = (productId, productName) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      localStorage.setItem('gymsync_store_wishlist', JSON.stringify(next));
      toast.info(exists ? `Removed ${productName} from wishlist` : `Saved ${productName} to wishlist`);
      return next;
    });
  };

  const toggleCategoryFilter = (catName) => {
    setSelectedCategories((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  const toggleSuggestedFilter = (filterId) => {
    setSelectedSuggested((prev) =>
      prev.includes(filterId) ? prev.filter((id) => id !== filterId) : [...prev, filterId]
    );
  };

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setSelectedSuggested([]);
    setSearchTerm('');
    setAppliedSearch('');
  };

  const filteredProducts = useMemo(() => {
    const source = activeView === 'wishlist' ? wishlistProducts : (Array.isArray(products) ? products : []);
    const budgetFilter = suggestedFilters.find((f) => f.id === 'budget');

    const base = source.filter((product) => {
      const matchesCategory =
        selectedCategories.length === 0 || selectedCategories.includes(product.category);
      const matchesSearch =
        !appliedSearch.trim() ||
        (product.name || '').toLowerCase().includes(appliedSearch.toLowerCase()) ||
        (product.category || '').toLowerCase().includes(appliedSearch.toLowerCase());

      let matchesSuggested = true;
      if (selectedSuggested.includes('in_stock') && (product.stock ?? 0) <= 0) matchesSuggested = false;
      if (selectedSuggested.includes('top_rated') && (Number(product.rating) || 0) < 4.5) matchesSuggested = false;
      if (selectedSuggested.includes('featured') && !(product.badge && String(product.badge).trim())) matchesSuggested = false;
      if (selectedSuggested.includes('budget') && budgetFilter && (Number(product.price) || 0) > budgetFilter.maxPrice) matchesSuggested = false;

      return matchesCategory && matchesSearch && matchesSuggested;
    });

    const sorted = [...base];
    switch (sortBy) {
      case 'price_asc':
        sorted.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
        break;
      case 'price_desc':
        sorted.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
        break;
      case 'rating':
        sorted.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
        break;
      case 'name':
        sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        break;
      case 'newest':
      default:
        sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        break;
    }
    return sorted;
  }, [products, wishlistProducts, activeView, selectedCategories, selectedSuggested, suggestedFilters, appliedSearch, sortBy]);

  const filteredMyOrders = useMemo(() => {
    if (orderStatusFilter === 'All') return myOrders;
    return myOrders.filter((o) => o.orderStatus === orderStatusFilter);
  }, [myOrders, orderStatusFilter]);

  const filteredAdminOrders = useMemo(() => {
    if (adminOrderFilter === 'All') return adminOrders;
    return adminOrders.filter((o) => o.orderStatus === adminOrderFilter);
  }, [adminOrders, adminOrderFilter]);

  const addToCart = (product, qty = 1) => {
    const id = product._id || product.id;
    const stock = typeof product.stock === 'number' ? product.stock : 99;
    if (stock <= 0) {
      toast.warn(`${product.name} is currently out of stock.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (existing) {
        const nextQty = Math.min(stock, existing.quantity + qty);
        if (nextQty === existing.quantity) {
          toast.info(`Maximum available stock (${stock}) reached for ${product.name}.`);
          return prev;
        }
        return prev.map((item) => (item.id === id ? { ...item, quantity: nextQty, stock } : item));
      }
      return [
        ...prev,
        {
          id,
          name: product.name,
          price: Number(product.price) || 0,
          image: product.image,
          stock,
          quantity: Math.min(stock, Math.max(1, qty))
        }
      ];
    });
    toast.success(`${product.name} added to cart!`);
  };

  const updateQuantity = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQ = item.quantity + delta;
          if (nextQ <= 0) return null;
          const maxStock = typeof item.stock === 'number' ? item.stock : 99;
          if (nextQ > maxStock) {
            toast.info(`Only ${maxStock} units available.`);
            return item;
          }
          return { ...item, quantity: nextQ };
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const cartTotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const cartItemCount = cart.reduce((total, item) => total + item.quantity, 0);

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    const role = (localStorage.getItem('gymsync_role') || '').toLowerCase();
    if (!authToken || role === 'guest') {
      toast.error('Please sign in to buy items from the GymSync Store.');
      return;
    }
    if (!shippingAddress.trim()) {
      toast.error('Please enter a valid shipping address');
      return;
    }

    setIsCheckoutFormOpen(false);
    setIsPaymentModalOpen(true);
  };

  const handleOrderFromPayment = async (paymentData) => {
    if (!paymentData) return;

    setLastOrderPayment(paymentData);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/store/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({
          items: cart.map((i) => ({
            id: i.id,
            productId: i.id,
            name: i.name,
            price: i.price,
            quantity: i.quantity
          })),
          totalAmount: Math.round(cartTotal * 100) / 100,
          shippingAddress: shippingAddress.trim(),
          paymentId: paymentData._id || paymentData.paymentId,
          guestName: guestInfo.name.trim(),
          guestEmail: guestInfo.email.trim(),
          guestPhone: guestInfo.phone.trim()
        })
      });

      if (res.ok) {
        const orderData = await res.json();
        setConfirmedOrder(orderData);
        setCart([]);
        setShippingAddress('');
        setGuestInfo({ name: '', email: '', phone: '' });
        setIsCartOpen(false);
        setIsOrderConfirmed(true);
        fetchProducts();
        if (authToken) fetchMyOrders();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.message || 'Failed to place order. Please try again.');
      }
    } catch {
      toast.error('Error submitting order. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openManageOrderModal = (order) => {
    setOrderToManage(order);
    setManageForm({
      orderStatus: order.orderStatus || 'Pending',
      courierName: order.courierName || '',
      trackingNumber: order.trackingNumber || '',
      estimatedDeliveryDate: order.estimatedDeliveryDate ? String(order.estimatedDeliveryDate).slice(0, 10) : ''
    });
  };

  const handleSaveManageOrder = async (e) => {
    e?.preventDefault();
    if (!orderToManage) return;
    setIsSavingManageOrder(true);
    try {
      const res = await fetch(`/api/store/orders/${orderToManage._id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          orderStatus: manageForm.orderStatus,
          courierName: manageForm.courierName,
          trackingNumber: manageForm.trackingNumber,
          estimatedDeliveryDate: manageForm.estimatedDeliveryDate,
          handledBy: userName
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success('Delivery details updated');
      setOrderToManage(null);
      fetchAdminOrders();
      if (canPurchase) fetchMyOrders();
    } catch (error) {
      toast.error(error.message || 'Could not update order');
    } finally {
      setIsSavingManageOrder(false);
    }
  };

  const reviewRefund = async (order, refundStatus) => {
    try {
      const res = await fetch(`/api/store/orders/${order._id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ orderStatus: order.orderStatus, refundStatus, handledBy: userName })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success(`Refund ${refundStatus.toLowerCase()}`);
      fetchAdminOrders();
      if (canPurchase) fetchMyOrders();
    } catch (error) {
      toast.error(error.message || 'Could not review refund');
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!orderToCancel) return;
    setIsCancellingOrder(true);
    try {
      const res = await fetch(`/api/store/orders/${orderToCancel._id}/cancel`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success('Order cancelled and stock restored');
      setOrderToCancel(null);
      fetchMyOrders();
      fetchProducts();
    } catch (error) {
      toast.error(error.message || 'Could not cancel order');
    } finally {
      setIsCancellingOrder(false);
    }
  };

  const handleSubmitRefund = async (e) => {
    e?.preventDefault();
    if (!orderToRefund) return;
    if (!refundReason.trim()) {
      toast.error('Please enter a reason for the refund.');
      return;
    }
    setIsSubmittingRefund(true);
    try {
      const res = await fetch(`/api/store/orders/${orderToRefund._id}/refund`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ reason: refundReason.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success('Refund request submitted');
      setOrderToRefund(null);
      setRefundReason('');
      fetchMyOrders();
    } catch (error) {
      toast.error(error.message || 'Could not request refund');
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/store/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken || ''}` },
        body: JSON.stringify({ ...productForm, createdBy: userName })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add product');
      if (data.status === 'Approved') {
        setProducts((prev) => [data, ...prev]);
        fetchCategories();
        toast.success('Product published to the Store!');
      } else {
        toast.info('Product submitted for admin approval.');
      }
      setIsAddModalOpen(false);
      setProductForm({ name: '', category: '', price: 29.99, stock: 50, image: '', badge: '' });
    } catch (err) {
      toast.error(err.message || 'Failed to add product');
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete) return;
    setIsDeletingProduct(true);
    try {
      const res = await fetch(`/api/store/products/${productToDelete.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken || ''}` }
      });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => (p._id || p.id) !== productToDelete.id));
        toast.info(`${productToDelete.name} removed from Store.`);
        setProductToDelete(null);
        setQuickViewProduct(null);
      } else {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to remove product');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to remove product');
    } finally {
      setIsDeletingProduct(false);
    }
  };

  const handleCopyCode = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Tracking code copied!');
  };

  const openQuickView = (product) => {
    setQuickViewProduct(product);
    setQuickViewQty(1);
  };

  return (
    <div className="store-page">
      <div className="store-shell">
        {/* Clean Header */}
        <header className="store-topbar glass-panel">
          <div className="store-brand">
            <h1>GymSync Store</h1>
            <p>Supplements, apparel &amp; training gear delivered to your door</p>
          </div>

          <div className="store-topbar-actions">
            {canPurchase && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setTrackingInitialCode('');
                  setIsTrackingModalOpen(true);
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Truck size={15} /> Track
              </button>
            )}

            {canManageStore && (
              <div className="store-manager-menu" ref={managerMenuRef}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setIsManagerMenuOpen((v) => !v)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <ClipboardList size={15} /> Manage <ChevronDown size={14} />
                </button>
                {isManagerMenuOpen && (
                  <div className="store-dropdown">
                    <button
                      type="button"
                      onClick={() => {
                        setIsManagerMenuOpen(false);
                        setIsAddModalOpen(true);
                      }}
                    >
                      <PlusCircle size={15} /> Add Product
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsManagerMenuOpen(false);
                        fetchAdminOrders();
                        setIsAdminOrdersOpen(true);
                      }}
                    >
                      <Package size={15} /> Manage Orders ({adminOrders.length})
                    </button>
                  </div>
                )}
              </div>
            )}

            {canPurchase && (
              <button
                type="button"
                className="store-cart-btn"
                onClick={() => setIsCartOpen(true)}
                aria-label="Open shopping cart"
              >
                <ShoppingCart size={18} />
                <span>Cart</span>
                {cartItemCount > 0 && <span className="store-cart-count">{cartItemCount}</span>}
              </button>
            )}
          </div>
        </header>

        {/* Organized Primary Navigation Tabs */}
        <div className="store-nav-row">
          <div className="store-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              className={`store-tab-btn ${activeView === 'shop' ? 'active' : ''}`}
              onClick={() => setActiveView('shop')}
            >
              <StoreIcon size={15} /> Shop
              <span className="store-tab-pill">{products.length}</span>
            </button>

            {canPurchase && (
              <button
                type="button"
                role="tab"
                className={`store-tab-btn ${activeView === 'wishlist' ? 'active' : ''}`}
                onClick={() => {
                  setActiveView('wishlist');
                  setSelectedCategories([]);
                  setSelectedSuggested([]);
                  setSearchTerm('');
                  setAppliedSearch('');
                }}
              >
                <Heart size={15} /> Wishlist
                <span className="store-tab-pill">{wishlistProducts.length}</span>
              </button>
            )}

            {canPurchase && authToken && (
              <button
                type="button"
                role="tab"
                className={`store-tab-btn ${activeView === 'orders' ? 'active' : ''}`}
                onClick={() => {
                  fetchMyOrders();
                  setActiveView('orders');
                }}
              >
                <Package size={15} /> My Orders
                <span className="store-tab-pill">{myOrders.length}</span>
              </button>
            )}
          </div>
        </div>

        {/* SHOP & WISHLIST VIEW */}
        {(activeView === 'shop' || activeView === 'wishlist') && (
          <>
            {/* Search, Sort & Category Toolbar */}
            <div className="store-toolbar glass-panel">
              <div className="store-toolbar-top">
                <form className="store-search-wrap" onSubmit={handleSearchSubmit}>
                  <Search size={17} className="store-search-icon" />
                  <input
                    type="text"
                    placeholder={activeView === 'wishlist' ? 'Search wishlist...' : 'Search products or categories...'}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  <div className="store-search-actions">
                    {(searchTerm || appliedSearch) && (
                      <button
                        type="button"
                        className="store-search-clear-btn"
                        onClick={handleClearSearch}
                        aria-label="Clear search"
                        title="Clear search"
                      >
                        <X size={15} />
                      </button>
                    )}
                    <button
                      type="submit"
                      className="store-search-send-btn"
                      aria-label="Search"
                      title="Search"
                    >
                      <Send size={14} />
                    </button>
                  </div>
                </form>

                <div className="store-controls-right">
                  {/* Single organized Filter popover (Suggested + Multi-Select Dynamic Categories) */}
                  <div className="store-filter-anchor" ref={filterPopoverRef}>
                    <button
                      type="button"
                      className={`store-filter-btn ${activeFilterCount > 0 ? 'has-active' : ''}`}
                      onClick={() => setIsFilterOpen((v) => !v)}
                    >
                      <SlidersHorizontal size={15} />
                      <span>Filter</span>
                      {activeFilterCount > 0 && (
                        <span className="store-filter-count">{activeFilterCount}</span>
                      )}
                    </button>

                    {isFilterOpen && (
                      <div className="store-filter-popover">
                        {suggestedFilters.length > 0 && (
                          <div>
                            <div className="store-filter-section-title" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <Sparkles size={13} /> Suggested Filters
                            </div>
                            <div className="store-suggested-grid">
                              {suggestedFilters.map((sf) => {
                                const isActive = selectedSuggested.includes(sf.id);
                                return (
                                  <button
                                    key={sf.id}
                                    type="button"
                                    className={`store-suggested-chip ${isActive ? 'active' : ''}`}
                                    onClick={() => toggleSuggestedFilter(sf.id)}
                                  >
                                    {isActive && <Check size={12} />}
                                    {sf.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div>
                          <div className="store-filter-section-title">
                            Categories (Multi-Select)
                          </div>
                          {categoryItems.length === 0 ? (
                            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                              No categories yet. Add products from Store Manager.
                            </p>
                          ) : (
                            <div className="store-checkbox-list">
                              {categoryItems.map((cat) => {
                                const checked = selectedCategories.includes(cat.name);
                                return (
                                  <label key={cat.name} className="store-checkbox-row">
                                    <span className="store-checkbox-left">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleCategoryFilter(cat.name)}
                                      />
                                      <span>{cat.name}</span>
                                    </span>
                                    <span className="store-checkbox-count">{cat.count}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="store-filter-footer">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={clearAllFilters}
                            disabled={activeFilterCount === 0 && !searchTerm}
                          >
                            Clear All
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setIsFilterOpen(false)}
                          >
                            Show {filteredProducts.length}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <select
                    className="store-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort products"
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="rating">Top Rated</option>
                    <option value="name">Name: A to Z</option>
                  </select>
                </div>
              </div>

              {(activeFilterCount > 0 || filteredProducts.length !== products.length) && (
                <div className="store-categories-row">
                  <div className="store-active-tags">
                    {selectedSuggested.map((id) => {
                      const label = suggestedFilters.find((s) => s.id === id)?.label || id;
                      return (
                        <span key={id} className="store-active-tag">
                          {label}
                          <button type="button" onClick={() => toggleSuggestedFilter(id)} aria-label={`Remove ${label}`}>
                            <X size={12} />
                          </button>
                        </span>
                      );
                    })}
                    {selectedCategories.map((cat) => (
                      <span key={cat} className="store-active-tag">
                        {cat}
                        <button type="button" onClick={() => toggleCategoryFilter(cat)} aria-label={`Remove ${cat}`}>
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                  <span className="store-result-count">
                    {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
              )}
            </div>

            {/* Product Grid */}
            {loading ? (
              <div className="store-grid">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="glass-panel" style={{ padding: '16px', borderRadius: '16px' }}>
                    <SkeletonLoader height="180px" borderRadius="12px" />
                    <div style={{ marginTop: '14px' }}>
                      <SkeletonLoader height="16px" width="75%" />
                      <div style={{ marginTop: '10px' }}>
                        <SkeletonLoader height="14px" width="40%" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="store-grid">
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((product) => {
                    const productId = product._id || product.id;
                    const stock = typeof product.stock === 'number' ? product.stock : 50;
                    const isOut = stock <= 0;
                    const isLow = stock > 0 && stock <= 5;
                    const isSaved = wishlistIds.includes(productId);

                    return (
                      <article key={productId} className="store-card glass-panel">
                        <div className="store-card-media" onClick={() => openQuickView(product)}>
                          <img src={product.image} alt={product.name} />
                          {product.badge && <span className="store-card-badge">{product.badge}</span>}
                          {isOut && <span className="store-card-stock-tag out">Out of Stock</span>}
                          {isLow && <span className="store-card-stock-tag low">Only {stock} left</span>}
                          {canPurchase && (
                            <button
                              type="button"
                              className="store-card-wish"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleWishlist(productId, product.name);
                              }}
                              title={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                            >
                              <Heart
                                size={16}
                                fill={isSaved ? '#ef4444' : 'none'}
                                color={isSaved ? '#ef4444' : '#ffffff'}
                              />
                            </button>
                          )}
                        </div>

                        <div className="store-card-body">
                          <div className="store-card-meta">
                            <span className="store-card-cat">{product.category}</span>
                            <span className="store-card-rating">
                              <Star size={13} fill="#f59e0b" color="#f59e0b" />
                              {(Number(product.rating) || 4.8).toFixed(1)}
                            </span>
                          </div>

                          <h3 className="store-card-title" onClick={() => openQuickView(product)}>
                            {product.name}
                          </h3>

                          <div className="store-card-footer">
                            <span className="store-card-price">${Number(product.price || 0).toFixed(2)}</span>
                            {canPurchase ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={isOut}
                                onClick={() => addToCart(product)}
                                style={{ whiteSpace: 'nowrap' }}
                              >
                                {isOut ? 'Sold Out' : 'Add to Cart'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => openQuickView(product)}
                              >
                                View
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <div className="store-empty glass-panel">
                    <Filter size={42} />
                    <h3>
                      {activeView === 'wishlist' ? 'Your wishlist is empty' : 'No products found'}
                    </h3>
                    <p>
                      {activeView === 'wishlist'
                        ? 'Save products you love by clicking the heart icon.'
                        : 'Try clearing your search or choosing a different category.'}
                    </p>
                    {activeView === 'wishlist' ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ marginTop: '12px' }}
                        onClick={() => setActiveView('shop')}
                      >
                        Browse Store
                      </button>
                    ) : (
                      (activeFilterCount > 0 || searchTerm) && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ marginTop: '12px' }}
                          onClick={clearAllFilters}
                        >
                          Reset Filters
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* MY ORDERS VIEW */}
        {activeView === 'orders' && (
          <div>
            <div className="store-toolbar glass-panel">
              <div className="store-categories-row">
                <div className="store-category-chips">
                  {ORDER_STATUS_TABS.map((st) => {
                    const count = st === 'All' ? myOrders.length : myOrders.filter((o) => o.orderStatus === st).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        className={`store-chip ${orderStatusFilter === st ? 'active' : ''}`}
                        onClick={() => setOrderStatusFilter(st)}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={fetchMyOrders}
                >
                  Refresh
                </button>
              </div>
            </div>

            {filteredMyOrders.length === 0 ? (
              <div className="store-empty glass-panel">
                <Package size={42} />
                <h3>No orders {orderStatusFilter !== 'All' ? `in "${orderStatusFilter}"` : 'yet'}</h3>
                <p>Items you purchase from the GymSync Store will appear here.</p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: '12px' }}
                  onClick={() => setActiveView('shop')}
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              <div className="store-orders-list">
                {filteredMyOrders.map((order) => (
                  <div key={order._id} className="store-order-card glass-panel">
                    <div className="store-order-head">
                      <div>
                        <strong style={{ fontSize: '1.02rem' }}>{order.orderId}</strong>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Placed {new Date(order.createdAt).toLocaleDateString()} · Payment:{' '}
                          <strong style={{ color: order.paymentStatus === 'Paid' ? '#10b981' : '#f59e0b' }}>
                            {order.paymentStatus}
                          </strong>
                        </div>
                      </div>
                      <span className={`store-status-pill ${getStatusClass(order.orderStatus)}`}>
                        {order.orderStatus}
                      </span>
                    </div>

                    <div className="store-order-items">
                      {(order.items || []).map((item, idx) => (
                        <div key={idx} className="store-order-item-row">
                          <span>
                            {item.name} × {item.quantity}
                          </span>
                          <strong>${((Number(item.price) || 0) * (Number(item.quantity) || 1)).toFixed(2)}</strong>
                        </div>
                      ))}
                      <div
                        className="store-order-item-row"
                        style={{ paddingTop: '6px', borderTop: '1px solid var(--card-border)', fontWeight: 700 }}
                      >
                        <span>Total</span>
                        <span style={{ color: 'var(--primary-accent, #3b82f6)' }}>
                          ${Number(order.totalAmount || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      <span>
                        <strong>Ship to:</strong> {order.shippingAddress}
                      </span>
                      {(order.courierName || order.trackingNumber) && (
                        <span>
                          <strong>Delivery:</strong> {order.courierName || 'Courier assigned'}
                          {order.trackingNumber && ` · #${order.trackingNumber}`}
                          {order.estimatedDeliveryDate &&
                            ` · ETA ${new Date(order.estimatedDeliveryDate).toLocaleDateString()}`}
                        </span>
                      )}
                      {order.refundStatus && order.refundStatus !== 'None' && (
                        <span>
                          <strong>Refund:</strong> {order.refundStatus}
                        </span>
                      )}
                    </div>

                    <div className="store-order-foot">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem' }}>
                        {order.trackingCode && (
                          <>
                            <span style={{ color: 'var(--text-secondary)' }}>Code:</span>
                            <code>{order.trackingCode}</code>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(order.trackingCode)}
                              title="Copy tracking code"
                              style={{ background: 'none', border: 'none', color: 'var(--primary-accent, #3b82f6)', cursor: 'pointer', padding: '2px' }}
                            >
                              <Copy size={14} />
                            </button>
                          </>
                        )}
                      </div>

                      <div className="store-order-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setTrackingInitialCode(order.trackingCode || order.orderId);
                            setIsTrackingModalOpen(true);
                          }}
                        >
                          <Truck size={14} /> Track
                        </button>
                        {order.refundStatus === 'None' && order.orderStatus !== 'Cancelled' && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setOrderToRefund(order);
                              setRefundReason('');
                            }}
                          >
                            Request Refund
                          </button>
                        )}
                        {['Pending', 'Processing'].includes(order.orderStatus) && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.4)' }}
                            onClick={() => setOrderToCancel(order)}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Product Quick View Modal */}
      <Modal
        isOpen={Boolean(quickViewProduct)}
        onClose={() => setQuickViewProduct(null)}
        title={quickViewProduct?.name || 'Product Details'}
        maxWidth="640px"
      >
        {quickViewProduct && (
          <div className="store-quickview">
            <img src={quickViewProduct.image} alt={quickViewProduct.name} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="store-card-cat">{quickViewProduct.category}</span>
                <span className="store-card-rating">
                  <Star size={14} fill="#f59e0b" color="#f59e0b" />
                  {(Number(quickViewProduct.rating) || 4.8).toFixed(1)}
                </span>
              </div>

              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>
                ${Number(quickViewProduct.price || 0).toFixed(2)}
              </div>

              <div style={{ fontSize: '0.88rem', color: (quickViewProduct.stock ?? 0) > 0 ? '#10b981' : '#ef4444', fontWeight: 600 }}>
                {(quickViewProduct.stock ?? 0) > 0
                  ? `${quickViewProduct.stock} units in stock`
                  : 'Currently out of stock'}
              </div>

              {canPurchase && (quickViewProduct.stock ?? 0) > 0 && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Quantity:</span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setQuickViewQty((q) => Math.max(1, q - 1))}
                    >
                      <Minus size={14} />
                    </button>
                    <strong style={{ minWidth: '24px', textAlign: 'center' }}>{quickViewQty}</strong>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        setQuickViewQty((q) => Math.min(quickViewProduct.stock ?? 99, q + 1))
                      }
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary w-100"
                    style={{ marginTop: '6px' }}
                    onClick={() => {
                      addToCart(quickViewProduct, quickViewQty);
                      setQuickViewProduct(null);
                    }}
                  >
                    Add {quickViewQty} to Cart · ${(Number(quickViewProduct.price || 0) * quickViewQty).toFixed(2)}
                  </button>
                </>
              )}

              {canManageStore && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ marginTop: '8px', color: '#ef4444', borderColor: 'rgba(239,68,68,0.4)' }}
                  onClick={() =>
                    setProductToDelete({
                      id: quickViewProduct._id || quickViewProduct.id,
                      name: quickViewProduct.name
                    })
                  }
                >
                  <Trash2 size={14} /> Remove from Catalog
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Admin Add Product Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add Store Inventory Product">
        <form onSubmit={handleAddProduct} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Product Name</label>
            <input
              type="text"
              required
              className="search-input"
              value={productForm.name}
              onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Category</label>
              <input
                type="text"
                required
                list="store-dynamic-categories"
                placeholder="Type or choose a category"
                className="search-input"
                value={productForm.category}
                onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
              />
              <datalist id="store-dynamic-categories">
                {categoryItems.map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Badge (optional)</label>
              <input
                type="text"
                placeholder="e.g. Best Seller"
                className="search-input"
                value={productForm.badge}
                onChange={(e) => setProductForm({ ...productForm, badge: e.target.value })}
              />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Price ($)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                className="search-input"
                value={productForm.price}
                onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Stock Quantity</label>
              <input
                type="number"
                min="0"
                required
                className="search-input"
                value={productForm.stock}
                onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Product Image URL</label>
            <input
              type="url"
              required
              placeholder="https://..."
              className="search-input"
              value={productForm.image}
              onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ marginTop: '6px' }}>
            Save Product
          </button>
        </form>
      </Modal>

      {/* Manage Store Orders Modal */}
      <Modal
        isOpen={isAdminOrdersOpen}
        onClose={() => setIsAdminOrdersOpen(false)}
        title="Manage Store Orders"
        maxWidth="680px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="store-category-chips">
            {ORDER_STATUS_TABS.map((st) => {
              const count = st === 'All' ? adminOrders.length : adminOrders.filter((o) => o.orderStatus === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  className={`store-chip ${adminOrderFilter === st ? 'active' : ''}`}
                  onClick={() => setAdminOrderFilter(st)}
                >
                  {st} ({count})
                </button>
              );
            })}
          </div>

          <div style={{ display: 'grid', gap: '10px', maxHeight: '460px', overflowY: 'auto' }}>
            {filteredAdminOrders.map((order) => (
              <div key={order._id} className="glass-panel" style={{ padding: '14px', borderRadius: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <strong>{order.orderId} · {order.userName}</strong>
                  <span className={`store-status-pill ${getStatusClass(order.orderStatus)}`}>
                    {order.orderStatus}
                  </span>
                </div>
                <p style={{ margin: '6px 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  ${Number(order.totalAmount || 0).toFixed(2)} · Payment: {order.paymentStatus} ·{' '}
                  {order.refundStatus === 'Requested'
                    ? `Refund requested: ${order.refundReason || 'No reason given'}`
                    : `Refund: ${order.refundStatus || 'None'}`}
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => openManageOrderModal(order)}>
                    Delivery / Status
                  </button>
                  {order.refundStatus === 'Requested' && (
                    <>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => reviewRefund(order, 'Approved')}>
                        Approve Refund
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" style={{ color: '#ef4444' }} onClick={() => reviewRefund(order, 'Rejected')}>
                        Reject Refund
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {filteredAdminOrders.length === 0 && (
              <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '24px' }}>
                No orders matching "{adminOrderFilter}".
              </p>
            )}
          </div>
        </div>
      </Modal>

      {/* Shopping Cart Modal */}
      <Modal isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} title={`Your Cart (${cartItemCount})`}>
        {cart.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px' }}>
            <ShoppingCart size={44} color="var(--text-secondary)" style={{ marginBottom: '12px' }} />
            <p style={{ color: 'var(--text-secondary)', marginBottom: '18px' }}>Your cart is empty.</p>
            <button type="button" className="btn btn-outline" onClick={() => setIsCartOpen(false)}>
              Continue Shopping
            </button>
          </div>
        ) : (
          <div>
            <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
              {cart.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    marginBottom: '14px',
                    paddingBottom: '12px',
                    borderBottom: '1px solid var(--card-border)'
                  }}
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    style={{ width: '52px', height: '52px', objectFit: 'cover', borderRadius: '8px' }}
                  />
                  <div style={{ flex: 1 }}>
                    <h4 style={{ margin: '0 0 4px', fontSize: '0.94rem' }}>{item.name}</h4>
                    <span style={{ color: 'var(--primary-accent, #3b82f6)', fontWeight: 700 }}>
                      ${item.price.toFixed(2)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => updateQuantity(item.id, -1)}>
                      <Minus size={14} />
                    </button>
                    <span style={{ minWidth: '20px', textAlign: 'center', fontWeight: 600 }}>{item.quantity}</span>
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => updateQuantity(item.id, 1)}>
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => removeFromCart(item.id)}
                      title="Remove item"
                      style={{ color: '#ef4444', borderColor: 'transparent', padding: '4px' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--card-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '14px', fontSize: '1.1rem', fontWeight: 700 }}>
                <span>Total:</span>
                <span style={{ color: 'var(--primary-accent, #3b82f6)' }}>${cartTotal.toFixed(2)}</span>
              </div>
              <button
                type="button"
                className="btn btn-primary w-100"
                onClick={() => {
                  setIsCartOpen(false);
                  setIsCheckoutFormOpen(true);
                }}
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Checkout Form Modal */}
      <Modal
        isOpen={isCheckoutFormOpen}
        onClose={() => setIsCheckoutFormOpen(false)}
        title={authToken ? 'Shipping Details' : 'Guest Checkout'}
      >
        <form onSubmit={handleCheckoutSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {!authToken && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', background: 'rgba(59, 130, 246, 0.08)', borderRadius: '8px', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#38bdf8' }}>Contact Information</span>
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={guestInfo.name}
                onChange={(e) => setGuestInfo({ ...guestInfo, name: e.target.value })}
                className="search-input"
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input
                  type="email"
                  required
                  placeholder="Email Address *"
                  value={guestInfo.email}
                  onChange={(e) => setGuestInfo({ ...guestInfo, email: e.target.value })}
                  className="search-input"
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={guestInfo.phone}
                  onChange={(e) => setGuestInfo({ ...guestInfo, phone: e.target.value })}
                  className="search-input"
                />
              </div>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', fontWeight: 600 }}>
              Shipping Address *
            </label>
            <textarea
              rows={3}
              required
              placeholder="Enter full street address, city, postal code..."
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                background: 'var(--card-bg)',
                border: '1px solid var(--card-border)',
                color: 'var(--text-primary)'
              }}
            />
          </div>

          <button type="submit" className="btn btn-primary w-100" disabled={isSubmitting}>
            {isSubmitting ? 'Processing...' : `Continue to Payment ($${cartTotal.toFixed(2)})`}
          </button>
        </form>
      </Modal>

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        amount={cartTotal}
        title="Select Payment Method"
        gymName="GymSync Store"
        paymentType="StoreOrder"
        guestName={guestInfo.name}
        guestEmail={guestInfo.email}
        guestPhone={guestInfo.phone}
        onPaymentRecorded={handleOrderFromPayment}
      />

      {/* Order Confirmation Modal */}
      <Modal
        isOpen={isOrderConfirmed}
        onClose={() => setIsOrderConfirmed(false)}
        title={lastOrderPayment?.status === 'Completed' ? 'Order Confirmed!' : 'Payment Submitted'}
      >
        <div style={{ textAlign: 'center', padding: '18px' }}>
          <Check size={52} color="#10b981" style={{ marginBottom: '12px' }} />
          <h3>
            {lastOrderPayment?.status === 'Completed'
              ? 'Thank you for your order!'
              : 'Your order is awaiting payment approval.'}
          </h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
            {lastOrderPayment?.status === 'Completed'
              ? 'Your payment has been completed and your order is being prepared for delivery.'
              : 'Your payment proof has been received and your order is pending verification.'}
          </p>

          {confirmedOrder?.trackingCode && (
            <div style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', padding: '14px', borderRadius: '10px', marginBottom: '18px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                Order Tracking Code
              </span>
              <strong style={{ fontSize: '1.25rem', color: '#38bdf8', letterSpacing: '1px' }}>
                {confirmedOrder.trackingCode}
              </strong>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '12px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleCopyCode(confirmedOrder.trackingCode)}
                >
                  Copy Code
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setTrackingInitialCode(confirmedOrder.trackingCode);
                    setIsOrderConfirmed(false);
                    setIsTrackingModalOpen(true);
                  }}
                >
                  Track Order
                </button>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setIsOrderConfirmed(false);
                if (authToken) {
                  fetchMyOrders();
                  setActiveView('orders');
                }
              }}
            >
              View My Orders
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setIsOrderConfirmed(false)}>
              Back to Store
            </button>
          </div>
        </div>
      </Modal>

      <TrackingModal
        isOpen={isTrackingModalOpen}
        onClose={() => setIsTrackingModalOpen(false)}
        initialCode={trackingInitialCode}
      />

      {/* Manage Order Modal */}
      <Modal
        isOpen={!!orderToManage}
        onClose={() => setOrderToManage(null)}
        title={`Manage Order - ${orderToManage?.orderId || ''}`}
      >
        <form onSubmit={handleSaveManageOrder} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Order Status</label>
            <select
              className="search-input"
              value={manageForm.orderStatus}
              onChange={(e) => setManageForm({ ...manageForm, orderStatus: e.target.value })}
            >
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Courier Name</label>
            <input
              type="text"
              className="search-input"
              placeholder="e.g. TCS, Leopards, DHL"
              value={manageForm.courierName}
              onChange={(e) => setManageForm({ ...manageForm, courierName: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Tracking Number</label>
            <input
              type="text"
              className="search-input"
              placeholder="e.g. TRK987654321"
              value={manageForm.trackingNumber}
              onChange={(e) => setManageForm({ ...manageForm, trackingNumber: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600 }}>Estimated Delivery Date</label>
            <input
              type="date"
              className="search-input"
              value={manageForm.estimatedDeliveryDate}
              onChange={(e) => setManageForm({ ...manageForm, estimatedDeliveryDate: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
            <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setOrderToManage(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={isSavingManageOrder}>
              {isSavingManageOrder ? 'Saving...' : 'Save Details'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Refund Request Modal */}
      <Modal
        isOpen={!!orderToRefund}
        onClose={() => setOrderToRefund(null)}
        title={`Request Refund - ${orderToRefund?.orderId || ''}`}
      >
        <form onSubmit={handleSubmitRefund} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', fontWeight: 600 }}>
              Reason for Refund
            </label>
            <textarea
              rows={4}
              required
              className="search-input"
              style={{ width: '100%', padding: '10px', resize: 'vertical' }}
              placeholder="Please describe why you are requesting a refund for this order..."
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setOrderToRefund(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={isSubmittingRefund}>
              {isSubmittingRefund ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Order ConfirmDialog (fixed prop names: onClose, isDanger) */}
      <ConfirmDialog
        isOpen={!!orderToCancel}
        title="Cancel Order"
        message={`Are you sure you want to cancel order ${orderToCancel?.orderId}? This action cannot be reversed.`}
        confirmText="Cancel Order"
        isDanger={true}
        loading={isCancellingOrder}
        onConfirm={handleConfirmCancelOrder}
        onClose={() => setOrderToCancel(null)}
      />

      {/* Delete Product ConfirmDialog (fixed prop names: onClose, isDanger) */}
      <ConfirmDialog
        isOpen={!!productToDelete}
        title="Remove Product"
        message={`Are you sure you want to remove "${productToDelete?.name}" from the store inventory?`}
        confirmText="Remove Product"
        isDanger={true}
        loading={isDeletingProduct}
        onConfirm={handleConfirmDeleteProduct}
        onClose={() => setProductToDelete(null)}
      />
    </div>
  );
};

export default Store;

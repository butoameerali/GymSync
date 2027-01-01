import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import {
  CheckCircle2,
  ClipboardList,
  Heart,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Trash2,
  Truck,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AppButton,
  EmptyState,
  FilterChip,
  FormField,
  LoadingView,
  ModalSheet,
  SegmentedTabs,
  StatusBadge,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPost, apiPut, getSafeImageUrl } from '../services/api';
import { asArray, formatCurrency, formatShortDate } from '../utils/format';

interface ProductItem {
  _id: string;
  name: string;
  price: number;
  category?: string;
  description?: string;
  image?: string;
  imageUrl?: string;
  badge?: string;
  stock?: number;
  status?: string;
  createdAt?: string;
}

interface OrderItem {
  _id: string;
  orderId?: string;
  trackingCode?: string;
  orderStatus?: string;
  refundStatus?: string;
  totalAmount?: number;
  shippingAddress?: string;
  courierName?: string;
  trackingNumber?: string;
  estimatedDeliveryDate?: string;
  createdAt?: string;
  items?: Array<{ name?: string; quantity?: number; price?: number }>;
}

interface PaymentCfg {
  method: string;
  isEnabled?: boolean;
  accountNumber?: string;
  bankDetails?: string;
  notes?: string;
}

interface CartEntry {
  product: ProductItem;
  quantity: number;
}

const WISHLIST_KEY = 'gymsync_store_wishlist';
const ORDER_STATUS_TABS = ['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as const;
const SUGGESTED_FILTERS = ['In Stock', 'Featured', 'Under Rs. 3,000'] as const;
type SortKey = 'newest' | 'price_asc' | 'price_desc' | 'name';

function statusTone(status?: string): 'warning' | 'primary' | 'cyan' | 'success' | 'danger' | 'muted' {
  switch (status) {
    case 'Pending':
      return 'warning';
    case 'Processing':
      return 'primary';
    case 'Shipped':
      return 'cyan';
    case 'Delivered':
      return 'success';
    case 'Cancelled':
      return 'danger';
    default:
      return 'muted';
  }
}

export default function StoreScreen() {
  const colors = useTheme();
  const { user, userName, isGuest } = useAuth();

  const [activeView, setActiveView] = useState<'shop' | 'orders' | 'wishlist'>('shop');
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<Array<{ name: string; count: number }>>([]);
  const [myOrders, setMyOrders] = useState<OrderItem[]>([]);
  const [paymentConfigs, setPaymentConfigs] = useState<PaymentCfg[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [query, setQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSuggested, setSelectedSuggested] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [filterOpen, setFilterOpen] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');

  // Cart & Modals
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [quickProduct, setQuickProduct] = useState<ProductItem | null>(null);
  const [quickQty, setQuickQty] = useState(1);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [shippingAddress, setShippingAddress] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [txRef, setTxRef] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderItem | null>(null);

  // Tracking
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackCode, setTrackCode] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<OrderItem | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  // Refund
  const [refundOrderId, setRefundOrderId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const loadStore = useCallback(async () => {
    try {
      const [prodRes, catRes, cfgRes, wlRaw] = await Promise.all([
        apiGet<ProductItem[] | { products?: ProductItem[] }>('/store/products').catch(() => []),
        apiGet<{ categories?: Array<{ name: string; count: number }> }>('/store/categories').catch(() => ({ categories: [] })),
        apiGet<PaymentCfg[] | { configs?: PaymentCfg[] }>('/payments/config').catch(() => []),
        AsyncStorage.getItem(WISHLIST_KEY).catch(() => null),
      ]);
      const pList = asArray<ProductItem>(prodRes, 'products').filter(
        (p) => !p.status || p.status === 'Approved'
      );
      setProducts(pList);
      setCategories(Array.isArray(catRes?.categories) ? catRes.categories : []);
      setPaymentConfigs(asArray<PaymentCfg>(cfgRes, 'configs'));
      if (wlRaw) {
        try {
          const parsed = JSON.parse(wlRaw);
          if (Array.isArray(parsed)) setWishlistIds(parsed);
        } catch {
          // ignore
        }
      }
      if (!isGuest) {
        apiGet<OrderItem[] | { orders?: OrderItem[] }>('/store/orders/mine')
          .then((o) => setMyOrders(asArray<OrderItem>(o, 'orders')))
          .catch(() => {});
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest]);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  const toggleWishlist = async (productId: string) => {
    setWishlistIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const categoryNames = useMemo(() => {
    const s = new Set<string>();
    for (const c of categories) if (c.name) s.add(c.name);
    for (const p of products) if (p.category) s.add(p.category);
    return Array.from(s);
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const base = activeView === 'wishlist'
      ? products.filter((p) => wishlistIds.includes(p._id))
      : products;

    const list = base.filter((p) => {
      if (selectedCategories.length > 0 && !selectedCategories.includes(p.category || '')) return false;
      if (selectedSuggested.includes('In Stock') && typeof p.stock === 'number' && p.stock <= 0) return false;
      if (selectedSuggested.includes('Featured') && !p.badge) return false;
      if (selectedSuggested.includes('Under Rs. 3,000') && Number(p.price || 0) > 3000) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hit =
          p.name?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.price || 0) - Number(b.price || 0);
      if (sortBy === 'price_desc') return Number(b.price || 0) - Number(a.price || 0);
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
      return 0;
    });
    return sorted;
  }, [activeView, products, query, selectedCategories, selectedSuggested, sortBy, wishlistIds]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'All') return myOrders;
    return myOrders.filter((o) => o.orderStatus === orderStatusFilter);
  }, [myOrders, orderStatusFilter]);

  const addToCart = (product: ProductItem, qty = 1) => {
    if (typeof product.stock === 'number' && product.stock <= 0) {
      Alert.alert('Out of Stock', 'This item is currently out of stock.');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.product._id === product._id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + qty };
        return copy;
      }
      return [...prev, { product, quantity: qty }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.product._id === productId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const totalCount = cart.reduce((s, c) => s + c.quantity, 0);
  const totalAmount = cart.reduce((s, c) => s + Number(c.product.price || 0) * c.quantity, 0);

  const availableMethods = useMemo(() => {
    const enabled = paymentConfigs
      .filter((c) => c.isEnabled !== false && ['Cash', 'JazzCash', 'Easypaisa', 'BankTransfer'].includes(c.method))
      .map((c) => c.method);
    return enabled.length > 0 ? enabled : ['Cash', 'JazzCash', 'Easypaisa', 'BankTransfer'];
  }, [paymentConfigs]);

  const selectedPayCfg = paymentConfigs.find((c) => c.method === paymentMethod);

  const handleCheckoutSubmit = async () => {
    if (cart.length === 0) return;
    if (!shippingAddress.trim()) {
      Alert.alert('Address Required', 'Enter your delivery address.');
      return;
    }
    if (isGuest && (!guestName.trim() || !guestPhone.trim())) {
      Alert.alert('Contact Info Required', 'Please provide your name and phone number.');
      return;
    }
    if (paymentMethod !== 'Cash' && !txRef.trim()) {
      Alert.alert('Transaction Reference', 'Enter the payment TID / reference number.');
      return;
    }

    setPlacingOrder(true);
    try {
      const paymentId = `STORE-${Date.now()}`;
      // Backend requires a valid Payment record before POST /store/orders
      if (!isGuest) {
        await apiPost('/payments', {
          paymentId,
          paymentType: 'StoreOrder',
          paymentMethod,
          amount: totalAmount,
          transactionRef: txRef.trim(),
          customerEmail: user?.email || '',
          customerPhone: guestPhone.trim(),
        });
      }

      const order = await apiPost<OrderItem>('/store/orders', {
        items: cart.map((c) => ({
          productId: c.product._id,
          name: c.product.name,
          price: c.product.price,
          quantity: c.quantity,
        })),
        totalAmount,
        shippingAddress: shippingAddress.trim(),
        paymentId,
        ...(isGuest
          ? { guestName: guestName.trim(), guestEmail: guestEmail.trim(), guestPhone: guestPhone.trim() }
          : { userName }),
      });

      setCart([]);
      setTxRef('');
      setShippingAddress('');
      setCheckoutOpen(false);
      setCartOpen(false);
      setConfirmedOrder(order);
      if (!isGuest) loadStore();
    } catch (err) {
      Alert.alert(
        'Checkout Notice',
        err instanceof Error
          ? err.message
          : 'Could not complete order. Guest checkout may require signing in for payment verification.'
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleTrackOrder = async () => {
    const code = trackCode.trim();
    if (!code) return;
    setTrackingLoading(true);
    try {
      const res = await apiGet<OrderItem>(`/store/track/${encodeURIComponent(code)}`);
      setTrackedOrder(res);
    } catch (err) {
      setTrackedOrder(null);
      Alert.alert('Not Found', err instanceof Error ? err.message : 'No order found for that code.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleCancelOrder = (orderId: string) => {
    Alert.alert('Cancel Order', 'Are you sure you want to cancel this order?', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel Order',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiPut(`/store/orders/${orderId}/cancel`, {});
            loadStore();
          } catch (err) {
            Alert.alert('Error', err instanceof Error ? err.message : 'Could not cancel order');
          }
        },
      },
    ]);
  };

  const handleSubmitRefund = async () => {
    if (!refundOrderId) return;
    try {
      await apiPut(`/store/orders/${refundOrderId}/refund`, { reason: refundReason.trim() });
      setRefundOrderId(null);
      setRefundReason('');
      Alert.alert('Refund Requested', 'Our team will review your refund request shortly.');
      loadStore();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not request refund');
    }
  };

  const activeFilterCount = selectedCategories.length + selectedSuggested.length;

  if (loading) return <LoadingView message="Loading GymSync Store..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.headerControls}>
        <SegmentedTabs
          tabs={[
            { key: 'shop', label: 'Shop' },
            { key: 'orders', label: 'Orders', badge: myOrders.length },
            { key: 'wishlist', label: 'Saved', badge: wishlistIds.length },
          ]}
          value={activeView}
          onChange={setActiveView}
        />

        {activeView === 'orders' ? (
          <View style={styles.trackBar}>
            <AppButton
              label="Track by Code"
              variant="outline"
              size="sm"
              icon={<Truck size={15} color={colors.text} />}
              onPress={() => {
                setTrackedOrder(null);
                setTrackOpen(true);
              }}
              style={{ alignSelf: 'flex-start' }}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {ORDER_STATUS_TABS.map((st) => (
                <FilterChip
                  key={st}
                  label={st}
                  active={orderStatusFilter === st}
                  onPress={() => setOrderStatusFilter(st)}
                />
              ))}
            </ScrollView>
          </View>
        ) : (
          <View style={styles.searchRow}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              <Search size={16} color={colors.textSecondary} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search supplements, gear, apparel..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')}>
                  <X size={16} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
            <Pressable
              onPress={() => setFilterOpen(true)}
              style={[
                styles.filterBtn,
                {
                  backgroundColor: activeFilterCount > 0 ? colors.primarySoft : colors.backgroundElement,
                  borderColor: activeFilterCount > 0 ? colors.primary : colors.border,
                },
              ]}
            >
              <SlidersHorizontal size={17} color={activeFilterCount > 0 ? colors.primary : colors.text} />
            </Pressable>
          </View>
        )}
      </View>

      {activeView === 'orders' ? (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadStore(); }} />}
          renderItem={({ item }) => (
            <View
              style={[
                styles.orderCard,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.orderCode, { color: colors.text }]}>
                    {item.trackingCode || item.orderId || `#${item._id.slice(-6)}`}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                    {formatShortDate(item.createdAt)}
                  </Text>
                </View>
                <StatusBadge label={item.orderStatus || 'Pending'} tone={statusTone(item.orderStatus)} />
              </View>
              {(item.items || []).map((line, i) => (
                <Text key={i} style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                  {line.quantity || 1}× {line.name || 'Item'} — {formatCurrency((line.price || 0) * (line.quantity || 1))}
                </Text>
              ))}
              <View style={[styles.rowBetween, { marginTop: 4 }]}>
                <Text style={{ color: colors.success, fontWeight: '900', fontSize: 15 }}>
                  Total: {formatCurrency(item.totalAmount)}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {item.trackingCode ? (
                    <AppButton
                      label="Track"
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        setTrackCode(item.trackingCode!);
                        setTrackedOrder(item);
                        setTrackOpen(true);
                      }}
                    />
                  ) : null}
                  {['Pending', 'Processing'].includes(item.orderStatus || '') ? (
                    <AppButton
                      label="Cancel"
                      size="sm"
                      variant="danger"
                      onPress={() => handleCancelOrder(item._id)}
                    />
                  ) : item.orderStatus === 'Delivered' && item.refundStatus !== 'Requested' && item.refundStatus !== 'Approved' ? (
                    <AppButton
                      label="Refund"
                      size="sm"
                      variant="secondary"
                      onPress={() => setRefundOrderId(item._id)}
                    />
                  ) : null}
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<ClipboardList size={24} color={colors.primary} />}
              title={isGuest ? 'Track Your Guest Order' : 'No Orders Yet'}
              message={isGuest ? 'Use Track by Code above or sign in to view your history.' : 'Your placed store orders will appear here.'}
            />
          }
        />
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item._id}
          numColumns={2}
          columnWrapperStyle={{ gap: 10 }}
          contentContainerStyle={[styles.gridList, totalCount > 0 && { paddingBottom: 92 }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadStore(); }} />}
          renderItem={({ item }) => {
            const wished = wishlistIds.includes(item._id);
            const outOfStock = typeof item.stock === 'number' && item.stock <= 0;
            const img = getSafeImageUrl(item.image || item.imageUrl);
            return (
              <Pressable
                onPress={() => {
                  setQuickProduct(item);
                  setQuickQty(1);
                }}
                style={[
                  styles.prodCard,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                <View style={styles.imgWrap}>
                  <Image source={{ uri: img }} style={styles.prodImg} contentFit="cover" />
                  <Pressable
                    onPress={() => toggleWishlist(item._id)}
                    hitSlop={8}
                    style={[styles.wishBtn, { backgroundColor: colors.glassBg }]}
                  >
                    <Heart
                      size={15}
                      color={wished ? colors.danger : colors.textSecondary}
                      fill={wished ? colors.danger : 'transparent'}
                    />
                  </Pressable>
                  {item.badge ? (
                    <View style={[styles.badgeOverlay, { backgroundColor: colors.primary }]}>
                      <Text style={styles.badgeOverlayText}>{item.badge}</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.prodBody}>
                  <Text style={[styles.prodCat, { color: colors.textMuted }]} numberOfLines={1}>
                    {item.category || 'Gear'}
                  </Text>
                  <Text style={[styles.prodName, { color: colors.text }]} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.prodPrice, { color: colors.success }]}>
                      {formatCurrency(item.price)}
                    </Text>
                    <Pressable
                      onPress={() => addToCart(item, 1)}
                      disabled={outOfStock}
                      style={[
                        styles.addCircle,
                        { backgroundColor: outOfStock ? colors.cardLight : colors.primary },
                      ]}
                    >
                      <Plus size={15} color={outOfStock ? colors.textMuted : '#fff'} />
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon={<ShoppingBag size={24} color={colors.purple} />}
              title={activeView === 'wishlist' ? 'No Saved Items' : 'No Products Found'}
              message="Try clearing filters or browsing all categories."
            />
          }
        />
      )}

      {/* Floating Cart Bar */}
      {totalCount > 0 ? (
        <Pressable
          onPress={() => setCartOpen(true)}
          style={[styles.cartBar, { backgroundColor: colors.primary }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ShoppingCart size={18} color="#fff" />
            <Text style={styles.cartBarText}>{totalCount} item{totalCount === 1 ? '' : 's'}</Text>
          </View>
          <Text style={styles.cartBarTotal}>{formatCurrency(totalAmount)} • Checkout</Text>
        </Pressable>
      ) : null}

      {/* Filter Modal */}
      <ModalSheet
        visible={filterOpen}
        title="Filter & Sort Store"
        onClose={() => setFilterOpen(false)}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton
              label="Clear"
              variant="outline"
              onPress={() => {
                setSelectedCategories([]);
                setSelectedSuggested([]);
                setSortBy('newest');
              }}
              style={{ flex: 1 }}
            />
            <AppButton label="Apply" onPress={() => setFilterOpen(false)} style={{ flex: 2 }} />
          </View>
        }
      >
        <Text style={[styles.secLbl, { color: colors.textSecondary }]}>SORT BY</Text>
        <View style={styles.chipWrap}>
          {([
            { k: 'newest', l: 'Newest' },
            { k: 'price_asc', l: 'Price: Low → High' },
            { k: 'price_desc', l: 'Price: High → Low' },
            { k: 'name', l: 'Name A–Z' },
          ] as Array<{ k: SortKey; l: string }>).map((s) => (
            <FilterChip key={s.k} label={s.l} active={sortBy === s.k} onPress={() => setSortBy(s.k)} />
          ))}
        </View>
        <Text style={[styles.secLbl, { color: colors.textSecondary }]}>CATEGORIES</Text>
        <View style={styles.chipWrap}>
          {categoryNames.map((cat) => {
            const active = selectedCategories.includes(cat);
            return (
              <FilterChip
                key={cat}
                label={cat}
                active={active}
                onPress={() =>
                  setSelectedCategories((prev) =>
                    active ? prev.filter((c) => c !== cat) : [...prev, cat]
                  )
                }
              />
            );
          })}
        </View>
        <Text style={[styles.secLbl, { color: colors.textSecondary }]}>SUGGESTED</Text>
        <View style={styles.chipWrap}>
          {SUGGESTED_FILTERS.map((s) => {
            const active = selectedSuggested.includes(s);
            return (
              <FilterChip
                key={s}
                label={s}
                active={active}
                onPress={() =>
                  setSelectedSuggested((prev) =>
                    active ? prev.filter((x) => x !== s) : [...prev, s]
                  )
                }
              />
            );
          })}
        </View>
      </ModalSheet>

      {/* Quick View Product Modal */}
      <ModalSheet
        visible={Boolean(quickProduct)}
        title={quickProduct?.name || ''}
        subtitle={quickProduct?.category}
        onClose={() => setQuickProduct(null)}
        footer={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.qtyRow}>
              <Pressable
                onPress={() => setQuickQty((q) => Math.max(1, q - 1))}
                style={[styles.qtyBtn, { borderColor: colors.border }]}
              >
                <Minus size={14} color={colors.text} />
              </Pressable>
              <Text style={{ color: colors.text, fontWeight: '800', minWidth: 20, textAlign: 'center' }}>
                {quickQty}
              </Text>
              <Pressable
                onPress={() => setQuickQty((q) => q + 1)}
                style={[styles.qtyBtn, { borderColor: colors.border }]}
              >
                <Plus size={14} color={colors.text} />
              </Pressable>
            </View>
            <AppButton
              label={`Add • ${formatCurrency((quickProduct?.price || 0) * quickQty)}`}
              onPress={() => {
                if (quickProduct) addToCart(quickProduct, quickQty);
                setQuickProduct(null);
              }}
              style={{ flex: 1 }}
            />
          </View>
        }
      >
        {quickProduct ? (
          <>
            <Image
              source={{ uri: getSafeImageUrl(quickProduct.image || quickProduct.imageUrl) }}
              style={{ width: '100%', height: 210, borderRadius: 14 }}
              contentFit="cover"
            />
            <View style={styles.rowBetween}>
              <Text style={{ color: colors.success, fontSize: 22, fontWeight: '900' }}>
                {formatCurrency(quickProduct.price)}
              </Text>
              <StatusBadge
                label={typeof quickProduct.stock === 'number' ? `${quickProduct.stock} in stock` : 'In Stock'}
                tone={typeof quickProduct.stock === 'number' && quickProduct.stock <= 0 ? 'danger' : 'success'}
              />
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
              {quickProduct.description || 'Official GymSync Store product backed by quality guarantee.'}
            </Text>
          </>
        ) : null}
      </ModalSheet>

      {/* Cart Sheet */}
      <ModalSheet
        visible={cartOpen && !checkoutOpen}
        title="Your Cart"
        subtitle={`${totalCount} items`}
        onClose={() => setCartOpen(false)}
        footer={
          <AppButton
            label={`Proceed to Checkout • ${formatCurrency(totalAmount)}`}
            onPress={() => setCheckoutOpen(true)}
          />
        }
      >
        {cart.map((entry) => (
          <View
            key={entry.product._id}
            style={[styles.cartRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
                {entry.product.name}
              </Text>
              <Text style={{ color: colors.success, fontWeight: '800', fontSize: 13 }}>
                {formatCurrency(entry.product.price * entry.quantity)}
              </Text>
            </View>
            <View style={styles.qtyRow}>
              <Pressable onPress={() => updateQty(entry.product._id, -1)} style={[styles.qtyBtn, { borderColor: colors.border }]}>
                {entry.quantity === 1 ? <Trash2 size={14} color={colors.danger} /> : <Minus size={14} color={colors.text} />}
              </Pressable>
              <Text style={{ color: colors.text, fontWeight: '800', minWidth: 18, textAlign: 'center' }}>
                {entry.quantity}
              </Text>
              <Pressable onPress={() => updateQty(entry.product._id, 1)} style={[styles.qtyBtn, { borderColor: colors.border }]}>
                <Plus size={14} color={colors.text} />
              </Pressable>
            </View>
          </View>
        ))}
      </ModalSheet>

      {/* Checkout & Payment Sheet */}
      <ModalSheet
        visible={checkoutOpen}
        title="Checkout & Payment"
        subtitle={`Total: ${formatCurrency(totalAmount)}`}
        onClose={() => setCheckoutOpen(false)}
        footer={
          <AppButton
            label={`Place Order • ${formatCurrency(totalAmount)}`}
            onPress={handleCheckoutSubmit}
            loading={placingOrder}
          />
        }
      >
        {isGuest ? (
          <>
            <FormField label="Full Name" inputProps={{ value: guestName, onChangeText: setGuestName, placeholder: 'Your name' }} />
            <FormField label="Email" inputProps={{ value: guestEmail, onChangeText: setGuestEmail, placeholder: 'email@example.com', keyboardType: 'email-address' }} />
            <FormField label="Phone" inputProps={{ value: guestPhone, onChangeText: setGuestPhone, placeholder: '03XX-XXXXXXX', keyboardType: 'phone-pad' }} />
          </>
        ) : null}
        <FormField
          label="Delivery Address"
          inputProps={{ value: shippingAddress, onChangeText: setShippingAddress, multiline: true, placeholder: 'House, Street, Area, City' }}
        />
        <Text style={[styles.secLbl, { color: colors.textSecondary }]}>PAYMENT METHOD</Text>
        <View style={styles.chipWrap}>
          {availableMethods.map((m) => (
            <FilterChip key={m} label={m} active={paymentMethod === m} onPress={() => setPaymentMethod(m)} />
          ))}
        </View>
        {selectedPayCfg?.accountNumber ? (
          <View style={[styles.payInfoBox, { backgroundColor: colors.primarySoft }]}>
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12.5 }}>
              Account: {selectedPayCfg.accountNumber}
            </Text>
            {selectedPayCfg.notes ? (
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{selectedPayCfg.notes}</Text>
            ) : null}
          </View>
        ) : null}
        {paymentMethod !== 'Cash' ? (
          <FormField
            label="Transaction Reference / TID"
            inputProps={{ value: txRef, onChangeText: setTxRef, placeholder: 'Enter payment reference ID' }}
          />
        ) : null}
      </ModalSheet>

      {/* Order Confirmed Modal */}
      <ModalSheet
        visible={Boolean(confirmedOrder)}
        title="Order Confirmed!"
        onClose={() => setConfirmedOrder(null)}
        footer={<AppButton label="Done" onPress={() => setConfirmedOrder(null)} />}
      >
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 10 }}>
          <CheckCircle2 size={44} color={colors.success} />
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'center' }}>
            Thank you for ordering from GymSync Store
          </Text>
          {confirmedOrder?.trackingCode ? (
            <View style={[styles.codeBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
              <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                TRACKING CODE
              </Text>
              <Text style={{ color: colors.primary, fontSize: 20, fontWeight: '900' }}>
                {confirmedOrder.trackingCode}
              </Text>
            </View>
          ) : null}
        </View>
      </ModalSheet>

      {/* Order Tracking Modal */}
      <ModalSheet
        visible={trackOpen}
        title="Track Order"
        onClose={() => setTrackOpen(false)}
        footer={<AppButton label="Look Up Order" onPress={handleTrackOrder} loading={trackingLoading} />}
      >
        <FormField
          label="Tracking Code or Order ID"
          inputProps={{ value: trackCode, onChangeText: setTrackCode, placeholder: 'GS-ORD-XXXXXX', autoCapitalize: 'characters' }}
        />
        {trackedOrder ? (
          <View style={[styles.payInfoBox, { backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border }]}>
            <View style={styles.rowBetween}>
              <Package size={18} color={colors.primary} />
              <StatusBadge label={trackedOrder.orderStatus || 'Pending'} tone={statusTone(trackedOrder.orderStatus)} />
            </View>
            <Text style={{ color: colors.text, fontWeight: '800' }}>
              {trackedOrder.trackingCode || trackedOrder.orderId}
            </Text>
            {trackedOrder.courierName ? (
              <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                Courier: {trackedOrder.courierName} {trackedOrder.trackingNumber || ''}
              </Text>
            ) : null}
            {trackedOrder.estimatedDeliveryDate ? (
              <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                ETA: {formatShortDate(trackedOrder.estimatedDeliveryDate)}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ModalSheet>

      {/* Refund Modal */}
      <ModalSheet
        visible={Boolean(refundOrderId)}
        title="Request Refund"
        onClose={() => setRefundOrderId(null)}
        footer={<AppButton label="Submit Request" onPress={handleSubmitRefund} />}
      >
        <FormField
          label="Reason for Refund"
          inputProps={{ value: refundReason, onChangeText: setRefundReason, multiline: true, placeholder: 'Describe the issue with your order...' }}
        />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerControls: { padding: 14, paddingBottom: 8, gap: 10 },
  trackBar: { gap: 8 },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterBtn: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 10 },
  gridList: { padding: 14, gap: 10 },
  prodCard: { flex: 1, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  imgWrap: { position: 'relative' },
  prodImg: { width: '100%', height: 136 },
  wishBtn: { position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  badgeOverlay: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  badgeOverlayText: { color: '#fff', fontSize: 9.5, fontWeight: '800' },
  prodBody: { padding: 10, gap: 4 },
  prodCat: { fontSize: 10.5, fontWeight: '700', textTransform: 'uppercase' },
  prodName: { fontSize: 13.5, fontWeight: '800', minHeight: 35 },
  prodPrice: { fontSize: 14, fontWeight: '900' },
  addCircle: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  orderCard: { borderRadius: 14, borderWidth: 1, padding: 13, gap: 6 },
  orderCode: { fontSize: 15, fontWeight: '900' },
  cartBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 18,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cartBarText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  cartBarTotal: { color: '#fff', fontSize: 14, fontWeight: '900' },
  secLbl: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cartRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  payInfoBox: { borderRadius: 12, padding: 12, gap: 4 },
  codeBox: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center', gap: 3 },
});

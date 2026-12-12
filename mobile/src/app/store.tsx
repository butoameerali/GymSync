import { Image } from 'expo-image';
import {
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';

interface ProductItem {
  _id: string;
  name: string;
  price: number;
  category?: string;
  description?: string;
  imageUrl?: string;
  stock?: number;
}

interface CartEntry {
  product: ProductItem;
  quantity: number;
}

export default function StoreScreen() {
  const colors = useTheme();
  const { userName, isGuest } = useAuth();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [shippingAddress, setShippingAddress] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      const data = await apiRequest<ProductItem[] | { products?: ProductItem[] }>(
        '/store/products'
      );
      setProducts(Array.isArray(data) ? data : data?.products || []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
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
  }, [products, selectedCategory, query]);

  const addToCart = (product: ProductItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.product._id === product._id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.product._id === productId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const totalCount = cart.reduce((s, c) => s + c.quantity, 0);
  const totalAmount = cart.reduce((s, c) => s + (c.product.price || 0) * c.quantity, 0);

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    if (isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to place a store order.');
      return;
    }
    if (!shippingAddress.trim()) {
      Alert.alert('Address Required', 'Please enter a delivery address.');
      return;
    }
    setPlacingOrder(true);
    try {
      await apiRequest('/store/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: userName || 'Member',
          shippingAddress: shippingAddress.trim(),
          items: cart.map((c) => ({
            productId: c.product._id,
            name: c.product.name,
            price: c.product.price,
            quantity: c.quantity,
          })),
          totalAmount,
        }),
      });
      setCart([]);
      setShippingAddress('');
      setCartOpen(false);
      Alert.alert('Order Placed', 'Your GymSync Store order has been submitted!');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to place order');
    } finally {
      setPlacingOrder(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.controlsWrap}>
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
            placeholderTextColor={colors.textSecondary}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')}>
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: active ? colors.primary : colors.backgroundElement,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.catText, { color: active ? '#ffffff' : colors.textSecondary }]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item._id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.list, totalCount > 0 && { paddingBottom: 90 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadProducts();
            }}
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setSelectedProduct(item)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: colors.border,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={styles.thumb} contentFit="cover" />
            ) : (
              <View style={styles.iconBox}>
                <ShoppingBag size={22} color="#a855f7" />
              </View>
            )}
            <View style={styles.meta}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={[styles.cat, { color: colors.textSecondary }]} numberOfLines={1}>
                {item.category || 'Fitness Gear'}
              </Text>
              <Text style={styles.price}>${Number(item.price || 0).toFixed(2)}</Text>
            </View>
            <Pressable
              onPress={() => addToCart(item)}
              style={[styles.addBtn, { backgroundColor: colors.primary }]}
            >
              <Plus size={16} color="#ffffff" />
            </Pressable>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No store products match your filter.
          </Text>
        }
      />

      {totalCount > 0 ? (
        <Pressable
          onPress={() => setCartOpen(true)}
          style={[styles.cartBar, { backgroundColor: colors.primary }]}
        >
          <View style={styles.cartBarLeft}>
            <ShoppingCart size={18} color="#ffffff" />
            <Text style={styles.cartBarText}>
              {totalCount} {totalCount === 1 ? 'item' : 'items'} in cart
            </Text>
          </View>
          <Text style={styles.cartBarTotal}>${totalAmount.toFixed(2)} • Checkout</Text>
        </Pressable>
      ) : null}

      {/* Product Detail Modal */}
      <Modal visible={Boolean(selectedProduct)} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={2}>
                {selectedProduct?.name}
              </Text>
              <Pressable onPress={() => setSelectedProduct(null)}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            {selectedProduct?.imageUrl ? (
              <Image
                source={{ uri: selectedProduct.imageUrl }}
                style={styles.modalImg}
                contentFit="cover"
              />
            ) : null}
            <Text style={[styles.cat, { color: colors.secondary, marginBottom: 6 }]}>
              {selectedProduct?.category || 'Fitness Gear'}
            </Text>
            <Text style={[styles.detailDesc, { color: colors.textSecondary }]}>
              {selectedProduct?.description || 'Official GymSync Store merchandise.'}
            </Text>
            <View style={styles.modalFooter}>
              <Text style={styles.modalPrice}>
                ${Number(selectedProduct?.price || 0).toFixed(2)}
              </Text>
              <Pressable
                onPress={() => {
                  if (selectedProduct) addToCart(selectedProduct);
                  setSelectedProduct(null);
                }}
                style={[styles.checkoutBtn, { backgroundColor: colors.primary, flex: 1 }]}
              >
                <Text style={styles.checkoutText}>Add to Cart</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cart & Checkout Modal */}
      <Modal visible={cartOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Your Cart</Text>
              <Pressable onPress={() => setCartOpen(false)}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 10 }}>
              {cart.map((entry) => (
                <View
                  key={entry.product._id}
                  style={[
                    styles.cartRow,
                    { backgroundColor: colors.inputBg, borderColor: colors.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                      {entry.product.name}
                    </Text>
                    <Text style={styles.price}>
                      ${(entry.product.price * entry.quantity).toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.qtyRow}>
                    <Pressable
                      onPress={() => updateQty(entry.product._id, -1)}
                      style={[styles.qtyBtn, { borderColor: colors.border }]}
                    >
                      {entry.quantity === 1 ? (
                        <Trash2 size={14} color="#ef4444" />
                      ) : (
                        <Minus size={14} color={colors.text} />
                      )}
                    </Pressable>
                    <Text style={[styles.qtyText, { color: colors.text }]}>{entry.quantity}</Text>
                    <Pressable
                      onPress={() => updateQty(entry.product._id, 1)}
                      style={[styles.qtyBtn, { borderColor: colors.border }]}
                    >
                      <Plus size={14} color={colors.text} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </ScrollView>

            <TextInput
              value={shippingAddress}
              onChangeText={setShippingAddress}
              placeholder="Delivery address..."
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.addrInput,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />

            <Pressable
              onPress={handlePlaceOrder}
              disabled={placingOrder}
              style={[styles.checkoutBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.checkoutText}>
                {placingOrder ? 'Placing Order...' : `Place Order ($${totalAmount.toFixed(2)})`}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  controlsWrap: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6, gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  catRow: { gap: 8 },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  catText: { fontSize: 12, fontWeight: '700' },
  list: { padding: 14, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: 'rgba(168, 85, 247, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontSize: 14, fontWeight: '700' },
  cat: { fontSize: 12, fontWeight: '600' },
  price: { color: '#10b981', fontSize: 14, fontWeight: '800' },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { textAlign: 'center', padding: 28, fontSize: 13 },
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
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  cartBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cartBarText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  cartBarTotal: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', flex: 1 },
  modalImg: { width: '100%', height: 180, borderRadius: 14 },
  detailDesc: { fontSize: 13, lineHeight: 20 },
  modalFooter: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4 },
  modalPrice: { color: '#10b981', fontSize: 20, fontWeight: '800' },
  checkoutBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: { fontSize: 14, fontWeight: '800', minWidth: 18, textAlign: 'center' },
  addrInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
});

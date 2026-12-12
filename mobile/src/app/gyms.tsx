import {
  Building2,
  Calendar,
  CheckCircle2,
  MapPin,
  Search,
  Sparkles,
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

interface PricingPlan {
  label?: string;
  durationUnit?: string;
  price?: number;
}

interface GymItem {
  _id: string;
  name: string;
  gymType?: string;
  description?: string;
  isFree?: boolean;
  pricingPlans?: PricingPlan[];
  city?: string;
  address?: string;
  monthlyFee?: number;
  facilities?: string[];
  equipmentList?: string[];
  openingHours?: string;
  contactPhone?: string;
}

type FilterMode = 'all' | 'free' | 'paid';

export default function ExploreGymsScreen() {
  const colors = useTheme();
  const { isGuest } = useAuth();
  const [gyms, setGyms] = useState<GymItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedGym, setSelectedGym] = useState<GymItem | null>(null);
  const [tourNote, setTourNote] = useState('');
  const [submittingTour, setSubmittingTour] = useState(false);

  const loadGyms = useCallback(async () => {
    try {
      const data = await apiRequest<GymItem[] | { gyms?: GymItem[] }>('/gyms');
      setGyms(Array.isArray(data) ? data : data?.gyms || []);
    } catch {
      setGyms([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadGyms();
  }, [loadGyms]);

  const getPriceLabel = (item: GymItem) => {
    if (item.isFree) return 'Free';
    if (item.pricingPlans && item.pricingPlans.length > 0) {
      const p = item.pricingPlans[0];
      return p.price === 0 ? 'Free' : `Rs. ${p.price}/${p.durationUnit || 'plan'}`;
    }
    if (item.monthlyFee) return `Rs. ${item.monthlyFee}/mo`;
    return 'Free';
  };

  const filteredGyms = useMemo(() => {
    return gyms.filter((g) => {
      const priceLabel = getPriceLabel(g);
      if (filterMode === 'free' && priceLabel !== 'Free') return false;
      if (filterMode === 'paid' && priceLabel === 'Free') return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hit =
          g.name?.toLowerCase().includes(q) ||
          g.city?.toLowerCase().includes(q) ||
          g.address?.toLowerCase().includes(q) ||
          g.gymType?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [gyms, filterMode, query]);

  const handleRequestTour = async () => {
    if (!selectedGym) return;
    if (isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to request a gym tour.');
      return;
    }
    setSubmittingTour(true);
    try {
      await apiRequest(`/gyms/${selectedGym._id}/tour-request`, {
        method: 'POST',
        body: JSON.stringify({
          preferredDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
          notes: tourNote.trim() || 'Interested in visiting the facility.',
        }),
      });
      Alert.alert('Tour Requested', `Your visit request for ${selectedGym.name} has been sent.`);
      setTourNote('');
      setSelectedGym(null);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not send tour request');
    } finally {
      setSubmittingTour(false);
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
            placeholder="Search gyms by name, city, or type..."
            placeholderTextColor={colors.textSecondary}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')}>
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {(['all', 'free', 'paid'] as FilterMode[]).map((mode) => {
            const active = filterMode === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => setFilterMode(mode)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? colors.primary : colors.backgroundElement,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? '#ffffff' : colors.textSecondary },
                  ]}
                >
                  {mode === 'all' ? 'All Gyms' : mode === 'free' ? 'Free Access' : 'Membership'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={filteredGyms}
        keyExtractor={(item) => item._id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadGyms();
            }}
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setSelectedGym(item)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View style={styles.iconBox}>
              <Building2 size={22} color="#10b981" />
            </View>
            <View style={styles.meta}>
              <View style={styles.topRow}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={styles.priceBadge}>
                  <Text style={styles.price}>{getPriceLabel(item)}</Text>
                </View>
              </View>
              {item.gymType ? (
                <Text style={[styles.typeBadge, { color: colors.secondary }]} numberOfLines={1}>
                  {item.gymType}
                </Text>
              ) : null}
              <View style={styles.locRow}>
                <MapPin size={12} color={colors.textSecondary} />
                <Text style={[styles.loc, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.city || item.address || 'Location'}
                </Text>
              </View>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No partner gyms match your search.
          </Text>
        }
      />

      <Modal visible={Boolean(selectedGym)} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleWrap}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {selectedGym?.name}
                </Text>
                {selectedGym?.gymType ? (
                  <Text style={[styles.modalSub, { color: colors.secondary }]}>
                    {selectedGym.gymType}
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={() => setSelectedGym(null)} style={styles.closeBtn}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody} contentContainerStyle={{ gap: 14 }}>
              <View style={styles.locRow}>
                <MapPin size={14} color={colors.textSecondary} />
                <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                  {[selectedGym?.address, selectedGym?.city].filter(Boolean).join(', ') ||
                    'Address available on request'}
                </Text>
              </View>

              {selectedGym?.description ? (
                <Text style={[styles.detailText, { color: colors.text }]}>
                  {selectedGym.description}
                </Text>
              ) : null}

              {selectedGym?.pricingPlans && selectedGym.pricingPlans.length > 0 ? (
                <View style={styles.sectionBox}>
                  <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                    MEMBERSHIP PLANS
                  </Text>
                  {selectedGym.pricingPlans.map((p, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.planRow,
                        { backgroundColor: colors.inputBg, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.planName, { color: colors.text }]}>
                        {p.label || p.durationUnit || 'Plan'}
                      </Text>
                      <Text style={styles.price}>
                        {p.price === 0 ? 'Free' : `Rs. ${p.price}`}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {selectedGym?.facilities && selectedGym.facilities.length > 0 ? (
                <View style={styles.sectionBox}>
                  <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                    FACILITIES
                  </Text>
                  <View style={styles.chipWrap}>
                    {selectedGym.facilities.map((f, i) => (
                      <View
                        key={i}
                        style={[
                          styles.facilityChip,
                          { backgroundColor: colors.inputBg, borderColor: colors.border },
                        ]}
                      >
                        <CheckCircle2 size={12} color="#10b981" />
                        <Text style={[styles.chipText, { color: colors.text }]}>{f}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              <View style={styles.sectionBox}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  BOOK A FACILITY TOUR
                </Text>
                <TextInput
                  value={tourNote}
                  onChangeText={setTourNote}
                  placeholder="Optional note or preferred time..."
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.tourInput,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
                <Pressable
                  onPress={handleRequestTour}
                  disabled={submittingTour}
                  style={[styles.tourBtn, { backgroundColor: colors.primary }]}
                >
                  <Calendar size={16} color="#ffffff" />
                  <Text style={styles.tourBtnText}>
                    {submittingTour ? 'Sending...' : 'Request Free Tour'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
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
  filterRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: { fontSize: 12, fontWeight: '700' },
  list: { padding: 14, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flex: 1, minWidth: 0, gap: 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 15, fontWeight: '800', flex: 1 },
  typeBadge: { fontSize: 12, fontWeight: '600' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  loc: { fontSize: 12, flex: 1 },
  priceBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  price: { color: '#10b981', fontSize: 12, fontWeight: '800' },
  empty: { textAlign: 'center', padding: 28, fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    maxHeight: '85%',
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitleWrap: { flex: 1, gap: 2 },
  modalTitle: { fontSize: 19, fontWeight: '800' },
  modalSub: { fontSize: 13, fontWeight: '700' },
  closeBtn: { padding: 4 },
  modalBody: { flexGrow: 0 },
  detailText: { fontSize: 13, lineHeight: 20 },
  sectionBox: { gap: 8 },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  planRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  planName: { fontSize: 14, fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  facilityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: '600' },
  tourInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  tourBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  tourBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
});

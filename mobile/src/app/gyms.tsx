import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { Href, useRouter } from 'expo-router';
import {
  Building2,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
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
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MapMarker, WebMapView } from '../components/common/WebMapView';
import {
  AppButton,
  EmptyState,
  FilterChip,
  LoadingView,
  ModalSheet,
  StatusBadge,
} from '../components/ui/Primitives';
import { useTheme } from '../hooks/use-theme';
import { apiGet, getSafeImageUrl } from '../services/api';
import { asArray, formatCurrency, haversineKm } from '../utils/format';

interface GymItem {
  _id: string;
  id?: string;
  name: string;
  gymType?: string;
  description?: string;
  city?: string;
  location?: string;
  address?: string;
  monthlyFee?: number;
  hourlyRate?: number;
  bookingMode?: string;
  offersYearlyPlan?: boolean;
  isFree?: boolean;
  rating?: number;
  averageRating?: number;
  reviewCount?: number;
  photos?: string[];
  photoUrl?: string;
  coverPhoto?: string;
  facilities?: string[];
  activeOffers?: Array<{ title?: string }>;
  femaleTrainerAvailable?: boolean;
  femaleFriendly?: boolean;
  trainerIncluded?: boolean;
  trainerPolicy?: { guidanceTrainer?: boolean; personalTrainer?: boolean };
  coordinates?: { lat?: number; lng?: number; latitude?: number; longitude?: number };
  lat?: number;
  lng?: number;
  latitude?: number;
  longitude?: number;
}

type SortKey = 'nearest' | 'cheapest' | 'price_desc' | 'rating';

function getGymCoords(g: GymItem): { lat: number; lng: number } | null {
  const lat = Number(g.coordinates?.lat ?? g.coordinates?.latitude ?? g.lat ?? g.latitude);
  const lng = Number(g.coordinates?.lng ?? g.coordinates?.longitude ?? g.lng ?? g.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
    return { lat, lng };
  }
  return null;
}

export default function ExploreGymsScreen() {
  const colors = useTheme();
  const router = useRouter();

  const [gyms, setGyms] = useState<GymItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [sortBy, setSortBy] = useState<SortKey>('nearest');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  // Filters
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedArea, setSelectedArea] = useState('All');
  const [priceMode, setPriceMode] = useState<'all' | 'free' | 'paid'>('all');
  const [onlyFemaleTrainer, setOnlyFemaleTrainer] = useState(false);
  const [onlyTrainer, setOnlyTrainer] = useState(false);
  const [onlyOffers, setOnlyOffers] = useState(false);
  const [onlyYearly, setOnlyYearly] = useState(false);
  const [minRating, setMinRating] = useState(0);

  const loadGyms = useCallback(async () => {
    try {
      const data = await apiGet<GymItem[] | { gyms?: GymItem[] }>('/gyms');
      setGyms(asArray<GymItem>(data, 'gyms'));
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

  const handleLocate = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Denied', 'Allow location access to sort gyms by distance.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setSortBy('nearest');
    } catch {
      Alert.alert('Location Error', 'Could not determine your location right now.');
    } finally {
      setLocating(false);
    }
  };

  const areas = useMemo(() => {
    const s = new Set<string>(['All']);
    for (const g of gyms) {
      if (g.city?.trim()) s.add(g.city.trim());
    }
    return Array.from(s).slice(0, 12);
  }, [gyms]);

  const activeFilterCount =
    (selectedArea !== 'All' ? 1 : 0) +
    (priceMode !== 'all' ? 1 : 0) +
    (onlyFemaleTrainer ? 1 : 0) +
    (onlyTrainer ? 1 : 0) +
    (onlyOffers ? 1 : 0) +
    (onlyYearly ? 1 : 0) +
    (minRating > 0 ? 1 : 0);

  const enrichedGyms = useMemo(() => {
    const filtered = gyms
      .map((g) => {
        const coords = getGymCoords(g);
        const distanceKm =
          userCoords && coords ? haversineKm(userCoords.lat, userCoords.lng, coords.lat, coords.lng) : null;
        const rating = Number(g.averageRating ?? g.rating ?? 0);
        const fee = Number(g.monthlyFee ?? 0);
        const isFree = Boolean(g.isFree || (fee === 0 && !g.hourlyRate));
        return { ...g, coords, distanceKm, ratingVal: rating, feeVal: fee, isFreeVal: isFree };
      })
      .filter((g) => {
        if (selectedArea !== 'All' && (g.city || '').toLowerCase() !== selectedArea.toLowerCase()) return false;
        if (priceMode === 'free' && !g.isFreeVal) return false;
        if (priceMode === 'paid' && g.isFreeVal) return false;
        if (onlyFemaleTrainer && !g.femaleTrainerAvailable) return false;
        if (onlyTrainer && !(g.trainerIncluded || g.trainerPolicy?.guidanceTrainer || g.trainerPolicy?.personalTrainer)) return false;
        if (onlyOffers && !(Array.isArray(g.activeOffers) && g.activeOffers.length > 0)) return false;
        if (onlyYearly && !g.offersYearlyPlan) return false;
        if (minRating > 0 && g.ratingVal < minRating) return false;
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          const hit =
            g.name?.toLowerCase().includes(q) ||
            g.city?.toLowerCase().includes(q) ||
            g.location?.toLowerCase().includes(q) ||
            g.address?.toLowerCase().includes(q) ||
            g.gymType?.toLowerCase().includes(q) ||
            (g.facilities || []).some((f) => f.toLowerCase().includes(q));
          if (!hit) return false;
        }
        return true;
      });

    filtered.sort((a, b) => {
      if (sortBy === 'cheapest') return a.feeVal - b.feeVal;
      if (sortBy === 'price_desc') return b.feeVal - a.feeVal;
      if (sortBy === 'rating') return b.ratingVal - a.ratingVal;
      if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
      if (a.distanceKm != null) return -1;
      if (b.distanceKm != null) return 1;
      return 0;
    });

    return filtered;
  }, [gyms, minRating, onlyFemaleTrainer, onlyOffers, onlyTrainer, onlyYearly, priceMode, query, selectedArea, sortBy, userCoords]);

  const mapMarkers: MapMarker[] = useMemo(
    () =>
      enrichedGyms
        .filter((g) => g.coords)
        .map((g) => ({
          id: g._id || g.id || g.name,
          lat: g.coords!.lat,
          lng: g.coords!.lng,
          title: g.name,
          subtitle: g.bookingMode === 'SlotLocked' && g.hourlyRate
            ? `${formatCurrency(g.hourlyRate)}/hr`
            : g.isFreeVal
            ? 'Free Access'
            : `${formatCurrency(g.feeVal)}/mo`,
        })),
    [enrichedGyms]
  );

  const resetFilters = () => {
    setSelectedArea('All');
    setPriceMode('all');
    setOnlyFemaleTrainer(false);
    setOnlyTrainer(false);
    setOnlyOffers(false);
    setOnlyYearly(false);
    setMinRating(0);
  };

  if (loading) return <LoadingView message="Finding partner gyms..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.controlsWrap}>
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
              placeholder="Search gyms, city, facilities..."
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
              styles.iconSquare,
              {
                backgroundColor: activeFilterCount > 0 ? colors.primarySoft : colors.backgroundElement,
                borderColor: activeFilterCount > 0 ? colors.primary : colors.border,
              },
            ]}
          >
            <SlidersHorizontal size={17} color={activeFilterCount > 0 ? colors.primary : colors.text} />
            {activeFilterCount > 0 ? (
              <View style={[styles.badgeDot, { backgroundColor: colors.primary }]}>
                <Text style={styles.badgeText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </Pressable>

          <Pressable
            onPress={handleLocate}
            disabled={locating}
            style={[
              styles.iconSquare,
              {
                backgroundColor: userCoords ? colors.successSoft : colors.backgroundElement,
                borderColor: userCoords ? colors.success : colors.border,
              },
            ]}
          >
            <LocateFixed size={17} color={userCoords ? colors.success : colors.text} />
          </Pressable>
        </View>

        <View style={styles.subBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
            {([
              { key: 'nearest', label: 'Nearest' },
              { key: 'cheapest', label: 'Lowest Fee' },
              { key: 'price_desc', label: 'Highest Fee' },
              { key: 'rating', label: 'Top Rated' },
            ] as Array<{ key: SortKey; label: string }>).map((s) => (
              <FilterChip
                key={s.key}
                label={s.label}
                active={sortBy === s.key}
                onPress={() => setSortBy(s.key)}
              />
            ))}
          </ScrollView>

          <Pressable
            onPress={() => setViewMode((v) => (v === 'list' ? 'map' : 'list'))}
            style={[styles.mapToggle, { backgroundColor: colors.primary }]}
          >
            {viewMode === 'list' ? <MapIcon size={15} color="#fff" /> : <List size={15} color="#fff" />}
            <Text style={styles.mapToggleText}>{viewMode === 'list' ? 'Map' : 'List'}</Text>
          </Pressable>
        </View>
      </View>

      {viewMode === 'map' ? (
        <View style={styles.mapContainer}>
          <WebMapView
            markers={mapMarkers}
            userCoords={userCoords}
            height={420}
            onMarkerPress={(id) => router.push(`/gym/${encodeURIComponent(id)}` as Href)}
          />
          <Text style={[styles.mapHint, { color: colors.textSecondary }]}>
            {mapMarkers.length} partner facilities pinned. Tap a marker to view details &amp; book.
          </Text>
        </View>
      ) : (
        <FlatList
          data={enrichedGyms}
          keyExtractor={(item, idx) => item._id || item.id || `gym-${idx}`}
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
          renderItem={({ item }) => {
            const cover = getSafeImageUrl(item.coverPhoto || item.photoUrl || item.photos?.[0]);
            const gymId = item._id || item.id || '';
            const priceLabel =
              item.bookingMode === 'SlotLocked' && item.hourlyRate
                ? `${formatCurrency(item.hourlyRate)}/hr`
                : item.isFreeVal
                ? 'Free'
                : `${formatCurrency(item.feeVal)}/mo`;

            return (
              <Pressable
                onPress={() => router.push(`/gym/${encodeURIComponent(gymId)}` as Href)}
                style={[
                  styles.card,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                <Image source={{ uri: cover }} style={styles.cover} contentFit="cover" />
                <View style={styles.cardBody}>
                  <View style={styles.topRow}>
                    <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <StatusBadge label={priceLabel} tone="success" />
                  </View>

                  <View style={styles.metaRow}>
                    <MapPin size={12} color={colors.textSecondary} />
                    <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                      {[item.city || item.location, item.distanceKm != null ? `${item.distanceKm.toFixed(1)} km` : null]
                        .filter(Boolean)
                        .join(' • ') || 'Location listed inside'}
                    </Text>
                    {item.ratingVal > 0 ? (
                      <View style={styles.ratingRow}>
                        <Star size={12} color={colors.warning} fill={colors.warning} />
                        <Text style={[styles.ratingText, { color: colors.text }]}>
                          {item.ratingVal.toFixed(1)}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.badgesRow}>
                    {item.gymType ? <StatusBadge label={item.gymType} tone="primary" /> : null}
                    {item.bookingMode === 'SlotLocked' ? (
                      <StatusBadge label="Hourly Booking" tone="cyan" />
                    ) : null}
                    {item.femaleTrainerAvailable ? (
                      <StatusBadge label="Female Trainer" tone="purple" />
                    ) : null}
                    {Array.isArray(item.activeOffers) && item.activeOffers.length > 0 ? (
                      <StatusBadge label="Offers" tone="warning" />
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon={<Building2 size={24} color={colors.success} />}
              title="No Gyms Found"
              message="Try clearing some filters or expanding your search."
              actionLabel={activeFilterCount > 0 ? 'Reset Filters' : undefined}
              onAction={activeFilterCount > 0 ? resetFilters : undefined}
            />
          }
        />
      )}

      <ModalSheet
        visible={filterOpen}
        title="Filter Facilities"
        subtitle={`${enrichedGyms.length} matching gyms`}
        onClose={() => setFilterOpen(false)}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton label="Reset" variant="outline" onPress={resetFilters} style={{ flex: 1 }} />
            <AppButton label="Show Results" onPress={() => setFilterOpen(false)} style={{ flex: 2 }} />
          </View>
        }
      >
        <Text style={[styles.filterHeading, { color: colors.textSecondary }]}>CITY / AREA</Text>
        <View style={styles.chipWrap}>
          {areas.map((a) => (
            <FilterChip key={a} label={a} active={selectedArea === a} onPress={() => setSelectedArea(a)} />
          ))}
        </View>

        <Text style={[styles.filterHeading, { color: colors.textSecondary }]}>PRICING</Text>
        <View style={styles.chipWrap}>
          <FilterChip label="All" active={priceMode === 'all'} onPress={() => setPriceMode('all')} />
          <FilterChip label="Free" active={priceMode === 'free'} onPress={() => setPriceMode('free')} />
          <FilterChip label="Paid" active={priceMode === 'paid'} onPress={() => setPriceMode('paid')} />
        </View>

        <Text style={[styles.filterHeading, { color: colors.textSecondary }]}>MIN RATING</Text>
        <View style={styles.chipWrap}>
          {[0, 3, 4, 4.5].map((r) => (
            <FilterChip
              key={r}
              label={r === 0 ? 'Any' : `${r}+ ★`}
              active={minRating === r}
              onPress={() => setMinRating(r)}
            />
          ))}
        </View>

        <View style={styles.switchList}>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Trainer Available</Text>
            <Switch value={onlyTrainer} onValueChange={setOnlyTrainer} trackColor={{ true: colors.primary }} />
          </View>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Female Trainer Available</Text>
            <Switch value={onlyFemaleTrainer} onValueChange={setOnlyFemaleTrainer} trackColor={{ true: colors.primary }} />
          </View>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Active Discount Offers</Text>
            <Switch value={onlyOffers} onValueChange={setOnlyOffers} trackColor={{ true: colors.primary }} />
          </View>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Yearly Plan Available</Text>
            <Switch value={onlyYearly} onValueChange={setOnlyYearly} trackColor={{ true: colors.primary }} />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  controlsWrap: { padding: 14, paddingBottom: 8, gap: 10 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  iconSquare: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 9.5, fontWeight: '800' },
  subBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mapToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 99,
  },
  mapToggleText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  mapContainer: { padding: 14, gap: 10 },
  mapHint: { fontSize: 12.5, textAlign: 'center' },
  list: { padding: 14, gap: 12 },
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  cover: { width: '100%', height: 148 },
  cardBody: { padding: 12, gap: 7 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 16, fontWeight: '800', flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12.5, flex: 1 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingText: { fontSize: 12, fontWeight: '800' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterHeading: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchList: { gap: 4, marginTop: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  switchLabel: { fontSize: 13.5, fontWeight: '600' },
});

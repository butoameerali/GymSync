import { Building2, MapPin } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';

interface GymItem {
  _id: string;
  name: string;
  gymType?: string;
  isFree?: boolean;
  pricingPlans?: Array<{ label?: string; durationUnit?: string; price?: number }>;
  city?: string;
  address?: string;
  monthlyFee?: number;
}

export default function ExploreGymsScreen() {
  const colors = useTheme();
  const [gyms, setGyms] = useState<GymItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={gyms}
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
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.iconBox}>
              <Building2 size={20} color="#10b981" />
            </View>
            <View style={styles.meta}>
              <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
              {item.gymType ? (
                <Text style={[styles.loc, { color: colors.primary }]} numberOfLines={1}>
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
            {item.isFree ? (
              <Text style={styles.price}>Free</Text>
            ) : item.pricingPlans && item.pricingPlans.length > 0 ? (
              <Text style={styles.price}>
                {item.pricingPlans[0].price === 0
                  ? 'Free'
                  : `Rs. ${item.pricingPlans[0].price}/${item.pricingPlans[0].durationUnit || 'plan'}`}
              </Text>
            ) : item.monthlyFee ? (
              <Text style={styles.price}>Rs. {item.monthlyFee}/mo</Text>
            ) : (
              <Text style={styles.price}>Free</Text>
            )}
          </View>
        )}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No partner gyms found.
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontSize: 15, fontWeight: '800' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  loc: { fontSize: 12 },
  price: { color: '#10b981', fontSize: 13, fontWeight: '800' },
  empty: { textAlign: 'center', padding: 28, fontSize: 13 },
});

import { Flame, Plus, Search, Utensils, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';
import { useMasterOptions } from '../hooks/use-master-options';

interface FoodItem {
  _id: string;
  foodId?: string;
  name: string;
  simpleName?: string;
  calories: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  typicalServing?: { unit?: string; grams?: number };
}

interface FoodLogEntry {
  _id: string;
  mealSlot: string;
  totalCaloriesEstimated: number;
  totalProteinG: number;
  items?: Array<{ name: string; quantity: number; caloriesEstimated: number }>;
}

export function FoodLogTab() {
  const colors = useTheme();
  const { isGuest } = useAuth();
  const mealSlots = useMasterOptions('mealSlots', ['Breakfast', 'Morning Snack', 'Lunch', 'Afternoon Snack', 'Dinner', 'Post-Workout', 'Snack']);
  const [query, setQuery] = useState('');
  const [mealSlot, setMealSlot] = useState('Lunch');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [logs, setLogs] = useState<FoodLogEntry[]>([]);
  const [loadingFoods, setLoadingFoods] = useState(true);
  const [loggingId, setLoggingId] = useState<string | null>(null);

  useEffect(() => {
    if (!mealSlots.includes(mealSlot)) setMealSlot(mealSlots[0] || 'Lunch');
  }, [mealSlots, mealSlot]);

  const loadFoods = useCallback(async (searchText = '') => {
    setLoadingFoods(true);
    try {
      const qParam = searchText.trim() ? `&q=${encodeURIComponent(searchText.trim())}` : '';
      const data = await apiRequest<{ items?: FoodItem[]; foods?: FoodItem[] }>(
        `/foods?limit=40${qParam}`
      );
      setFoods(data?.items || data?.foods || []);
    } catch {
      setFoods([]);
    } finally {
      setLoadingFoods(false);
    }
  }, []);

  const loadTodayLogs = useCallback(async () => {
    if (isGuest) return;
    try {
      const today = new Date().toISOString().split('T')[0];
      const data = await apiRequest<{ logs?: FoodLogEntry[] }>(`/food-log?date=${today}`);
      setLogs(data?.logs || []);
    } catch {
      setLogs([]);
    }
  }, [isGuest]);

  useEffect(() => {
    loadFoods();
    loadTodayLogs();
  }, [loadFoods, loadTodayLogs]);

  const handleLogFood = async (food: FoodItem) => {
    if (isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to log your meals.');
      return;
    }
    const id = food.foodId || food._id;
    setLoggingId(id);
    try {
      await apiRequest('/food-log', {
        method: 'POST',
        body: JSON.stringify({
          mealSlot: mealSlot.toLowerCase(),
          items: [{ foodId: id, quantity: 1 }],
        }),
      });
      await loadTodayLogs();
      Alert.alert('Logged', `Added ${food.simpleName || food.name} to today's log.`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not log food');
    } finally {
      setLoggingId(null);
    }
  };

  const totalKcal = logs.reduce((s, l) => s + (l.totalCaloriesEstimated || 0), 0);
  const totalProt = logs.reduce((s, l) => s + (l.totalProteinG || 0), 0);

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <View style={styles.summaryItem}>
          <Flame size={16} color="#f59e0b" />
          <Text style={[styles.summaryVal, { color: colors.text }]}>{totalKcal} kcal</Text>
          <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>Today</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.summaryItem}>
          <Utensils size={16} color="#10b981" />
          <Text style={[styles.summaryVal, { color: colors.text }]}>{Math.round(totalProt)}g</Text>
          <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>Protein</Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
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
            onSubmitEditing={() => loadFoods(query)}
            placeholder="Search Pakistani foods (biryani, roti, anda)..."
            placeholderTextColor={colors.textSecondary}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
          />
          {query ? (
            <Pressable
              onPress={() => {
                setQuery('');
                loadFoods('');
              }}
            >
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mealSlots}>
        {mealSlots.map((slot) => {
          const active = slot === mealSlot;
          return (
            <Pressable
              key={slot}
              onPress={() => setMealSlot(slot)}
              style={[styles.mealSlot, { backgroundColor: active ? colors.primary : colors.backgroundElement, borderColor: active ? colors.primary : colors.border }]}
            >
              <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>{slot}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loadingFoods ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={foods}
          keyExtractor={(item) => item._id || item.foodId || item.name}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const id = item.foodId || item._id;
            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {item.simpleName || item.name}
                  </Text>
                  <Text style={[styles.sub, { color: colors.textSecondary }]}>
                    {item.calories} kcal • {item.protein || 0}g P • {item.carbs || 0}g C •{' '}
                    {item.fat || 0}g F
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleLogFood(item)}
                  disabled={loggingId === id}
                  style={[styles.addBtn, { backgroundColor: colors.primary }]}
                >
                  <Plus size={16} color="#ffffff" />
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textSecondary }]}>
              No food items found.
            </Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  mealSlots: { paddingHorizontal: 14, paddingBottom: 8, gap: 8 },
  mealSlot: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 6,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  summaryItem: { flex: 1, alignItems: 'center', gap: 3 },
  summaryVal: { fontSize: 16, fontWeight: '800' },
  summaryLbl: { fontSize: 11, fontWeight: '600' },
  divider: { width: 1, height: 32 },
  searchWrap: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  list: { padding: 14, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  name: { fontSize: 14, fontWeight: '700' },
  sub: { fontSize: 12 },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { textAlign: 'center', padding: 28, fontSize: 13 },
});

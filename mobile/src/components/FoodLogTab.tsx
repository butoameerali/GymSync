import { Href, useRouter } from 'expo-router';
import { Flame, Plus, Search, Trash2, Utensils, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useMasterOptions } from '../hooks/use-master-options';
import { useTheme } from '../hooks/use-theme';
import { apiDelete, apiGet, apiPost } from '../services/api';
import { todayIsoDate } from '../utils/format';
import { FilterChip } from './ui/Primitives';

interface FoodItem {
  _id: string;
  foodId?: string;
  name: string;
  simpleName?: string;
  category?: string;
  calories: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

interface FoodLogEntry {
  _id: string;
  mealSlot: string;
  totalCaloriesEstimated: number;
  totalProteinG: number;
  totalCarbsG?: number;
  totalFatG?: number;
  items?: Array<{ name: string; quantity: number; caloriesEstimated: number }>;
}

export function FoodLogTab({ showOpenFullLink = true }: { showOpenFullLink?: boolean }) {
  const colors = useTheme();
  const router = useRouter();
  const { isGuest } = useAuth();
  const mealSlots = useMasterOptions('mealSlots', [
    'Breakfast',
    'Morning Snack',
    'Lunch',
    'Afternoon Snack',
    'Dinner',
    'Post-Workout',
    'Snack',
  ]);
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<string[]>(['all']);
  const [selectedCat, setSelectedCat] = useState('all');
  const [mealSlot, setMealSlot] = useState('Lunch');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [logs, setLogs] = useState<FoodLogEntry[]>([]);
  const [loadingFoods, setLoadingFoods] = useState(true);
  const [loggingId, setLoggingId] = useState<string | null>(null);

  useEffect(() => {
    if (!mealSlots.includes(mealSlot)) setMealSlot(mealSlots[0] || 'Lunch');
  }, [mealSlot, mealSlots]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiGet<{ categories?: string[] } | string[]>('/foods/categories');
      const list = Array.isArray(res) ? res : res?.categories || [];
      if (list.length > 0) setCategories(['all', ...list.slice(0, 12)]);
    } catch {
      // ignore
    }
  }, []);

  const loadFoods = useCallback(async (searchText = '', cat = 'all') => {
    setLoadingFoods(true);
    try {
      const params = new URLSearchParams();
      params.set('limit', '40');
      if (searchText.trim()) params.set('q', searchText.trim());
      if (cat && cat !== 'all') params.set('category', cat);
      const data = await apiGet<{ items?: FoodItem[]; foods?: FoodItem[] }>(
        `/foods/search?${params.toString()}`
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
      const data = await apiGet<{ logs?: FoodLogEntry[] }>(`/food-log?date=${todayIsoDate()}`);
      setLogs(data?.logs || []);
    } catch {
      setLogs([]);
    }
  }, [isGuest]);

  useEffect(() => {
    loadCategories();
    loadFoods('', 'all');
    loadTodayLogs();
  }, [loadCategories, loadFoods, loadTodayLogs]);

  const handleLogFood = async (food: FoodItem) => {
    if (isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to log your meals.');
      return;
    }
    const id = food.foodId || food._id;
    setLoggingId(id);
    try {
      await apiPost('/food-log', {
        date: todayIsoDate(),
        mealSlot: mealSlot.toLowerCase(),
        items: [{ foodId: id, quantity: 1 }],
      });
      await loadTodayLogs();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not log food');
    } finally {
      setLoggingId(null);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    try {
      await apiDelete(`/food-log/${logId}`);
      setLogs((prev) => prev.filter((l) => l._id !== logId));
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to delete log');
    }
  };

  const totalKcal = logs.reduce((s, l) => s + (l.totalCaloriesEstimated || 0), 0);
  const totalProt = logs.reduce((s, l) => s + (l.totalProteinG || 0), 0);
  const totalCarbs = logs.reduce((s, l) => s + (l.totalCarbsG || 0), 0);
  const totalFat = logs.reduce((s, l) => s + (l.totalFatG || 0), 0);

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <View style={styles.summaryItem}>
          <Flame size={15} color={colors.warning} />
          <Text style={[styles.summaryVal, { color: colors.text }]}>{Math.round(totalKcal)}</Text>
          <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>kcal</Text>
        </View>
        <View style={styles.summaryItem}>
          <Utensils size={15} color={colors.success} />
          <Text style={[styles.summaryVal, { color: colors.text }]}>{Math.round(totalProt)}g</Text>
          <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>Protein</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryVal, { color: colors.primary }]}>{Math.round(totalCarbs)}g</Text>
          <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>Carbs</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryVal, { color: colors.purple }]}>{Math.round(totalFat)}g</Text>
          <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>Fat</Text>
        </View>
      </View>

      {showOpenFullLink ? (
        <Pressable
          onPress={() => router.push('/food-log' as Href)}
          style={styles.fullLink}
        >
          <Text style={{ color: colors.primary, fontSize: 12.5, fontWeight: '700' }}>
            Open Full Diary, Weekly Report &amp; Body Measurements →
          </Text>
        </Pressable>
      ) : null}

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
            onSubmitEditing={() => loadFoods(query, selectedCat)}
            placeholder="Search foods (chicken, roti, biryani, eggs)..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
          />
          {query ? (
            <Pressable
              onPress={() => {
                setQuery('');
                loadFoods('', selectedCat);
              }}
            >
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {mealSlots.map((slot) => (
          <FilterChip key={slot} label={slot} active={slot === mealSlot} onPress={() => setMealSlot(slot)} />
        ))}
      </ScrollView>

      {categories.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {categories.map((cat) => (
            <FilterChip
              key={cat}
              label={cat === 'all' ? 'All Categories' : cat}
              active={selectedCat === cat}
              onPress={() => {
                setSelectedCat(cat);
                loadFoods(query, cat);
              }}
            />
          ))}
        </ScrollView>
      ) : null}

      {loadingFoods ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={foods}
          keyExtractor={(item) => item._id || item.foodId || item.name}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            logs.length > 0 ? (
              <View style={{ gap: 6, marginBottom: 8 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 0.7 }}>
                  LOGGED TODAY ({logs.length})
                </Text>
                {logs.map((entry) => (
                  <View
                    key={entry._id}
                    style={[styles.logRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                        {(entry.items || []).map((i) => i.name).join(', ') || entry.mealSlot}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                        {entry.mealSlot} • {Math.round(entry.totalCaloriesEstimated || 0)} kcal • {Math.round(entry.totalProteinG || 0)}g P
                      </Text>
                    </View>
                    <Pressable onPress={() => handleDeleteLog(entry._id)} hitSlop={8}>
                      <Trash2 size={15} color={colors.danger} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : undefined
          }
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
                    {item.calories} kcal • {item.protein || 0}g P • {item.carbs || 0}g C • {item.fat || 0}g F
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleLogFood(item)}
                  disabled={loggingId === id}
                  style={[styles.addBtn, { backgroundColor: colors.primary }]}
                >
                  {loggingId === id ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Plus size={16} color="#fff" />
                  )}
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textSecondary }]}>No food items found.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
  summaryVal: { fontSize: 15, fontWeight: '900' },
  summaryLbl: { fontSize: 10.5, fontWeight: '700' },
  fullLink: { paddingHorizontal: 16, paddingTop: 6 },
  searchWrap: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4 },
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
  chipsRow: { paddingHorizontal: 14, paddingVertical: 4, gap: 7 },
  list: { padding: 14, gap: 9 },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  name: { fontSize: 14, fontWeight: '700' },
  sub: { fontSize: 12 },
  addBtn: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', padding: 28, fontSize: 13 },
});

import { Image } from 'expo-image';
import { Dumbbell, Search, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';

interface ExerciseDoc {
  _id: string;
  name: string;
  targetMuscle?: string;
  bodyPart?: string;
  equipment?: string;
  difficulty?: string;
  gifUrl?: string;
  mediaUrl?: string;
  thumbnailUrl?: string;
  instructions?: string[];
  notes?: string;
  keyCue?: string;
}

export function ExerciseLibraryTab() {
  const colors = useTheme();
  const [exercises, setExercises] = useState<ExerciseDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState('All');
  const [selected, setSelected] = useState<ExerciseDoc | null>(null);

  const loadExercises = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<ExerciseDoc[] | { exercises?: ExerciseDoc[] }>(
        '/exercises?limit=100'
      );
      setExercises(Array.isArray(data) ? data : data?.exercises || []);
    } catch {
      setExercises([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExercises();
  }, [loadExercises]);

  const muscles = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const ex of exercises) {
      const m = ex.targetMuscle || ex.bodyPart;
      if (m) set.add(m);
    }
    return Array.from(set).slice(0, 12);
  }, [exercises]);

  const filtered = useMemo(() => {
    return exercises.filter((ex) => {
      const m = ex.targetMuscle || ex.bodyPart || '';
      if (muscleFilter !== 'All' && m !== muscleFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hit =
          ex.name?.toLowerCase().includes(q) ||
          m.toLowerCase().includes(q) ||
          ex.equipment?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [exercises, muscleFilter, query]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.controls}>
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
            placeholder="Search exercises, muscles, equipment..."
            placeholderTextColor={colors.textSecondary}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')}>
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {muscles.map((m) => {
            const active = muscleFilter === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMuscleFilter(m)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.backgroundElement,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#ffffff' : colors.textSecondary }]}>
                  {m}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const thumb = item.gifUrl || item.mediaUrl || item.thumbnailUrl;
          return (
            <Pressable
              onPress={() => setSelected(item)}
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              {thumb ? (
                <Image source={{ uri: thumb }} style={styles.thumb} contentFit="cover" />
              ) : (
                <View style={styles.iconBox}>
                  <Dumbbell size={20} color={colors.primary} />
                </View>
              )}
              <View style={styles.meta}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {[item.targetMuscle || item.bodyPart, item.equipment].filter(Boolean).join(' • ') ||
                    'Exercise'}
                </Text>
              </View>
              {item.difficulty ? (
                <View style={styles.diffBadge}>
                  <Text style={styles.diffText}>{item.difficulty}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No exercises found.
          </Text>
        }
      />

      <Modal visible={Boolean(selected)} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={2}>
                {selected?.name}
              </Text>
              <Pressable onPress={() => setSelected(null)}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12 }}>
              {selected?.gifUrl || selected?.mediaUrl ? (
                <Image
                  source={{ uri: selected.gifUrl || selected.mediaUrl }}
                  style={styles.modalImg}
                  contentFit="contain"
                />
              ) : null}
              <Text style={[styles.sub, { color: colors.secondary, fontWeight: '700' }]}>
                {[selected?.targetMuscle || selected?.bodyPart, selected?.equipment, selected?.difficulty]
                  .filter(Boolean)
                  .join(' • ')}
              </Text>
              {selected?.keyCue ? (
                <View style={[styles.cueBox, { backgroundColor: colors.inputBg }]}>
                  <Text style={[styles.cueText, { color: colors.text }]}>{selected.keyCue}</Text>
                </View>
              ) : null}
              {selected?.instructions && selected.instructions.length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={[styles.secTitle, { color: colors.textSecondary }]}>INSTRUCTIONS</Text>
                  {selected.instructions.map((step, i) => (
                    <Text key={i} style={[styles.stepText, { color: colors.text }]}>
                      {i + 1}. {step}
                    </Text>
                  ))}
                </View>
              ) : selected?.notes ? (
                <Text style={[styles.stepText, { color: colors.text }]}>{selected.notes}</Text>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  controls: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 4, gap: 10 },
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
  chips: { gap: 8, paddingBottom: 4 },
  chip: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '700' },
  list: { padding: 14, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  thumb: { width: 48, height: 48, borderRadius: 10, backgroundColor: '#0f172a' },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: 'rgba(37, 99, 235, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontSize: 14, fontWeight: '700' },
  sub: { fontSize: 12 },
  diffBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  diffText: { color: '#60a5fa', fontSize: 11, fontWeight: '700' },
  empty: { textAlign: 'center', padding: 28, fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', flex: 1 },
  modalImg: { width: '100%', height: 200, borderRadius: 12, backgroundColor: '#090b10' },
  cueBox: { padding: 12, borderRadius: 12 },
  cueText: { fontSize: 13, fontWeight: '600', lineHeight: 19 },
  secTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  stepText: { fontSize: 13, lineHeight: 20 },
});

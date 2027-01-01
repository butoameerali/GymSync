import { Image } from 'expo-image';
import { Dumbbell, Search, SlidersHorizontal, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '../hooks/use-theme';
import { apiGet, resolveMediaUrl } from '../services/api';
import { asArray } from '../utils/format';
import { AppButton, EmptyState, FilterChip, ModalSheet, StatusBadge } from './ui/Primitives';

interface ExerciseDoc {
  _id: string;
  name: string;
  category?: string;
  targetMuscle?: string;
  primaryMuscle?: string;
  bodyPart?: string;
  equipment?: string;
  equipmentRequired?: string;
  difficulty?: string;
  movementPattern?: string;
  gifUrl?: string;
  mediaUrl?: string;
  thumbnailUrl?: string;
  instructions?: string[];
  notes?: string;
  keyCue?: string;
  safetyCues?: string[];
  aiDetectorId?: string;
}

interface FacetBucket {
  _id: string;
  count: number;
}

interface ExerciseFacets {
  categories?: FacetBucket[];
  equipment?: FacetBucket[];
  difficulties?: FacetBucket[];
}

export function ExerciseLibraryTab() {
  const colors = useTheme();
  const [exercises, setExercises] = useState<ExerciseDoc[]>([]);
  const [facets, setFacets] = useState<ExerciseFacets>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [equipmentFilter, setEquipmentFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selected, setSelected] = useState<ExerciseDoc | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [exRes, facRes] = await Promise.all([
        apiGet<ExerciseDoc[] | { exercises?: ExerciseDoc[] }>('/exercises?limit=200').catch(() => []),
        apiGet<ExerciseFacets>('/exercises/facets').catch(() => ({})),
      ]);
      setExercises(asArray<ExerciseDoc>(exRes, 'exercises'));
      setFacets(facRes || {});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const categories = useMemo(() => {
    const fromFacets = (facets.categories || []).map((c) => c._id).filter(Boolean);
    if (fromFacets.length > 0) return ['All', ...fromFacets.slice(0, 12)];
    const s = new Set<string>(['All']);
    for (const ex of exercises) {
      const k = ex.category || ex.targetMuscle || ex.bodyPart;
      if (k) s.add(k);
    }
    return Array.from(s).slice(0, 12);
  }, [exercises, facets.categories]);

  const equipments = useMemo(() => {
    const fromFacets = (facets.equipment || []).map((e) => e._id).filter(Boolean);
    if (fromFacets.length > 0) return ['All', ...fromFacets.slice(0, 12)];
    const s = new Set<string>(['All']);
    for (const ex of exercises) {
      const e = ex.equipmentRequired || ex.equipment;
      if (e) s.add(e);
    }
    return Array.from(s).slice(0, 12);
  }, [exercises, facets.equipment]);

  const difficulties = useMemo(() => {
    const fromFacets = (facets.difficulties || []).map((d) => d._id).filter(Boolean);
    return fromFacets.length > 0 ? ['All', ...fromFacets] : ['All', 'Beginner', 'Intermediate', 'Advanced'];
  }, [facets.difficulties]);

  const filtered = useMemo(() => {
    return exercises.filter((ex) => {
      const cat = ex.category || ex.targetMuscle || ex.bodyPart || '';
      const eq = ex.equipmentRequired || ex.equipment || '';
      if (categoryFilter !== 'All' && cat.toLowerCase() !== categoryFilter.toLowerCase()) return false;
      if (equipmentFilter !== 'All' && eq.toLowerCase() !== equipmentFilter.toLowerCase()) return false;
      if (difficultyFilter !== 'All' && (ex.difficulty || '').toLowerCase() !== difficultyFilter.toLowerCase()) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hit =
          ex.name?.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          (ex.primaryMuscle || '').toLowerCase().includes(q) ||
          eq.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [categoryFilter, difficultyFilter, equipmentFilter, exercises, query]);

  const activeFilters =
    (categoryFilter !== 'All' ? 1 : 0) +
    (equipmentFilter !== 'All' ? 1 : 0) +
    (difficultyFilter !== 'All' ? 1 : 0);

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
              placeholder="Search exercises, muscles, gear..."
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
                backgroundColor: activeFilters > 0 ? colors.primarySoft : colors.backgroundElement,
                borderColor: activeFilters > 0 ? colors.primary : colors.border,
              },
            ]}
          >
            <SlidersHorizontal size={16} color={activeFilters > 0 ? colors.primary : colors.text} />
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {categories.map((c) => (
            <FilterChip
              key={c}
              label={c}
              active={categoryFilter === c}
              onPress={() => setCategoryFilter(c)}
            />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const thumb = resolveMediaUrl(item.gifUrl || item.thumbnailUrl || item.mediaUrl);
          return (
            <Pressable
              onPress={() => setSelected(item)}
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              {thumb && !/\.mp4$/i.test(thumb) ? (
                <Image source={{ uri: thumb }} style={[styles.thumb, { backgroundColor: colors.inputBg }]} contentFit="cover" />
              ) : (
                <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                  <Dumbbell size={20} color={colors.primary} />
                </View>
              )}
              <View style={styles.meta}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {[item.primaryMuscle || item.targetMuscle || item.category, item.equipmentRequired || item.equipment]
                    .filter(Boolean)
                    .join(' • ') || 'Exercise'}
                </Text>
              </View>
              {item.difficulty ? <StatusBadge label={item.difficulty} tone="primary" /> : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon={<Dumbbell size={24} color={colors.primary} />}
            title="No Exercises Match"
            message="Adjust your filters or search keyword."
            actionLabel={activeFilters > 0 ? 'Reset Filters' : undefined}
            onAction={
              activeFilters > 0
                ? () => {
                    setCategoryFilter('All');
                    setEquipmentFilter('All');
                    setDifficultyFilter('All');
                  }
                : undefined
            }
          />
        }
      />

      <ModalSheet
        visible={filterOpen}
        title="Exercise Filters"
        subtitle={`${filtered.length} exercises`}
        onClose={() => setFilterOpen(false)}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton
              label="Reset"
              variant="outline"
              onPress={() => {
                setCategoryFilter('All');
                setEquipmentFilter('All');
                setDifficultyFilter('All');
              }}
              style={{ flex: 1 }}
            />
            <AppButton label="Apply" onPress={() => setFilterOpen(false)} style={{ flex: 2 }} />
          </View>
        }
      >
        <Text style={[styles.secTitle, { color: colors.textSecondary }]}>EQUIPMENT</Text>
        <View style={styles.chipWrap}>
          {equipments.map((eq) => (
            <FilterChip
              key={eq}
              label={eq}
              active={equipmentFilter === eq}
              onPress={() => setEquipmentFilter(eq)}
            />
          ))}
        </View>
        <Text style={[styles.secTitle, { color: colors.textSecondary }]}>DIFFICULTY</Text>
        <View style={styles.chipWrap}>
          {difficulties.map((d) => (
            <FilterChip
              key={d}
              label={d}
              active={difficultyFilter === d}
              onPress={() => setDifficultyFilter(d)}
            />
          ))}
        </View>
      </ModalSheet>

      <ModalSheet
        visible={Boolean(selected)}
        title={selected?.name || ''}
        subtitle={[selected?.primaryMuscle || selected?.targetMuscle, selected?.equipmentRequired || selected?.equipment]
          .filter(Boolean)
          .join(' • ')}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <>
            {selected.gifUrl || selected.thumbnailUrl ? (
              <Image
                source={{ uri: resolveMediaUrl(selected.gifUrl || selected.thumbnailUrl) }}
                style={{ width: '100%', height: 220, borderRadius: 12, backgroundColor: '#090b10' }}
                contentFit="contain"
              />
            ) : null}
            <View style={styles.chipWrap}>
              {selected.category ? <StatusBadge label={selected.category} tone="primary" /> : null}
              {selected.difficulty ? <StatusBadge label={selected.difficulty} tone="warning" /> : null}
              {selected.aiDetectorId ? <StatusBadge label="AI Form Ready" tone="success" /> : null}
            </View>
            {selected.keyCue ? (
              <View style={[styles.cueBox, { backgroundColor: colors.primarySoft }]}>
                <Text style={{ color: colors.primary, fontSize: 12.5, fontWeight: '700' }}>
                  Key Cue: {selected.keyCue}
                </Text>
              </View>
            ) : null}
            {Array.isArray(selected.instructions) && selected.instructions.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={[styles.secTitle, { color: colors.textSecondary }]}>INSTRUCTIONS</Text>
                {selected.instructions.map((step, i) => (
                  <Text key={i} style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
                    {i + 1}. {step}
                  </Text>
                ))}
              </View>
            ) : selected.notes ? (
              <Text style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>{selected.notes}</Text>
            ) : null}
          </>
        ) : null}
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  controls: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4, gap: 8 },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterBtn: { width: 42, height: 42, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: 7, paddingBottom: 4 },
  list: { padding: 14, gap: 9 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  thumb: { width: 50, height: 50, borderRadius: 10 },
  iconBox: { width: 50, height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 14, fontWeight: '800' },
  sub: { fontSize: 12 },
  secTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  cueBox: { padding: 11, borderRadius: 10 },
});

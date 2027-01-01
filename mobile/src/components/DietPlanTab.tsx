import { CheckCircle2, Flame, Play, Utensils } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPost } from '../services/api';
import { asArray } from '../utils/format';
import { AppButton, EmptyState, StatusBadge, SurfaceCard } from './ui/Primitives';

interface DietMeal {
  mealNumber?: number;
  label?: string;
  name?: string;
  calories?: number;
  minCalories?: number;
  maxCalories?: number;
  items?: Array<{ name?: string; portion?: string; calories?: number } | string>;
}

interface ActiveDietPlan {
  _id: string;
  title: string;
  dailyCalories?: number;
  proteinTargetG?: number;
  carbsTargetG?: number;
  fatTargetG?: number;
  waterTargetLiters?: number;
  meals?: DietMeal[];
}

interface DietTemplate {
  _id: string;
  title: string;
  goal?: string;
  description?: string;
  durationWeeks?: number;
}

export function DietPlanTab() {
  const colors = useTheme();
  const { isGuest } = useAuth();
  const [activeDiet, setActiveDiet] = useState<ActiveDietPlan | null>(null);
  const [templates, setTemplates] = useState<DietTemplate[]>([]);
  const [reality, setReality] = useState<{ plannedCalories?: number; actualCalories?: number; adherencePct?: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  const loadDiet = useCallback(async () => {
    setLoading(true);
    try {
      const tRes = await apiGet<DietTemplate[] | { plans?: DietTemplate[] }>('/plans/premade?planType=diet').catch(() => []);
      setTemplates(asArray<DietTemplate>(tRes, 'plans'));
      if (!isGuest) {
        const [dRes, rRes] = await Promise.all([
          apiGet<ActiveDietPlan | { diet?: ActiveDietPlan }>('/plans/user-diets/active').catch(() => null),
          apiGet<{ plannedCalories?: number; actualCalories?: number; adherencePct?: number }>('/diet/plan-vs-reality').catch(() => null),
        ]);
        const diet = dRes && typeof dRes === 'object' && 'diet' in dRes ? dRes.diet || null : (dRes as ActiveDietPlan | null);
        setActiveDiet(diet && diet._id ? diet : null);
        setReality(rRes);
      }
    } finally {
      setLoading(false);
    }
  }, [isGuest]);

  useEffect(() => {
    loadDiet();
  }, [loadDiet]);

  const handleEnrollDiet = async (tpl: DietTemplate) => {
    if (isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to activate a diet plan.');
      return;
    }
    setEnrollingId(tpl._id);
    try {
      await apiPost(`/plans/premade/${tpl._id}/apply-diet`, {});
      Alert.alert('Diet Activated', `${tpl.title} is now your active nutrition plan.`);
      loadDiet();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to apply diet');
    } finally {
      setEnrollingId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {activeDiet ? (
        <>
          <SurfaceCard>
            <StatusBadge label="Active Diet Plan" tone="success" icon={<CheckCircle2 size={11} color={colors.success} />} />
            <Text style={[styles.title, { color: colors.text }]}>{activeDiet.title}</Text>
            <View style={styles.macrosRow}>
              <View style={[styles.macroBox, { backgroundColor: colors.inputBg }]}>
                <Flame size={14} color={colors.warning} />
                <Text style={[styles.macroVal, { color: colors.text }]}>{activeDiet.dailyCalories || '—'}</Text>
                <Text style={[styles.macroLbl, { color: colors.textSecondary }]}>kcal</Text>
              </View>
              <View style={[styles.macroBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.macroVal, { color: colors.success }]}>{activeDiet.proteinTargetG || '—'}g</Text>
                <Text style={[styles.macroLbl, { color: colors.textSecondary }]}>Protein</Text>
              </View>
              <View style={[styles.macroBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.macroVal, { color: colors.primary }]}>{activeDiet.carbsTargetG || '—'}g</Text>
                <Text style={[styles.macroLbl, { color: colors.textSecondary }]}>Carbs</Text>
              </View>
              <View style={[styles.macroBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.macroVal, { color: colors.cyan }]}>{activeDiet.waterTargetLiters || 2.5}L</Text>
                <Text style={[styles.macroLbl, { color: colors.textSecondary }]}>Water</Text>
              </View>
            </View>
          </SurfaceCard>

          {reality && (reality.plannedCalories || reality.actualCalories) ? (
            <SurfaceCard>
              <Text style={[styles.secHeading, { color: colors.text }]}>Plan vs Reality</Text>
              <View style={styles.macrosRow}>
                <View style={[styles.macroBox, { backgroundColor: colors.inputBg }]}>
                  <Text style={[styles.macroVal, { color: colors.text }]}>{Math.round(reality.plannedCalories || 0)}</Text>
                  <Text style={[styles.macroLbl, { color: colors.textSecondary }]}>Planned</Text>
                </View>
                <View style={[styles.macroBox, { backgroundColor: colors.inputBg }]}>
                  <Text style={[styles.macroVal, { color: colors.warning }]}>{Math.round(reality.actualCalories || 0)}</Text>
                  <Text style={[styles.macroLbl, { color: colors.textSecondary }]}>Actual</Text>
                </View>
                {reality.adherencePct != null ? (
                  <View style={[styles.macroBox, { backgroundColor: colors.inputBg }]}>
                    <Text style={[styles.macroVal, { color: colors.success }]}>{Math.round(reality.adherencePct)}%</Text>
                    <Text style={[styles.macroLbl, { color: colors.textSecondary }]}>Adherence</Text>
                  </View>
                ) : null}
              </View>
            </SurfaceCard>
          ) : null}

          {Array.isArray(activeDiet.meals) && activeDiet.meals.length > 0 ? (
            <SurfaceCard>
              <Text style={[styles.secHeading, { color: colors.text }]}>Daily Meal Protocol</Text>
              {activeDiet.meals.map((m, i) => (
                <View key={i} style={[styles.mealRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5 }}>
                    {m.label || m.name || `Meal ${m.mealNumber || i + 1}`}
                  </Text>
                  {m.calories ? (
                    <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700' }}>{m.calories} kcal</Text>
                  ) : m.minCalories && m.maxCalories ? (
                    <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700' }}>
                      {m.minCalories}–{m.maxCalories} kcal
                    </Text>
                  ) : null}
                </View>
              ))}
            </SurfaceCard>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={<Utensils size={24} color={colors.warning} />}
          title="No Active Diet Plan"
          message="Activate a nutrition template below to see your daily calorie and meal protocol."
        />
      )}

      {templates.length > 0 ? (
        <View style={{ gap: 10 }}>
          <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, paddingHorizontal: 2 }}>
            AVAILABLE DIET TEMPLATES ({templates.length})
          </Text>
          {templates.map((t) => (
            <SurfaceCard key={t._id}>
              <Text style={[styles.title, { color: colors.text, fontSize: 15.5 }]}>{t.title}</Text>
              {t.goal ? <StatusBadge label={t.goal} tone="warning" /> : null}
              {t.description ? (
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>{t.description}</Text>
              ) : null}
              <AppButton
                label="Activate Diet"
                size="sm"
                icon={<Play size={14} color="#fff" />}
                loading={enrollingId === t._id}
                onPress={() => handleEnrollDiet(t)}
              />
            </SurfaceCard>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  title: { fontSize: 18, fontWeight: '900' },
  secHeading: { fontSize: 15, fontWeight: '800' },
  macrosRow: { flexDirection: 'row', gap: 8 },
  macroBox: { flex: 1, borderRadius: 11, paddingVertical: 9, alignItems: 'center', gap: 2 },
  macroVal: { fontSize: 15, fontWeight: '900' },
  macroLbl: { fontSize: 10.5, fontWeight: '700' },
  mealRow: { padding: 11, borderRadius: 11, borderWidth: 1, gap: 2 },
});

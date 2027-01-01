import { Href, useRouter } from 'expo-router';
import {
  Activity,
  Apple,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Compass,
  Dumbbell,
  Newspaper,
  Play,
  Scale,
  Sparkles,
  Timer,
  Utensils,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ArticlesTab } from '../../components/ArticlesTab';
import { DietPlanTab } from '../../components/DietPlanTab';
import { ExerciseLibraryTab } from '../../components/ExerciseLibraryTab';
import { FoodLogTab } from '../../components/FoodLogTab';
import { NeatTrackerCard } from '../../components/NeatTrackerCard';
import { PreMadePlansTab } from '../../components/PreMadePlansTab';
import { AppButton, EmptyState, FormField, ModalSheet, StatusBadge, SurfaceCard } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiGet, apiPost } from '../../services/api';
import { asArray } from '../../utils/format';

type HubMode = null | 'program' | 'neat' | 'diet' | 'food' | 'exercises' | 'plans' | 'articles';

const HUB_SECTIONS: Array<{
  key: Exclude<HubMode, null>;
  index: string;
  title: string;
  subtitle: string;
  tag: string;
  color: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}> = [
  { key: 'program', index: '01', title: 'My Workout Plan', subtitle: 'Active daily split, mission runner & progress', tag: 'Primary', color: '#2563eb', icon: Sparkles },
  { key: 'neat', index: '02', title: 'NEAT Activity Tracker', subtitle: 'Live step counter, GPS walk & daily burn', tag: 'Live Telemetry', color: '#10b981', icon: Activity },
  { key: 'diet', index: '03', title: 'Diet Plan', subtitle: 'Meal protocol, macros & plan vs reality', tag: 'Nutrition', color: '#f59e0b', icon: Utensils },
  { key: 'food', index: '04', title: 'Food Library & Log', subtitle: 'Pakistani food database & daily diary', tag: 'Database', color: '#ef4444', icon: Apple },
  { key: 'exercises', index: '05', title: 'Exercise Library', subtitle: 'Form guides, filters & muscle cues', tag: 'Movements', color: '#0ea5e9', icon: BookOpen },
  { key: 'plans', index: '06', title: 'Workout Programs', subtitle: 'Structured multi-week instructor programs', tag: 'Catalogue', color: '#6366f1', icon: Compass },
  { key: 'articles', index: '07', title: 'Fit Blogs & Guides', subtitle: 'Training, recovery & nutrition articles', tag: 'Editorial', color: '#64748b', icon: Newspaper },
];

interface ExerciseItem {
  name: string;
  sets?: number | string;
  reps?: number | string;
  duration?: number;
  prescriptionMode?: 'sets_reps' | 'duration';
  restSeconds?: number;
  targetMuscle?: string;
}

interface DayItem {
  dayNumber: number;
  title?: string;
  focus?: string;
  isRestDay?: boolean;
  estimatedCalories?: number;
  exercises?: ExerciseItem[];
  warmup?: Array<{ text?: string } | string>;
  cooldown?: Array<{ text?: string } | string>;
}

interface WeekItem {
  weekNumber: number;
  focus?: string;
  days?: DayItem[];
}

interface UserProgram {
  _id: string;
  title: string;
  isActive?: boolean;
  isCompleted?: boolean;
  progress?: {
    currentWeek?: number;
    currentDay?: number;
    completedSessions?: Array<{ weekNumber: number; dayNumber: number }>;
  };
  weeks?: WeekItem[];
}

function isSessionCompleted(prog: UserProgram | null, weekNum: number, dayNum: number): boolean {
  return (prog?.progress?.completedSessions || []).some(
    (s) => Number(s.weekNumber) === Number(weekNum) && Number(s.dayNumber) === Number(dayNum)
  );
}

export default function WorkoutTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { isGuest } = useAuth();

  const [mode, setMode] = useState<HubMode>(null);
  const [program, setProgram] = useState<UserProgram | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedWeek, setExpandedWeek] = useState(1);
  const [selectedDay, setSelectedDay] = useState<{ weekNum: number; day: DayItem } | null>(null);
  const [showWarmup, setShowWarmup] = useState(false);
  const [showCooldown, setShowCooldown] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [restSecondsLeft, setRestSecondsLeft] = useState(0);

  // Outcome review modal
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState('5');
  const [reviewNotes, setReviewNotes] = useState('');

  useEffect(() => {
    if (restSecondsLeft <= 0) return;
    const t = setInterval(() => setRestSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [restSecondsLeft]);

  const loadPrograms = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiGet<UserProgram[] | { programs?: UserProgram[] }>('/plans/user-programs');
      const list = asArray<UserProgram>(data, 'programs');
      const active = list.find((p) => p.isActive && !p.isCompleted) || list[0] || null;
      setProgram(active);
      if (active?.progress?.currentWeek) setExpandedWeek(active.progress.currentWeek);
    } catch {
      setProgram(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest]);

  useEffect(() => {
    loadPrograms();
  }, [loadPrograms]);

  const handleCompleteDay = async (weekNum: number, dayNum: number) => {
    if (!program) return;
    setCompleting(true);
    try {
      await apiPost(`/plans/user-programs/${program._id}/progress`, {
        weekNumber: weekNum,
        dayNumber: dayNum,
      });
      await loadPrograms();
      Alert.alert('Session Completed', `Week ${weekNum} • Day ${dayNum} marked complete!`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not save progress');
    } finally {
      setCompleting(false);
    }
  };

  const handleSubmitOutcome = async () => {
    if (!program) return;
    try {
      await apiPost(`/plans/user-programs/${program._id}/review`, {
        rating: Number(reviewRating) || 5,
        notes: reviewNotes.trim(),
      });
      setReviewOpen(false);
      Alert.alert('Review Saved', 'Thanks for sharing your program outcome!');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not save review');
    }
  };

  const renderBackBar = (title: string) => (
    <Pressable
      onPress={() => {
        if (selectedDay) setSelectedDay(null);
        else setMode(null);
      }}
      style={[styles.backBar, { backgroundColor: colors.backgroundElement, borderBottomColor: colors.border }]}
    >
      <ArrowLeft size={18} color={colors.text} />
      <Text style={[styles.backTitle, { color: colors.text }]}>{selectedDay ? 'Back to Program' : title}</Text>
    </Pressable>
  );

  // ── 7-MODULE LAUNCHER GRID (Matches Web AITrainer.jsx) ──
  if (mode === null) {
    return (
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.launcherContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadPrograms(); }} />}
      >
        <View style={styles.quickActionRow}>
          <Pressable
            onPress={() => router.push('/ai-coach' as Href)}
            style={[styles.quickBtn, { backgroundColor: colors.purpleSoft, borderColor: 'rgba(139,92,246,0.3)' }]}
          >
            <Sparkles size={16} color={colors.purple} />
            <Text style={{ color: colors.purple, fontWeight: '800', fontSize: 12.5 }}>AI Coach</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/weight-loss' as Href)}
            style={[styles.quickBtn, { backgroundColor: colors.successSoft, borderColor: 'rgba(16,185,129,0.3)' }]}
          >
            <Scale size={16} color={colors.success} />
            <Text style={{ color: colors.success, fontWeight: '800', fontSize: 12.5 }}>Weight Loss</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/running' as Href)}
            style={[styles.quickBtn, { backgroundColor: colors.cyanSoft, borderColor: 'rgba(6,182,212,0.3)' }]}
          >
            <Activity size={16} color={colors.cyan} />
            <Text style={{ color: colors.cyan, fontWeight: '800', fontSize: 12.5 }}>GPS Run</Text>
          </Pressable>
        </View>

        {HUB_SECTIONS.map((s) => {
          const Icon = s.icon;
          const isPrimary = s.key === 'program';
          return (
            <Pressable
              key={s.key}
              onPress={() => setMode(s.key)}
              style={[
                styles.hubCard,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: isPrimary ? colors.primary : colors.border,
                },
              ]}
            >
              <View style={[styles.hubIcon, { backgroundColor: `${s.color}20` }]}>
                <Icon size={22} color={s.color} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800' }}>{s.index}</Text>
                  <StatusBadge label={s.tag} tone={isPrimary ? 'primary' : 'muted'} />
                </View>
                <Text style={[styles.hubTitle, { color: colors.text }]}>{s.title}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5 }} numberOfLines={2}>
                  {s.subtitle}
                </Text>
              </View>
              <ArrowUpRight size={18} color={colors.textMuted} />
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }

  if (mode === 'exercises') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('Exercise Library')}
        <ExerciseLibraryTab />
      </View>
    );
  }
  if (mode === 'plans') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('Workout Programs')}
        <PreMadePlansTab
          onEnrolled={() => {
            setMode('program');
            loadPrograms();
          }}
        />
      </View>
    );
  }
  if (mode === 'food') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('Food Library & Log')}
        <FoodLogTab />
      </View>
    );
  }
  if (mode === 'diet') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('Diet Plan')}
        <DietPlanTab />
      </View>
    );
  }
  if (mode === 'articles') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('Fit Blogs & Guides')}
        <ArticlesTab />
      </View>
    );
  }
  if (mode === 'neat') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('NEAT Activity Tracker')}
        <ScrollView contentContainerStyle={styles.launcherContent}>
          <NeatTrackerCard />
          <AppButton label="Open Full GPS Route Map" variant="outline" onPress={() => router.push('/running' as Href)} />
        </ScrollView>
      </View>
    );
  }

  // ── MY WORKOUT PLAN MODE ──
  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('My Workout Plan')}
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (isGuest || !program) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('My Workout Plan')}
        <View style={{ padding: 14 }}>
          <EmptyState
            icon={<Dumbbell size={28} color={colors.primary} />}
            title={isGuest ? 'Sign In for Your Workout Plan' : 'No Active Program'}
            message="Browse structured instructor programs or chat with GymSync AI Coach to start training."
            actionLabel={isGuest ? 'Sign In' : 'Browse Programs'}
            onAction={() => (isGuest ? router.push('/(auth)/login' as Href) : setMode('plans'))}
          />
        </View>
      </View>
    );
  }

  if (selectedDay) {
    const { weekNum, day } = selectedDay;
    const isDone = isSessionCompleted(program, weekNum, day.dayNumber);
    const exercises = day.exercises || [];
    const warmup = day.warmup || [];
    const cooldown = day.cooldown || [];

    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderBackBar('My Workout Plan')}
        <ScrollView contentContainerStyle={styles.launcherContent}>
          <SurfaceCard>
            <StatusBadge label={`Week ${weekNum} • Day ${day.dayNumber}`} tone="primary" />
            <Text style={[styles.dayTitle, { color: colors.text }]}>
              {day.focus || day.title || 'Workout Session'}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              {exercises.length} exercises {day.estimatedCalories ? `• ~${day.estimatedCalories} kcal` : ''}
            </Text>
            {restSecondsLeft > 0 ? (
              <View style={[styles.timerBanner, { backgroundColor: colors.warningSoft }]}>
                <Timer size={16} color={colors.warning} />
                <Text style={{ color: colors.warning, fontWeight: '800' }}>
                  Rest Timer: {restSecondsLeft}s remaining
                </Text>
              </View>
            ) : null}
            {!isDone ? (
              <AppButton
                label="Mark Session Complete"
                icon={<CheckCircle size={16} color="#fff" />}
                loading={completing}
                onPress={() => handleCompleteDay(weekNum, day.dayNumber)}
              />
            ) : (
              <StatusBadge label="Completed" tone="success" icon={<CheckCircle size={12} color={colors.success} />} />
            )}
          </SurfaceCard>

          <SurfaceCard>
            <Text style={[styles.secHeading, { color: colors.text }]}>Exercises ({exercises.length})</Text>
            {exercises.map((ex, idx) => (
              <View key={`${ex.name}-${idx}`} style={[styles.exRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                <View style={[styles.exNum, { backgroundColor: colors.primarySoft }]}>
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>#{idx + 1}</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{ex.name}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {ex.prescriptionMode === 'duration' || (ex.duration && ex.duration > 0)
                      ? `${Math.max(1, Math.round((ex.duration || 60) / 60))} mins`
                      : `${ex.sets ?? 3} sets × ${ex.reps ?? 10}`}
                    {ex.restSeconds ? ` • ${ex.restSeconds}s rest` : ''}
                  </Text>
                </View>
                {ex.restSeconds ? (
                  <Pressable
                    onPress={() => setRestSecondsLeft(ex.restSeconds || 60)}
                    style={[styles.restBtn, { backgroundColor: colors.cardLight }]}
                  >
                    <Timer size={14} color={colors.text} />
                  </Pressable>
                ) : null}
              </View>
            ))}
          </SurfaceCard>

          {warmup.length > 0 ? (
            <SurfaceCard>
              <Pressable onPress={() => setShowWarmup((p) => !p)} style={styles.collapseRow}>
                <Text style={[styles.secHeading, { color: colors.text }]}>Warm-Up ({warmup.length})</Text>
                {showWarmup ? <ChevronDown size={16} color={colors.textSecondary} /> : <ChevronRight size={16} color={colors.textSecondary} />}
              </Pressable>
              {showWarmup ? warmup.map((w, i) => (
                <Text key={i} style={{ color: colors.textSecondary, fontSize: 13 }}>
                  • {typeof w === 'string' ? w : w.text || 'Warm-up'}
                </Text>
              )) : null}
            </SurfaceCard>
          ) : null}

          {cooldown.length > 0 ? (
            <SurfaceCard>
              <Pressable onPress={() => setShowCooldown((p) => !p)} style={styles.collapseRow}>
                <Text style={[styles.secHeading, { color: colors.text }]}>Cool-Down ({cooldown.length})</Text>
                {showCooldown ? <ChevronDown size={16} color={colors.textSecondary} /> : <ChevronRight size={16} color={colors.textSecondary} />}
              </Pressable>
              {showCooldown ? cooldown.map((c, i) => (
                <Text key={i} style={{ color: colors.textSecondary, fontSize: 13 }}>
                  • {typeof c === 'string' ? c : c.text || 'Cool-down'}
                </Text>
              )) : null}
            </SurfaceCard>
          ) : null}
        </ScrollView>
      </View>
    );
  }

  const weeks = program.weeks || [];
  const totalWorkout = weeks.reduce((acc, w) => acc + (w.days || []).filter((d) => !d.isRestDay).length, 0);
  const completedCount = (program.progress?.completedSessions || []).length;
  const pct = totalWorkout > 0 ? Math.round((completedCount / totalWorkout) * 100) : 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {renderBackBar('My Workout Plan')}
      <ScrollView
        contentContainerStyle={styles.launcherContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadPrograms(); }} />}
      >
        <SurfaceCard>
          <StatusBadge label={`${pct}% Complete`} tone="success" />
          <Text style={[styles.dayTitle, { color: colors.text }]}>{program.title}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
            {completedCount} of {totalWorkout} sessions completed
          </Text>
          <View style={[styles.progressTrack, { backgroundColor: colors.inputBg }]}>
            <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: colors.success }]} />
          </View>
          <AppButton label="Review Outcome" variant="outline" size="sm" onPress={() => setReviewOpen(true)} />
        </SurfaceCard>

        {weeks.map((wk) => {
          const isOpen = expandedWeek === wk.weekNumber;
          return (
            <SurfaceCard key={wk.weekNumber}>
              <Pressable onPress={() => setExpandedWeek(isOpen ? 0 : wk.weekNumber)} style={styles.collapseRow}>
                <View>
                  <Text style={[styles.secHeading, { color: colors.text }]}>Week {wk.weekNumber}</Text>
                  {wk.focus ? <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{wk.focus}</Text> : null}
                </View>
                {isOpen ? <ChevronDown size={18} color={colors.textSecondary} /> : <ChevronRight size={18} color={colors.textSecondary} />}
              </Pressable>
              {isOpen
                ? (wk.days || []).map((d) => {
                    const done = isSessionCompleted(program, wk.weekNumber, d.dayNumber);
                    return (
                      <Pressable
                        key={`${wk.weekNumber}-${d.dayNumber}`}
                        onPress={() => !d.isRestDay && setSelectedDay({ weekNum: wk.weekNumber, day: d })}
                        style={[styles.dayRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>
                            Day {d.dayNumber} — {d.isRestDay ? 'Rest Day' : d.focus || d.title || 'Workout'}
                          </Text>
                          {!d.isRestDay ? (
                            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                              {(d.exercises || []).length} exercises
                            </Text>
                          ) : null}
                        </View>
                        {done ? (
                          <CheckCircle size={18} color={colors.success} />
                        ) : !d.isRestDay ? (
                          <Play size={16} color={colors.primary} />
                        ) : null}
                      </Pressable>
                    );
                  })
                : null}
            </SurfaceCard>
          );
        })}
      </ScrollView>

      <ModalSheet
        visible={reviewOpen}
        title="Program Outcome Review"
        onClose={() => setReviewOpen(false)}
        footer={<AppButton label="Submit Review" onPress={handleSubmitOutcome} />}
      >
        <FormField label="Rating (1–5)" inputProps={{ value: reviewRating, onChangeText: setReviewRating, keyboardType: 'number-pad' }} />
        <FormField label="Notes" inputProps={{ value: reviewNotes, onChangeText: setReviewNotes, multiline: true, placeholder: 'How did this program feel?' }} />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  launcherContent: { padding: 14, gap: 11, paddingBottom: 28 },
  quickActionRow: { flexDirection: 'row', gap: 8 },
  quickBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  hubCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  hubIcon: { width: 46, height: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  hubTitle: { fontSize: 15.5, fontWeight: '800' },
  backBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1 },
  backTitle: { fontSize: 15, fontWeight: '800' },
  dayTitle: { fontSize: 20, fontWeight: '900' },
  secHeading: { fontSize: 15, fontWeight: '800' },
  timerBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10 },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 11, borderWidth: 1 },
  exNum: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  restBtn: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  collapseRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 11, borderWidth: 1 },
});

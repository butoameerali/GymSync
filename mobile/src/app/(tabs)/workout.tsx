import {
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Lock,
  Play,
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
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiRequest } from '../../services/api';
import { NeatTrackerCard } from '../../components/NeatTrackerCard';
import { ExerciseLibraryTab } from '../../components/ExerciseLibraryTab';
import { PreMadePlansTab } from '../../components/PreMadePlansTab';
import { FoodLogTab } from '../../components/FoodLogTab';

type HubTab = 'program' | 'exercises' | 'plans' | 'food';
const HUB_TABS: Array<{ key: HubTab; label: string }> = [
  { key: 'program', label: 'My Program' },
  { key: 'exercises', label: 'Exercises' },
  { key: 'plans', label: 'Programs' },
  { key: 'food', label: 'Food Log' },
];

interface ExerciseItem {
  name: string;
  sets?: number | string;
  reps?: number | string;
  duration?: number;
  prescriptionMode?: 'sets_reps' | 'duration';
  aiDetectorId?: string;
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
  warmup?: Array<{ text?: string; duration?: number } | string>;
  cooldown?: Array<{ text?: string; duration?: number } | string>;
}

interface WeekItem {
  weekNumber: number;
  focus?: string;
  days?: DayItem[];
}

interface DietRules {
  minCalories?: number;
  maxCalories?: number;
  mealsPerDay?: number;
  waterTargetLiters?: number;
  mealSplits?: Array<{
    mealNumber: number;
    label?: string;
    minCalories: number;
    maxCalories: number;
  }>;
  notes?: string;
}

interface UserProgram {
  _id: string;
  title: string;
  isActive?: boolean;
  isCompleted?: boolean;
  dietRules?: DietRules;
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
  const { isGuest } = useAuth();

  const [activeTab, setActiveTab] = useState<HubTab>('program');
  const [program, setProgram] = useState<UserProgram | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedWeek, setExpandedWeek] = useState<number>(1);
  const [selectedDay, setSelectedDay] = useState<{ weekNum: number; day: DayItem } | null>(null);
  const [showWarmup, setShowWarmup] = useState(false);
  const [showCooldown, setShowCooldown] = useState(false);
  const [completing, setCompleting] = useState(false);

  const loadPrograms = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiRequest<UserProgram[] | { programs?: UserProgram[] }>('/plans/user-programs');
      const list = Array.isArray(data) ? data : data?.programs || [];
      const active = list.find((p) => p.isActive && !p.isCompleted) || list[0] || null;
      setProgram(active);
      if (active?.progress?.currentWeek) {
        setExpandedWeek(active.progress.currentWeek);
      }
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
      await apiRequest(`/plans/user-programs/${program._id}/progress`, {
        method: 'POST',
        body: JSON.stringify({ weekNumber: weekNum, dayNumber: dayNum }),
      });
      await loadPrograms();
      Alert.alert('Session Completed', `Week ${weekNum} • Day ${dayNum} marked as done!`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not save progress');
    } finally {
      setCompleting(false);
    }
  };

  const renderTabBar = () => (
    <View
      style={[
        styles.hubTabsWrap,
        { backgroundColor: colors.backgroundElement, borderColor: colors.border },
      ]}
    >
      {HUB_TABS.map((t) => {
        const active = activeTab === t.key;
        return (
          <Pressable
            key={t.key}
            onPress={() => setActiveTab(t.key)}
            style={[styles.hubTabBtn, active && { backgroundColor: colors.primary }]}
          >
            <Text
              style={[
                styles.hubTabText,
                { color: active ? '#ffffff' : colors.textSecondary },
              ]}
              numberOfLines={1}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  if (activeTab === 'exercises') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderTabBar()}
        <ExerciseLibraryTab />
      </View>
    );
  }

  if (activeTab === 'plans') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderTabBar()}
        <PreMadePlansTab
          onEnrolled={() => {
            setActiveTab('program');
            loadPrograms();
          }}
        />
      </View>
    );
  }

  if (activeTab === 'food') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderTabBar()}
        <FoodLogTab />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderTabBar()}
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (isGuest || !program) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {renderTabBar()}
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          style={styles.screen}
          contentContainerStyle={styles.emptyWrap}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadPrograms();
              }}
            />
          }
        >
          <NeatTrackerCard />
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <Dumbbell size={32} color={colors.primary} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {isGuest ? 'Sign in for Your Workout Plan' : 'No Active Workout Program'}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              {isGuest
                ? 'Create a free account to sync your AI & instructor workout programs.'
                : 'Browse instructor programs in the Programs tab to start training.'}
            </Text>
            {!isGuest ? (
              <Pressable
                onPress={() => setActiveTab('plans')}
                style={[styles.browseBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.browseBtnText}>Browse Programs</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </View>
    );
  }

  const weeks = program.weeks || [];
  const totalWorkout = weeks.reduce(
    (acc, w) => acc + (w.days || []).filter((d) => !d.isRestDay).length,
    0
  );
  const completedCount = (program.progress?.completedSessions || []).length;
  const progressPct = totalWorkout > 0 ? Math.round((completedCount / totalWorkout) * 100) : 0;

  let nextSession: { weekNum: number; day: DayItem } | null = null;
  for (const wk of weeks) {
    for (const d of wk.days || []) {
      if (!d.isRestDay && !isSessionCompleted(program, wk.weekNumber, d.dayNumber)) {
        nextSession = { weekNum: wk.weekNumber, day: d };
        break;
      }
    }
    if (nextSession) break;
  }

  // ── DAY DETAIL VIEW (Zero scroll waste, essential info) ─────────────────
  if (selectedDay) {
    const { weekNum, day } = selectedDay;
    const isDone = isSessionCompleted(program, weekNum, day.dayNumber);
    const exercises = day.exercises || [];
    const warmup = day.warmup || [];
    const cooldown = day.cooldown || [];

    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
      >
        <View style={styles.topRow}>
          <Pressable
            onPress={() => setSelectedDay(null)}
            style={[
              styles.backBtn,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <ChevronLeft size={16} color={colors.text} />
            <Text style={[styles.backBtnText, { color: colors.text }]}>Plans</Text>
          </Pressable>

          <View style={styles.dayBadge}>
            <Text style={styles.dayBadgeText}>
              W{weekNum} &bull; Day {day.dayNumber}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.dayHeroTitle, { color: colors.text }]}>
            {day.focus || day.title || 'Workout Session'}
          </Text>
          <Text style={[styles.dayMeta, { color: colors.textSecondary }]}>
            {exercises.length} Exercise{exercises.length !== 1 ? 's' : ''}
            {day.estimatedCalories ? ` • ~${day.estimatedCalories} kcal` : ''}
            {isDone ? ' • Done' : ''}
          </Text>

          {!isDone ? (
            <Pressable
              disabled={completing}
              onPress={() => handleCompleteDay(weekNum, day.dayNumber)}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              {completing ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <CheckCircle size={16} color="#ffffff" />
                  <Text style={styles.primaryBtnText}>Mark Session Complete</Text>
                </>
              )}
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            Exercises ({exercises.length})
          </Text>
          {exercises.map((ex, idx) => (
            <View
              key={`${ex.name}-${idx}`}
              style={[
                styles.exerciseRow,
                { backgroundColor: colors.inputBg, borderColor: colors.border },
              ]}
            >
              <View style={styles.exerciseNum}>
                <Text style={styles.exerciseNumText}>#{idx + 1}</Text>
              </View>
              <View style={styles.exerciseBody}>
                <Text style={[styles.exerciseName, { color: colors.text }]} numberOfLines={1}>
                  {ex.name}
                </Text>
                <Text style={[styles.exerciseMetrics, { color: colors.textSecondary }]}>
                  {ex.prescriptionMode === 'duration' || (ex.duration && ex.duration > 0)
                    ? `${Math.max(1, Math.round((ex.duration || 60) / 60))} mins`
                    : `${ex.sets ?? 3} sets × ${ex.reps ?? 10}`}
                  {ex.restSeconds ? ` • ${ex.restSeconds}s rest` : ''}
                  {ex.targetMuscle ? ` • ${ex.targetMuscle}` : ''}
                  {ex.aiDetectorId ? ` • AI: ${ex.aiDetectorId}` : ''}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {warmup.length > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={() => setShowWarmup((p) => !p)}
              style={styles.collapseHeader}
            >
              <Text style={[styles.sectionHeading, { color: colors.text }]}>
                Warm-Up ({warmup.length})
              </Text>
              {showWarmup ? (
                <ChevronDown size={16} color={colors.textSecondary} />
              ) : (
                <ChevronRight size={16} color={colors.textSecondary} />
              )}
            </Pressable>
            {showWarmup
              ? warmup.map((w, i) => (
                  <Text key={i} style={[styles.routineLine, { color: colors.textSecondary }]}>
                    &bull; {typeof w === 'string' ? w : w.text || 'Warm-up'}
                  </Text>
                ))
              : null}
          </View>
        ) : null}

        {cooldown.length > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={() => setShowCooldown((p) => !p)}
              style={styles.collapseHeader}
            >
              <Text style={[styles.sectionHeading, { color: colors.text }]}>
                Cool-Down ({cooldown.length})
              </Text>
              {showCooldown ? (
                <ChevronDown size={16} color={colors.textSecondary} />
              ) : (
                <ChevronRight size={16} color={colors.textSecondary} />
              )}
            </Pressable>
            {showCooldown
              ? cooldown.map((c, i) => (
                  <Text key={i} style={[styles.routineLine, { color: colors.textSecondary }]}>
                    &bull; {typeof c === 'string' ? c : c.text || 'Cool-down'}
                  </Text>
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>
    );
  }

  // ── PROGRAM OVERVIEW ────────────────────────────────────────────────────
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {renderTabBar()}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadPrograms();
            }}
          />
        }
      >
      <NeatTrackerCard />
      <View
        style={[
          styles.card,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <View style={styles.heroHeader}>
          <View style={styles.heroIconBox}>
            <Dumbbell size={20} color="#3b82f6" />
          </View>
          <Text style={[styles.programTitle, { color: colors.text }]}>{program.title}</Text>
        </View>

        <View style={styles.progressBlock}>
          <View style={styles.progressMeta}>
            <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
              Week {program.progress?.currentWeek || 1} &bull; Day {program.progress?.currentDay || 1}
            </Text>
            <Text style={styles.progressPct}>
              {progressPct}% ({completedCount}/{totalWorkout})
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: colors.inputBg }]}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
        </View>

        {nextSession ? (
          <Pressable
            onPress={() => {
              setShowWarmup(false);
              setShowCooldown(false);
              setSelectedDay({ weekNum: nextSession!.weekNum, day: nextSession!.day });
            }}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Play size={16} color="#ffffff" />
            <Text style={styles.primaryBtnText}>
              {completedCount === 0
                ? `Start Week ${nextSession.weekNum} • Day ${nextSession.day.dayNumber}`
                : `Continue Week ${nextSession.weekNum} • Day ${nextSession.day.dayNumber}`}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {program?.dietRules ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionHeading, { color: colors.text }]}>
            Diet &amp; Hydration Targets
          </Text>
          <Text style={[styles.exerciseMetrics, { color: colors.textSecondary }]}>
            Daily Calories: {program.dietRules.minCalories ?? 1800} – {program.dietRules.maxCalories ?? 2100} kcal
            {' • '}
            {program.dietRules.mealsPerDay ?? 3} Meals/Day
            {' • '}
            Water: {program.dietRules.waterTargetLiters ?? 3.0} L
          </Text>
          {Array.isArray(program.dietRules.mealSplits) && program.dietRules.mealSplits.length > 0 ? (
            <View style={{ gap: 6, marginTop: 4 }}>
              {program.dietRules.mealSplits.map((m) => (
                <View
                  key={m.mealNumber}
                  style={[
                    styles.exerciseRow,
                    { backgroundColor: colors.inputBg, borderColor: colors.border, paddingVertical: 8 },
                  ]}
                >
                  <Text style={[styles.exerciseName, { color: colors.text, flex: 1 }]}>
                    {m.label || `Meal ${m.mealNumber}`}
                  </Text>
                  <Text style={[styles.exerciseMetrics, { color: colors.success, fontWeight: '700' }]}>
                    {m.minCalories} – {m.maxCalories} kcal
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {program.dietRules.notes ? (
            <Text style={[styles.exerciseMetrics, { color: colors.textSecondary, marginTop: 2 }]}>
              {program.dietRules.notes}
            </Text>
          ) : null}
        </View>
      ) : null}

      {weeks.map((wk) => {
        const isExpanded = expandedWeek === wk.weekNumber;
        const wkDays = wk.days || [];
        const wkDone = wkDays.filter(
          (d) => !d.isRestDay && isSessionCompleted(program, wk.weekNumber, d.dayNumber)
        ).length;
        const wkTotal = wkDays.filter((d) => !d.isRestDay).length;

        return (
          <View
            key={wk.weekNumber}
            style={[
              styles.weekCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={() => setExpandedWeek(isExpanded ? -1 : wk.weekNumber)}
              style={styles.weekTrigger}
            >
              <View style={styles.weekLeft}>
                <View style={styles.weekBadge}>
                  <Text style={styles.weekBadgeText}>W{wk.weekNumber}</Text>
                </View>
                <View style={styles.weekInfo}>
                  <Text style={[styles.weekTitle, { color: colors.text }]}>
                    Week {wk.weekNumber}
                  </Text>
                  {wk.focus ? (
                    <Text
                      style={[styles.weekFocus, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {wk.focus}
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={styles.weekRight}>
                <Text style={[styles.weekCount, { color: colors.textSecondary }]}>
                  {wkDone}/{wkTotal}
                </Text>
                {isExpanded ? (
                  <ChevronDown size={16} color={colors.textSecondary} />
                ) : (
                  <ChevronRight size={16} color={colors.textSecondary} />
                )}
              </View>
            </Pressable>

            {isExpanded
              ? wkDays.map((day) => {
                  const done = !day.isRestDay && isSessionCompleted(program, wk.weekNumber, day.dayNumber);
                  const locked =
                    !day.isRestDay &&
                    !done &&
                    Boolean(nextSession) &&
                    (wk.weekNumber > nextSession!.weekNum ||
                      (wk.weekNumber === nextSession!.weekNum &&
                        day.dayNumber > nextSession!.day.dayNumber));

                  return (
                    <Pressable
                      key={day.dayNumber}
                      onPress={() => {
                        if (!day.isRestDay) {
                          setShowWarmup(false);
                          setShowCooldown(false);
                          setSelectedDay({ weekNum: wk.weekNumber, day });
                        }
                      }}
                      style={[
                        styles.dayRow,
                        { backgroundColor: colors.inputBg, borderColor: colors.border },
                      ]}
                    >
                      <View style={styles.dayRowLeft}>
                        <Text style={[styles.dayRowTitle, { color: colors.text }]} numberOfLines={1}>
                          Day {day.dayNumber}: {day.focus || day.title || (day.isRestDay ? 'Rest' : 'Workout')}
                        </Text>
                        <Text style={[styles.dayRowSub, { color: colors.textSecondary }]}>
                          {day.isRestDay
                            ? 'Rest Day'
                            : `${(day.exercises || []).length} Exercises`}
                        </Text>
                      </View>
                      {done ? (
                        <Text style={styles.doneTag}>Done</Text>
                      ) : locked ? (
                        <Lock size={14} color={colors.textSecondary} />
                      ) : !day.isRestDay ? (
                        <Text style={styles.startTag}>Start &rsaquo;</Text>
                      ) : null}
                    </Pressable>
                  );
                })
              : null}
          </View>
        );
      })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  hubTabsWrap: {
    flexDirection: 'row',
    marginHorizontal: 14,
    marginTop: 10,
    marginBottom: 4,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  hubTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  browseBtn: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  browseBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 14,
    gap: 12,
  },
  emptyWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  emptyCard: {
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  dayBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
  },
  dayBadgeText: {
    color: '#3b82f6',
    fontSize: 12,
    fontWeight: '800',
  },
  card: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  programTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 22,
  },
  progressBlock: {
    gap: 6,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '800',
    color: '#3b82f6',
  },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: '#3b82f6',
  },
  primaryBtn: {
    height: 44,
    borderRadius: 11,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  weekCard: {
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  weekTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  weekLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  weekBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekBadgeText: {
    color: '#3b82f6',
    fontSize: 12,
    fontWeight: '800',
  },
  weekInfo: {
    flex: 1,
    minWidth: 0,
  },
  weekTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  weekFocus: {
    fontSize: 12,
  },
  weekRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  weekCount: {
    fontSize: 12,
    fontWeight: '700',
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: 8,
  },
  dayRowLeft: {
    flex: 1,
    minWidth: 0,
  },
  dayRowTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  dayRowSub: {
    fontSize: 11,
  },
  doneTag: {
    color: '#10b981',
    fontSize: 12,
    fontWeight: '800',
  },
  startTag: {
    color: '#3b82f6',
    fontSize: 13,
    fontWeight: '800',
  },
  dayHeroTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  dayMeta: {
    fontSize: 13,
    fontWeight: '500',
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  exerciseNum: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseNumText: {
    color: '#3b82f6',
    fontSize: 12,
    fontWeight: '800',
  },
  exerciseBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  exerciseName: {
    fontSize: 14,
    fontWeight: '700',
  },
  exerciseMetrics: {
    fontSize: 12,
  },
  collapseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routineLine: {
    fontSize: 13,
    lineHeight: 19,
  },
});

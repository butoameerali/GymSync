import { Href, useRouter } from 'expo-router';
import {
  Activity,
  Building2,
  Calendar,
  Dumbbell,
  Flame,
  HelpCircle,
  Scale,
  Trophy,
  Utensils,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppButton,
  EmptyState,
  LoadingView,
  StatusBadge,
  SurfaceCard,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet } from '../services/api';
import { formatShortDate } from '../utils/format';

interface DashboardData {
  points?: number;
  streak?: number;
  workoutCount?: number;
  gymName?: string;
  membershipStatus?: string;
  activeProgramTitle?: string;
  recentWorkouts?: Array<{ _id?: string; title?: string; exerciseName?: string; date?: string }>;
}

export default function DashboardScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { userName, isGuest } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiGet<DashboardData>(`/users/dashboard/${encodeURIComponent(userName)}`);
      setData(res);
    } catch {
      try {
        const u = await apiGet<DashboardData>(`/users/${encodeURIComponent(userName)}`);
        setData(u);
      } catch {
        setData(null);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest, userName]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingView message="Loading dashboard..." />;

  if (isGuest) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={<Activity size={28} color={colors.primary} />}
          title="Personal Fitness Dashboard"
          message="Sign in to view your stats, active gym membership, and workout history."
          actionLabel="Sign In"
          onAction={() => router.push('/(auth)/login' as Href)}
        />
      </View>
    );
  }

  const tiles = [
    { label: 'Workout Hub', sub: 'Plans & exercises', href: '/(tabs)/workout', color: colors.primary, icon: Dumbbell },
    { label: 'Your Gym', sub: data?.gymName || 'Check membership', href: '/my-gym', color: colors.purple, icon: Building2 },
    { label: 'Weight Loss', sub: 'Projections & weigh-ins', href: '/weight-loss', color: colors.success, icon: Scale },
    { label: 'Food Log', sub: 'Daily macros & diary', href: '/food-log', color: colors.warning, icon: Utensils },
    { label: 'Rankings', sub: 'Weekly league standing', href: '/rankings', color: '#eab308', icon: Trophy },
    { label: 'Support', sub: 'Tickets & complaints', href: '/complaints', color: colors.danger, icon: HelpCircle },
  ];

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <SurfaceCard>
        <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.7 }}>
          ATHLETE OVERVIEW
        </Text>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '900' }}>{userName}</Text>
        <View style={styles.metricsRow}>
          <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
            <Flame size={16} color="#f97316" />
            <Text style={[styles.metricVal, { color: colors.text }]}>{data?.streak ?? 0}</Text>
            <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Streak</Text>
          </View>
          <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
            <Dumbbell size={16} color={colors.primary} />
            <Text style={[styles.metricVal, { color: colors.text }]}>{data?.workoutCount ?? 0}</Text>
            <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Workouts</Text>
          </View>
          <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
            <Trophy size={16} color={colors.success} />
            <Text style={[styles.metricVal, { color: colors.text }]}>{data?.points ?? 0}</Text>
            <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>XP</Text>
          </View>
        </View>
      </SurfaceCard>

      {data?.gymName ? (
        <SurfaceCard>
          <View style={styles.rowBetween}>
            <View>
              <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>MEMBERSHIP</Text>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>{data.gymName}</Text>
            </View>
            <StatusBadge label={data.membershipStatus || 'Active'} tone="success" />
          </View>
          <AppButton label="Open Your Gym" variant="outline" size="sm" onPress={() => router.push('/my-gym' as Href)} />
        </SurfaceCard>
      ) : null}

      <View style={styles.grid}>
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Pressable
              key={t.label}
              onPress={() => router.push(t.href as Href)}
              style={[
                styles.tile,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              <View style={[styles.tileIcon, { backgroundColor: `${t.color}20` }]}>
                <Icon size={20} color={t.color} />
              </View>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{t.label}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>{t.sub}</Text>
            </Pressable>
          );
        })}
      </View>

      {Array.isArray(data?.recentWorkouts) && data!.recentWorkouts!.length > 0 ? (
        <SurfaceCard>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>Recent Activity</Text>
          {data!.recentWorkouts!.slice(0, 6).map((w, i) => (
            <View key={w._id || `rw-${i}`} style={[styles.histRow, { borderTopColor: colors.border }]}>
              <Calendar size={14} color={colors.primary} />
              <Text style={{ color: colors.text, fontWeight: '700', flex: 1 }}>
                {w.title || w.exerciseName || 'Session'}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>{formatShortDate(w.date)}</Text>
            </View>
          ))}
        </SurfaceCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: { flex: 1, borderRadius: 11, paddingVertical: 10, alignItems: 'center', gap: 2 },
  metricVal: { fontSize: 17, fontWeight: '900' },
  metricLbl: { fontSize: 11, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, borderRadius: 14, borderWidth: 1, padding: 13, gap: 5 },
  tileIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
});

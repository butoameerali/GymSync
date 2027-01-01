import { Href, Redirect, useRouter } from 'expo-router';
import { MessageSquare, Users } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppButton,
  EmptyState,
  LoadingView,
  SegmentedTabs,
  StatusBadge,
  SurfaceCard,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPost } from '../services/api';
import { asArray } from '../utils/format';
import { isAdminRole, isGymTrainerRole } from '../utils/roles';

interface TraineeItem {
  _id?: string;
  name: string;
  goal?: string;
  attendanceStatus?: string;
}

interface GymPlanItem {
  _id: string;
  title?: string;
  memberName?: string;
}

export default function GymTrainerScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { role, isLoading } = useAuth();
  const [tab, setTab] = useState<'trainees' | 'plans'>('trainees');
  const [trainees, setTrainees] = useState<TraineeItem[]>([]);
  const [plans, setPlans] = useState<GymPlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const isAuthorized = isGymTrainerRole(role) || isAdminRole(role);

  const load = useCallback(async () => {
    if (!isAuthorized) return;
    try {
      const [ws, pl] = await Promise.all([
        apiGet<{ trainees?: TraineeItem[]; members?: TraineeItem[] }>('/gym-owner/trainer-workspace').catch(() => ({})),
        apiGet<GymPlanItem[] | { plans?: GymPlanItem[] }>('/gym-owner/plans').catch(() => []),
      ]);
      const wsObj = ws as { trainees?: TraineeItem[]; members?: TraineeItem[] };
      setTrainees(wsObj.trainees || wsObj.members || []);
      setPlans(asArray<GymPlanItem>(pl, 'plans'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthorized]);

  useEffect(() => {
    if (isAuthorized) {
      load();
    }
  }, [load, isAuthorized]);

  if (isLoading) return <LoadingView message="Verifying access..." />;
  if (!isAuthorized) return <Redirect href="/(tabs)" />;

  const checkIn = async (memberName: string) => {
    try {
      await apiPost('/gym-owner/attendance/check-in', { memberName });
      Alert.alert('Checked In', `${memberName} marked present.`);
      load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Check-in failed');
    }
  };

  if (loading) return <LoadingView message="Loading trainer portal..." />;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <SegmentedTabs
        tabs={[
          { key: 'trainees', label: 'Trainees', badge: trainees.length },
          { key: 'plans', label: 'Plans', badge: plans.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'trainees' ? (
        trainees.length === 0 ? (
          <EmptyState
            icon={<Users size={24} color={colors.cyan} />}
            title="No Assigned Trainees"
            message="Trainees assigned by your gym owner will show up here."
          />
        ) : (
          trainees.map((t, i) => (
            <SurfaceCard key={t._id || `${t.name}-${i}`}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{t.name}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>{t.goal || 'Member'}</Text>
                </View>
                <StatusBadge label={t.attendanceStatus || 'Active'} tone="success" />
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <AppButton label="Check In" variant="success" size="sm" onPress={() => checkIn(t.name)} style={{ flex: 1 }} />
                <AppButton
                  label="Message"
                  variant="secondary"
                  size="sm"
                  icon={<MessageSquare size={14} color={colors.text} />}
                  onPress={() => router.push(`/chat/${encodeURIComponent(t.name)}` as Href)}
                  style={{ flex: 1 }}
                />
              </View>
            </SurfaceCard>
          ))
        )
      ) : plans.length === 0 ? (
        <EmptyState icon={<Users size={24} color={colors.primary} />} title="No Gym Plans Yet" />
      ) : (
        plans.map((p) => (
          <SurfaceCard key={p._id}>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{p.title || 'Member Plan'}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>{p.memberName || 'Assigned trainee'}</Text>
          </SurfaceCard>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 11, paddingBottom: 30 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});

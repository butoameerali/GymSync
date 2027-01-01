import { Href, useRouter } from 'expo-router';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  MessageSquare,
  UserCheck,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppButton,
  EmptyState,
  LoadingView,
  StatusBadge,
  SurfaceCard,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPut } from '../services/api';
import { asArray, formatShortDate } from '../utils/format';

interface GymPlanSchedule {
  _id?: string;
  day?: string;
  title?: string;
  completed?: boolean;
  exercises?: Array<{ name?: string; sets?: number | string; reps?: number | string }>;
}

interface MyGymData {
  gym?: { _id?: string; name?: string; city?: string; location?: string; openingHours?: string };
  membershipStatus?: string;
  membershipExpiresAt?: string;
  trainerName?: string;
  activePlan?: { _id?: string; title?: string; schedule?: GymPlanSchedule[] };
  attendance?: Array<{ _id?: string; date?: string; checkInTime?: string; checkOutTime?: string; status?: string }>;
}

interface TourRequestItem {
  _id: string;
  gymName?: string;
  tourDate?: string;
  timeSlot?: string;
  status?: string;
}

export default function MyGymScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { userName, isGuest } = useAuth();

  const [data, setData] = useState<MyGymData | null>(null);
  const [tours, setTours] = useState<TourRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMyGym = useCallback(async () => {
    if (isGuest || !userName) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [gData, tData] = await Promise.all([
        apiGet<MyGymData>(`/gyms/my-gym-data/${encodeURIComponent(userName)}`).catch(() => null),
        apiGet<TourRequestItem[] | { tourRequests?: TourRequestItem[] }>('/gyms/my-tour-requests').catch(() => []),
      ]);
      setData(gData);
      setTours(asArray<TourRequestItem>(tData, 'tourRequests'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest, userName]);

  useEffect(() => {
    loadMyGym();
  }, [loadMyGym]);

  const handleCompleteDay = async (planId: string, scheduleId: string) => {
    try {
      await apiPut(`/gyms/plans/${planId}/schedule/${scheduleId}/complete`, {});
      Alert.alert('Completed', 'Gym workout day marked complete!');
      loadMyGym();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update schedule');
    }
  };

  if (loading) return <LoadingView message="Loading your gym workspace..." />;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadMyGym();
          }}
        />
      }
    >
      {!data?.gym?.name ? (
        <EmptyState
          icon={<Building2 size={28} color={colors.primary} />}
          title="No Active Gym Membership"
          message="Explore partner gyms nearby to join monthly, yearly, or hourly slot bookings."
          actionLabel="Explore Partner Gyms"
          onAction={() => router.push('/gyms' as Href)}
        />
      ) : (
        <>
          <SurfaceCard>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.eyebrow, { color: colors.primary }]}>ACTIVE FACILITY</Text>
                <Text style={[styles.gymTitle, { color: colors.text }]}>{data.gym.name}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  {data.gym.city || data.gym.location || 'Partner Gym'}
                </Text>
              </View>
              <StatusBadge label={data.membershipStatus || 'Active'} tone="success" />
            </View>
            {data.membershipExpiresAt ? (
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                Expires: {formatShortDate(data.membershipExpiresAt)}
              </Text>
            ) : null}
            {data.gym.openingHours ? (
              <View style={styles.inlineRow}>
                <Clock size={13} color={colors.textSecondary} />
                <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>{data.gym.openingHours}</Text>
              </View>
            ) : null}
            {data.gym._id ? (
              <AppButton
                label="View Facility Page"
                variant="outline"
                size="sm"
                onPress={() => router.push(`/gym/${data.gym!._id}` as Href)}
              />
            ) : null}
          </SurfaceCard>

          {data.trainerName ? (
            <SurfaceCard>
              <View style={styles.rowBetween}>
                <View style={styles.inlineRow}>
                  <UserCheck size={20} color={colors.success} />
                  <View>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                      ASSIGNED TRAINER
                    </Text>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>
                      {data.trainerName}
                    </Text>
                  </View>
                </View>
                <AppButton
                  label="Message"
                  size="sm"
                  icon={<MessageSquare size={14} color="#fff" />}
                  onPress={() => router.push(`/chat/${encodeURIComponent(data.trainerName!)}` as Href)}
                />
              </View>
            </SurfaceCard>
          ) : null}

          {data.activePlan?.schedule && data.activePlan.schedule.length > 0 ? (
            <SurfaceCard>
              <Text style={[styles.secHeading, { color: colors.text }]}>
                {data.activePlan.title || 'Assigned Gym Schedule'}
              </Text>
              {data.activePlan.schedule.map((s, i) => (
                <View
                  key={s._id || `sch-${i}`}
                  style={[styles.scheduleRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                      {s.day || `Day ${i + 1}`} {s.title ? `• ${s.title}` : ''}
                    </Text>
                    {Array.isArray(s.exercises) ? (
                      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                        {s.exercises.map((e) => e.name).filter(Boolean).slice(0, 3).join(', ')}
                      </Text>
                    ) : null}
                  </View>
                  {s.completed ? (
                    <CheckCircle2 size={20} color={colors.success} />
                  ) : data.activePlan?._id && s._id ? (
                    <AppButton
                      label="Done"
                      size="sm"
                      onPress={() => handleCompleteDay(data.activePlan!._id!, s._id!)}
                    />
                  ) : null}
                </View>
              ))}
            </SurfaceCard>
          ) : null}

          {Array.isArray(data.attendance) && data.attendance.length > 0 ? (
            <SurfaceCard>
              <Text style={[styles.secHeading, { color: colors.text }]}>Recent Attendance</Text>
              {data.attendance.slice(0, 10).map((a, i) => (
                <View key={a._id || `att-${i}`} style={[styles.attRow, { borderTopColor: colors.border }]}>
                  <Calendar size={14} color={colors.primary} />
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, flex: 1 }}>
                    {formatShortDate(a.date || a.checkInTime)}
                  </Text>
                  <StatusBadge label={a.status || 'Checked In'} tone="success" />
                </View>
              ))}
            </SurfaceCard>
          ) : null}
        </>
      )}

      {tours.length > 0 ? (
        <SurfaceCard>
          <Text style={[styles.secHeading, { color: colors.text }]}>My Tour Requests</Text>
          {tours.map((t) => (
            <View key={t._id} style={[styles.attRow, { borderTopColor: colors.border }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>
                  {t.gymName || 'Partner Gym'}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  {[t.tourDate, t.timeSlot].filter(Boolean).join(' • ')}
                </Text>
              </View>
              <StatusBadge
                label={t.status || 'Pending'}
                tone={t.status === 'Approved' ? 'success' : t.status === 'Rejected' ? 'danger' : 'warning'}
              />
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
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.7 },
  gymTitle: { fontSize: 19, fontWeight: '900' },
  secHeading: { fontSize: 15, fontWeight: '800' },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 11, borderWidth: 1 },
  attRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth },
});

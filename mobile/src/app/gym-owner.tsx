import { Redirect } from 'expo-router';
import { CheckCircle2, Lock, Unlock, Users } from 'lucide-react-native';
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
import { isAdminRole, isGymOwnerRole } from '../utils/roles';
import { apiGet, apiPost, apiPut } from '../services/api';
import { asArray, formatCurrency } from '../utils/format';

interface BranchGym {
  _id: string;
  name: string;
  city?: string;
  approvalStatus?: string;
  monthlyFee?: number;
  timeSlots?: Array<{ _id: string; label: string; isLocked?: boolean }>;
}

interface OwnerPayment {
  _id: string;
  userName?: string;
  gymName?: string;
  amount?: number;
  paymentMethod?: string;
  status?: string;
  timeSlot?: string;
}

interface OwnerTour {
  _id: string;
  userName?: string;
  tourDate?: string;
  timeSlot?: string;
  status?: string;
}

export default function GymOwnerScreen() {
  const colors = useTheme();
  const { userName, role, isLoading } = useAuth();
  const [tab, setTab] = useState<'overview' | 'payments' | 'slots' | 'tours'>('overview');
  const [gyms, setGyms] = useState<BranchGym[]>([]);
  const [payments, setPayments] = useState<OwnerPayment[]>([]);
  const [tours, setTours] = useState<OwnerTour[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const isAuthorized = isGymOwnerRole(role) || isAdminRole(role);

  const load = useCallback(async () => {
    if (!isAuthorized) return;
    try {
      const [dash, payRes] = await Promise.all([
        apiGet<{ gyms?: BranchGym[]; gym?: BranchGym }>(`/gym-owner/dashboard/${encodeURIComponent(userName)}`).catch(() => ({})),
        apiGet<OwnerPayment[] | { payments?: OwnerPayment[] }>('/gym-owner/payments').catch(() => []),
      ]);
      const branchList = Array.isArray((dash as { gyms?: BranchGym[] })?.gyms)
        ? (dash as { gyms: BranchGym[] }).gyms
        : (dash as { gym?: BranchGym })?.gym
        ? [(dash as { gym: BranchGym }).gym]
        : [];
      setGyms(branchList);
      setPayments(asArray<OwnerPayment>(payRes, 'payments'));
      if (branchList[0]?._id) {
        apiGet<OwnerTour[] | { tourRequests?: OwnerTour[] }>(`/gym-owner/tour-requests/${branchList[0]._id}`)
          .then((tr) => setTours(asArray<OwnerTour>(tr, 'tourRequests')))
          .catch(() => {});
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userName, isAuthorized]);

  useEffect(() => {
    if (isAuthorized) {
      load();
    }
  }, [load, isAuthorized]);

  if (isLoading) return <LoadingView message="Verifying access..." />;
  if (!isAuthorized) return <Redirect href="/(tabs)" />;

  const handlePaymentAction = async (id: string, action: 'confirm' | 'reject') => {
    try {
      await apiPost(`/gym-owner/payments/${id}/${action}`, {});
      Alert.alert('Updated', `Payment ${action === 'confirm' ? 'confirmed' : 'rejected'}.`);
      load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleToggleSlotLock = async (gymId: string, slotId: string, nextLocked: boolean) => {
    try {
      await apiPut(`/gym-owner/gym/${gymId}/slots/${slotId}/lock`, { isLocked: nextLocked });
      load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not update slot');
    }
  };

  const handleTourStatus = async (id: string, status: 'Approved' | 'Rejected') => {
    try {
      await apiPut(`/gym-owner/tour-requests/${id}/status`, { status });
      load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not update tour');
    }
  };

  if (loading) return <LoadingView message="Loading owner workspace..." />;

  const pendingPayments = payments.filter((p) => /pending/i.test(p.status || ''));

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <SegmentedTabs
        tabs={[
          { key: 'overview', label: 'Branches' },
          { key: 'payments', label: 'Payments', badge: pendingPayments.length },
          { key: 'slots', label: 'Slots' },
          { key: 'tours', label: 'Tours' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'overview' ? (
        gyms.length === 0 ? (
          <EmptyState
            icon={<Users size={26} color={colors.primary} />}
            title="No Branches Linked"
            message="Complete gym registration on the web portal to manage branches here."
          />
        ) : (
          gyms.map((g) => (
            <SurfaceCard key={g._id}>
              <View style={styles.rowBetween}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', flex: 1 }}>{g.name}</Text>
                <StatusBadge label={g.approvalStatus || 'Active'} tone={g.approvalStatus === 'Approved' ? 'success' : 'warning'} />
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                {g.city || 'Facility'} • {formatCurrency(g.monthlyFee)}/mo
              </Text>
            </SurfaceCard>
          ))
        )
      ) : tab === 'payments' ? (
        payments.length === 0 ? (
          <EmptyState icon={<CheckCircle2 size={24} color={colors.success} />} title="No Payments" />
        ) : (
          payments.map((p) => (
            <SurfaceCard key={p._id}>
              <View style={styles.rowBetween}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14.5 }}>
                  {p.userName || 'Member'}
                </Text>
                <StatusBadge
                  label={p.status || 'Pending'}
                  tone={p.status === 'Completed' ? 'success' : p.status === 'Rejected' ? 'danger' : 'warning'}
                />
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                {formatCurrency(p.amount)} • {p.paymentMethod} {p.timeSlot ? `• ${p.timeSlot}` : ''}
              </Text>
              {/pending/i.test(p.status || '') ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <AppButton label="Confirm" variant="success" size="sm" onPress={() => handlePaymentAction(p._id, 'confirm')} style={{ flex: 1 }} />
                  <AppButton label="Reject" variant="danger" size="sm" onPress={() => handlePaymentAction(p._id, 'reject')} style={{ flex: 1 }} />
                </View>
              ) : null}
            </SurfaceCard>
          ))
        )
      ) : tab === 'slots' ? (
        gyms.flatMap((g) =>
          (g.timeSlots || []).map((s) => (
            <SurfaceCard key={`${g._id}-${s._id}`}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={{ color: colors.text, fontWeight: '800' }}>{s.label}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>{g.name}</Text>
                </View>
                <AppButton
                  label={s.isLocked ? 'Unlock' : 'Lock'}
                  variant={s.isLocked ? 'success' : 'danger'}
                  size="sm"
                  icon={s.isLocked ? <Unlock size={14} color="#fff" /> : <Lock size={14} color="#fff" />}
                  onPress={() => handleToggleSlotLock(g._id, s._id, !s.isLocked)}
                />
              </View>
            </SurfaceCard>
          ))
        )
      ) : tours.length === 0 ? (
        <EmptyState icon={<Users size={24} color={colors.primary} />} title="No Tour Requests" />
      ) : (
        tours.map((t) => (
          <SurfaceCard key={t._id}>
            <View style={styles.rowBetween}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{t.userName || 'Visitor'}</Text>
              <StatusBadge label={t.status || 'Pending'} tone={t.status === 'Approved' ? 'success' : 'warning'} />
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
              {[t.tourDate, t.timeSlot].filter(Boolean).join(' • ')}
            </Text>
            {t.status === 'Pending' ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <AppButton label="Approve" variant="success" size="sm" onPress={() => handleTourStatus(t._id, 'Approved')} style={{ flex: 1 }} />
                <AppButton label="Decline" variant="danger" size="sm" onPress={() => handleTourStatus(t._id, 'Rejected')} style={{ flex: 1 }} />
              </View>
            ) : null}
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

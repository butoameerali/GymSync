import { Href, useRouter } from 'expo-router';
import { Scale, ShieldAlert, TrendingDown } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppButton,
  EmptyState,
  FormField,
  LoadingView,
  ModalSheet,
  StatusBadge,
  SurfaceCard,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPost } from '../services/api';
import { formatShortDate } from '../utils/format';

interface WeightLossEnrollment {
  _id?: string;
  programTitle?: string;
  startWeightKg?: number;
  currentWeightKg?: number;
  targetWeightKg?: number;
  targetDurationWeeks?: number;
  dailyCalorieTarget?: number;
  status?: string;
  weighIns?: Array<{ date?: string; weightKg?: number; waistCm?: number; notes?: string }>;
}

interface ProjectionResult {
  safeRateKgPerWeek?: number;
  dailyCalorieTarget?: number;
  estimatedWeeks?: number;
  warning?: string;
  message?: string;
}

export default function WeightLossScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { isGuest } = useAuth();

  const [enrollment, setEnrollment] = useState<WeightLossEnrollment | null>(null);
  const [loading, setLoading] = useState(true);

  // Enrollment form
  const [targetWeight, setTargetWeight] = useState('');
  const [targetWeeks, setTargetWeeks] = useState('12');
  const [projection, setProjection] = useState<ProjectionResult | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [ackMedical, setAckMedical] = useState(false);

  // Weigh-in modal
  const [weighInOpen, setWeighInOpen] = useState(false);
  const [newWeight, setNewWeight] = useState('');
  const [newWaist, setNewWaist] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [savingWeighIn, setSavingWeighIn] = useState(false);

  const loadActive = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiGet<{ enrollment?: WeightLossEnrollment } | WeightLossEnrollment>(
        '/weight-loss/active'
      );
      const doc =
        res && typeof res === 'object' && 'enrollment' in res
          ? res.enrollment || null
          : (res as WeightLossEnrollment | null);
      setEnrollment(doc && (doc._id || doc.targetWeightKg) ? doc : null);
    } catch {
      setEnrollment(null);
    } finally {
      setLoading(false);
    }
  }, [isGuest]);

  useEffect(() => {
    loadActive();
  }, [loadActive]);

  const handleCalculate = async () => {
    if (!targetWeight.trim()) {
      Alert.alert('Enter Target', 'Please enter your target weight in kg.');
      return;
    }
    setCalculating(true);
    try {
      const res = await apiPost<ProjectionResult>('/weight-loss/calculate', {
        targetWeightKg: Number(targetWeight),
        targetDurationWeeks: Number(targetWeeks) || 12,
      });
      setProjection(res);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to calculate projection');
    } finally {
      setCalculating(false);
    }
  };

  const handleEnroll = async () => {
    if (!ackMedical) {
      Alert.alert('Acknowledgement Required', 'Please confirm the safety notice before enrolling.');
      return;
    }
    setEnrolling(true);
    try {
      await apiPost('/weight-loss/enroll', {
        targetWeightKg: Number(targetWeight),
        targetDurationWeeks: Number(targetWeeks) || 12,
        medicalWarningAcknowledged: true,
      });
      Alert.alert('Enrolled!', 'Your guided weight loss plan is now active.');
      loadActive();
    } catch (err) {
      Alert.alert('Enrollment Failed', err instanceof Error ? err.message : 'Unable to enroll');
    } finally {
      setEnrolling(false);
    }
  };

  const handleWeighIn = async () => {
    if (!newWeight.trim()) return;
    setSavingWeighIn(true);
    try {
      await apiPost('/weight-loss/weigh-in', {
        weightKg: Number(newWeight),
        waistCm: newWaist ? Number(newWaist) : undefined,
        notes: newNotes.trim(),
        date: new Date().toISOString().split('T')[0],
      });
      setWeighInOpen(false);
      setNewWeight('');
      setNewWaist('');
      setNewNotes('');
      loadActive();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save weigh-in');
    } finally {
      setSavingWeighIn(false);
    }
  };

  const handleCancel = () => {
    Alert.alert('Leave Program', 'Are you sure you want to leave your weight loss program?', [
      { text: 'Keep Going', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiPost('/weight-loss/cancel', {});
            setEnrollment(null);
          } catch (err) {
            Alert.alert('Error', err instanceof Error ? err.message : 'Unable to cancel');
          }
        },
      },
    ]);
  };

  if (loading) return <LoadingView message="Loading Weight Loss program..." />;

  if (isGuest) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={<Scale size={28} color={colors.success} />}
          title="Sign In Required"
          message="Create a free account to calculate safe metabolic projections and enroll."
          actionLabel="Sign In"
          onAction={() => router.push('/(auth)/login' as Href)}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {enrollment ? (
        <>
          <SurfaceCard>
            <View style={styles.rowBetween}>
              <StatusBadge label={enrollment.status || 'Active'} tone="success" />
              <AppButton label="Leave" variant="danger" size="sm" onPress={handleCancel} />
            </View>
            <Text style={[styles.heroTitle, { color: colors.text }]}>
              {enrollment.programTitle || 'Guided Weight Loss Plan'}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              {enrollment.targetDurationWeeks || 12} Weeks Target
            </Text>

            <View style={styles.metricsRow}>
              <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.metricVal, { color: colors.text }]}>
                  {enrollment.currentWeightKg ?? enrollment.startWeightKg ?? '—'} kg
                </Text>
                <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Current</Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.metricVal, { color: colors.success }]}>
                  {enrollment.targetWeightKg ?? '—'} kg
                </Text>
                <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Target</Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.metricVal, { color: colors.warning }]}>
                  {enrollment.dailyCalorieTarget ?? '—'}
                </Text>
                <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>kcal/day</Text>
              </View>
            </View>

            <AppButton
              label="Log Weigh-In"
              icon={<TrendingDown size={16} color="#fff" />}
              onPress={() => setWeighInOpen(true)}
            />
          </SurfaceCard>

          <SurfaceCard>
            <Text style={[styles.secHeading, { color: colors.text }]}>
              Weigh-In History ({enrollment.weighIns?.length || 0})
            </Text>
            {(enrollment.weighIns || []).length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                Log your first weigh-in to track progress over time.
              </Text>
            ) : (
              (enrollment.weighIns || []).slice().reverse().map((w, i) => (
                <View key={i} style={[styles.logRow, { borderTopColor: colors.border }]}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                    {w.weightKg} kg {w.waistCm ? `• ${w.waistCm} cm waist` : ''}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {formatShortDate(w.date)}
                  </Text>
                </View>
              ))
            )}
          </SurfaceCard>
        </>
      ) : (
        <>
          <SurfaceCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.iconBox, { backgroundColor: colors.successSoft }]}>
                <Scale size={22} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.heroTitle, { color: colors.text }]}>Start Weight Loss Plan</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                  Evidence-based safe rate projections &amp; weekly check-ins
                </Text>
              </View>
            </View>

            <FormField
              label="Target Weight (kg)"
              inputProps={{ value: targetWeight, onChangeText: setTargetWeight, keyboardType: 'decimal-pad', placeholder: '70' }}
            />
            <FormField
              label="Duration (Weeks)"
              inputProps={{ value: targetWeeks, onChangeText: setTargetWeeks, keyboardType: 'number-pad', placeholder: '12' }}
            />
            <AppButton label="Calculate Safe Projection" variant="secondary" loading={calculating} onPress={handleCalculate} />
          </SurfaceCard>

          {projection ? (
            <SurfaceCard>
              <Text style={[styles.secHeading, { color: colors.text }]}>Your Projection</Text>
              <View style={styles.metricsRow}>
                {projection.dailyCalorieTarget ? (
                  <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                    <Text style={[styles.metricVal, { color: colors.warning }]}>{projection.dailyCalorieTarget}</Text>
                    <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>kcal/day</Text>
                  </View>
                ) : null}
                {projection.safeRateKgPerWeek ? (
                  <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                    <Text style={[styles.metricVal, { color: colors.success }]}>{projection.safeRateKgPerWeek} kg</Text>
                    <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>/ week</Text>
                  </View>
                ) : null}
                {projection.estimatedWeeks ? (
                  <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                    <Text style={[styles.metricVal, { color: colors.primary }]}>{projection.estimatedWeeks}w</Text>
                    <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Estimate</Text>
                  </View>
                ) : null}
              </View>
              {projection.warning || projection.message ? (
                <View style={[styles.warnBox, { backgroundColor: colors.warningSoft }]}>
                  <ShieldAlert size={16} color={colors.warning} />
                  <Text style={{ color: colors.text, fontSize: 12.5, flex: 1 }}>
                    {projection.warning || projection.message}
                  </Text>
                </View>
              ) : null}
              <AppButton
                label={ackMedical ? '✓ Safety Notice Acknowledged' : 'Acknowledge Safety Notice'}
                variant={ackMedical ? 'success' : 'outline'}
                size="sm"
                onPress={() => setAckMedical((v) => !v)}
              />
              <AppButton label="Enroll Now" loading={enrolling} disabled={!ackMedical} onPress={handleEnroll} />
            </SurfaceCard>
          ) : null}
        </>
      )}

      <ModalSheet
        visible={weighInOpen}
        title="Log Check-In"
        onClose={() => setWeighInOpen(false)}
        footer={<AppButton label="Save Check-In" onPress={handleWeighIn} loading={savingWeighIn} />}
      >
        <FormField label="Weight (kg)" inputProps={{ value: newWeight, onChangeText: setNewWeight, keyboardType: 'decimal-pad', placeholder: '74.5' }} />
        <FormField label="Waist (cm, optional)" inputProps={{ value: newWaist, onChangeText: setNewWaist, keyboardType: 'decimal-pad', placeholder: '84' }} />
        <FormField label="Notes (optional)" inputProps={{ value: newNotes, onChangeText: setNewNotes, multiline: true, placeholder: 'Energy, sleep, hunger notes...' }} />
      </ModalSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontSize: 20, fontWeight: '900' },
  secHeading: { fontSize: 15, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: { flex: 1, borderRadius: 11, paddingVertical: 10, alignItems: 'center', gap: 2 },
  metricVal: { fontSize: 16, fontWeight: '900' },
  metricLbl: { fontSize: 11, fontWeight: '700' },
  logRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth },
  warnBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10 },
});

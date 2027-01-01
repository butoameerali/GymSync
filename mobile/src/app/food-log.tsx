import { Plus, Ruler } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FoodLogTab } from '../components/FoodLogTab';
import {
  AppButton,
  EmptyState,
  FormField,
  ModalSheet,
  SegmentedTabs,
  SurfaceCard,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPost } from '../services/api';
import { formatShortDate, todayIsoDate } from '../utils/format';

interface MeasurementEntry {
  _id?: string;
  recordedAt?: string;
  date?: string;
  weight?: number;
  height?: number;
  waist?: number;
  chest?: number;
  hips?: number;
  arms?: number;
  notes?: string;
}

interface DietReport {
  totalCalories?: number;
  avgDailyCalories?: number;
  totalProteinG?: number;
  daysLogged?: number;
  dailyBreakdown?: Array<{ date: string; calories: number; proteinG: number }>;
}

export default function FoodLogScreen() {
  const colors = useTheme();
  const { isGuest } = useAuth();
  const [tab, setTab] = useState<'diary' | 'report' | 'measurements'>('diary');

  const [report, setReport] = useState<DietReport | null>(null);
  const [measurements, setMeasurements] = useState<MeasurementEntry[]>([]);
  const [currentWeight, setCurrentWeight] = useState<number | null>(null);
  const [currentHeight, setCurrentHeight] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [hips, setHips] = useState('');
  const [arms, setArms] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadExtras = useCallback(async () => {
    if (isGuest) return;
    const [rRes, mRes] = await Promise.all([
      apiGet<DietReport>(`/food-log/report?date=${todayIsoDate()}&range=week`).catch(() => null),
      apiGet<{ currentWeight?: number; currentHeight?: number; measurementHistory?: MeasurementEntry[] }>(
        '/users/measurements'
      ).catch(() => null),
    ]);
    if (rRes) setReport(rRes);
    if (mRes) {
      setCurrentWeight(mRes.currentWeight ?? null);
      setCurrentHeight(mRes.currentHeight ?? null);
      setMeasurements(Array.isArray(mRes.measurementHistory) ? mRes.measurementHistory : []);
    }
  }, [isGuest]);

  useEffect(() => {
    loadExtras();
  }, [loadExtras]);

  const handleSaveMeasurement = async () => {
    setSaving(true);
    try {
      await apiPost('/users/measurements', {
        weight: weight ? Number(weight) : undefined,
        height: height ? Number(height) : undefined,
        waist: waist ? Number(waist) : undefined,
        chest: chest ? Number(chest) : undefined,
        hips: hips ? Number(hips) : undefined,
        arms: arms ? Number(arms) : undefined,
        notes: notes.trim(),
        source: 'mobile_food_log',
      });
      setModalOpen(false);
      setWeight('');
      setHeight('');
      setWaist('');
      setChest('');
      setHips('');
      setArms('');
      setNotes('');
      loadExtras();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save measurements');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={{ padding: 14, paddingBottom: 6 }}>
        <SegmentedTabs
          tabs={[
            { key: 'diary', label: 'Diary' },
            { key: 'report', label: 'Weekly Report' },
            { key: 'measurements', label: 'Body' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'diary' ? (
        <FoodLogTab showOpenFullLink={false} />
      ) : tab === 'report' ? (
        <ScrollView contentContainerStyle={styles.content}>
          <SurfaceCard>
            <Text style={[styles.secTitle, { color: colors.text }]}>7-Day Nutrition Summary</Text>
            <View style={styles.metricsRow}>
              <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.metricVal, { color: colors.warning }]}>
                  {Math.round(report?.avgDailyCalories || 0)}
                </Text>
                <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Avg kcal/day</Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.metricVal, { color: colors.success }]}>
                  {Math.round(report?.totalProteinG || 0)}g
                </Text>
                <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Total Protein</Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                <Text style={[styles.metricVal, { color: colors.primary }]}>
                  {report?.daysLogged || 0}
                </Text>
                <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Days Logged</Text>
              </View>
            </View>
          </SurfaceCard>
          {(report?.dailyBreakdown || []).map((d, i) => (
            <SurfaceCard key={i}>
              <View style={styles.rowBetween}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{d.date}</Text>
                <Text style={{ color: colors.warning, fontWeight: '800' }}>
                  {Math.round(d.calories)} kcal • {Math.round(d.proteinG)}g P
                </Text>
              </View>
            </SurfaceCard>
          ))}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <SurfaceCard>
            <View style={styles.rowBetween}>
              <View>
                <Text style={[styles.secTitle, { color: colors.text }]}>Current Specs</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  Weight: {currentWeight ?? '—'} kg • Height: {currentHeight ?? '—'} cm
                </Text>
              </View>
              {!isGuest ? (
                <AppButton
                  label="Add"
                  size="sm"
                  icon={<Plus size={14} color="#fff" />}
                  onPress={() => setModalOpen(true)}
                />
              ) : null}
            </View>
          </SurfaceCard>

          {measurements.length === 0 ? (
            <EmptyState
              icon={<Ruler size={24} color={colors.primary} />}
              title="No Measurements Recorded"
              message="Log weight, waist, chest, hips, or arm measurements to monitor body recomposition."
              actionLabel={isGuest ? undefined : 'Record Measurements'}
              onAction={isGuest ? undefined : () => setModalOpen(true)}
            />
          ) : (
            measurements.slice().reverse().map((m, i) => (
              <SurfaceCard key={m._id || `m-${i}`}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: colors.text, fontWeight: '800' }}>
                    {formatShortDate(m.recordedAt || m.date)}
                  </Text>
                  {m.weight ? <Text style={{ color: colors.success, fontWeight: '800' }}>{m.weight} kg</Text> : null}
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                  {[
                    m.waist ? `Waist ${m.waist}cm` : null,
                    m.chest ? `Chest ${m.chest}cm` : null,
                    m.hips ? `Hips ${m.hips}cm` : null,
                    m.arms ? `Arms ${m.arms}cm` : null,
                  ]
                    .filter(Boolean)
                    .join(' • ') || 'Weight/Height update'}
                </Text>
                {m.notes ? <Text style={{ color: colors.textMuted, fontSize: 12 }}>{m.notes}</Text> : null}
              </SurfaceCard>
            ))
          )}
        </ScrollView>
      )}

      <ModalSheet
        visible={modalOpen}
        title="Record Body Measurements"
        onClose={() => setModalOpen(false)}
        footer={<AppButton label="Save Measurements" onPress={handleSaveMeasurement} loading={saving} />}
      >
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <FormField label="Weight (kg)" inputProps={{ value: weight, onChangeText: setWeight, keyboardType: 'decimal-pad' }} />
          </View>
          <View style={{ flex: 1 }}>
            <FormField label="Height (cm)" inputProps={{ value: height, onChangeText: setHeight, keyboardType: 'decimal-pad' }} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <FormField label="Waist (cm)" inputProps={{ value: waist, onChangeText: setWaist, keyboardType: 'decimal-pad' }} />
          </View>
          <View style={{ flex: 1 }}>
            <FormField label="Chest (cm)" inputProps={{ value: chest, onChangeText: setChest, keyboardType: 'decimal-pad' }} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <FormField label="Hips (cm)" inputProps={{ value: hips, onChangeText: setHips, keyboardType: 'decimal-pad' }} />
          </View>
          <View style={{ flex: 1 }}>
            <FormField label="Arms (cm)" inputProps={{ value: arms, onChangeText: setArms, keyboardType: 'decimal-pad' }} />
          </View>
        </View>
        <FormField label="Notes" inputProps={{ value: notes, onChangeText: setNotes, multiline: true }} />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  secTitle: { fontSize: 15.5, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: { flex: 1, borderRadius: 11, paddingVertical: 10, alignItems: 'center', gap: 2 },
  metricVal: { fontSize: 17, fontWeight: '900' },
  metricLbl: { fontSize: 11, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});

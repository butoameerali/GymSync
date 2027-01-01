import * as Location from 'expo-location';
import { Flame, Footprints, Play, Square, Timer } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WebMapView } from '../components/common/WebMapView';
import { AppButton, StatusBadge, SurfaceCard } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPost } from '../services/api';
import { asArray, formatDistance, formatDuration, formatShortDate, haversineKm } from '../utils/format';

interface HistoryEntry {
  _id?: string;
  date?: string;
  distanceMeters?: number;
  durationSeconds?: number;
  caloriesBurned?: number;
  steps?: number;
}

export default function RunningScreen() {
  const colors = useTheme();
  const { isGuest } = useAuth();

  const [isTracking, setIsTracking] = useState(false);
  const [route, setRoute] = useState<Array<{ lat: number; lng: number }>>([]);
  const [distanceM, setDistanceM] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [calories, setCalories] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const distRef = useRef(0);
  const elapsedRef = useRef(0);
  const calRef = useRef(0);
  const lastPtRef = useRef<{ lat: number; lng: number } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const subRef = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    if (!isGuest) {
      apiGet<HistoryEntry[] | { history?: HistoryEntry[] }>('/activity/history')
        .then((res) => setHistory(asArray<HistoryEntry>(res, 'history').slice(0, 10)))
        .catch(() => {});
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (subRef.current) subRef.current.remove();
    };
  }, [isGuest]);

  const startRun = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Location Required', 'Grant location access to track your route and distance.');
      return;
    }
    distRef.current = 0;
    elapsedRef.current = 0;
    calRef.current = 0;
    lastPtRef.current = null;
    setRoute([]);
    setDistanceM(0);
    setElapsed(0);
    setCalories(0);
    setIsTracking(true);

    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
    }, 1000);

    subRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 2500, distanceInterval: 4 },
      (loc) => {
        const pt = { lat: loc.coords.latitude, lng: loc.coords.longitude };
        if (lastPtRef.current) {
          const dKm = haversineKm(lastPtRef.current.lat, lastPtRef.current.lng, pt.lat, pt.lng);
          const dM = dKm * 1000;
          if (dM > 3 && dM < 120) {
            distRef.current += dM;
            calRef.current += 70 * dKm * 0.92;
            setDistanceM(distRef.current);
            setCalories(calRef.current);
          }
        }
        lastPtRef.current = pt;
        setRoute((prev) => [...prev, pt]);
      }
    );
  };

  const stopRun = async () => {
    setIsTracking(false);
    if (timerRef.current) clearInterval(timerRef.current);
    if (subRef.current) subRef.current.remove();
    timerRef.current = null;
    subRef.current = null;

    if (!isGuest && distRef.current > 10) {
      try {
        await apiPost('/activity/sync', {
          date: new Date().toISOString().split('T')[0],
          distanceMeters: Math.round(distRef.current),
          durationSeconds: elapsedRef.current,
          caloriesBurned: Math.round(calRef.current),
          steps: Math.round(distRef.current * 1.32),
        });
        Alert.alert('Session Saved', `Synced ${formatDistance(distRef.current)} to your activity history.`);
      } catch {
        // non-fatal
      }
    }
  };

  const paceMinKm =
    distanceM >= 50 ? elapsed / 60 / (distanceM / 1000) : 0;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <WebMapView
        routeCoords={route}
        userCoords={route.length > 0 ? route[route.length - 1] : null}
        height={280}
      />

      <SurfaceCard>
        <View style={styles.rowBetween}>
          <StatusBadge label={isTracking ? 'Tracking Live GPS' : 'Ready'} tone={isTracking ? 'success' : 'muted'} />
          {paceMinKm > 0 ? (
            <Text style={{ color: colors.textSecondary, fontWeight: '700', fontSize: 12.5 }}>
              Pace: {paceMinKm.toFixed(1)} min/km
            </Text>
          ) : null}
        </View>

        <View style={styles.metricsRow}>
          <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
            <Footprints size={15} color={colors.success} />
            <Text style={[styles.metricVal, { color: colors.text }]}>{formatDistance(distanceM)}</Text>
            <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Distance</Text>
          </View>
          <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
            <Timer size={15} color={colors.primary} />
            <Text style={[styles.metricVal, { color: colors.text }]}>{formatDuration(elapsed)}</Text>
            <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Time</Text>
          </View>
          <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
            <Flame size={15} color={colors.warning} />
            <Text style={[styles.metricVal, { color: colors.text }]}>{Math.round(calories)}</Text>
            <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>kcal</Text>
          </View>
        </View>

        <AppButton
          label={isTracking ? 'Stop & Save Session' : 'Start Walk / Run'}
          variant={isTracking ? 'danger' : 'success'}
          icon={isTracking ? <Square size={15} color="#fff" /> : <Play size={15} color="#fff" />}
          onPress={isTracking ? stopRun : startRun}
          size="lg"
        />
      </SurfaceCard>

      {history.length > 0 ? (
        <SurfaceCard>
          <Text style={[styles.secTitle, { color: colors.text }]}>Recent Sessions</Text>
          {history.map((h, i) => (
            <View key={h._id || `h-${i}`} style={[styles.histRow, { borderTopColor: colors.border }]}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                {formatShortDate(h.date)}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                {formatDistance(h.distanceMeters || 0)} • {Math.round(h.caloriesBurned || 0)} kcal
              </Text>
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
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: { flex: 1, borderRadius: 11, paddingVertical: 10, alignItems: 'center', gap: 2 },
  metricVal: { fontSize: 15, fontWeight: '900' },
  metricLbl: { fontSize: 11, fontWeight: '700' },
  secTitle: { fontSize: 15, fontWeight: '800' },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth },
});

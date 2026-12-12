import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Footprints, Flame, MapPin, Play, Square, Timer } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';

interface CheckpointItem {
  index: number;
  label: string;
  distanceMeters: number;
  elapsedSeconds: number;
  caloriesBurned: number;
}

interface NeatSession {
  id: string;
  date: string;
  distanceMeters: number;
  steps: number;
  durationSeconds: number;
  caloriesBurned: number;
  checkpoints: CheckpointItem[];
  endedAt: string;
}

interface NeatPrefs {
  enabled?: boolean;
  cloudBackup?: boolean;
  checkpointMode?: 'distance' | 'time';
  checkpointValue?: string;
  checkpointUnit?: 'm' | 'km' | 'sec' | 'min';
}

const calcDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const formatDuration = (secs: number) => {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = Math.floor(secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

const formatDist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`);

export function NeatTrackerCard() {
  const colors = useTheme();
  const { userName, isGuest } = useAuth();
  const storageSuffix = (userName || 'Guest User').replace(/\s+/g, '_');

  const [prefs, setPrefs] = useState<NeatPrefs>({
    enabled: true,
    cloudBackup: false,
    checkpointMode: 'distance',
    checkpointValue: '500',
    checkpointUnit: 'm',
  });
  const [isTracking, setIsTracking] = useState(false);
  const [distance, setDistance] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [calories, setCalories] = useState(0);
  const [checkpoints, setCheckpoints] = useState<CheckpointItem[]>([]);
  const [recentSessions, setRecentSessions] = useState<NeatSession[]>([]);

  const distRef = useRef(0);
  const elapsedRef = useRef(0);
  const calRef = useRef(0);
  const cpRef = useRef<CheckpointItem[]>([]);
  const lastCpDistRef = useRef(0);
  const lastCpTimeRef = useRef(0);
  const lastPosRef = useRef<{ lat: number; lon: number; ts: number } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const locSubRef = useRef<Location.LocationSubscription | null>(null);

  const loadLocalState = useCallback(async () => {
    try {
      const [rawPrefs, rawSessions] = await Promise.all([
        AsyncStorage.getItem(`gymsync_neat_prefs_${storageSuffix}`),
        AsyncStorage.getItem(`gymsync_neat_sessions_${storageSuffix}`),
      ]);
      if (rawPrefs) setPrefs((p) => ({ ...p, ...JSON.parse(rawPrefs) }));
      if (rawSessions) {
        const parsed = JSON.parse(rawSessions);
        if (Array.isArray(parsed)) setRecentSessions(parsed.slice(0, 5));
      }
    } catch {
      // ignore
    }
  }, [storageSuffix]);

  useEffect(() => {
    loadLocalState();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (locSubRef.current) locSubRef.current.remove();
    };
  }, [loadLocalState]);

  const checkAndRecordCheckpoint = useCallback(
    (trigger: 'distance' | 'time') => {
      const mode = prefs.checkpointMode === 'time' ? 'time' : 'distance';
      if (mode !== trigger) return;
      const val = Math.max(1, Number(prefs.checkpointValue) || (mode === 'time' ? 60 : 500));
      const unit = prefs.checkpointUnit || (mode === 'time' ? 'sec' : 'm');
      const threshold =
        mode === 'time'
          ? unit === 'min'
            ? val * 60
            : val
          : unit === 'km'
          ? val * 1000
          : val;

      const delta =
        mode === 'time'
          ? elapsedRef.current - lastCpTimeRef.current
          : distRef.current - lastCpDistRef.current;

      if (delta >= threshold) {
        const nextIdx = cpRef.current.length + 1;
        const cp: CheckpointItem = {
          index: nextIdx,
          label: mode === 'time' ? formatDuration(elapsedRef.current) : formatDist(distRef.current),
          distanceMeters: Math.round(distRef.current),
          elapsedSeconds: elapsedRef.current,
          caloriesBurned: Math.round(calRef.current),
        };
        lastCpDistRef.current = distRef.current;
        lastCpTimeRef.current = elapsedRef.current;
        cpRef.current = [...cpRef.current, cp];
        setCheckpoints(cpRef.current);
      }
    },
    [prefs]
  );

  const startTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Location Required', 'Please allow location permission to track your walk or run.');
      return;
    }

    distRef.current = 0;
    elapsedRef.current = 0;
    calRef.current = 0;
    cpRef.current = [];
    lastCpDistRef.current = 0;
    lastCpTimeRef.current = 0;
    lastPosRef.current = null;
    setDistance(0);
    setElapsed(0);
    setCalories(0);
    setCheckpoints([]);
    setIsTracking(true);

    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
      checkAndRecordCheckpoint('time');
    }, 1000);

    locSubRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 3 },
      (loc) => {
        const pt = { lat: loc.coords.latitude, lon: loc.coords.longitude, ts: Date.now() };
        if (lastPosRef.current) {
          const delta = calcDistanceMeters(
            lastPosRef.current.lat,
            lastPosRef.current.lon,
            pt.lat,
            pt.lon
          );
          if (delta > 3 && delta < 80) {
            const dtSec = Math.max(1, (pt.ts - lastPosRef.current.ts) / 1000);
            const speedMs = delta / dtSec;
            const isRun = speedMs >= 2.1;
            const kcalAdded = 70 * (delta / 1000) * (isRun ? 1.036 : 0.72);
            distRef.current += delta;
            calRef.current += kcalAdded;
            setDistance(distRef.current);
            setCalories(calRef.current);
            checkAndRecordCheckpoint('distance');
          }
        }
        lastPosRef.current = pt;
      }
    );
  };

  const stopTracking = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (locSubRef.current) locSubRef.current.remove();
    timerRef.current = null;
    locSubRef.current = null;
    setIsTracking(false);

    const finalDist = Math.round(distRef.current);
    const finalCal = Math.round(calRef.current);
    const finalElapsed = elapsedRef.current;
    const estSteps = Math.round(finalDist * 1.3);

    const session: NeatSession = {
      id: `${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      distanceMeters: finalDist,
      steps: estSteps,
      durationSeconds: finalElapsed,
      caloriesBurned: finalCal,
      checkpoints: cpRef.current,
      endedAt: new Date().toISOString(),
    };

    const nextList = [session, ...recentSessions].slice(0, 30);
    setRecentSessions(nextList.slice(0, 5));
    await AsyncStorage.setItem(`gymsync_neat_sessions_${storageSuffix}`, JSON.stringify(nextList));

    if (!isGuest && prefs.cloudBackup && (finalDist > 0 || finalElapsed > 10)) {
      apiRequest('/activity/sync', {
        method: 'POST',
        body: JSON.stringify({
          date: session.date,
          stepsDelta: estSteps,
          distanceKmDelta: Number((finalDist / 1000).toFixed(2)),
          activeMinutesDelta: Math.max(1, Math.round(finalElapsed / 60)),
        }),
      }).catch(() => {});
    }

    Alert.alert(
      'NEAT Session Saved',
      `${formatDist(finalDist)} • ${formatDuration(finalElapsed)} • ${finalCal} kcal • ${cpRef.current.length} checkpoints`
    );
  };

  if (prefs.enabled === false) return null;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.backgroundElement, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Footprints size={17} color="#10b981" />
          <Text style={[styles.title, { color: colors.text }]}>Walk &amp; Run NEAT Tracker</Text>
        </View>
        <Text style={[styles.cfgTag, { color: '#10b981' }]}>
          Every {prefs.checkpointValue || '500'} {prefs.checkpointUnit || 'm'}
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statBox, { backgroundColor: colors.inputBg }]}>
          <MapPin size={14} color="#3b82f6" />
          <Text style={[styles.statVal, { color: colors.text }]}>{formatDist(distance)}</Text>
          <Text style={[styles.statLbl, { color: colors.textSecondary }]}>Distance</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: colors.inputBg }]}>
          <Timer size={14} color="#8b5cf6" />
          <Text style={[styles.statVal, { color: colors.text }]}>{formatDuration(elapsed)}</Text>
          <Text style={[styles.statLbl, { color: colors.textSecondary }]}>Time</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: colors.inputBg }]}>
          <Flame size={14} color="#f59e0b" />
          <Text style={[styles.statVal, { color: colors.text }]}>{Math.round(calories)}</Text>
          <Text style={[styles.statLbl, { color: colors.textSecondary }]}>kcal</Text>
        </View>
      </View>

      {checkpoints.length > 0 ? (
        <View style={[styles.cpBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <Text style={styles.cpHeader}>Checkpoints ({checkpoints.length})</Text>
          {checkpoints.slice(-3).map((cp) => (
            <Text key={cp.index} style={[styles.cpLine, { color: colors.textSecondary }]}>
              #{cp.index} • {cp.label} — {formatDist(cp.distanceMeters)} in {formatDuration(cp.elapsedSeconds)} ({cp.caloriesBurned} kcal)
            </Text>
          ))}
        </View>
      ) : null}

      <Pressable
        onPress={isTracking ? stopTracking : startTracking}
        style={[
          styles.actionBtn,
          { backgroundColor: isTracking ? '#ef4444' : '#10b981' },
        ]}
      >
        {isTracking ? <Square size={15} color="#ffffff" /> : <Play size={15} color="#ffffff" />}
        <Text style={styles.actionText}>{isTracking ? 'Stop & Save Session' : 'Start Walk / Run'}</Text>
      </Pressable>

      {recentSessions.length > 0 && !isTracking ? (
        <View style={{ gap: 4 }}>
          <Text style={[styles.recentTitle, { color: colors.textSecondary }]}>Recent Local Records</Text>
          {recentSessions.slice(0, 2).map((s) => (
            <Text key={s.id} style={[styles.recentRow, { color: colors.textSecondary }]}>
              {s.date} • {formatDist(s.distanceMeters)} • {formatDuration(s.durationSeconds)} • {s.caloriesBurned} kcal
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '800' },
  cfgTag: { fontSize: 11, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    borderRadius: 11,
    paddingVertical: 9,
    alignItems: 'center',
    gap: 3,
  },
  statVal: { fontSize: 15, fontWeight: '800' },
  statLbl: { fontSize: 10, fontWeight: '600' },
  cpBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 9,
    gap: 3,
  },
  cpHeader: { fontSize: 11, fontWeight: '800', color: '#10b981' },
  cpLine: { fontSize: 11 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 11,
  },
  actionText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  recentTitle: { fontSize: 11, fontWeight: '700' },
  recentRow: { fontSize: 11 },
});

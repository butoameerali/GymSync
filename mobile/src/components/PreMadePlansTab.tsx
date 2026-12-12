import { Calendar, CheckCircle2, Dumbbell, Play } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';

interface PreMadePlanItem {
  _id: string;
  title: string;
  goal?: string;
  fitnessLevel?: string;
  durationWeeks?: number;
  daysPerWeek?: number;
  description?: string;
  authorName?: string;
}

export function PreMadePlansTab({ onEnrolled }: { onEnrolled?: () => void }) {
  const colors = useTheme();
  const { isGuest } = useAuth();
  const [plans, setPlans] = useState<PreMadePlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<PreMadePlanItem[] | { plans?: PreMadePlanItem[] }>(
        '/plans/premade?planType=workout'
      );
      setPlans(Array.isArray(data) ? data : data?.plans || []);
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const handleEnroll = async (plan: PreMadePlanItem) => {
    if (isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to start an instructor program.');
      return;
    }
    setEnrollingId(plan._id);
    try {
      await apiRequest(`/plans/premade/${plan._id}/apply`, { method: 'POST' });
      Alert.alert('Program Activated', `${plan.title} is now your active workout program!`);
      onEnrolled?.();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not activate program');
    } finally {
      setEnrollingId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <FlatList
      data={plans}
      keyExtractor={(item) => item._id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <View style={styles.topRow}>
            <View style={styles.iconBox}>
              <Dumbbell size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                {[
                  item.goal,
                  item.fitnessLevel,
                  item.durationWeeks ? `${item.durationWeeks}w` : null,
                  item.daysPerWeek ? `${item.daysPerWeek}d/wk` : null,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </Text>
            </View>
          </View>
          {item.description ? (
            <Text style={[styles.desc, { color: colors.textSecondary }]} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
          <Pressable
            onPress={() => handleEnroll(item)}
            disabled={enrollingId === item._id}
            style={[styles.enrollBtn, { backgroundColor: colors.primary }]}
          >
            {enrollingId === item._id ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Play size={14} color="#ffffff" />
                <Text style={styles.enrollText}>Start Program</Text>
              </>
            )}
          </Pressable>
        </View>
      )}
      ListEmptyComponent={
        <Text style={[styles.empty, { color: colors.textSecondary }]}>
          No instructor programs available yet.
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  list: { padding: 14, gap: 12 },
  card: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(37, 99, 235, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '800' },
  meta: { fontSize: 12, marginTop: 2 },
  desc: { fontSize: 12, lineHeight: 18 },
  enrollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  enrollText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  empty: { textAlign: 'center', padding: 28, fontSize: 13 },
});

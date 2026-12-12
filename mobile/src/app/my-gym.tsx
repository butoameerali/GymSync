import { Building2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';

interface MyGymResponse {
  gym?: { name?: string; city?: string };
  membershipStatus?: string;
  trainerName?: string;
}

export default function MyGymScreen() {
  const colors = useTheme();
  const { userName, isGuest } = useAuth();
  const [data, setData] = useState<MyGymResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isGuest || !userName) {
      setLoading(false);
      return;
    }
    apiRequest<MyGymResponse>(`/gyms/my-gym-data/${encodeURIComponent(userName)}`)
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [isGuest, userName]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <Building2 size={28} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>
          {data?.gym?.name || 'No Active Gym Membership'}
        </Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          {data?.gym?.city
            ? `${data.gym.city} • ${data.membershipStatus || 'Active'}`
            : 'Subscribe to a partner gym from Explore Gyms to see your schedule here.'}
        </Text>
        {data?.trainerName ? (
          <Text style={[styles.trainer, { color: colors.primary }]}>
            Assigned Trainer: {data.trainerName}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16 },
  card: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  trainer: { fontSize: 13, fontWeight: '700', marginTop: 4 },
});

import { Bell, CheckCheck } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';

interface NotificationItem {
  _id: string;
  title?: string;
  message: string;
  isRead?: boolean;
  createdAt?: string;
}

export default function NotificationsScreen() {
  const colors = useTheme();
  const { isGuest } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiRequest<NotificationItem[] | { notifications?: NotificationItem[] }>(
        '/notifications'
      );
      setItems(Array.isArray(data) ? data : data?.notifications || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAllRead = async () => {
    if (isGuest) return;
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={items}
        keyExtractor={(item) => item._id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadNotifications();
            }}
          />
        }
        ListHeaderComponent={
          items.length > 0 ? (
            <Pressable onPress={markAllRead} style={styles.markAllBtn}>
              <CheckCheck size={15} color={colors.primary} />
              <Text style={[styles.markAllText, { color: colors.primary }]}>Mark all read</Text>
            </Pressable>
          ) : undefined
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: item.isRead ? colors.border : colors.primary,
              },
            ]}
          >
            <Bell size={16} color={item.isRead ? colors.textSecondary : colors.primary} />
            <View style={styles.meta}>
              {item.title ? (
                <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
              ) : null}
              <Text style={[styles.msg, { color: colors.textSecondary }]}>{item.message}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {isGuest ? 'Sign in to view notifications.' : 'You are all caught up!'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 8 },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    paddingBottom: 4,
  },
  markAllText: { fontSize: 13, fontWeight: '700' },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  meta: { flex: 1, gap: 2 },
  title: { fontSize: 14, fontWeight: '700' },
  msg: { fontSize: 13, lineHeight: 18 },
  empty: { textAlign: 'center', padding: 28, fontSize: 13 },
});

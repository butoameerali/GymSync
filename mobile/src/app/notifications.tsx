import { Bell, CheckCheck, Clock, Trash2 } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AppButton,
  EmptyState,
  LoadingView,
  ModalSheet,
  SegmentedTabs,
  StatusBadge,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiDelete, apiGet, apiPatch, apiPost } from '../services/api';
import { asArray, formatFullDateTime, formatRelativeTime } from '../utils/format';

interface NotificationItem {
  _id: string;
  type?: string;
  title?: string;
  message: string;
  isRead?: boolean;
  createdAt?: string;
}

function typeLabel(t?: string): string {
  switch (t) {
    case 'like':
      return 'Like';
    case 'comment':
      return 'Comment';
    case 'reply':
      return 'Reply';
    case 'friend_request':
      return 'Friend Request';
    case 'follow':
      return 'New Follower';
    case 'gmail_verification':
      return 'Email Verification';
    case 'system':
      return 'System Alert';
    default:
      return 'Notification';
  }
}

export default function NotificationsScreen() {
  const colors = useTheme();
  const { userName, isGuest } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [selected, setSelected] = useState<NotificationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiGet<NotificationItem[] | { notifications?: NotificationItem[] }>(
        `/notifications/${encodeURIComponent(userName)}?page=1&limit=50`
      );
      setItems(asArray<NotificationItem>(data, 'notifications'));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest, userName]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (item: NotificationItem) => {
    setSelected(item);
    if (item.isRead) return;
    try {
      await apiPatch(`/notifications/item/${item._id}/read`, {});
      setItems((prev) => prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await apiPatch('/notifications/read-all', {});
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const deleteOne = async (id: string) => {
    try {
      await apiDelete(`/notifications/item/${id}`);
      setItems((prev) => prev.filter((n) => n._id !== id));
      if (selected?._id === id) setSelected(null);
    } catch {
      // ignore
    }
  };

  const clearAll = () => {
    Alert.alert('Clear Notifications', 'Delete all notifications?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiDelete('/notifications/clear-all');
            setItems([]);
          } catch {
            // ignore
          }
        },
      },
    ]);
  };

  const snoozeOne = async (id: string) => {
    try {
      await apiPost(`/notifications/item/${id}/snooze`, { hours: 24 });
      setSelected(null);
      Alert.alert('Snoozed', 'Reminder snoozed for 24 hours.');
    } catch {
      // ignore
    }
  };

  const sections = useMemo(() => {
    const filtered = filter === 'unread' ? items.filter((n) => !n.isRead) : items;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today.getTime() - 86400000);

    const groups: { title: string; data: NotificationItem[] }[] = [
      { title: 'Today', data: [] },
      { title: 'Yesterday', data: [] },
      { title: 'Earlier', data: [] },
    ];
    for (const n of filtered) {
      const d = n.createdAt ? new Date(n.createdAt) : new Date();
      if (d >= today) groups[0].data.push(n);
      else if (d >= yesterday) groups[1].data.push(n);
      else groups[2].data.push(n);
    }
    return groups.filter((g) => g.data.length > 0);
  }, [filter, items]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  if (loading) return <LoadingView message="Loading notifications..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topControls}>
        <SegmentedTabs
          tabs={[
            { key: 'all', label: 'All', badge: items.length },
            { key: 'unread', label: 'Unread', badge: unreadCount },
          ]}
          value={filter}
          onChange={setFilter}
        />
        {items.length > 0 ? (
          <View style={styles.actionRow}>
            <Pressable onPress={markAllRead} style={styles.inlineBtn}>
              <CheckCheck size={15} color={colors.primary} />
              <Text style={{ color: colors.primary, fontSize: 12.5, fontWeight: '700' }}>Mark all read</Text>
            </Pressable>
            <Pressable onPress={clearAll} style={styles.inlineBtn}>
              <Trash2 size={14} color={colors.danger} />
              <Text style={{ color: colors.danger, fontSize: 12.5, fontWeight: '700' }}>Clear all</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadNotifications();
            }}
          />
        }
        renderSectionHeader={({ section }) => (
          <Text style={[styles.secHdr, { color: colors.textSecondary }]}>
            {section.title.toUpperCase()}
          </Text>
        )}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => markRead(item)}
            style={[
              styles.card,
              {
                backgroundColor: item.isRead ? colors.backgroundElement : colors.primarySoft,
                borderColor: item.isRead ? colors.border : colors.primary,
              },
            ]}
          >
            <Bell size={16} color={item.isRead ? colors.textSecondary : colors.primary} />
            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.rowBetween}>
                <StatusBadge label={typeLabel(item.type)} tone={item.isRead ? 'muted' : 'primary'} />
                {item.createdAt ? (
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    {formatRelativeTime(item.createdAt)}
                  </Text>
                ) : null}
              </View>
              {item.title ? (
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>{item.title}</Text>
              ) : null}
              <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18 }} numberOfLines={2}>
                {item.message}
              </Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<Bell size={26} color={colors.primary} />}
            title={isGuest ? 'Sign In for Alerts' : 'You are All Caught Up'}
            message="Likes, comments, bookings, and reminders will show up here."
          />
        }
      />

      <ModalSheet
        visible={Boolean(selected)}
        title={selected?.title || typeLabel(selected?.type)}
        subtitle={formatFullDateTime(selected?.createdAt)}
        onClose={() => setSelected(null)}
        footer={
          selected ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <AppButton
                label="Snooze 24h"
                variant="outline"
                icon={<Clock size={14} color={colors.text} />}
                onPress={() => snoozeOne(selected._id)}
                style={{ flex: 1 }}
              />
              <AppButton
                label="Delete"
                variant="danger"
                onPress={() => deleteOne(selected._id)}
                style={{ flex: 1 }}
              />
            </View>
          ) : undefined
        }
      >
        <Text style={{ color: colors.text, fontSize: 14.5, lineHeight: 22 }}>
          {selected?.message}
        </Text>
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topControls: { padding: 14, paddingBottom: 6, gap: 8 },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  inlineBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  list: { padding: 14, paddingTop: 4, gap: 8 },
  secHdr: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7, paddingTop: 8, paddingBottom: 2 },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 13, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});

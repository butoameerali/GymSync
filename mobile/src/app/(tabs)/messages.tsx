import { Href, useRouter } from 'expo-router';
import { ChevronRight, MessageSquare } from 'lucide-react-native';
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
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiRequest } from '../../services/api';

interface ConversationItem {
  id?: string;
  name?: string;
  contactName?: string;
  lastMessage?: string;
  unreadCount?: number;
}

function getContactDisplayName(item: ConversationItem): string {
  return (item.contactName || item.name || item.id || 'GymSync Member').trim();
}

function stripMarkdownPreview(text?: string): string {
  if (!text) return 'Tap to open chat';
  return text
    .replace(/[#*_`~>-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function MessagesTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { isGuest } = useAuth();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadConversations = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiRequest<ConversationItem[] | { conversations?: ConversationItem[] }>(
        '/chat/conversations'
      );
      const list = Array.isArray(data) ? data : data?.conversations || [];
      setConversations(list);
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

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
        data={conversations}
        keyExtractor={(item, idx) => `${getContactDisplayName(item)}-${idx}`}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadConversations();
            }}
          />
        }
        renderItem={({ item }) => {
          const contact = getContactDisplayName(item);
          return (
          <Pressable
            onPress={() =>
              router.push(`/chat/${encodeURIComponent(contact)}` as Href)
            }
            style={[
              styles.row,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(contact[0] || 'U').toUpperCase()}
              </Text>
            </View>
            <View style={styles.meta}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {contact}
              </Text>
              <Text style={[styles.lastMsg, { color: colors.textSecondary }]} numberOfLines={1}>
                {stripMarkdownPreview(item.lastMessage)}
              </Text>
            </View>
            {item.unreadCount && item.unreadCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.unreadCount}</Text>
              </View>
            ) : (
              <ChevronRight size={16} color={colors.textSecondary} />
            )}
          </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <MessageSquare size={28} color={colors.textSecondary} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {isGuest
                ? 'Sign in to message trainers and friends.'
                : 'No conversations yet.'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 14, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#3b82f6', fontSize: 16, fontWeight: '800' },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 15, fontWeight: '700' },
  lastMsg: { fontSize: 12 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  emptyBox: { alignItems: 'center', padding: 36, gap: 10 },
  emptyText: { fontSize: 13, textAlign: 'center' },
});

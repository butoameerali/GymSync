import { Href, useRouter } from 'expo-router';
import { ChevronRight, MessageSquare, Plus, Search, Sparkles } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton, EmptyState, ModalSheet, UserAvatar } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiGet } from '../../services/api';
import { asArray, formatRelativeTime, stripMarkdown } from '../../utils/format';

interface ConversationItem {
  id?: string;
  name?: string;
  role?: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
}

interface DirectoryUser {
  _id?: string;
  name: string;
  role?: string;
  profilePic?: string;
}

export default function MessagesTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { userName, isGuest } = useAuth();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [userSearch, setUserSearch] = useState('');

  const loadConversations = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiGet<ConversationItem[] | { conversations?: ConversationItem[] }>(
        `/chat/conversations/${encodeURIComponent(userName)}`
      );
      setConversations(asArray<ConversationItem>(data, 'conversations'));
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest, userName]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const openNewChat = async () => {
    setNewChatOpen(true);
    try {
      const data = await apiGet<DirectoryUser[] | { users?: DirectoryUser[] }>('/users');
      setUsers(
        asArray<DirectoryUser>(data, 'users').filter(
          (u) => u.name && u.name.toLowerCase() !== userName.toLowerCase()
        )
      );
    } catch {
      setUsers([]);
    }
  };

  const filteredConvos = useMemo(() => {
    if (!query.trim()) return conversations;
    const q = query.trim().toLowerCase();
    return conversations.filter((c) => (c.name || c.id || '').toLowerCase().includes(q));
  }, [conversations, query]);

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users.slice(0, 30);
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => u.name.toLowerCase().includes(q)).slice(0, 30);
  }, [userSearch, users]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {!isGuest ? (
        <View style={styles.topRow}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <Search size={16} color={colors.textSecondary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search conversations..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>
          <Pressable
            onPress={openNewChat}
            style={[styles.newBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={20} color="#fff" />
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={filteredConvos}
        keyExtractor={(item, idx) => `${item.name || item.id || 'chat'}-${idx}`}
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
          const contact = (item.name || item.id || 'Member').trim();
          const isAI = contact === 'GymSync AI';
          return (
            <Pressable
              onPress={() => router.push(`/chat/${encodeURIComponent(contact)}` as Href)}
              style={[
                styles.row,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: isAI ? 'rgba(139,92,246,0.35)' : colors.border,
                },
              ]}
            >
              {isAI ? (
                <View style={[styles.aiAvatar, { backgroundColor: colors.purpleSoft }]}>
                  <Sparkles size={19} color={colors.purple} />
                </View>
              ) : (
                <UserAvatar name={contact} size={42} />
              )}
              <View style={styles.meta}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {contact}
                  </Text>
                  {item.lastMessageTime ? (
                    <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                      {formatRelativeTime(item.lastMessageTime)}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.lastMsg, { color: colors.textSecondary }]} numberOfLines={1}>
                  {stripMarkdown(item.lastMessage || 'Tap to open chat')}
                </Text>
              </View>
              {item.unreadCount && item.unreadCount > 0 ? (
                <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.badgeText}>{item.unreadCount}</Text>
                </View>
              ) : (
                <ChevronRight size={16} color={colors.textSecondary} />
              )}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon={<MessageSquare size={26} color={colors.primary} />}
            title={isGuest ? 'Sign In to Message' : 'No Conversations Yet'}
            message={
              isGuest
                ? 'Chat with GymSync AI, trainers, and friends once signed in.'
                : 'Tap the + button to start a conversation.'
            }
            actionLabel={isGuest ? 'Sign In' : 'New Chat'}
            onAction={() => (isGuest ? router.push('/(auth)/login' as Href) : openNewChat())}
          />
        }
      />

      <ModalSheet
        visible={newChatOpen}
        title="Start New Chat"
        onClose={() => setNewChatOpen(false)}
      >
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.inputBg, borderColor: colors.border, marginBottom: 4 },
          ]}
        >
          <Search size={16} color={colors.textSecondary} />
          <TextInput
            value={userSearch}
            onChangeText={setUserSearch}
            placeholder="Find an athlete or trainer..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
        </View>
        {filteredUsers.map((u, i) => (
          <Pressable
            key={u._id || `u-${i}`}
            onPress={() => {
              setNewChatOpen(false);
              router.push(`/chat/${encodeURIComponent(u.name)}` as Href);
            }}
            style={[styles.userPickRow, { borderBottomColor: colors.border }]}
          >
            <UserAvatar name={u.name} uri={u.profilePic} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{u.name}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{u.role || 'Member'}</Text>
            </View>
          </Pressable>
        ))}
        <AppButton
          label="Chat with GymSync AI"
          variant="secondary"
          icon={<Sparkles size={15} color={colors.purple} />}
          onPress={() => {
            setNewChatOpen(false);
            router.push(`/chat/${encodeURIComponent('GymSync AI')}` as Href);
          }}
        />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topRow: { flexDirection: 'row', gap: 8, padding: 14, paddingBottom: 6 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  newBtn: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  aiAvatar: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 15, fontWeight: '700', flex: 1 },
  lastMsg: { fontSize: 12.5 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  userPickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});

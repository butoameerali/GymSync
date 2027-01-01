import { Stack, useLocalSearchParams } from 'expo-router';
import { Send, Trash2 } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiDelete, apiGet, apiPatch, apiPost } from '../../services/api';
import { formatRelativeTime, stripMarkdown } from '../../utils/format';

interface ChatMessage {
  _id: string;
  sender: string;
  receiver: string;
  text?: string;
  content?: string;
  createdAt?: string;
}

export default function ChatDetailScreen() {
  const colors = useTheme();
  const { userName } = useAuth();
  const params = useLocalSearchParams<{ contact: string }>();
  const contactName = decodeURIComponent(String(params.contact || ''));

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const loadMessages = useCallback(async () => {
    if (!userName || !contactName) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiGet<ChatMessage[] | { messages?: ChatMessage[] }>(
        `/chat/${encodeURIComponent(userName)}/${encodeURIComponent(contactName)}`
      );
      setMessages(Array.isArray(data) ? data : data?.messages || []);
      apiPatch(`/chat/read/${encodeURIComponent(contactName)}`, {}).catch(() => {});
    } catch {
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [contactName, userName]);

  useEffect(() => {
    loadMessages();
    const timer = setInterval(loadMessages, 10000);
    return () => clearInterval(timer);
  }, [loadMessages]);

  const handleSend = async () => {
    const bodyText = text.trim();
    if (!bodyText || sending) return;
    setSending(true);
    try {
      const created = await apiPost<ChatMessage | { userMessage?: ChatMessage; aiReply?: ChatMessage }>('/chat', {
        receiver: contactName,
        text: bodyText,
      });
      setText('');
      if (created && '_id' in created && created._id) {
        setMessages((prev) => [...prev, created]);
      } else {
        await loadMessages();
      }
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (err) {
      Alert.alert('Send Failed', err instanceof Error ? err.message : 'Unable to send message');
    } finally {
      setSending(false);
    }
  };

  const handleClear = () => {
    Alert.alert('Clear Conversation', `Delete all messages with ${contactName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiDelete(`/chat/conversation/${encodeURIComponent(contactName)}`);
            setMessages([]);
          } catch (err) {
            Alert.alert('Error', err instanceof Error ? err.message : 'Could not clear chat');
          }
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen
        options={{
          title: contactName || 'Chat',
          headerShown: true,
          headerRight: () => (
            <Pressable onPress={handleClear} hitSlop={8} style={{ marginRight: 8 }}>
              <Trash2 size={18} color={colors.textSecondary} />
            </Pressable>
          ),
        }}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item, idx) => item._id || String(idx)}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const isMine = (item.sender || '').toLowerCase() === userName.toLowerCase();
            const msgText = stripMarkdown(item.text || item.content || '');
            return (
              <View
                style={[
                  styles.bubble,
                  isMine
                    ? [styles.bubbleMine, { backgroundColor: colors.primary }]
                    : [
                        styles.bubbleTheirs,
                        { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                      ],
                ]}
              >
                <Text style={{ color: isMine ? '#ffffff' : colors.text, fontSize: 14, lineHeight: 20 }}>
                  {msgText}
                </Text>
                {item.createdAt ? (
                  <Text
                    style={{
                      color: isMine ? 'rgba(255,255,255,0.7)' : colors.textMuted,
                      fontSize: 10,
                      alignSelf: 'flex-end',
                    }}
                  >
                    {formatRelativeTime(item.createdAt)}
                  </Text>
                ) : null}
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={{ color: colors.textSecondary, textAlign: 'center', padding: 32, fontSize: 13 }}>
              Say hello to {contactName}!
            </Text>
          }
        />
      )}

      <View
        style={[
          styles.inputBar,
          { backgroundColor: colors.backgroundElement, borderTopColor: colors.border },
        ]}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write a message..."
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text }]}
        />
        <Pressable
          onPress={handleSend}
          disabled={sending || !text.trim()}
          style={[styles.sendBtn, { backgroundColor: colors.primary }]}
        >
          {sending ? <ActivityIndicator size="small" color="#fff" /> : <Send size={16} color="#fff" />}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 8 },
  bubble: { maxWidth: '80%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14, gap: 3 },
  bubbleMine: { alignSelf: 'flex-end' },
  bubbleTheirs: { alignSelf: 'flex-start', borderWidth: 1 },
  inputBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderTopWidth: 1 },
  input: { flex: 1, height: 42, borderRadius: 11, paddingHorizontal: 12, fontSize: 14 },
  sendBtn: { width: 42, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});

import { Stack, useLocalSearchParams } from 'expo-router';
import { Send } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { apiRequest } from '../../services/api';

interface ChatMessage {
  _id: string;
  sender: string;
  receiver: string;
  content: string;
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

  const loadMessages = useCallback(async () => {
    if (!userName || !contactName) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<ChatMessage[] | { messages?: ChatMessage[] }>(
        `/chat/${encodeURIComponent(userName)}/${encodeURIComponent(contactName)}`
      );
      setMessages(Array.isArray(data) ? data : data?.messages || []);
      apiRequest(`/chat/read/${encodeURIComponent(contactName)}`, { method: 'PATCH' }).catch(() => {});
    } catch {
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [contactName, userName]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleSend = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const created = await apiRequest<ChatMessage>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          sender: userName,
          receiver: contactName,
          content,
        }),
      });
      if (created?._id) {
        setMessages((prev) => [...prev, created]);
      } else {
        await loadMessages();
      }
      setText('');
    } catch {
      // ignore
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ title: contactName || 'Chat', headerShown: true }} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(item, idx) => item._id || String(idx)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const isMine = item.sender?.toLowerCase() === userName.toLowerCase();
            return (
              <View
                style={[
                  styles.bubble,
                  isMine
                    ? [styles.bubbleMine, { backgroundColor: colors.primary }]
                    : [styles.bubbleTheirs, { backgroundColor: colors.backgroundElement, borderColor: colors.border }],
                ]}
              >
                <Text style={{ color: isMine ? '#ffffff' : colors.text, fontSize: 14 }}>
                  {item.content}
                </Text>
              </View>
            );
          }}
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
          placeholderTextColor={colors.textSecondary}
          style={[
            styles.input,
            { backgroundColor: colors.inputBg, color: colors.text },
          ]}
        />
        <Pressable
          onPress={handleSend}
          disabled={sending || !text.trim()}
          style={[styles.sendBtn, { backgroundColor: colors.primary }]}
        >
          <Send size={16} color="#ffffff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 8 },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  bubbleMine: { alignSelf: 'flex-end' },
  bubbleTheirs: { alignSelf: 'flex-start', borderWidth: 1 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

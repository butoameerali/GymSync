import { Send, Sparkles, Trash2 } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton, EmptyState, SegmentedTabs, StatusBadge, SurfaceCard } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiDelete, apiGet, apiPost } from '../services/api';
import { asArray, stripMarkdown } from '../utils/format';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface SavedPlan {
  _id: string;
  title: string;
  goal?: string;
  fitnessLevel?: string;
  notes?: string;
  createdAt?: string;
}

export default function AICoachScreen() {
  const colors = useTheme();
  const { user, isGuest } = useAuth();
  const [tab, setTab] = useState<'chat' | 'plans'>('chat');
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Salam! I am your GymSync AI Coach. Ask me for workout splits, form tips, Pakistani meal ideas, or fat-loss guidance.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);

  const loadSaved = useCallback(async () => {
    if (isGuest) return;
    try {
      const data = await apiGet<SavedPlan[] | { plans?: SavedPlan[] }>('/ai/saved-plans');
      setSavedPlans(asArray<SavedPlan>(data, 'plans'));
    } catch {
      setSavedPlans([]);
    }
  }, [isGuest]);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const sendMessage = async () => {
    const q = input.trim();
    if (!q || sending) return;
    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userTurn]);
    setInput('');
    setSending(true);
    try {
      const history = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.text,
      }));
      const res = await apiPost<{ reply?: string; message?: string; response?: string }>('/ai/chat', {
        message: q,
        history,
        userContext: user?.bioData || {},
      });
      const replyText = res.reply || res.response || res.message || 'I could not generate a response right now.';
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: stripMarkdown(replyText) },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach AI Coach right now.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleDeletePlan = async (id: string) => {
    Alert.alert('Delete Plan', 'Remove this saved AI plan?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await apiDelete(`/ai/saved-plans/${id}`);
          setSavedPlans((prev) => prev.filter((p) => p._id !== id));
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
      <View style={{ padding: 14, paddingBottom: 6 }}>
        <SegmentedTabs
          tabs={[
            { key: 'chat', label: 'AI Coach Chat' },
            { key: 'plans', label: 'Saved Plans', badge: savedPlans.length },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'chat' ? (
        <>
          <FlatList
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const isUser = item.role === 'user';
              return (
                <View
                  style={[
                    styles.bubble,
                    isUser
                      ? [styles.bubbleUser, { backgroundColor: colors.primary }]
                      : [styles.bubbleAI, { backgroundColor: colors.backgroundElement, borderColor: colors.border }],
                  ]}
                >
                  {!isUser ? (
                    <View style={styles.aiTag}>
                      <Sparkles size={11} color={colors.purple} />
                      <Text style={{ color: colors.purple, fontSize: 10.5, fontWeight: '800' }}>
                        GymSync AI
                      </Text>
                    </View>
                  ) : null}
                  <Text style={{ color: isUser ? '#fff' : colors.text, fontSize: 14, lineHeight: 20 }}>
                    {item.text}
                  </Text>
                </View>
              );
            }}
          />

          <View style={[styles.inputBar, { backgroundColor: colors.backgroundElement, borderTopColor: colors.border }]}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask about workouts, protein, recovery..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text }]}
            />
            <Pressable
              onPress={sendMessage}
              disabled={sending || !input.trim()}
              style={[styles.sendBtn, { backgroundColor: colors.primary }]}
            >
              {sending ? <ActivityIndicator size="small" color="#fff" /> : <Send size={16} color="#fff" />}
            </Pressable>
          </View>
        </>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {savedPlans.length === 0 ? (
            <EmptyState
              icon={<Sparkles size={26} color={colors.purple} />}
              title="No Saved AI Plans"
              message="Ask AI Coach to build a custom plan and save it to revisit anytime."
              actionLabel="Start Chatting"
              onAction={() => setTab('chat')}
            />
          ) : (
            savedPlans.map((p) => (
              <SurfaceCard key={p._id}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', flex: 1 }}>{p.title}</Text>
                  <Pressable onPress={() => handleDeletePlan(p._id)} hitSlop={8}>
                    <Trash2 size={16} color={colors.danger} />
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {p.goal ? <StatusBadge label={p.goal} tone="purple" /> : null}
                  {p.fitnessLevel ? <StatusBadge label={p.fitnessLevel} tone="muted" /> : null}
                </View>
                {p.notes ? <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{p.notes}</Text> : null}
              </SurfaceCard>
            ))
          )}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: 14, gap: 10 },
  bubble: { maxWidth: '84%', padding: 12, borderRadius: 15, gap: 4 },
  bubbleUser: { alignSelf: 'flex-end' },
  bubbleAI: { alignSelf: 'flex-start', borderWidth: 1 },
  aiTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  inputBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderTopWidth: 1 },
  input: { flex: 1, height: 42, borderRadius: 11, paddingHorizontal: 12, fontSize: 14 },
  sendBtn: { width: 42, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});

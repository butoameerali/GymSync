import { Href, useRouter } from 'expo-router';
import { HelpCircle, Plus, RotateCcw, Send } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AppButton,
  EmptyState,
  FilterChip,
  FormField,
  LoadingView,
  ModalSheet,
  StatusBadge,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPost, apiPut } from '../services/api';
import { asArray, formatRelativeTime, formatShortDate } from '../utils/format';

interface ComplaintChat {
  sender?: string;
  senderRole?: string;
  text: string;
  createdAt?: string;
}

interface ComplaintItem {
  _id: string;
  subject?: string;
  category?: string;
  description?: string;
  status?: string;
  adminReply?: string;
  createdAt?: string;
  messages?: ComplaintChat[];
  chat?: ComplaintChat[];
}

const CATEGORIES = ['General', 'Payment', 'Gym Facility', 'Store Order', 'Bug Report', 'Moderation Appeal'];

function statusTone(s?: string): 'warning' | 'primary' | 'success' | 'danger' | 'muted' {
  switch ((s || '').toLowerCase()) {
    case 'resolved':
    case 'closed':
      return 'success';
    case 'in progress':
    case 'inprogress':
      return 'primary';
    case 'rejected':
      return 'danger';
    default:
      return 'warning';
  }
}

export default function ComplaintsScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { isGuest } = useAuth();

  const [tickets, setTickets] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [activeTicket, setActiveTicket] = useState<ComplaintItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadComplaints = useCallback(async () => {
    if (isGuest) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiGet<ComplaintItem[] | { complaints?: ComplaintItem[] }>('/complaints');
      setTickets(asArray<ComplaintItem>(data, 'complaints'));
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const handleCreate = async () => {
    if (!subject.trim() || !description.trim()) {
      Alert.alert('Required Fields', 'Enter a subject and description.');
      return;
    }
    setSubmitting(true);
    try {
      await apiPost('/complaints', {
        subject: subject.trim(),
        category,
        description: description.trim(),
      });
      setCreateOpen(false);
      setSubject('');
      setDescription('');
      Alert.alert('Ticket Submitted', 'Support will respond as soon as possible.');
      loadComplaints();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to submit ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async () => {
    if (!activeTicket || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const updated = await apiPost<ComplaintItem>(`/complaints/${activeTicket._id}/chat`, {
        text: replyText.trim(),
      });
      setReplyText('');
      if (updated?._id) {
        setActiveTicket(updated);
        setTickets((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
      } else {
        loadComplaints();
      }
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to send reply');
    } finally {
      setSendingReply(false);
    }
  };

  const handleReopen = async (id: string) => {
    try {
      await apiPut(`/complaints/${id}/reopen`, { reason: 'Reopened from mobile app' });
      setActiveTicket(null);
      loadComplaints();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to reopen ticket');
    }
  };

  if (loading) return <LoadingView message="Loading support tickets..." />;

  if (isGuest) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={<HelpCircle size={26} color={colors.warning} />}
          title="Sign In for Support"
          message="Sign in to submit complaints, appeals, or track support conversations."
          actionLabel="Sign In"
          onAction={() => router.push('/(auth)/login' as Href)}
        />
      </View>
    );
  }

  const thread = activeTicket?.messages || activeTicket?.chat || [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={{ padding: 14, paddingBottom: 6 }}>
        <AppButton
          label="New Support Ticket"
          icon={<Plus size={16} color="#fff" />}
          onPress={() => setCreateOpen(true)}
        />
      </View>

      <FlatList
        data={tickets}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadComplaints(); }} />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setActiveTicket(item)}
            style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
          >
            <View style={styles.rowBetween}>
              <StatusBadge label={item.category || 'Support'} tone="muted" />
              <StatusBadge label={item.status || 'Open'} tone={statusTone(item.status)} />
            </View>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>
              {item.subject || 'Support Ticket'}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={2}>
              {item.description}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{formatShortDate(item.createdAt)}</Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<HelpCircle size={26} color={colors.warning} />}
            title="No Support Tickets"
            message="Need help with a payment, gym, or store order? Open a ticket anytime."
          />
        }
      />

      <ModalSheet
        visible={createOpen}
        title="New Support Ticket"
        onClose={() => setCreateOpen(false)}
        footer={<AppButton label="Submit Ticket" onPress={handleCreate} loading={submitting} />}
      >
        <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>CATEGORY</Text>
        <View style={styles.chipWrap}>
          {CATEGORIES.map((c) => (
            <FilterChip key={c} label={c} active={category === c} onPress={() => setCategory(c)} />
          ))}
        </View>
        <FormField label="Subject" inputProps={{ value: subject, onChangeText: setSubject, placeholder: 'Brief summary' }} />
        <FormField label="Description" inputProps={{ value: description, onChangeText: setDescription, multiline: true, placeholder: 'Share full details...' }} />
      </ModalSheet>

      <ModalSheet
        visible={Boolean(activeTicket)}
        title={activeTicket?.subject || 'Ticket'}
        subtitle={activeTicket ? `${activeTicket.category || 'Support'} • ${activeTicket.status || 'Open'}` : undefined}
        onClose={() => setActiveTicket(null)}
        footer={
          activeTicket ? (
            <View style={{ gap: 8 }}>
              {(activeTicket.status || '').toLowerCase() === 'resolved' ||
              (activeTicket.status || '').toLowerCase() === 'closed' ? (
                <AppButton
                  label="Reopen Ticket"
                  variant="outline"
                  size="sm"
                  icon={<RotateCcw size={14} color={colors.text} />}
                  onPress={() => handleReopen(activeTicket._id)}
                />
              ) : null}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FormField
                    inputProps={{ value: replyText, onChangeText: setReplyText, placeholder: 'Write a reply...' }}
                  />
                </View>
                <Pressable
                  onPress={handleSendReply}
                  disabled={sendingReply || !replyText.trim()}
                  style={[styles.sendSquare, { backgroundColor: colors.primary }]}
                >
                  <Send size={16} color="#fff" />
                </Pressable>
              </View>
            </View>
          ) : undefined
        }
      >
        <Text style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
          {activeTicket?.description}
        </Text>
        {activeTicket?.adminReply ? (
          <View style={[styles.replyBox, { backgroundColor: colors.primarySoft }]}>
            <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>MODERATOR REPLY</Text>
            <Text style={{ color: colors.text, fontSize: 13 }}>{activeTicket.adminReply}</Text>
          </View>
        ) : null}
        {thread.map((m, i) => (
          <View key={i} style={[styles.replyBox, { backgroundColor: colors.inputBg }]}>
            <View style={styles.rowBetween}>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>{m.sender || 'Support'}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 10.5 }}>{formatRelativeTime(m.createdAt)}</Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{m.text}</Text>
          </View>
        ))}
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: 14, gap: 10 },
  card: { padding: 13, borderRadius: 14, borderWidth: 1, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  replyBox: { padding: 10, borderRadius: 10, gap: 3 },
  sendSquare: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

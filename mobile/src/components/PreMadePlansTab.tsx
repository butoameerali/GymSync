import { Dumbbell, Play, Sparkles } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiGet, apiPost } from '../services/api';
import { asArray } from '../utils/format';
import { AppButton, EmptyState, FilterChip, FormField, ModalSheet, StatusBadge } from './ui/Primitives';

interface PreMadePlanItem {
  _id: string;
  title: string;
  goal?: string;
  category?: string;
  fitnessLevel?: string;
  equipmentTrack?: string;
  durationWeeks?: number;
  daysPerWeek?: number;
  description?: string;
  bioMatched?: boolean;
  weeks?: Array<{ weekNumber?: number; focus?: string; days?: Array<{ dayNumber?: number; title?: string; focus?: string }> }>;
}

export function PreMadePlansTab({ onEnrolled }: { onEnrolled?: () => void }) {
  const colors = useTheme();
  const { isGuest } = useAuth();
  const [plans, setPlans] = useState<PreMadePlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState('All');
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [previewPlan, setPreviewPlan] = useState<PreMadePlanItem | null>(null);
  const [reqOpen, setReqOpen] = useState(false);
  const [reqTopic, setReqTopic] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [sendingReq, setSendingReq] = useState(false);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<PreMadePlanItem[] | { plans?: PreMadePlanItem[] }>(
        '/plans/premade?planType=workout'
      );
      setPlans(asArray<PreMadePlanItem>(data, 'plans'));
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const filtered = useMemo(() => {
    if (levelFilter === 'All') return plans;
    return plans.filter((p) => (p.fitnessLevel || '').toLowerCase() === levelFilter.toLowerCase());
  }, [levelFilter, plans]);

  const handleEnroll = async (plan: PreMadePlanItem) => {
    if (isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to start a workout program.');
      return;
    }
    setEnrollingId(plan._id);
    try {
      await apiPost(`/plans/premade/${plan._id}/apply`, {});
      setPreviewPlan(null);
      Alert.alert('Program Activated', `${plan.title} is now your active workout program!`);
      onEnrolled?.();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not activate program');
    } finally {
      setEnrollingId(null);
    }
  };

  const handleRequestCustom = async () => {
    if (!reqTopic.trim() || isGuest) return;
    setSendingReq(true);
    try {
      const res = await apiPost<{ message?: string }>('/plans/programs/request', {
        topic: reqTopic.trim(),
        description: reqDesc.trim() || reqTopic.trim(),
      });
      setReqOpen(false);
      setReqTopic('');
      setReqDesc('');
      Alert.alert('Sent to Trainers', res.message || 'Your program request has been forwarded.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not submit request');
    } finally {
      setSendingReq(false);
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
    <View style={{ flex: 1 }}>
      <View style={styles.topRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
          {['All', 'Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
            <FilterChip key={lvl} label={lvl} active={levelFilter === lvl} onPress={() => setLevelFilter(lvl)} />
          ))}
        </ScrollView>
        {!isGuest ? (
          <Pressable
            onPress={() => setReqOpen(true)}
            style={[styles.reqPill, { backgroundColor: colors.primarySoft }]}
          >
            <Sparkles size={13} color={colors.primary} />
            <Text style={{ color: colors.primary, fontSize: 11.5, fontWeight: '800' }}>Request</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const isWl = /weight\s*loss/i.test(`${item.goal || ''} ${item.category || ''} ${item.title || ''}`);
          const trackLabel = (item.equipmentTrack || '').toLowerCase().includes('no equipment')
            ? 'No Equipment'
            : item.equipmentTrack || (isWl ? 'Weight Loss' : 'Fitness');
          return (
            <Pressable
              onPress={() => setPreviewPlan(item)}
              style={[
                styles.card,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: isWl ? 'rgba(16, 185, 129, 0.35)' : colors.border,
                },
              ]}
            >
              <View style={styles.badgesRow}>
                <StatusBadge label={trackLabel} tone={isWl ? 'success' : 'primary'} />
                {item.fitnessLevel ? <StatusBadge label={item.fitnessLevel} tone="muted" /> : null}
                {item.bioMatched === false ? (
                  <StatusBadge label="Review Bio Fit" tone="warning" />
                ) : item.bioMatched === true ? (
                  <StatusBadge label="Bio Matched" tone="success" />
                ) : null}
              </View>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                {[
                  item.durationWeeks ? `${item.durationWeeks} weeks` : null,
                  item.daysPerWeek ? `${item.daysPerWeek} days/wk` : null,
                  item.goal || item.category || null,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </Text>
              {item.description ? (
                <Text style={[styles.desc, { color: colors.textSecondary }]} numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
              <AppButton
                label="Start Program"
                icon={<Play size={14} color="#fff" />}
                size="sm"
                loading={enrollingId === item._id}
                onPress={() => handleEnroll(item)}
              />
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon={<Dumbbell size={24} color={colors.primary} />}
            title="No Programs Found"
            message="Try selecting another level or request a custom program."
          />
        }
      />

      <ModalSheet
        visible={Boolean(previewPlan)}
        title={previewPlan?.title || ''}
        subtitle={
          previewPlan
            ? [previewPlan.durationWeeks ? `${previewPlan.durationWeeks}w` : null, previewPlan.daysPerWeek ? `${previewPlan.daysPerWeek}d/wk` : null, previewPlan.fitnessLevel]
                .filter(Boolean)
                .join(' • ')
            : undefined
        }
        onClose={() => setPreviewPlan(null)}
        footer={
          previewPlan ? (
            <AppButton
              label="Activate Program"
              loading={enrollingId === previewPlan._id}
              onPress={() => handleEnroll(previewPlan)}
            />
          ) : undefined
        }
      >
        {previewPlan?.description ? (
          <Text style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
            {previewPlan.description}
          </Text>
        ) : null}
        {(previewPlan?.weeks || []).slice(0, 4).map((w, i) => (
          <View key={i} style={[styles.weekBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5 }}>
              Week {w.weekNumber || i + 1} {w.focus ? `• ${w.focus}` : ''}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              {(w.days || []).length} scheduled day(s)
            </Text>
          </View>
        ))}
      </ModalSheet>

      <ModalSheet
        visible={reqOpen}
        title="Request Custom Program"
        onClose={() => setReqOpen(false)}
        footer={<AppButton label="Submit Request" onPress={handleRequestCustom} loading={sendingReq} />}
      >
        <FormField
          label="Program Topic"
          inputProps={{ value: reqTopic, onChangeText: setReqTopic, placeholder: 'e.g. Home dumbbell strength for cricket' }}
        />
        <FormField
          label="Goals & Equipment Details"
          inputProps={{ value: reqDesc, onChangeText: setReqDesc, multiline: true, placeholder: 'Share schedule, injuries, or equipment...' }}
        />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4 },
  reqPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 99 },
  list: { padding: 14, gap: 11 },
  card: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 8 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  title: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 12, fontWeight: '600' },
  desc: { fontSize: 12.5, lineHeight: 18 },
  weekBox: { padding: 11, borderRadius: 11, borderWidth: 1, gap: 2 },
});

import { ShieldAlert } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../hooks/use-theme';
import { AppButton } from '../ui/Primitives';

export function MedicalDisclaimerModal({
  visible,
  onAccept,
}: {
  visible: boolean;
  onAccept: () => Promise<void>;
}) {
  const colors = useTheme();
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!checked) return;
    setSubmitting(true);
    setError(null);
    try {
      await onAccept();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record acknowledgement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
            <View style={[styles.iconBox, { backgroundColor: colors.warningSoft }]}>
              <ShieldAlert size={22} color={colors.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>
                Health &amp; Fitness Disclaimer
              </Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>
                Please review before using training &amp; nutrition tools
              </Text>
            </View>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ gap: 10 }}>
            <Text style={[styles.para, { color: colors.textSecondary }]}>
              GymSync provides general fitness, workout programming, calorie estimation, and
              wellness tracking information for educational purposes only.
            </Text>
            <Text style={[styles.para, { color: colors.textSecondary }]}>
              It does not constitute medical advice, diagnosis, or treatment. Always consult a
              qualified healthcare professional before starting any exercise program, weight
              management plan, or dietary change—especially if you have pre-existing medical
              conditions, injuries, or are pregnant.
            </Text>
            <Text style={[styles.para, { color: colors.textSecondary }]}>
              Stop exercising immediately if you experience chest pain, dizziness, severe shortness
              of breath, or sharp joint pain.
            </Text>
          </ScrollView>

          <Pressable
            onPress={() => setChecked((p) => !p)}
            style={[
              styles.checkRow,
              { backgroundColor: colors.inputBg, borderColor: checked ? colors.primary : colors.border },
            ]}
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: checked ? colors.primary : colors.inputBorder,
                  backgroundColor: checked ? colors.primary : 'transparent',
                },
              ]}
            >
              {checked ? <Text style={styles.checkMark}>✓</Text> : null}
            </View>
            <Text style={[styles.checkLabel, { color: colors.text }]}>
              I understand this disclaimer and participate responsibly.
            </Text>
          </Pressable>

          {error ? <Text style={[styles.err, { color: colors.danger }]}>{error}</Text> : null}

          <AppButton
            label="Accept & Continue"
            onPress={handleConfirm}
            disabled={!checked}
            loading={submitting}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 20 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    maxHeight: '85%',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '800' },
  sub: { fontSize: 12 },
  body: { maxHeight: 220 },
  para: { fontSize: 13.5, lineHeight: 20 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  checkLabel: { flex: 1, fontSize: 12.5, fontWeight: '600', lineHeight: 17 },
  err: { fontSize: 12, fontWeight: '600' },
});

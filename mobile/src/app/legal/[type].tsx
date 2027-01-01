import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SurfaceCard } from '../../components/ui/Primitives';
import { useTheme } from '../../hooks/use-theme';

const DOCS: Record<string, { title: string; sections: Array<{ h: string; p: string }> }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      { h: 'Data We Collect', p: 'GymSync stores account details, workout logs, food logs, optional GPS run coordinates, and membership records strictly to power your fitness experience.' },
      { h: 'Security & Storage', p: 'Authentication tokens and trusted-device tokens are stored in encrypted device storage. We never sell your personal health or fitness metrics to third parties.' },
      { h: 'Your Controls', p: 'You can update privacy visibility, revoke active sessions, remove trusted devices, deactivate, or permanently delete your account inside Settings.' },
    ],
  },
  terms: {
    title: 'Terms & Regulations',
    sections: [
      { h: 'Acceptable Use', p: 'Respect other athletes, trainers, and partner gym staff. Harassment, fraudulent payment receipts, spam, or harmful content may result in post removal or suspension.' },
      { h: 'Bookings & Store Orders', p: 'Partner gym memberships and hourly slot bookings are settled directly with the facility via approved methods. Store orders require valid payment records and stock availability.' },
      { h: 'Account Security', p: 'You are responsible for keeping your password and OTP verification codes confidential.' },
    ],
  },
  disclaimer: {
    title: 'Medical Disclaimer',
    sections: [
      { h: 'Informational Purpose Only', p: 'All workout programs, calorie targets, weight loss projections, and AI Coach suggestions inside GymSync are educational and do not constitute medical advice.' },
      { h: 'Consult a Professional', p: 'Always seek guidance from a physician before starting vigorous training, caloric restriction, or supplementation—especially if you have injuries or chronic conditions.' },
    ],
  },
};

export default function LegalScreen() {
  const colors = useTheme();
  const { type } = useLocalSearchParams<{ type: string }>();
  const key = String(type || 'terms').toLowerCase();
  const doc = DOCS[key] || DOCS.terms;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen options={{ title: doc.title }} />
      {doc.sections.map((s) => (
        <SurfaceCard key={s.h}>
          <Text style={[styles.h, { color: colors.text }]}>{s.h}</Text>
          <Text style={[styles.p, { color: colors.textSecondary }]}>{s.p}</Text>
        </SurfaceCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  h: { fontSize: 15.5, fontWeight: '800' },
  p: { fontSize: 13.5, lineHeight: 21 },
});

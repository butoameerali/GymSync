import { Activity, Dumbbell, Target } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../hooks/use-theme';
import { apiPut } from '../../services/api';
import { AppButton, FilterChip, FormField } from '../ui/Primitives';

const GOALS = ['Muscle Gain', 'Fat Loss', 'General Fitness', 'Strength', 'Endurance'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const BODY_TYPES = ['Ectomorph', 'Mesomorph', 'Endomorph', 'Healthy'];

export function OnboardingModal({
  visible,
  onComplete,
  onSkip,
}: {
  visible: boolean;
  onComplete: () => Promise<void>;
  onSkip: () => Promise<void>;
}) {
  const colors = useTheme();
  const [step, setStep] = useState(0);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [goal, setGoal] = useState('General Fitness');
  const [level, setLevel] = useState('Beginner');
  const [bodyType, setBodyType] = useState('Healthy');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFinish = async () => {
    setSaving(true);
    setError(null);
    try {
      await apiPut('/users/bio', {
        age: age ? Number(age) : undefined,
        gender,
        height: height ? Number(height) : undefined,
        weight: weight ? Number(weight) : undefined,
        mainGoalArea: goal,
        goal,
        fitnessLevel: level,
        bodyType,
      });
      await onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <View style={styles.topRow}>
            <View style={styles.stepsRow}>
              {[0, 1, 2].map((idx) => (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    { backgroundColor: idx <= step ? colors.primary : colors.border },
                  ]}
                />
              ))}
            </View>
            <Pressable onPress={onSkip} hitSlop={8}>
              <Text style={[styles.skip, { color: colors.textSecondary }]}>Skip</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
            {step === 0 ? (
              <>
                <View style={[styles.heroIcon, { backgroundColor: colors.primarySoft }]}>
                  <Activity size={24} color={colors.primary} />
                </View>
                <Text style={[styles.title, { color: colors.text }]}>Welcome to GymSync</Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>
                  Tell us your basic stats so we can tailor workout &amp; nutrition recommendations.
                </Text>
                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Age"
                      inputProps={{ value: age, onChangeText: setAge, keyboardType: 'number-pad', placeholder: '24' }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Height (cm)"
                      inputProps={{ value: height, onChangeText: setHeight, keyboardType: 'decimal-pad', placeholder: '175' }}
                    />
                  </View>
                </View>
                <FormField
                  label="Weight (kg)"
                  inputProps={{ value: weight, onChangeText: setWeight, keyboardType: 'decimal-pad', placeholder: '72' }}
                />
                <Text style={[styles.label, { color: colors.textSecondary }]}>Gender</Text>
                <View style={styles.chipWrap}>
                  {['Male', 'Female', 'Other'].map((g) => (
                    <FilterChip key={g} label={g} active={gender === g} onPress={() => setGender(g)} />
                  ))}
                </View>
              </>
            ) : step === 1 ? (
              <>
                <View style={[styles.heroIcon, { backgroundColor: colors.successSoft }]}>
                  <Target size={24} color={colors.success} />
                </View>
                <Text style={[styles.title, { color: colors.text }]}>Primary Fitness Goal</Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>
                  Choose what you want to prioritize first. You can adjust this anytime in Settings.
                </Text>
                <View style={styles.chipWrap}>
                  {GOALS.map((g) => (
                    <FilterChip key={g} label={g} active={goal === g} onPress={() => setGoal(g)} />
                  ))}
                </View>
                <Text style={[styles.label, { color: colors.textSecondary, marginTop: 6 }]}>Body Frame</Text>
                <View style={styles.chipWrap}>
                  {BODY_TYPES.map((b) => (
                    <FilterChip key={b} label={b} active={bodyType === b} onPress={() => setBodyType(b)} />
                  ))}
                </View>
              </>
            ) : (
              <>
                <View style={[styles.heroIcon, { backgroundColor: colors.purpleSoft }]}>
                  <Dumbbell size={24} color={colors.purple} />
                </View>
                <Text style={[styles.title, { color: colors.text }]}>Experience Level</Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>
                  We will highlight programs matched to your training readiness.
                </Text>
                <View style={styles.chipWrap}>
                  {LEVELS.map((l) => (
                    <FilterChip key={l} label={l} active={level === l} onPress={() => setLevel(l)} />
                  ))}
                </View>
              </>
            )}

            {error ? <Text style={{ color: colors.danger, fontSize: 12.5 }}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.footer}>
            {step > 0 ? (
              <AppButton
                label="Back"
                variant="outline"
                onPress={() => setStep((s) => s - 1)}
                style={{ flex: 1 }}
              />
            ) : null}
            {step < 2 ? (
              <AppButton
                label="Next"
                onPress={() => setStep((s) => s + 1)}
                style={{ flex: 2 }}
              />
            ) : (
              <AppButton
                label="Finish Setup"
                onPress={handleFinish}
                loading={saving}
                style={{ flex: 2 }}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 18 },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    gap: 16,
    maxHeight: '88%',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepsRow: { flexDirection: 'row', gap: 6 },
  dot: { width: 24, height: 5, borderRadius: 3 },
  skip: { fontSize: 13, fontWeight: '700' },
  heroIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800' },
  sub: { fontSize: 13, lineHeight: 19 },
  row2: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 12, fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: { flexDirection: 'row', gap: 10 },
});

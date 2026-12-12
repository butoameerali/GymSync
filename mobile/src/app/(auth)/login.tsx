import { Dumbbell, Lock, Mail, User } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';

export default function LoginScreen() {
  const colors = useTheme();
  const { login, register, continueAsGuest } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Username is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBlock}>
          <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
            <Dumbbell size={28} color="#ffffff" />
          </View>
          <Text style={[styles.brandTitle, { color: colors.text }]}>GymSync</Text>
          <Text style={[styles.brandSub, { color: colors.textSecondary }]}>
            Train, Track &amp; Compete in Leagues
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <View style={[styles.modeSwitch, { backgroundColor: colors.inputBg }]}>
            <Pressable
              onPress={() => {
                setMode('login');
                setError(null);
              }}
              style={[
                styles.modeBtn,
                mode === 'login' && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  { color: mode === 'login' ? '#ffffff' : colors.textSecondary },
                ]}
              >
                Sign In
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode('register');
                setError(null);
              }}
              style={[
                styles.modeBtn,
                mode === 'register' && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  { color: mode === 'register' ? '#ffffff' : colors.textSecondary },
                ]}
              >
                Create Account
              </Text>
            </Pressable>
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {mode === 'register' ? (
            <View
              style={[
                styles.inputWrap,
                { backgroundColor: colors.inputBg, borderColor: colors.border },
              ]}
            >
              <User size={18} color={colors.textSecondary} />
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Username"
                placeholderTextColor={colors.textSecondary}
                autoCapitalize="none"
                style={[styles.input, { color: colors.text }]}
              />
            </View>
          ) : null}

          <View
            style={[
              styles.inputWrap,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
            ]}
          >
            <Mail size={18} color={colors.textSecondary} />
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email address"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, { color: colors.text }]}
            />
          </View>

          <View
            style={[
              styles.inputWrap,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
            ]}
          >
            <Lock size={18} color={colors.textSecondary} />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry
              style={[styles.input, { color: colors.text }]}
            />
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </Pressable>

          <Pressable onPress={continueAsGuest} style={styles.guestBtn}>
            <Text style={[styles.guestBtnText, { color: colors.textSecondary }]}>
              Continue as Guest
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 22,
  },
  brandBlock: {
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 58,
    height: 58,
    borderRadius: 16,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 20px rgba(37, 99, 235, 0.35)',
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  brandSub: {
    fontSize: 13,
    fontWeight: '500',
  },
  card: {
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 18,
    gap: 12,
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
  },
  modeSwitch: {
    flexDirection: 'row',
    borderRadius: 12,
    borderCurve: 'continuous',
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 10,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    boxShadow: '0 6px 16px rgba(37, 99, 235, 0.3)',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  guestBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

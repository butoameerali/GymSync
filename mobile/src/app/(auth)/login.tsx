import { Href, useRouter } from 'expo-router';
import {
  Activity,
  ArrowLeft,
  Building2,
  KeyRound,
  Lock,
  Mail,
  RotateCw,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppButton, FormField, SegmentedTabs } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { formatRoleLabel } from '../../utils/roles';

type AuthStep =
  | 'form'
  | 'login_otp'
  | 'signup_otp'
  | 'role_picker'
  | 'forgot_email'
  | 'forgot_otp'
  | 'forgot_reset';

export default function LoginScreen() {
  const colors = useTheme();
  const router = useRouter();
  const {
    login,
    verifyLoginOtp,
    resendLoginOtp,
    register,
    verifySignupOtp,
    resendSignupOtp,
    forgotPassword,
    verifyResetOtp,
    resetPassword,
    continueAsGuest,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState<AuthStep>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<'User' | 'GymOwner'>('User');

  // OTP & Recovery State
  const [otp, setOtp] = useState('');
  const [tempToken, setTempToken] = useState('');
  const [canTrustDevice, setCanTrustDevice] = useState(true);
  const [trustDurationDays, setTrustDurationDays] = useState<number | null>(null);
  const [trustThisDevice, setTrustThisDevice] = useState(true);
  const [availableRoles, setAvailableRoles] = useState<string[]>([]);
  const [chosenLoginRole, setChosenLoginRole] = useState<string | undefined>(undefined);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const resetMessages = () => {
    setError(null);
    setNotice(null);
  };

  const handlePrimarySubmit = async () => {
    resetMessages();
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Username is required.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await login(email, password);
        if (res.status === 'role_selection') {
          setAvailableRoles(res.availableRoles || []);
          setStep('role_picker');
          setNotice(res.message || 'Multiple accounts found. Select a role to continue.');
        } else if (res.status === 'otp_required') {
          setTempToken(res.tempToken || '');
          setCanTrustDevice(res.canTrustDevice !== false);
          setTrustDurationDays(res.trustDurationDays ?? null);
          setTrustThisDevice(res.canTrustDevice !== false);
          setOtp('');
          setCooldown(60);
          setStep('login_otp');
          setNotice(res.message || 'Enter the 6-digit verification code sent to your email.');
        }
      } else {
        const res = await register(name, email, password, selectedRole);
        if (res.status === 'otp_required') {
          setOtp('');
          setCooldown(60);
          setStep('signup_otp');
          setNotice(res.message || 'Verify your email with the 6-digit code we sent.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectLoginRole = async (r: string) => {
    resetMessages();
    setChosenLoginRole(r);
    setSubmitting(true);
    try {
      const res = await login(email, password, r);
      if (res.status === 'otp_required') {
        setTempToken(res.tempToken || '');
        setCanTrustDevice(res.canTrustDevice !== false);
        setTrustDurationDays(res.trustDurationDays ?? null);
        setTrustThisDevice(res.canTrustDevice !== false);
        setOtp('');
        setCooldown(60);
        setStep('login_otp');
        setNotice(res.message || 'Enter the 6-digit code sent to your email.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in with selected role.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyLoginOtp = async () => {
    resetMessages();
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setSubmitting(true);
    try {
      await verifyLoginOtp({
        email,
        otp,
        tempToken,
        trustThisDevice: Boolean(canTrustDevice && trustThisDevice),
        role: chosenLoginRole,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendLoginOtp = async () => {
    if (cooldown > 0) return;
    resetMessages();
    setSubmitting(true);
    try {
      const res = await resendLoginOtp({ email, tempToken, role: chosenLoginRole });
      if (res.tempToken) setTempToken(res.tempToken);
      setCooldown(60);
      setNotice(res.message || 'A new verification code has been sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySignupOtp = async () => {
    resetMessages();
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setSubmitting(true);
    try {
      await verifySignupOtp({ email, otp, role: selectedRole });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendSignupOtp = async () => {
    if (cooldown > 0) return;
    resetMessages();
    setSubmitting(true);
    try {
      const res = await resendSignupOtp({ email, role: selectedRole });
      setCooldown(60);
      setNotice(res.message || 'A new code has been sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSend = async () => {
    resetMessages();
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await forgotPassword(email);
      setOtp('');
      setCooldown(60);
      setStep('forgot_otp');
      setNotice(res.message || 'Reset code sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotVerifyOtp = async () => {
    resetMessages();
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit reset code.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await verifyResetOtp(email, otp);
      setResetToken(res.resetToken || '');
      setStep('forgot_reset');
      setNotice('Code verified. Set your new password below.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    resetMessages();
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(email, newPassword, resetToken);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOtp('');
      setStep('form');
      setMode('login');
      setNotice('Password reset successful. Sign in with your new password.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderBanner = () => (
    <>
      {error ? (
        <View style={[styles.banner, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
          <Text style={[styles.bannerText, { color: colors.danger }]}>{error}</Text>
        </View>
      ) : null}
      {notice ? (
        <View style={[styles.banner, { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
          <Text style={[styles.bannerText, { color: colors.success }]}>{notice}</Text>
        </View>
      ) : null}
    </>
  );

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
            <Activity size={30} color="#ffffff" />
          </View>
          <Text style={[styles.brandTitle, { color: colors.text }]}>GymSync</Text>
          <Text style={[styles.brandSub, { color: colors.textSecondary }]}>
            Train, Track, Nutrition &amp; Partner Gyms
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          {step === 'form' ? (
            <>
              <SegmentedTabs
                tabs={[
                  { key: 'login', label: 'Sign In' },
                  { key: 'register', label: 'Create Account' },
                ]}
                value={mode}
                onChange={(k) => {
                  setMode(k);
                  resetMessages();
                }}
              />

              {renderBanner()}

              {mode === 'register' ? (
                <>
                  <View style={styles.roleRow}>
                    <Pressable
                      onPress={() => setSelectedRole('User')}
                      style={[
                        styles.roleOption,
                        {
                          backgroundColor: selectedRole === 'User' ? colors.primarySoft : colors.inputBg,
                          borderColor: selectedRole === 'User' ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <User size={16} color={selectedRole === 'User' ? colors.primary : colors.textSecondary} />
                      <Text
                        style={[
                          styles.roleOptionText,
                          { color: selectedRole === 'User' ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        Athlete
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setSelectedRole('GymOwner')}
                      style={[
                        styles.roleOption,
                        {
                          backgroundColor: selectedRole === 'GymOwner' ? colors.primarySoft : colors.inputBg,
                          borderColor: selectedRole === 'GymOwner' ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Building2
                        size={16}
                        color={selectedRole === 'GymOwner' ? colors.primary : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.roleOptionText,
                          { color: selectedRole === 'GymOwner' ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        Gym Owner
                      </Text>
                    </Pressable>
                  </View>

                  <FormField
                    leftIcon={<User size={18} color={colors.textSecondary} />}
                    inputProps={{
                      value: name,
                      onChangeText: setName,
                      placeholder: 'Username',
                      autoCapitalize: 'none',
                    }}
                  />
                </>
              ) : null}

              <FormField
                leftIcon={<Mail size={18} color={colors.textSecondary} />}
                inputProps={{
                  value: email,
                  onChangeText: setEmail,
                  placeholder: 'Email address',
                  autoCapitalize: 'none',
                  keyboardType: 'email-address',
                }}
              />

              <FormField
                leftIcon={<Lock size={18} color={colors.textSecondary} />}
                inputProps={{
                  value: password,
                  onChangeText: setPassword,
                  placeholder: 'Password',
                  secureTextEntry: true,
                }}
              />

              {mode === 'login' ? (
                <Pressable
                  onPress={() => {
                    resetMessages();
                    setStep('forgot_email');
                  }}
                  style={styles.forgotLink}
                >
                  <Text style={[styles.linkText, { color: colors.primary }]}>Forgot password?</Text>
                </Pressable>
              ) : null}

              <AppButton
                label={mode === 'login' ? 'Sign In' : 'Create Account'}
                onPress={handlePrimarySubmit}
                loading={submitting}
                size="lg"
              />

              <AppButton
                label="Continue as Guest"
                variant="outline"
                onPress={() => {
                  continueAsGuest().then(() => router.replace('/(tabs)' as Href));
                }}
              />
            </>
          ) : step === 'role_picker' ? (
            <>
              <Pressable
                onPress={() => {
                  resetMessages();
                  setStep('form');
                }}
                style={styles.backRow}
              >
                <ArrowLeft size={16} color={colors.textSecondary} />
                <Text style={[styles.backText, { color: colors.textSecondary }]}>Back</Text>
              </Pressable>
              <Text style={[styles.stepTitle, { color: colors.text }]}>Select Account Role</Text>
              <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                Multiple GymSync accounts are linked to {email}.
              </Text>
              {renderBanner()}
              {availableRoles.map((r) => (
                <AppButton
                  key={r}
                  label={`Continue as ${formatRoleLabel(r)}`}
                  variant="secondary"
                  loading={submitting && chosenLoginRole === r}
                  onPress={() => handleSelectLoginRole(r)}
                />
              ))}
            </>
          ) : step === 'login_otp' || step === 'signup_otp' ? (
            <>
              <Pressable
                onPress={() => {
                  resetMessages();
                  setStep('form');
                }}
                style={styles.backRow}
              >
                <ArrowLeft size={16} color={colors.textSecondary} />
                <Text style={[styles.backText, { color: colors.textSecondary }]}>Back</Text>
              </Pressable>
              <View style={[styles.iconCircle, { backgroundColor: colors.successSoft }]}>
                <ShieldCheck size={24} color={colors.success} />
              </View>
              <Text style={[styles.stepTitle, { color: colors.text }]}>
                {step === 'login_otp' ? 'Two-Factor Verification' : 'Verify Your Email'}
              </Text>
              <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                Enter the 6-digit code sent to {email}.
              </Text>
              {renderBanner()}
              <FormField
                leftIcon={<KeyRound size={18} color={colors.textSecondary} />}
                inputProps={{
                  value: otp,
                  onChangeText: (t) => setOtp(t.replace(/\D/g, '').slice(0, 6)),
                  placeholder: '000000',
                  keyboardType: 'number-pad',
                  maxLength: 6,
                  style: { letterSpacing: 6, fontWeight: '800', fontSize: 18 },
                }}
              />
              {step === 'login_otp' && canTrustDevice ? (
                <Pressable
                  onPress={() => setTrustThisDevice((v) => !v)}
                  style={[
                    styles.trustRow,
                    { backgroundColor: colors.inputBg, borderColor: trustThisDevice ? colors.primary : colors.border },
                  ]}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: trustThisDevice ? colors.primary : colors.inputBorder,
                        backgroundColor: trustThisDevice ? colors.primary : 'transparent',
                      },
                    ]}
                  >
                    {trustThisDevice ? <Text style={styles.checkMark}>✓</Text> : null}
                  </View>
                  <Text style={[styles.trustText, { color: colors.text }]}>
                    Trust this device
                    {trustDurationDays ? ` for ${trustDurationDays} days` : ''}
                  </Text>
                </Pressable>
              ) : null}
              <AppButton
                label="Verify & Continue"
                onPress={step === 'login_otp' ? handleVerifyLoginOtp : handleVerifySignupOtp}
                loading={submitting}
                size="lg"
              />
              <Pressable
                onPress={step === 'login_otp' ? handleResendLoginOtp : handleResendSignupOtp}
                disabled={cooldown > 0 || submitting}
                style={styles.resendRow}
              >
                <RotateCw size={14} color={cooldown > 0 ? colors.textMuted : colors.primary} />
                <Text style={{ color: cooldown > 0 ? colors.textMuted : colors.primary, fontWeight: '700', fontSize: 13 }}>
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </Text>
              </Pressable>
            </>
          ) : step === 'forgot_email' ? (
            <>
              <Pressable
                onPress={() => {
                  resetMessages();
                  setStep('form');
                }}
                style={styles.backRow}
              >
                <ArrowLeft size={16} color={colors.textSecondary} />
                <Text style={[styles.backText, { color: colors.textSecondary }]}>Back to Sign In</Text>
              </Pressable>
              <Text style={[styles.stepTitle, { color: colors.text }]}>Reset Password</Text>
              <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                Enter your account email and we&apos;ll send a 6-digit recovery code.
              </Text>
              {renderBanner()}
              <FormField
                leftIcon={<Mail size={18} color={colors.textSecondary} />}
                inputProps={{
                  value: email,
                  onChangeText: setEmail,
                  placeholder: 'Email address',
                  autoCapitalize: 'none',
                  keyboardType: 'email-address',
                }}
              />
              <AppButton label="Send Recovery Code" onPress={handleForgotSend} loading={submitting} size="lg" />
            </>
          ) : step === 'forgot_otp' ? (
            <>
              <Pressable
                onPress={() => {
                  resetMessages();
                  setStep('forgot_email');
                }}
                style={styles.backRow}
              >
                <ArrowLeft size={16} color={colors.textSecondary} />
                <Text style={[styles.backText, { color: colors.textSecondary }]}>Back</Text>
              </Pressable>
              <Text style={[styles.stepTitle, { color: colors.text }]}>Enter Reset Code</Text>
              <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                Sent to {email}
              </Text>
              {renderBanner()}
              <FormField
                leftIcon={<KeyRound size={18} color={colors.textSecondary} />}
                inputProps={{
                  value: otp,
                  onChangeText: (t) => setOtp(t.replace(/\D/g, '').slice(0, 6)),
                  placeholder: '000000',
                  keyboardType: 'number-pad',
                  maxLength: 6,
                  style: { letterSpacing: 6, fontWeight: '800', fontSize: 18 },
                }}
              />
              <AppButton label="Verify Code" onPress={handleForgotVerifyOtp} loading={submitting} size="lg" />
            </>
          ) : (
            <>
              <Text style={[styles.stepTitle, { color: colors.text }]}>Set New Password</Text>
              {renderBanner()}
              <FormField
                leftIcon={<Lock size={18} color={colors.textSecondary} />}
                inputProps={{
                  value: newPassword,
                  onChangeText: setNewPassword,
                  placeholder: 'New password',
                  secureTextEntry: true,
                }}
              />
              <FormField
                leftIcon={<Lock size={18} color={colors.textSecondary} />}
                inputProps={{
                  value: confirmPassword,
                  onChangeText: setConfirmPassword,
                  placeholder: 'Confirm new password',
                  secureTextEntry: true,
                }}
              />
              <AppButton label="Update Password" onPress={handleResetPassword} loading={submitting} size="lg" />
            </>
          )}
        </View>

        <View style={styles.legalRow}>
          <Pressable onPress={() => router.push('/legal/terms' as Href)}>
            <Text style={[styles.legalLink, { color: colors.textMuted }]}>Terms</Text>
          </Pressable>
          <Text style={{ color: colors.textMuted }}>&bull;</Text>
          <Pressable onPress={() => router.push('/legal/privacy' as Href)}>
            <Text style={[styles.legalLink, { color: colors.textMuted }]}>Privacy</Text>
          </Pressable>
          <Text style={{ color: colors.textMuted }}>&bull;</Text>
          <Pressable onPress={() => router.push('/legal/disclaimer' as Href)}>
            <Text style={[styles.legalLink, { color: colors.textMuted }]}>Disclaimer</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 20,
  },
  brandBlock: { alignItems: 'center', gap: 6 },
  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { fontSize: 28, fontWeight: '900', letterSpacing: -0.4 },
  brandSub: { fontSize: 13, fontWeight: '500' },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  roleRow: { flexDirection: 'row', gap: 8 },
  roleOption: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  roleOptionText: { fontSize: 13, fontWeight: '700' },
  banner: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
  },
  bannerText: { fontSize: 12.5, fontWeight: '600' },
  forgotLink: { alignSelf: 'flex-end' },
  linkText: { fontSize: 12.5, fontWeight: '700' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 13, fontWeight: '600' },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  stepTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  stepSub: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 11,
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
  trustText: { fontSize: 13, fontWeight: '600', flex: 1 },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  legalRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  legalLink: { fontSize: 12, fontWeight: '600' },
});

import { Laptop, MailCheck, Shield, Smartphone, Trash2 } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiDelete, apiGet, apiPost, apiPut } from '../../services/api';
import { formatShortDate } from '../../utils/format';
import { AppButton, FilterChip, FormField, StatusBadge, SurfaceCard } from '../ui/Primitives';

interface TrustedDevice {
  _id: string;
  deviceName?: string;
  userAgent?: string;
  lastUsedAt?: string;
  expiresAt?: string;
}

interface SessionItem {
  _id: string;
  deviceName?: string;
  userAgent?: string;
  ip?: string;
  isCurrent?: boolean;
  lastActiveAt?: string;
  createdAt?: string;
}

export function SecurityDevicesCard({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const colors = useTheme();
  const { user, refreshUser } = useAuth();

  const [mode, setMode] = useState<'trusted_device' | 'every_login'>(
    user?.twoFactorMode === 'every_login' ? 'every_login' : 'trusted_device'
  );
  const [devices, setDevices] = useState<TrustedDevice[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [updatingMode, setUpdatingMode] = useState(false);

  // Email verification OTP
  const [otpSent, setOtpSent] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  const loadSecurity = useCallback(async () => {
    const [sessRes, devRes] = await Promise.all([
      apiGet<{ sessions?: SessionItem[] }>('/auth/sessions').catch(() => ({ sessions: [] })),
      twoFactorEnabled
        ? apiGet<{ devices?: TrustedDevice[] }>('/auth/trusted-devices').catch(() => ({ devices: [] }))
        : Promise.resolve({ devices: [] }),
    ]);
    setSessions(Array.isArray(sessRes?.sessions) ? sessRes.sessions : []);
    setDevices(Array.isArray(devRes?.devices) ? devRes.devices : []);
  }, [twoFactorEnabled]);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  useEffect(() => {
    if (user?.twoFactorMode === 'every_login' || user?.twoFactorMode === 'trusted_device') {
      setMode(user.twoFactorMode);
    }
  }, [user?.twoFactorMode]);

  const handleModeChange = async (next: 'trusted_device' | 'every_login') => {
    setUpdatingMode(true);
    try {
      await apiPut('/auth/two-factor', { mode: next });
      setMode(next);
      if (next === 'every_login') setDevices([]);
      Alert.alert('Updated', 'Two-factor verification mode updated.');
      refreshUser().catch(() => {});
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update mode');
    } finally {
      setUpdatingMode(false);
    }
  };

  const handleRemoveDevice = async (id: string) => {
    try {
      await apiDelete(`/auth/trusted-devices/${id}`);
      setDevices((prev) => prev.filter((d) => d._id !== id));
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to remove device');
    }
  };

  const handleRevokeSession = async (id: string) => {
    try {
      await apiDelete(`/auth/sessions/${id}`);
      setSessions((prev) => prev.filter((s) => s._id !== id));
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to revoke session');
    }
  };

  const handleRevokeOthers = async () => {
    try {
      await apiPost('/auth/sessions/revoke-others', {});
      Alert.alert('Done', 'All other active sessions have been signed out.');
      loadSecurity();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to revoke sessions');
    }
  };

  const handleSendEmailOtp = async () => {
    try {
      await apiPost('/users/send-verification-otp', {});
      setOtpSent(true);
      Alert.alert('Code Sent', 'Check your inbox for a 6-digit email verification code.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to send code');
    }
  };

  const handleVerifyEmail = async () => {
    if (emailOtp.trim().length !== 6) return;
    setVerifyingEmail(true);
    try {
      await apiPut('/users/verify-email-otp', { otp: emailOtp.trim() });
      setOtpSent(false);
      setEmailOtp('');
      Alert.alert('Verified!', 'Your email address is now verified.');
      refreshUser().catch(() => {});
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setVerifyingEmail(false);
    }
  };

  const isEmailVerified = Boolean(user?.emailVerified || user?.isVerified);

  return (
    <>
      {/* Email Verification */}
      <SurfaceCard>
        <View style={styles.row}>
          <MailCheck size={17} color={isEmailVerified ? colors.success : colors.warning} />
          <Text style={[styles.title, { color: colors.text }]}>Email Verification</Text>
          <StatusBadge
            label={isEmailVerified ? 'Verified' : 'Unverified'}
            tone={isEmailVerified ? 'success' : 'warning'}
          />
        </View>
        {!isEmailVerified ? (
          otpSent ? (
            <View style={{ gap: 8 }}>
              <FormField
                inputProps={{
                  value: emailOtp,
                  onChangeText: (v) => setEmailOtp(v.replace(/\D/g, '').slice(0, 6)),
                  placeholder: '6-digit code',
                  keyboardType: 'number-pad',
                }}
              />
              <AppButton label="Verify Email" size="sm" loading={verifyingEmail} onPress={handleVerifyEmail} />
            </View>
          ) : (
            <AppButton label="Send Verification Code" variant="outline" size="sm" onPress={handleSendEmailOtp} />
          )
        ) : (
          <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
            {user?.email || 'Your email address is verified.'}
          </Text>
        )}
      </SurfaceCard>

      {/* 2FA Mode & Trusted Devices */}
      {twoFactorEnabled ? (
        <SurfaceCard>
          <View style={styles.row}>
            <Shield size={17} color={colors.primary} />
            <Text style={[styles.title, { color: colors.text }]}>2FA Mode &amp; Trusted Devices</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <FilterChip
              label="Trust This Device"
              active={mode === 'trusted_device'}
              onPress={() => !updatingMode && handleModeChange('trusted_device')}
            />
            <FilterChip
              label="Ask Every Login"
              active={mode === 'every_login'}
              onPress={() => !updatingMode && handleModeChange('every_login')}
            />
          </View>

          {devices.length === 0 ? (
            <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
              No trusted devices saved yet.
            </Text>
          ) : (
            devices.map((d) => (
              <View key={d._id} style={[styles.itemRow, { borderTopColor: colors.border }]}>
                <Smartphone size={15} color={colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
                    {d.deviceName || d.userAgent || 'Trusted Device'}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    Last used: {formatShortDate(d.lastUsedAt || d.expiresAt)}
                  </Text>
                </View>
                <Pressable onPress={() => handleRemoveDevice(d._id)} hitSlop={8}>
                  <Trash2 size={15} color={colors.danger} />
                </Pressable>
              </View>
            ))
          )}
        </SurfaceCard>
      ) : null}

      {/* Active Sessions */}
      <SurfaceCard>
        <View style={styles.row}>
          <Laptop size={17} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text, flex: 1 }]}>
            Active Sessions ({sessions.length})
          </Text>
        </View>
        {sessions.length === 0 ? (
          <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
            No other active sessions found.
          </Text>
        ) : (
          sessions.map((s) => (
            <View key={s._id} style={[styles.itemRow, { borderTopColor: colors.border }]}>
              <Laptop size={15} color={s.isCurrent ? colors.success : colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
                  {s.deviceName || s.userAgent || 'Active Device'} {s.isCurrent ? '(This Device)' : ''}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                  {[s.ip, formatShortDate(s.lastActiveAt || s.createdAt)].filter(Boolean).join(' • ')}
                </Text>
              </View>
              {!s.isCurrent ? (
                <Pressable onPress={() => handleRevokeSession(s._id)} hitSlop={8}>
                  <Trash2 size={15} color={colors.danger} />
                </Pressable>
              ) : null}
            </View>
          ))
        )}
        {sessions.length > 1 ? (
          <AppButton label="Sign Out Other Sessions" variant="outline" size="sm" onPress={handleRevokeOthers} />
        ) : null}
      </SurfaceCard>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '800', flex: 1 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

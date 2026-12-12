import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Bell,
  Check,
  Cloud,
  Eye,
  Footprints,
  HardDrive,
  Lock,
  LogIn,
  Palette,
  RotateCcw,
  Ruler,
  Save,
  Shield,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  User,
  UserX,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ProfileCardCarousel } from '../components/ProfileCardCarousel';
import {
  CARD_COLORS,
  CARD_DESIGNS,
  CardSettings,
  DEFAULT_CARD_SETTINGS,
  loadCardSettings,
  saveCardSettings,
} from '../constants/cardThemes';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { apiRequest } from '../services/api';

type SettingsTab = 'profile' | 'card' | 'neat' | 'notifications' | 'security';

interface BioResponse {
  height?: number | string;
  weight?: number | string;
  age?: number | string;
  gender?: string;
  mainGoalArea?: string;
  fitnessGoals?: string;
}

interface UserProfileResponse {
  name?: string;
  email?: string;
  isEmailVerified?: boolean;
  isGoogleApproved?: boolean;
  city?: string;
  country?: string;
  location?: string;
  fitnessGoal?: string;
  bio?: string;
  twoFactorEnabled?: boolean;
  cardSettings?: Partial<CardSettings>;
  privacySettings?: {
    isProfilePublic?: boolean;
    showActivityHistory?: boolean;
    showStats?: boolean;
    showHealthBio?: boolean;
  };
}

interface NeatPrefs {
  enabled: boolean;
  stepGoal: string;
  cloudBackup: boolean;
  checkpointMode: 'distance' | 'time';
  checkpointValue: string;
  checkpointUnit: 'm' | 'km' | 'sec' | 'min';
}

interface NotifPrefs {
  muted: boolean;
  workoutRemindersEnabled: boolean;
  mealRemindersEnabled: boolean;
  neatRemindersEnabled: boolean;
  hydrationRemindersEnabled: boolean;
  socialNotificationsEnabled: boolean;
}

const DEFAULT_NEAT_PREFS: NeatPrefs = {
  enabled: true,
  stepGoal: '10000',
  cloudBackup: false,
  checkpointMode: 'distance',
  checkpointValue: '500',
  checkpointUnit: 'm',
};

const DEFAULT_NOTIF_PREFS: NotifPrefs = {
  muted: false,
  workoutRemindersEnabled: true,
  mealRemindersEnabled: true,
  neatRemindersEnabled: true,
  hydrationRemindersEnabled: true,
  socialNotificationsEnabled: true,
};

const VISIBILITY_OPTIONS: {
  key: keyof Pick<
    CardSettings,
    | 'showPowerRank'
    | 'showStreak'
    | 'showWorkouts'
    | 'showXp'
    | 'showPhysicalSpecs'
    | 'showSocialCounts'
    | 'showMotto'
    | 'showPhotoRankBadge'
  >;
  label: string;
  desc: string;
}[] = [
  { key: 'showPowerRank', label: 'Power OVR & Rank Banner', desc: 'Top power & league pill' },
  { key: 'showStreak', label: 'Streak Tile', desc: 'Daily workout streak count' },
  { key: 'showWorkouts', label: 'Workouts Tile', desc: 'Total completed workouts' },
  { key: 'showXp', label: 'XP Points Tile', desc: 'Earned XP points' },
  { key: 'showPhysicalSpecs', label: 'Physical Specs Box', desc: 'Height, Weight & Base' },
  { key: 'showSocialCounts', label: 'Followers & Following', desc: 'Social count pill' },
  { key: 'showMotto', label: 'Portrait Card Motto', desc: 'Tagline on second card' },
  { key: 'showPhotoRankBadge', label: 'Portrait Bottom-Right Rank', desc: 'Rank badge on photo card' },
];

export default function SettingsScreen() {
  const colors = useTheme();
  const { userName, isGuest, logout } = useAuth();
  const storageKeySuffix = (userName || 'Guest User').replace(/\s+/g, '_');

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [loading, setLoading] = useState(true);

  // Profile & Physical Bio state
  const [email, setEmail] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [bioSummary, setBioSummary] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [goal, setGoal] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Card Design state
  const [cardDraft, setCardDraft] = useState<CardSettings>(DEFAULT_CARD_SETTINGS);
  const [savingCard, setSavingCard] = useState(false);

  // NEAT Tracker state (per-user)
  const [neatPrefs, setNeatPrefs] = useState<NeatPrefs>(DEFAULT_NEAT_PREFS);
  const [savingNeat, setSavingNeat] = useState(false);

  // Notifications state (per-user)
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>(DEFAULT_NOTIF_PREFS);
  const [savingNotif, setSavingNotif] = useState(false);

  // Security & Privacy state (logged-in users only)
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [toggling2FA, setToggling2FA] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [privacy, setPrivacy] = useState({
    isProfilePublic: true,
    showActivityHistory: true,
    showStats: true,
    showHealthBio: true,
  });

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [localCard, localNeatRaw, localNotifRaw, localGuestProfileRaw] = await Promise.all([
          loadCardSettings(userName, null),
          AsyncStorage.getItem(`gymsync_neat_prefs_${storageKeySuffix}`),
          AsyncStorage.getItem(`gymsync_notif_prefs_${storageKeySuffix}`),
          AsyncStorage.getItem(`gymsync_guest_profile_${storageKeySuffix}`),
        ]);

        if (active) {
          setCardDraft(localCard);
          if (localNeatRaw) {
            try {
              setNeatPrefs({ ...DEFAULT_NEAT_PREFS, ...JSON.parse(localNeatRaw) });
            } catch {}
          }
          if (localNotifRaw) {
            try {
              setNotifPrefs({ ...DEFAULT_NOTIF_PREFS, ...JSON.parse(localNotifRaw) });
            } catch {}
          }
        }

        if (isGuest) {
          if (active && localGuestProfileRaw) {
            try {
              const g = JSON.parse(localGuestProfileRaw);
              if (g.height) setHeight(String(g.height));
              if (g.weight) setWeight(String(g.weight));
              if (g.age) setAge(String(g.age));
              if (g.gender) setGender(g.gender);
              if (g.goal) setGoal(g.goal);
              if (g.city) setCity(g.city);
              if (g.country) setCountry(g.country);
              if (g.bioSummary) setBioSummary(g.bioSummary);
            } catch {}
          }
          return;
        }

        const [bioRes, userRes, notifRes] = await Promise.all([
          apiRequest<{ bioData?: BioResponse } & BioResponse>('/users/bio').catch(() => null),
          userName && userName !== 'Guest User'
            ? apiRequest<UserProfileResponse>(`/users/${encodeURIComponent(userName)}`).catch(() => null)
            : Promise.resolve(null),
          apiRequest<Partial<NotifPrefs>>('/notifications/preferences').catch(() => null),
        ]);

        if (!active) return;

        if (bioRes) {
          const bio = bioRes?.bioData || bioRes;
          if (bio?.height) setHeight(String(bio.height));
          if (bio?.weight) setWeight(String(bio.weight));
          if (bio?.age) setAge(String(bio.age));
          if (bio?.gender) setGender(String(bio.gender));
          if (bio?.mainGoalArea || bio?.fitnessGoals) {
            setGoal(String(bio.mainGoalArea || bio.fitnessGoals));
          }
        }

        if (userRes) {
          if (userRes.email) setEmail(userRes.email);
          setEmailVerified(Boolean(userRes.isEmailVerified || userRes.isGoogleApproved));
          if (userRes.city) setCity(userRes.city);
          if (userRes.country) setCountry(userRes.country);
          if (userRes.fitnessGoal) setGoal(userRes.fitnessGoal);
          if (userRes.bio) setBioSummary(userRes.bio);
          if (userRes.twoFactorEnabled !== undefined) {
            setTwoFactorEnabled(Boolean(userRes.twoFactorEnabled));
          }
          if (userRes.privacySettings) {
            setPrivacy({
              isProfilePublic: userRes.privacySettings.isProfilePublic ?? true,
              showActivityHistory: userRes.privacySettings.showActivityHistory ?? true,
              showStats: userRes.privacySettings.showStats ?? true,
              showHealthBio: userRes.privacySettings.showHealthBio ?? true,
            });
          }
          if (userRes.cardSettings) {
            const merged = await loadCardSettings(userName, userRes.cardSettings);
            setCardDraft(merged);
          }
        }

        if (notifRes) {
          setNotifPrefs((prev) => ({ ...prev, ...notifRes }));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    init();
    return () => {
      active = false;
    };
  }, [isGuest, userName, storageKeySuffix]);

  const promptGuestSignIn = (featureName: string) => {
    Alert.alert(
      'Sign In Required',
      `${featureName} is locked in Guest Mode. Sign in with your account to unlock and sync across devices.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: logout },
      ]
    );
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      if (isGuest) {
        const guestPayload = {
          height: height ? Number(height) : undefined,
          weight: weight ? Number(weight) : undefined,
          age: age ? Number(age) : undefined,
          gender,
          goal: goal.trim(),
          city: city.trim(),
          country: country.trim(),
          bioSummary: bioSummary.trim(),
        };
        await AsyncStorage.setItem(
          `gymsync_guest_profile_${storageKeySuffix}`,
          JSON.stringify(guestPayload)
        );
        Alert.alert('Saved Locally', 'Your guest profile was saved on this device.');
        return;
      }

      await Promise.all([
        apiRequest('/users/profile', {
          method: 'PUT',
          body: JSON.stringify({
            name: userName,
            city: city.trim(),
            country: country.trim(),
            fitnessGoal: goal.trim(),
            bio: bioSummary.trim(),
          }),
        }),
        apiRequest('/users/bio', {
          method: 'PUT',
          body: JSON.stringify({
            height: height ? Number(height) : undefined,
            weight: weight ? Number(weight) : undefined,
            age: age ? Number(age) : undefined,
            gender,
            mainGoalArea: goal.trim(),
          }),
        }),
      ]);
      Alert.alert('Profile Saved', 'Your profile and physical bio have been updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveCard = async () => {
    setSavingCard(true);
    try {
      const saved = await saveCardSettings(userName, cardDraft);
      if (!isGuest && userName && userName !== 'Guest User') {
        await apiRequest('/users/card-settings', {
          method: 'PUT',
          body: JSON.stringify(saved),
        }).catch(() => {});
      }
      Alert.alert('Card Saved', 'Your profile card design has been updated.');
    } catch {
      Alert.alert('Saved Locally', 'Your card design was saved on this device.');
    } finally {
      setSavingCard(false);
    }
  };

  const handleSaveNeat = async () => {
    setSavingNeat(true);
    try {
      const sanitized: NeatPrefs = {
        ...neatPrefs,
        cloudBackup: isGuest ? false : neatPrefs.cloudBackup,
        stepGoal: neatPrefs.stepGoal.trim() || '10000',
        checkpointMode: neatPrefs.checkpointMode === 'time' ? 'time' : 'distance',
        checkpointValue: String(Math.max(1, Number(neatPrefs.checkpointValue) || (neatPrefs.checkpointMode === 'time' ? 60 : 500))),
        checkpointUnit:
          neatPrefs.checkpointMode === 'time'
            ? neatPrefs.checkpointUnit === 'min'
              ? 'min'
              : 'sec'
            : neatPrefs.checkpointUnit === 'km'
            ? 'km'
            : 'm',
      };
      await AsyncStorage.setItem(
        `gymsync_neat_prefs_${storageKeySuffix}`,
        JSON.stringify(sanitized)
      );
      Alert.alert('NEAT Settings Saved', 'Your walk & NEAT tracker preferences are saved.');
    } finally {
      setSavingNeat(false);
    }
  };

  const handleSaveNotifs = async () => {
    setSavingNotif(true);
    try {
      await AsyncStorage.setItem(
        `gymsync_notif_prefs_${storageKeySuffix}`,
        JSON.stringify(notifPrefs)
      );
      if (!isGuest) {
        await apiRequest('/notifications/preferences', {
          method: 'PUT',
          body: JSON.stringify(notifPrefs),
        });
      }
      Alert.alert('Preferences Saved', 'Your notification settings have been updated.');
    } catch (err) {
      Alert.alert('Saved Locally', err instanceof Error ? err.message : 'Saved on this device.');
    } finally {
      setSavingNotif(false);
    }
  };

  const handleToggle2FA = async () => {
    if (isGuest) return promptGuestSignIn('Two-Factor Authentication');
    setToggling2FA(true);
    try {
      const res = await apiRequest<{ twoFactorEnabled: boolean }>('/auth/two-factor', {
        method: 'PUT',
        body: JSON.stringify({ enabled: !twoFactorEnabled }),
      });
      setTwoFactorEnabled(Boolean(res.twoFactorEnabled));
      Alert.alert(
        '2FA Updated',
        `Two-factor authentication is now ${res.twoFactorEnabled ? 'enabled' : 'disabled'}.`
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update 2FA');
    } finally {
      setToggling2FA(false);
    }
  };

  const handleChangePassword = async () => {
    if (isGuest) return promptGuestSignIn('Password Settings');
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Missing Fields', 'Please fill in all password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'New passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Too Short', 'New password must be at least 6 characters.');
      return;
    }
    setUpdatingPassword(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Success', 'Your password has been updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleTogglePrivacy = async (
    key: 'isProfilePublic' | 'showActivityHistory' | 'showStats' | 'showHealthBio',
    nextVal: boolean
  ) => {
    if (isGuest) return promptGuestSignIn('Privacy Controls');
    const prev = privacy[key];
    setPrivacy((p) => ({ ...p, [key]: nextVal }));
    try {
      await apiRequest('/users/privacy', {
        method: 'PUT',
        body: JSON.stringify({ [key]: nextVal }),
      });
    } catch (err) {
      setPrivacy((p) => ({ ...p, [key]: prev }));
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update privacy');
    }
  };

  const handleDeactivateAccount = () => {
    if (isGuest) return promptGuestSignIn('Account Deactivation');
    Alert.alert(
      'Deactivate Account',
      'Your profile and posts will be hidden. You can reactivate anytime by logging back in.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiRequest('/users/deactivate', { method: 'PUT' });
              await logout();
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Failed to deactivate');
            }
          },
        },
      ]
    );
  };

  const handleDeleteAccount = () => {
    if (isGuest) return promptGuestSignIn('Account Deletion');
    Alert.alert(
      'Delete Account (15-Day Grace Period)',
      'Your account will be scheduled for permanent deletion in 15 days. Log back in anytime within 15 days to restore.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Move to Recycle Bin',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiRequest('/users/me', { method: 'DELETE' });
              await logout();
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Failed to delete');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const tabs: { id: SettingsTab; label: string; icon: React.ComponentType<any>; locked?: boolean }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'card', label: 'Card Design', icon: Palette },
    { id: 'neat', label: 'NEAT', icon: Footprints },
    { id: 'notifications', label: 'Alerts', icon: Bell },
    { id: 'security', label: 'Security', icon: Lock, locked: isGuest },
  ];

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Horizontal Scrollable Section Switcher */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.tabBar,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={[
                styles.tabBtn,
                active && { backgroundColor: colors.primary },
              ]}
            >
              <Icon size={14} color={active ? '#ffffff' : colors.textSecondary} />
              <Text
                style={[
                  styles.tabBtnText,
                  { color: active ? '#ffffff' : colors.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
              {tab.locked ? (
                <Lock size={11} color={active ? '#ffffff' : colors.textSecondary} />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* 1. PROFILE SETTINGS */}
      {activeTab === 'profile' && (
        <>
          {isGuest ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: `${colors.primary}12`,
                  borderColor: `${colors.primary}44`,
                },
              ]}
            >
              <View style={styles.sectionHeader}>
                <Sparkles size={18} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Guest Mode Profile
                </Text>
              </View>
              <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>
                Your profile &amp; bio are saved locally on this device. Email verification, cloud sync, and security controls are locked until you sign in.
              </Text>
              <Pressable
                onPress={logout}
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              >
                <LogIn size={16} color="#ffffff" />
                <Text style={styles.saveText}>Sign In to Unlock Full Profile</Text>
              </Pressable>
            </View>
          ) : (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              <View style={styles.profileHeaderRow}>
                <View style={[styles.avatarCircle, { backgroundColor: `${colors.primary}20` }]}>
                  <Text style={[styles.avatarInitial, { color: colors.primary }]}>
                    {(userName || 'A').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>{userName}</Text>
                  <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>
                    {email || 'No email linked'}
                  </Text>
                </View>
                {emailVerified ? (
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedBadgeText}>Verified</Text>
                  </View>
                ) : null}
              </View>
            </View>
          )}

          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Location &amp; Bio Summary
            </Text>

            <View style={styles.rowTwo}>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>City</Text>
                <TextInput
                  value={city}
                  onChangeText={setCity}
                  placeholder="e.g. London"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                  ]}
                />
              </View>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Country</Text>
                <TextInput
                  value={country}
                  onChangeText={setCountry}
                  placeholder="e.g. UK"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                  ]}
                />
              </View>
            </View>

            <View style={styles.rowTwo}>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Height (cm)</Text>
                <TextInput
                  value={height}
                  onChangeText={setHeight}
                  keyboardType="numeric"
                  placeholder="175"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                  ]}
                />
              </View>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Weight (kg)</Text>
                <TextInput
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="numeric"
                  placeholder="72"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                  ]}
                />
              </View>
            </View>

            <View style={styles.rowTwo}>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Age</Text>
                <TextInput
                  value={age}
                  onChangeText={setAge}
                  keyboardType="numeric"
                  placeholder="24"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                  ]}
                />
              </View>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Gender</Text>
                <TextInput
                  value={gender}
                  onChangeText={setGender}
                  placeholder="Male / Female"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                  ]}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Primary Fitness Goal</Text>
              <TextInput
                value={goal}
                onChangeText={setGoal}
                placeholder="e.g. Muscle Hypertrophy & Strength"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>About / Bio Summary</Text>
              <TextInput
                value={bioSummary}
                onChangeText={setBioSummary}
                multiline
                numberOfLines={3}
                placeholder="Tell other athletes about your fitness journey..."
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  styles.textArea,
                  { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                ]}
              />
            </View>

            <Pressable
              onPress={handleSaveProfile}
              disabled={savingProfile}
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            >
              {savingProfile ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Save size={16} color="#ffffff" />
                  <Text style={styles.saveText}>
                    {isGuest ? 'Save Guest Profile Locally' : 'Save Profile Changes'}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </>
      )}

      {/* 2. CARD DESIGN */}
      {activeTab === 'card' && (
        <>
          <View style={styles.previewWrap}>
            <Text style={[styles.previewCaption, { color: colors.textSecondary }]}>
              LIVE PREVIEW (SWIPE LEFT / RIGHT)
            </Text>
            <ProfileCardCarousel
              displayName={userName || 'Athlete'}
              subtitle={goal || 'Fitness & Strength Profile'}
              powerRating={58}
              rankLabel="#7"
              leagueName="Bronze"
              leagueColor="#f59e0b"
              streak={0}
              workouts={13}
              points={103}
              heightVal={height ? `${height} cm` : '170 cm'}
              weightVal={weight ? `${weight} kg` : '68 kg'}
              baseVal="healthy"
              followersCount={2}
              followingCount={2}
              cardSettings={cardDraft}
              compact
            />
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Palette size={17} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Card Color Theme</Text>
            </View>

            <View style={styles.colorGrid}>
              {CARD_COLORS.map((c) => {
                const active = cardDraft.color === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setCardDraft((prev) => ({ ...prev, color: c.id }))}
                    style={[
                      styles.colorChip,
                      {
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active ? `${colors.primary}18` : colors.inputBg,
                      },
                    ]}
                  >
                    <View style={[styles.colorSwatch, { backgroundColor: c.swatch }]}>
                      {active ? <Check size={12} color="#ffffff" /> : null}
                    </View>
                    <Text style={[styles.colorName, { color: colors.text }]} numberOfLines={1}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Sparkles size={17} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Card Finish &amp; Style</Text>
            </View>

            <View style={styles.designGrid}>
              {CARD_DESIGNS.map((d) => {
                const active = cardDraft.design === d.id;
                return (
                  <Pressable
                    key={d.id}
                    onPress={() => setCardDraft((prev) => ({ ...prev, design: d.id }))}
                    style={[
                      styles.designOption,
                      {
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active ? `${colors.primary}18` : colors.inputBg,
                      },
                    ]}
                  >
                    <View style={styles.designTop}>
                      <Text style={[styles.designName, { color: colors.text }]}>{d.name}</Text>
                      {active ? <Check size={14} color={colors.primary} /> : null}
                    </View>
                    <Text style={[styles.designDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                      {d.desc}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Eye size={17} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Card Visibility</Text>
            </View>

            {VISIBILITY_OPTIONS.map((item) => (
              <View
                key={item.key}
                style={[styles.toggleRow, { borderBottomColor: colors.border }]}
              >
                <View style={styles.toggleTextCol}>
                  <Text style={[styles.toggleLabel, { color: colors.text }]}>{item.label}</Text>
                  <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>{item.desc}</Text>
                </View>
                <Switch
                  value={Boolean(cardDraft[item.key])}
                  onValueChange={(val) => setCardDraft((prev) => ({ ...prev, [item.key]: val }))}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#ffffff"
                />
              </View>
            ))}

            <View style={styles.cardActionRow}>
              <Pressable
                onPress={() => setCardDraft({ ...DEFAULT_CARD_SETTINGS })}
                style={[styles.resetBtn, { borderColor: colors.border, backgroundColor: colors.inputBg }]}
              >
                <RotateCcw size={15} color={colors.text} />
                <Text style={[styles.resetBtnText, { color: colors.text }]}>Reset</Text>
              </Pressable>

              <Pressable
                onPress={handleSaveCard}
                disabled={savingCard}
                style={[styles.saveCardBtn, { backgroundColor: colors.primary }]}
              >
                {savingCard ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <Save size={16} color="#ffffff" />
                    <Text style={styles.saveText}>Save Card Design</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </>
      )}

      {/* 3. NEAT & ACTIVITY TRACKER */}
      {activeTab === 'neat' && (
        <>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Footprints size={17} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Walk &amp; NEAT Tracker
              </Text>
            </View>

            <View style={[styles.toggleRow, { borderBottomColor: colors.border }]}>
              <View style={styles.toggleTextCol}>
                <Text style={[styles.toggleLabel, { color: colors.text }]}>Enable NEAT Tracking</Text>
                <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>
                  Track daily steps, distance, calories &amp; split checkpoints
                </Text>
              </View>
              <Switch
                value={neatPrefs.enabled}
                onValueChange={(val) => setNeatPrefs((p) => ({ ...p, enabled: val }))}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Daily Step Goal</Text>
              <TextInput
                value={neatPrefs.stepGoal}
                onChangeText={(val) => setNeatPrefs((p) => ({ ...p, stepGoal: val }))}
                keyboardType="numeric"
                placeholder="10000"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                ]}
              />
            </View>

            {/* Checkpoint Recording Interval */}
            <View style={{ gap: 10, paddingTop: 4 }}>
              <View>
                <Text style={[styles.toggleLabel, { color: colors.text }]}>
                  Checkpoint Recording Interval
                </Text>
                <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>
                  Default: every 500 m. Record checkpoints by distance (m/km) or time (sec/min).
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() =>
                    setNeatPrefs((p) => ({
                      ...p,
                      checkpointMode: 'distance',
                      checkpointValue: '500',
                      checkpointUnit: 'm',
                    }))
                  }
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 9,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: neatPrefs.checkpointMode !== 'time' ? '#10b981' : colors.border,
                    backgroundColor:
                      neatPrefs.checkpointMode !== 'time' ? 'rgba(16, 185, 129, 0.14)' : colors.inputBg,
                  }}
                >
                  <Ruler size={14} color={neatPrefs.checkpointMode !== 'time' ? '#10b981' : colors.textSecondary} />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: neatPrefs.checkpointMode !== 'time' ? '#10b981' : colors.textSecondary,
                    }}
                  >
                    By Distance
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    setNeatPrefs((p) => ({
                      ...p,
                      checkpointMode: 'time',
                      checkpointValue: '1',
                      checkpointUnit: 'min',
                    }))
                  }
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 9,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: neatPrefs.checkpointMode === 'time' ? '#10b981' : colors.border,
                    backgroundColor:
                      neatPrefs.checkpointMode === 'time' ? 'rgba(16, 185, 129, 0.14)' : colors.inputBg,
                  }}
                >
                  <Timer size={14} color={neatPrefs.checkpointMode === 'time' ? '#10b981' : colors.textSecondary} />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: neatPrefs.checkpointMode === 'time' ? '#10b981' : colors.textSecondary,
                    }}
                  >
                    By Time
                  </Text>
                </Pressable>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(neatPrefs.checkpointMode === 'time'
                  ? [
                      { label: '10 sec', value: '10', unit: 'sec' as const },
                      { label: '30 sec', value: '30', unit: 'sec' as const },
                      { label: '1 min', value: '1', unit: 'min' as const },
                      { label: '5 min', value: '5', unit: 'min' as const },
                    ]
                  : [
                      { label: '100 m', value: '100', unit: 'm' as const },
                      { label: '500 m (Default)', value: '500', unit: 'm' as const },
                      { label: '1 km', value: '1', unit: 'km' as const },
                    ]
                ).map((preset) => {
                  const active =
                    neatPrefs.checkpointValue === preset.value &&
                    neatPrefs.checkpointUnit === preset.unit;
                  return (
                    <Pressable
                      key={preset.label}
                      onPress={() =>
                        setNeatPrefs((p) => ({
                          ...p,
                          checkpointValue: preset.value,
                          checkpointUnit: preset.unit,
                        }))
                      }
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 99,
                        borderWidth: 1,
                        borderColor: active ? '#10b981' : colors.border,
                        backgroundColor: active ? '#10b981' : colors.inputBg,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: active ? '#ffffff' : colors.text,
                        }}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                  Custom:
                </Text>
                <TextInput
                  value={neatPrefs.checkpointValue}
                  onChangeText={(val) => setNeatPrefs((p) => ({ ...p, checkpointValue: val }))}
                  keyboardType="numeric"
                  style={[
                    styles.input,
                    {
                      width: 80,
                      paddingVertical: 6,
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
                {(neatPrefs.checkpointMode === 'time' ? (['sec', 'min'] as const) : (['m', 'km'] as const)).map(
                  (u) => (
                    <Pressable
                      key={u}
                      onPress={() => setNeatPrefs((p) => ({ ...p, checkpointUnit: u }))}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: neatPrefs.checkpointUnit === u ? colors.primary : colors.border,
                        backgroundColor:
                          neatPrefs.checkpointUnit === u ? 'rgba(37, 99, 235, 0.16)' : colors.inputBg,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: neatPrefs.checkpointUnit === u ? colors.primary : colors.textSecondary,
                        }}
                      >
                        {u}
                      </Text>
                    </Pressable>
                  )
                )}
              </View>
            </View>

            <Pressable
              onPress={handleSaveNeat}
              disabled={savingNeat}
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            >
              {savingNeat ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Save size={16} color="#ffffff" />
                  <Text style={styles.saveText}>Save NEAT Settings</Text>
                </>
              )}
            </Pressable>
          </View>

          {/* Separate Local & Optional Cloud Storage Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <HardDrive size={17} color="#10b981" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.toggleLabel, { color: colors.text }]}>
                  Local Device Storage: Active
                </Text>
                <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>
                  Your NEAT &amp; workout records are always saved locally on this device.
                </Text>
              </View>
            </View>

            <View style={[styles.toggleRow, { borderBottomColor: 'transparent', paddingBottom: 0 }]}>
              <View style={styles.toggleTextCol}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Cloud size={14} color={isGuest ? colors.textSecondary : colors.primary} />
                  <Text style={[styles.toggleLabel, { color: colors.text }]}>
                    Optional Cloud Storage Backup
                  </Text>
                  {isGuest ? <Lock size={12} color={colors.textSecondary} /> : null}
                </View>
                <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>
                  {isGuest
                    ? 'Sign in if you want to back up your local records to cloud storage.'
                    : 'Turn ON only if you want a backup copy synced to cloud storage.'}
                </Text>
              </View>
              <Switch
                value={isGuest ? false : neatPrefs.cloudBackup}
                onValueChange={(val) => {
                  if (isGuest) return promptGuestSignIn('Cloud Backup');
                  setNeatPrefs((p) => ({ ...p, cloudBackup: val }));
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>
          </View>
        </>
      )}

      {/* 4. NOTIFICATIONS & REMINDERS */}
      {activeTab === 'notifications' && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Bell size={17} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Notifications &amp; Reminders
            </Text>
          </View>

          {(
            [
              {
                key: 'muted',
                label: 'Mute All Notifications',
                desc: 'Pause all workout, meal & social alerts',
              },
              {
                key: 'workoutRemindersEnabled',
                label: 'Workout Reminders',
                desc: 'Daily reminder for your scheduled session',
              },
              {
                key: 'mealRemindersEnabled',
                label: 'Meal & Nutrition Reminders',
                desc: 'Stay on track with your diet plan',
              },
              {
                key: 'neatRemindersEnabled',
                label: 'NEAT Walk Reminders',
                desc: 'Nudge to hit your daily step target',
              },
              {
                key: 'hydrationRemindersEnabled',
                label: 'Hydration Reminders',
                desc: 'Periodic water intake reminders',
              },
              {
                key: 'socialNotificationsEnabled',
                label: 'Social & Community Alerts',
                desc: isGuest
                  ? 'Locked in Guest Mode — sign in for social alerts'
                  : 'Likes, comments, followers & messages',
                locked: isGuest,
              },
            ] as { key: keyof NotifPrefs; label: string; desc: string; locked?: boolean }[]
          ).map((item) => (
            <View key={item.key} style={[styles.toggleRow, { borderBottomColor: colors.border }]}>
              <View style={styles.toggleTextCol}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.toggleLabel, { color: colors.text }]}>{item.label}</Text>
                  {item.locked ? <Lock size={12} color={colors.textSecondary} /> : null}
                </View>
                <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>{item.desc}</Text>
              </View>
              <Switch
                value={item.locked ? false : Boolean(notifPrefs[item.key])}
                onValueChange={(val) => {
                  if (item.locked) return promptGuestSignIn('Social Alerts');
                  setNotifPrefs((p) => ({ ...p, [item.key]: val }));
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>
          ))}

          <Pressable
            onPress={handleSaveNotifs}
            disabled={savingNotif}
            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          >
            {savingNotif ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Save size={16} color="#ffffff" />
                <Text style={styles.saveText}>Save Notification Settings</Text>
              </>
            )}
          </Pressable>
        </View>
      )}

      {/* 5. SECURITY, PRIVACY & ACCOUNT */}
      {activeTab === 'security' && (
        isGuest ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Lock size={18} color={colors.textSecondary} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Security Settings Locked
              </Text>
            </View>
            <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>
              Sign in with Google or Email to unlock account security, privacy, and lifecycle controls:
            </Text>
            <View style={styles.lockedList}>
              {[
                'Two-Factor Authentication (2FA)',
                'Change Account Password',
                'Privacy & Profile Visibility',
                'Deactivate or Delete Account',
              ].map((item) => (
                <View
                  key={item}
                  style={[styles.lockedItem, { borderColor: colors.border, backgroundColor: colors.inputBg }]}
                >
                  <Lock size={13} color={colors.textSecondary} />
                  <Text style={[styles.toggleDesc, { color: colors.text }]}>{item}</Text>
                </View>
              ))}
            </View>
            <Pressable
              onPress={logout}
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            >
              <LogIn size={16} color="#ffffff" />
              <Text style={styles.saveText}>Sign In to Unlock Security</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* 2FA */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
                <ShieldCheck size={17} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Two-Factor Authentication (2FA)
                </Text>
              </View>
              <View style={[styles.toggleRow, { borderBottomColor: 'transparent' }]}>
                <View style={styles.toggleTextCol}>
                  <Text style={[styles.toggleLabel, { color: colors.text }]}>
                    Require 2FA on Login
                  </Text>
                  <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>
                    Adds an extra verification step to protect your account
                  </Text>
                </View>
                <Switch
                  value={twoFactorEnabled}
                  disabled={toggling2FA}
                  onValueChange={handleToggle2FA}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#ffffff"
                />
              </View>
            </View>

            {/* Change Password */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
                <Lock size={17} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Change Password</Text>
              </View>

              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                placeholder="Current Password"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                ]}
              />
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                placeholder="New Password (min 6 chars)"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                ]}
              />
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                placeholder="Confirm New Password"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                ]}
              />

              <Pressable
                onPress={handleChangePassword}
                disabled={updatingPassword}
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              >
                {updatingPassword ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.saveText}>Update Password</Text>
                )}
              </Pressable>
            </View>

            {/* Privacy & Visibility */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
                <Shield size={17} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Privacy &amp; Visibility
                </Text>
              </View>

              {(
                [
                  { key: 'isProfilePublic', label: 'Public Profile', desc: 'Allow athletes to find your profile' },
                  { key: 'showActivityHistory', label: 'Show Activity History', desc: 'Display recent workouts' },
                  { key: 'showStats', label: 'Show Stats & Rank', desc: 'Display Power OVR & XP' },
                  { key: 'showHealthBio', label: 'Show Health Bio', desc: 'Display height & weight specs' },
                ] as const
              ).map((item) => (
                <View key={item.key} style={[styles.toggleRow, { borderBottomColor: colors.border }]}>
                  <View style={styles.toggleTextCol}>
                    <Text style={[styles.toggleLabel, { color: colors.text }]}>{item.label}</Text>
                    <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>{item.desc}</Text>
                  </View>
                  <Switch
                    value={privacy[item.key]}
                    onValueChange={(val) => handleTogglePrivacy(item.key, val)}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor="#ffffff"
                  />
                </View>
              ))}
            </View>

            {/* Danger Zone */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: '#ef444455' },
              ]}
            >
              <View style={styles.sectionHeader}>
                <UserX size={17} color="#ef4444" />
                <Text style={[styles.sectionTitle, { color: '#ef4444' }]}>Danger Zone</Text>
              </View>

              <Pressable
                onPress={handleDeactivateAccount}
                style={[styles.dangerOutlineBtn, { borderColor: '#f59e0b' }]}
              >
                <Text style={{ color: '#f59e0b', fontWeight: '700', fontSize: 13.5 }}>
                  Deactivate Account Temporarily
                </Text>
              </Pressable>

              <Pressable onPress={handleDeleteAccount} style={styles.dangerSolidBtn}>
                <Trash2 size={15} color="#ffffff" />
                <Text style={styles.saveText}>Delete Account (15-Day Grace Period)</Text>
              </Pressable>
            </View>
          </>
        )
      )}

      <Pressable
        onPress={logout}
        style={[
          styles.logoutBtn,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <Text style={styles.logoutText}>{isGuest ? 'Sign In' : 'Sign Out'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 14, gap: 14, paddingBottom: 36 },
  tabBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: 6,
  },
  tabBtn: {
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 10,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 20,
    fontWeight: '800',
  },
  verifiedBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  verifiedBadgeText: {
    color: '#10b981',
    fontSize: 12,
    fontWeight: '700',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  previewWrap: {
    alignItems: 'center',
    gap: 8,
  },
  previewCaption: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  card: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorChip: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1.5,
  },
  colorSwatch: {
    width: 22,
    height: 22,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.75)',
  },
  colorName: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  designGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  designOption: {
    width: '48%',
    padding: 12,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    gap: 4,
  },
  designTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  designName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  designDesc: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toggleTextCol: {
    flex: 1,
    gap: 2,
  },
  toggleLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  toggleDesc: {
    fontSize: 11.5,
  },
  cardActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  resetBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 11,
    borderCurve: 'continuous',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  resetBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  saveCardBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  field: { gap: 5 },
  label: { fontSize: 12, fontWeight: '700' },
  input: {
    height: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textArea: {
    height: 84,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  saveBtn: {
    height: 44,
    borderRadius: 11,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  saveText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  lockedList: {
    gap: 8,
  },
  lockedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  dangerOutlineBtn: {
    height: 42,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerSolidBtn: {
    height: 44,
    borderRadius: 11,
    backgroundColor: '#ef4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutBtn: {
    height: 46,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: { color: '#ef4444', fontSize: 14, fontWeight: '700' },
});

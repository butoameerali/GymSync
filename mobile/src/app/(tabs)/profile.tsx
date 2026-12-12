import { Href, useFocusEffect, useRouter } from 'expo-router';
import { LogOut, Palette } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileCardCarousel } from '../../components/ProfileCardCarousel';
import {
  CardSettings,
  DEFAULT_CARD_SETTINGS,
  loadCardSettings,
  loadCardThemesFromServer,
} from '../../constants/cardThemes';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiRequest } from '../../services/api';

interface ProfileData {
  name?: string;
  profilePic?: string;
  points?: number;
  streak?: number;
  workoutCount?: number;
  followers?: string[];
  following?: string[];
  bioData?: {
    height?: number | string;
    weight?: number | string;
    bodyType?: string;
    mainGoalArea?: string;
  };
  cardSettings?: Partial<CardSettings>;
}

interface RankData {
  rank?: number;
  league?: string;
  leagueColor?: string;
}

function computeFallbackLeague(points: number, streak: number) {
  const score = points + streak * 10;
  if (score >= 800) return { name: 'Diamond', color: '#38bdf8' };
  if (score >= 400) return { name: 'Platinum', color: '#a855f7' };
  if (score >= 200) return { name: 'Gold', color: '#eab308' };
  if (score >= 75) return { name: 'Silver', color: '#94a3b8' };
  return { name: 'Bronze', color: '#f59e0b' };
}

export default function ProfileTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userName, isGuest, logout } = useAuth();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [rankInfo, setRankInfo] = useState<RankData | null>(null);
  const [cardSettings, setCardSettings] = useState<CardSettings>(DEFAULT_CARD_SETTINGS);

  const loadProfile = useCallback(async () => {
    await loadCardThemesFromServer();
    const localCard = await loadCardSettings(userName, null);
    setCardSettings(localCard);

    if (isGuest || !userName || userName === 'Guest User') return;
    try {
      const [u, r] = await Promise.all([
        apiRequest<ProfileData>(`/users/${encodeURIComponent(userName)}`).catch(() => null),
        apiRequest<{ currentUserRank?: RankData }>(
          `/users/rankings?period=weekly&userName=${encodeURIComponent(userName)}`
        ).catch(() => null),
      ]);
      if (u) {
        setProfile(u);
        const merged = await loadCardSettings(userName, u.cardSettings);
        setCardSettings(merged);
      }
      if (r?.currentUserRank) setRankInfo(r.currentUserRank);
    } catch {
      // ignore
    }
  }, [isGuest, userName]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const displayName = profile?.name || userName || 'Athlete';
  const points = profile?.points ?? 0;
  const streak = profile?.streak ?? 0;
  const workouts = profile?.workoutCount ?? (points ? Math.floor(points / 10) : 0);
  const powerRating = Math.min(
    99,
    Math.max(50, 50 + Math.floor(points / 25) + streak * 2 + Math.floor(workouts / 3))
  );

  const fallbackLeague = computeFallbackLeague(points, streak);
  const leagueName = rankInfo?.league || fallbackLeague.name;
  const leagueColor = rankInfo?.leagueColor || fallbackLeague.color;
  const rankLabel = rankInfo?.rank ? `#${rankInfo.rank}` : '#7';

  const heightVal = profile?.bioData?.height ? `${profile.bioData.height} cm` : '170 cm';
  const weightVal = profile?.bioData?.weight ? `${profile.bioData.weight} kg` : '68 kg';
  const baseVal = profile?.bioData?.bodyType || 'healthy';

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top + 8, 16), paddingBottom: insets.bottom + 24 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topUtilityRow}>
        <Text style={[styles.hintText, { color: colors.textSecondary }]}>
          Swipe card to view portrait
        </Text>
        <Pressable
          onPress={() => router.push('/settings' as Href)}
          style={[
            styles.customizeChip,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <Palette size={14} color={colors.primary} />
          <Text style={[styles.customizeChipText, { color: colors.text }]}>Card Settings</Text>
        </Pressable>
      </View>

      <ProfileCardCarousel
        displayName={displayName}
        subtitle={profile?.bioData?.mainGoalArea || 'Fitness & Strength Profile'}
        profilePic={profile?.profilePic}
        powerRating={powerRating}
        rankLabel={rankLabel}
        leagueName={leagueName}
        leagueColor={leagueColor}
        streak={streak}
        workouts={workouts}
        points={points}
        heightVal={heightVal}
        weightVal={weightVal}
        baseVal={baseVal}
        followersCount={profile?.followers?.length ?? 0}
        followingCount={profile?.following?.length ?? 0}
        cardSettings={cardSettings}
        onEditProfile={() => router.push('/settings' as Href)}
        onOpenCardSettings={() => router.push('/settings' as Href)}
        onPressRank={() => router.push('/(tabs)/rankings' as Href)}
      />

      <Pressable
        onPress={logout}
        style={[
          styles.logoutBtn,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <LogOut size={16} color="#ef4444" />
        <Text style={styles.logoutText}>
          {isGuest ? 'Sign In / Switch Account' : 'Sign Out'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 14,
  },
  topUtilityRow: {
    width: '100%',
    maxWidth: 376,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hintText: {
    fontSize: 12,
    fontWeight: '600',
  },
  customizeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  customizeChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  logoutBtn: {
    width: '100%',
    maxWidth: 376,
    height: 46,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '700',
  },
});

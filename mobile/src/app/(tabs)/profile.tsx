import { Href, useFocusEffect, useRouter } from 'expo-router';
import { Calendar, LogOut, Palette, ShieldCheck } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileCardCarousel } from '../../components/ProfileCardCarousel';
import { CommentsSheet } from '../../components/social/CommentsSheet';
import { PostCard, PostItem } from '../../components/social/PostCard';
import {
  SegmentedTabs,
  StatusBadge,
  SurfaceCard,
} from '../../components/ui/Primitives';
import {
  CardSettings,
  DEFAULT_CARD_SETTINGS,
  loadCardSettings,
  loadCardThemesFromServer,
} from '../../constants/cardThemes';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiGet, apiPut } from '../../services/api';
import { asArray, formatShortDate } from '../../utils/format';

interface ProfileData {
  name?: string;
  email?: string;
  city?: string;
  country?: string;
  emailVerified?: boolean;
  isVerified?: boolean;
  profilePic?: string;
  points?: number;
  streak?: number;
  workoutCount?: number;
  followers?: string[];
  following?: string[];
  bioData?: {
    height?: number | string;
    weight?: number | string;
    age?: number | string;
    gender?: string;
    bodyType?: string;
    mainGoalArea?: string;
    fitnessLevel?: string;
    summary?: string;
  };
  cardSettings?: Partial<CardSettings>;
}

interface RankData {
  rank?: number;
  league?: string;
  leagueColor?: string;
}

interface WorkoutRecord {
  _id?: string;
  exerciseName?: string;
  title?: string;
  date?: string;
  createdAt?: string;
  reps?: number;
  sets?: number;
  calories?: number;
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
  const { userName, role, isGuest, logout } = useAuth();

  const [tab, setTab] = useState<'card' | 'timeline' | 'bio' | 'history'>('card');
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [rankInfo, setRankInfo] = useState<RankData | null>(null);
  const [cardSettings, setCardSettings] = useState<CardSettings>(DEFAULT_CARD_SETTINGS);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [records, setRecords] = useState<WorkoutRecord[]>([]);
  const [commentPost, setCommentPost] = useState<PostItem | null>(null);

  const loadProfile = useCallback(async () => {
    await loadCardThemesFromServer();
    const localCard = await loadCardSettings(userName, null);
    setCardSettings(localCard);

    if (isGuest || !userName || userName === 'Guest User') return;
    try {
      const [u, r, allPosts, recRes] = await Promise.all([
        apiGet<ProfileData>(`/users/${encodeURIComponent(userName)}`).catch(() => null),
        apiGet<{ currentUserRank?: RankData }>(
          `/users/rankings?period=weekly&userName=${encodeURIComponent(userName)}`
        ).catch(() => null),
        apiGet<PostItem[] | { posts?: PostItem[] }>('/posts').catch(() => []),
        apiGet<WorkoutRecord[] | { records?: WorkoutRecord[] }>('/users/exercise-records').catch(() => []),
      ]);
      if (u) {
        setProfile(u);
        const merged = await loadCardSettings(userName, u.cardSettings);
        setCardSettings(merged);
      }
      if (r?.currentUserRank) setRankInfo(r.currentUserRank);
      setPosts(
        asArray<PostItem>(allPosts, 'posts').filter(
          (p) => (p.authorName || '').toLowerCase() === userName.toLowerCase()
        )
      );
      setRecords(asArray<WorkoutRecord>(recRes, 'records'));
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
  const rankLabel = rankInfo?.rank ? `#${rankInfo.rank}` : '#—';

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: 14, paddingBottom: insets.bottom + 28 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topUtilityRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {profile?.emailVerified || profile?.isVerified ? (
            <StatusBadge
              label="Verified"
              tone="success"
              icon={<ShieldCheck size={11} color={colors.success} />}
            />
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
              Tap card to flip
            </Text>
          )}
        </View>
        <Pressable
          onPress={() => router.push('/settings' as Href)}
          style={[
            styles.customizeChip,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <Palette size={14} color={colors.primary} />
          <Text style={[styles.customizeChipText, { color: colors.text }]}>Settings</Text>
        </Pressable>
      </View>

      <View style={{ width: '100%' }}>
        <SegmentedTabs
          tabs={[
            { key: 'card', label: 'Card' },
            { key: 'timeline', label: 'Posts', badge: posts.length },
            { key: 'bio', label: 'Bio' },
            { key: 'history', label: 'History' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'card' ? (
        <View style={{ alignItems: 'center', width: '100%' }}>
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
            heightVal={profile?.bioData?.height ? `${profile.bioData.height} cm` : '—'}
            weightVal={profile?.bioData?.weight ? `${profile.bioData.weight} kg` : '—'}
            baseVal={profile?.bioData?.bodyType || '—'}
            followersCount={profile?.followers?.length ?? 0}
            followingCount={profile?.following?.length ?? 0}
            cardSettings={cardSettings}
            onEditProfile={() => router.push('/settings' as Href)}
            onOpenCardSettings={() => router.push('/settings' as Href)}
            onPressRank={() => router.push('/(tabs)/rankings' as Href)}
          />
        </View>
      ) : tab === 'timeline' ? (
        <View style={{ width: '100%', gap: 10 }}>
          {posts.length === 0 ? (
            <SurfaceCard>
              <Text style={{ color: colors.textSecondary, textAlign: 'center', fontSize: 13 }}>
                You haven&apos;t published any posts yet.
              </Text>
            </SurfaceCard>
          ) : (
            posts.map((p) => (
              <PostCard
                key={p._id}
                item={p}
                currentUserName={userName}
                onLike={async (id) => {
                  const updated = await apiPut<PostItem>(`/posts/${id}/like`, {}).catch(() => null);
                  if (updated?._id) setPosts((prev) => prev.map((x) => (x._id === id ? updated : x)));
                }}
                onOpenComments={setCommentPost}
                onOpenMenu={() => router.push(`/post/${p._id}` as Href)}
              />
            ))
          )}
        </View>
      ) : tab === 'bio' ? (
        <SurfaceCard style={{ width: '100%' }}>
          <Text style={[styles.secHeading, { color: colors.text }]}>Athlete Specs &amp; Bio</Text>
          {profile?.bioData?.summary ? (
            <Text style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
              {profile.bioData.summary}
            </Text>
          ) : null}
          {[
            ['Location', [profile?.city, profile?.country].filter(Boolean).join(', ') || '—'],
            ['Goal', profile?.bioData?.mainGoalArea || '—'],
            ['Fitness Level', profile?.bioData?.fitnessLevel || '—'],
            ['Body Type', profile?.bioData?.bodyType || '—'],
            ['Height', profile?.bioData?.height ? `${profile.bioData.height} cm` : '—'],
            ['Weight', profile?.bioData?.weight ? `${profile.bioData.weight} kg` : '—'],
            ['Age', profile?.bioData?.age ? String(profile.bioData.age) : '—'],
            ['Gender', profile?.bioData?.gender || '—'],
          ].map(([k, v]) => (
            <View key={k} style={[styles.kvRow, { borderTopColor: colors.border }]}>
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{k}</Text>
              <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '700' }}>{v}</Text>
            </View>
          ))}
        </SurfaceCard>
      ) : (
        <SurfaceCard style={{ width: '100%' }}>
          <Text style={[styles.secHeading, { color: colors.text }]}>
            Workout Records ({records.length})
          </Text>
          {records.length === 0 ? (
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              Complete workout sessions to build your exercise history.
            </Text>
          ) : (
            records.slice(0, 20).map((rec, i) => (
              <View key={rec._id || `rec-${i}`} style={[styles.kvRow, { borderTopColor: colors.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
                  <Calendar size={14} color={colors.primary} />
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
                    {rec.exerciseName || rec.title || 'Workout'}
                  </Text>
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                  {formatShortDate(rec.date || rec.createdAt)}
                </Text>
              </View>
            ))
          )}
        </SurfaceCard>
      )}

      <Pressable
        onPress={logout}
        style={[
          styles.logoutBtn,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <LogOut size={16} color={colors.danger} />
        <Text style={[styles.logoutText, { color: colors.danger }]}>
          {isGuest ? 'Sign In / Switch Account' : 'Sign Out'}
        </Text>
      </Pressable>

      <CommentsSheet
        post={commentPost}
        currentUserName={userName}
        currentRole={role}
        isGuest={isGuest}
        onClose={() => setCommentPost(null)}
        onPostUpdated={(u) => {
          setCommentPost(u);
          setPosts((prev) => prev.map((x) => (x._id === u._id ? u : x)));
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 14, gap: 12 },
  topUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customizeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  customizeChipText: { fontSize: 12.5, fontWeight: '700' },
  secHeading: { fontSize: 15.5, fontWeight: '800' },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  logoutBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { fontSize: 14, fontWeight: '700' },
});

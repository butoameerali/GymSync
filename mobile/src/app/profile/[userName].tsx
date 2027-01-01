import { Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { MessageSquare, UserMinus, UserPlus } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PostCard, PostItem } from '../../components/social/PostCard';
import {
  AppButton,
  EmptyState,
  LoadingView,
  StatusBadge,
  SurfaceCard,
  UserAvatar,
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiGet, apiPost, apiPut } from '../../services/api';
import { asArray } from '../../utils/format';
import { formatRoleLabel } from '../../utils/roles';

interface OtherProfile {
  _id?: string;
  name: string;
  role?: string;
  profilePic?: string;
  city?: string;
  points?: number;
  streak?: number;
  workoutCount?: number;
  followers?: string[];
  following?: string[];
  bioData?: { mainGoalArea?: string; summary?: string };
}

export default function UserProfileScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { userName: paramName } = useLocalSearchParams<{ userName: string }>();
  const targetName = decodeURIComponent(String(paramName || ''));
  const { userName, isGuest } = useAuth();

  const [profile, setProfile] = useState<OtherProfile | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyFollow, setBusyFollow] = useState(false);

  const load = useCallback(async () => {
    if (!targetName) {
      setLoading(false);
      return;
    }
    try {
      const [u, p] = await Promise.all([
        apiGet<OtherProfile>(`/users/${encodeURIComponent(targetName)}`).catch(() => null),
        apiGet<PostItem[] | { posts?: PostItem[] }>('/posts').catch(() => []),
      ]);
      setProfile(u);
      setPosts(
        asArray<PostItem>(p, 'posts').filter(
          (x) => (x.authorName || '').toLowerCase() === targetName.toLowerCase()
        )
      );
    } finally {
      setLoading(false);
    }
  }, [targetName]);

  useEffect(() => {
    load();
  }, [load]);

  const isMe = targetName.toLowerCase() === userName.toLowerCase();
  const isFollowing = Boolean(
    profile?.followers?.some((f) => String(f).toLowerCase() === userName.toLowerCase())
  );

  const toggleFollow = async () => {
    if (isGuest || !profile) {
      Alert.alert('Sign In Required', 'Please sign in to follow athletes.');
      return;
    }
    setBusyFollow(true);
    try {
      await apiPost(isFollowing ? '/users/unfollow' : '/users/follow', {
        targetUserName: profile.name,
        targetName: profile.name,
        followingName: profile.name,
      });
      load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update follow status');
    } finally {
      setBusyFollow(false);
    }
  };

  if (loading) return <LoadingView message="Loading profile..." />;

  if (!profile) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={<UserPlus size={24} color={colors.textSecondary} />}
          title="Profile Not Found"
          message={`We couldn't find an athlete named "${targetName}".`}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen options={{ title: profile.name }} />
      <SurfaceCard>
        <View style={styles.heroRow}>
          <UserAvatar name={profile.name} uri={profile.profilePic} size={64} ringColor={colors.primary} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: '900' }}>{profile.name}</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <StatusBadge label={formatRoleLabel(profile.role)} tone="primary" />
              {profile.city ? <StatusBadge label={profile.city} tone="muted" /> : null}
            </View>
          </View>
        </View>

        {profile.bioData?.summary || profile.bioData?.mainGoalArea ? (
          <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 19 }}>
            {profile.bioData?.summary || profile.bioData?.mainGoalArea}
          </Text>
        ) : null}

        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: colors.inputBg }]}>
            <Text style={[styles.statVal, { color: colors.text }]}>{profile.points ?? 0}</Text>
            <Text style={[styles.statLbl, { color: colors.textSecondary }]}>XP</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.inputBg }]}>
            <Text style={[styles.statVal, { color: colors.text }]}>{profile.streak ?? 0}</Text>
            <Text style={[styles.statLbl, { color: colors.textSecondary }]}>Streak</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.inputBg }]}>
            <Text style={[styles.statVal, { color: colors.text }]}>{profile.followers?.length ?? 0}</Text>
            <Text style={[styles.statLbl, { color: colors.textSecondary }]}>Followers</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.inputBg }]}>
            <Text style={[styles.statVal, { color: colors.text }]}>{profile.following?.length ?? 0}</Text>
            <Text style={[styles.statLbl, { color: colors.textSecondary }]}>Following</Text>
          </View>
        </View>

        {!isMe ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton
              label={isFollowing ? 'Unfollow' : 'Follow'}
              variant={isFollowing ? 'outline' : 'primary'}
              icon={isFollowing ? <UserMinus size={15} color={colors.text} /> : <UserPlus size={15} color="#fff" />}
              loading={busyFollow}
              onPress={toggleFollow}
              style={{ flex: 1 }}
            />
            <AppButton
              label="Message"
              variant="secondary"
              icon={<MessageSquare size={15} color={colors.text} />}
              onPress={() => router.push(`/chat/${encodeURIComponent(profile.name)}` as Href)}
              style={{ flex: 1 }}
            />
          </View>
        ) : null}
      </SurfaceCard>

      <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.7 }}>
        RECENT POSTS ({posts.length})
      </Text>
      {posts.map((p) => (
        <PostCard
          key={p._id}
          item={p}
          currentUserName={userName}
          onLike={async (id) => {
            const updated = await apiPut<PostItem>(`/posts/${id}/like`, {}).catch(() => null);
            if (updated?._id) setPosts((prev) => prev.map((x) => (x._id === id ? updated : x)));
          }}
          onOpenComments={() => router.push(`/post/${p._id}` as Href)}
          onOpenMenu={() => router.push(`/post/${p._id}` as Href)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  statsRow: { flexDirection: 'row', gap: 7 },
  statBox: { flex: 1, borderRadius: 11, paddingVertical: 8, alignItems: 'center' },
  statVal: { fontSize: 15, fontWeight: '900' },
  statLbl: { fontSize: 10.5, fontWeight: '700' },
});

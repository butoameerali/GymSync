import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { CommentsSheet } from '../../components/social/CommentsSheet';
import { PostCard, PostItem } from '../../components/social/PostCard';
import { EmptyState, LoadingView } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { API_ORIGIN, apiDelete, apiGet, apiPut } from '../../services/api';
import { stripEventTrigger } from '../../utils/format';
import { isAdminRole } from '../../utils/roles';

export default function PostDetailScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userName, role, isGuest } = useAuth();

  const [post, setPost] = useState<PostItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(false);

  const loadPost = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiGet<PostItem>(`/posts/${id}`);
      setPost(data);
    } catch {
      setPost(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  const handleLike = async (postId: string) => {
    if (isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to like posts.');
      return;
    }
    try {
      const updated = await apiPut<PostItem>(`/posts/${postId}/like`, {});
      if (updated?._id) setPost(updated);
    } catch {
      // ignore
    }
  };

  const handleShare = async (item: PostItem) => {
    const postUrl = `${API_ORIGIN}/post/${item._id || id}`;
    await Share.share({
      title: `${item.authorName} on GymSync`,
      message: `${stripEventTrigger(item.content || '').slice(0, 140)}\n\n${postUrl}`,
      url: postUrl,
    }).catch(() => {});
  };

  const handleMenu = (item: PostItem) => {
    const canDel =
      !isGuest &&
      (isAdminRole(role) || item.authorName?.toLowerCase() === userName.toLowerCase());
    if (canDel) {
      Alert.alert('Post Options', 'Manage this post', [
        { text: 'Share', onPress: () => handleShare(item) },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await apiDelete(`/posts/${item._id}`);
            router.back();
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } else {
      handleShare(item);
    }
  };

  if (loading) return <LoadingView message="Loading post..." />;

  if (!post) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={<Trash2 size={24} color={colors.textSecondary} />}
          title="Post Not Found"
          message="This post may have been deleted or is unavailable."
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen options={{ title: post.authorName || 'Post' }} />
      <PostCard
        item={post}
        currentUserName={userName}
        onLike={handleLike}
        onOpenComments={() => setCommentsOpen(true)}
        onOpenMenu={handleMenu}
        onShare={handleShare}
        hideOpenDetail
      />

      <View
        style={[
          styles.commentsHint,
          { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.commentsTitle, { color: colors.text }]}>
          Comments ({post.comments?.length || 0})
        </Text>
        <Text
          onPress={() => setCommentsOpen(true)}
          style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}
        >
          View &amp; Reply
        </Text>
      </View>

      <CommentsSheet
        post={commentsOpen ? post : null}
        currentUserName={userName}
        currentRole={role}
        isGuest={isGuest}
        onClose={() => setCommentsOpen(false)}
        onPostUpdated={(updated) => setPost(updated)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 12 },
  commentsHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  commentsTitle: { fontSize: 14.5, fontWeight: '800' },
});

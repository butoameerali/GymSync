import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Film,
  Heart,
  MessageCircle,
  Share2,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { CommentsSheet } from '../components/social/CommentsSheet';
import { PostItem } from '../components/social/PostCard';
import { EmptyState, LoadingView, UserAvatar } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { API_ORIGIN, apiGet, apiPut, resolveMediaUrl } from '../services/api';
import { asArray, isVideoUrl } from '../utils/format';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ReelsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ postId?: string }>();
  const { userName, role, isGuest } = useAuth();

  const [reels, setReels] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [commentPost, setCommentPost] = useState<PostItem | null>(null);
  const listRef = useRef<FlatList<PostItem>>(null);

  const loadReels = useCallback(async () => {
    try {
      const data = await apiGet<PostItem[] | { posts?: PostItem[] }>('/posts');
      const vids = asArray<PostItem>(data, 'posts').filter(
        (p) => p.mediaUrl && (p.mediaType === 'video' || isVideoUrl(p.mediaUrl))
      );
      setReels(vids);
      if (params.postId) {
        const idx = vids.findIndex((v) => v._id === params.postId);
        if (idx >= 0) setActiveIndex(idx);
      }
    } catch {
      setReels([]);
    } finally {
      setLoading(false);
    }
  }, [params.postId]);

  useEffect(() => {
    loadReels();
  }, [loadReels]);

  const handleLike = async (postId: string) => {
    if (isGuest) {
      Alert.alert('Sign In Required', 'Sign in to like reels.');
      return;
    }
    try {
      const updated = await apiPut<PostItem>(`/posts/${postId}/like`, {});
      if (updated?._id) {
        setReels((prev) => prev.map((r) => (r._id === postId ? updated : r)));
      }
    } catch {
      // ignore
    }
  };

  if (loading) return <LoadingView message="Loading reels..." />;

  if (reels.length === 0) {
    return (
      <View style={styles.emptyScreen}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backFloat, { top: insets.top + 12 }]}
        >
          <ArrowLeft size={20} color="#ffffff" />
        </Pressable>
        <EmptyState
          icon={<Film size={28} color="#ec4899" />}
          title="No Reels Yet"
          message="Video posts from the community feed will appear here automatically."
          actionLabel="Back to Feed"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Pressable
        onPress={() => router.back()}
        style={[styles.backFloat, { top: insets.top + 10 }]}
      >
        <ArrowLeft size={22} color="#ffffff" />
      </Pressable>
      <Text style={[styles.headerBadge, { top: insets.top + 16 }]}>Reels</Text>

      <FlatList
        ref={listRef}
        data={reels}
        keyExtractor={(item) => item._id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.y / SCREEN_HEIGHT);
          setActiveIndex(idx);
        }}
        renderItem={({ item, index }) => {
          const url = resolveMediaUrl(item.mediaUrl);
          const isLiked = (item.likes || []).some(
            (l) => l.toLowerCase() === userName.toLowerCase()
          );
          const html = `<!DOCTYPE html><html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh;overflow:hidden;">
            <video src="${url.replace(/"/g, '&quot;')}" ${index === activeIndex ? 'autoplay' : ''} loop playsinline controls style="width:100%;height:100%;object-fit:contain;"></video>
          </body></html>`;

          return (
            <View style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT, backgroundColor: '#000' }}>
              {Platform.OS === 'web' ? (
                <View style={styles.webPlaceholder}>
                  <Film size={40} color="#ec4899" />
                  <Text style={{ color: '#fff', fontWeight: '700', marginTop: 8 }}>
                    {item.authorName}
                  </Text>
                  <Text style={{ color: '#cbd5e1', fontSize: 12, textAlign: 'center', paddingHorizontal: 24 }}>
                    {item.content || 'Video Reel'}
                  </Text>
                </View>
              ) : (
                <WebView
                  source={{ html }}
                  style={{ flex: 1, backgroundColor: '#000' }}
                  allowsInlineMediaPlayback
                  mediaPlaybackRequiresUserAction={false}
                  javaScriptEnabled
                />
              )}

              {/* Bottom caption overlay */}
              <View style={[styles.captionOverlay, { bottom: insets.bottom + 24 }]}>
                <Pressable
                  onPress={() =>
                    router.push(`/profile/${encodeURIComponent(item.authorName)}` as Href)
                  }
                  style={styles.authorRow}
                >
                  <UserAvatar name={item.authorName} uri={item.authorPic} size={36} ringColor="#fff" />
                  <Text style={styles.authorText}>{item.authorName}</Text>
                </Pressable>
                {item.content ? (
                  <Text style={styles.captionText} numberOfLines={3}>
                    {item.content}
                  </Text>
                ) : null}
              </View>

              {/* Right actions */}
              <View style={[styles.rightRail, { bottom: insets.bottom + 40 }]}>
                <Pressable onPress={() => handleLike(item._id)} style={styles.railBtn}>
                  <Heart
                    size={28}
                    color={isLiked ? '#ef4444' : '#ffffff'}
                    fill={isLiked ? '#ef4444' : 'transparent'}
                  />
                  <Text style={styles.railCount}>{item.likes?.length || 0}</Text>
                </Pressable>

                <Pressable onPress={() => setCommentPost(item)} style={styles.railBtn}>
                  <MessageCircle size={27} color="#ffffff" />
                  <Text style={styles.railCount}>{item.comments?.length || 0}</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    const postUrl = `${API_ORIGIN}/post/${item._id}`;
                    Share.share({ message: `${item.content || 'Watch on GymSync Reels'}\n${postUrl}`, url: postUrl }).catch(() => {});
                  }}
                  style={styles.railBtn}
                >
                  <Share2 size={25} color="#ffffff" />
                  <Text style={styles.railCount}>Share</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
      />

      <CommentsSheet
        post={commentPost}
        currentUserName={userName}
        currentRole={role}
        isGuest={isGuest}
        onClose={() => setCommentPost(null)}
        onPostUpdated={(u) => {
          setCommentPost(u);
          setReels((prev) => prev.map((r) => (r._id === u._id ? u : r)));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  emptyScreen: { flex: 1, backgroundColor: '#090b10', justifyContent: 'center', padding: 20 },
  backFloat: {
    position: 'absolute',
    left: 14,
    zIndex: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBadge: {
    position: 'absolute',
    left: 64,
    zIndex: 20,
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  webPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  captionOverlay: { position: 'absolute', left: 16, right: 86, gap: 8 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  authorText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  captionText: { color: '#f8fafc', fontSize: 13.5, lineHeight: 19 },
  rightRail: { position: 'absolute', right: 14, gap: 18, alignItems: 'center' },
  railBtn: { alignItems: 'center', gap: 4 },
  railCount: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
});

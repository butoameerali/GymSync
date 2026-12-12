import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Dumbbell,
  Flame,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Send,
  Share2,
  Trash2,
  Trophy,
  X,
} from 'lucide-react-native';
import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { API_BASE_URL, apiRequest } from '../../services/api';

interface UserSummary {
  points?: number;
  streak?: number;
  workoutCount?: number;
}

interface RankSummary {
  rank?: number;
  league?: string;
}

interface PostItem {
  _id: string;
  id?: string;
  authorName: string;
  postType?: string;
  content?: string;
  mediaUrl?: string;
  eventStart?: string | null;
  eventEnd?: string | null;
  eventLocation?: string;
  eventStatus?: 'active' | 'ended';
  likes?: string[];
  comments?: Array<{ _id?: string; author?: string; text?: string; createdAt?: string }>;
  createdAt?: string;
}

const stripEventTrigger = (text = '') =>
  String(text || '')
    .replace(/(^|\s)@event\b/gi, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

const formatEventTime = (val?: string | null) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};

const PostCard = memo(function PostCard({
  item,
  currentUserName,
  onLike,
  onOpenComments,
  onOpenMenu,
  cardBg,
  borderColor,
  textColor,
  secondaryColor,
}: {
  item: PostItem;
  currentUserName: string;
  onLike: (id: string) => void;
  onOpenComments: (post: PostItem) => void;
  onOpenMenu: (post: PostItem) => void;
  cardBg: string;
  borderColor: string;
  textColor: string;
  secondaryColor: string;
}) {
  const postId = item._id || item.id || '';
  const likesCount = item.likes?.length || 0;
  const isLiked = Boolean(
    currentUserName && (item.likes || []).some((l) => l.toLowerCase() === currentUserName.toLowerCase())
  );
  const isEvent = item.postType === 'event' || /(^|\s)@event\b/i.test(item.content || '');
  const isEventEnded =
    isEvent &&
    (item.eventStatus === 'ended' || (item.eventEnd ? new Date(item.eventEnd) < new Date() : false));
  const displayContent = isEvent ? stripEventTrigger(item.content || '') : String(item.content || '');

  const startDateObj = item.eventStart ? new Date(item.eventStart) : null;
  const hasValidStart = Boolean(startDateObj && !Number.isNaN(startDateObj.getTime()));
  const startMonth = hasValidStart
    ? startDateObj!.toLocaleString([], { month: 'short' }).toUpperCase()
    : '';
  const startDay = hasValidStart ? startDateObj!.getDate() : '';

  return (
    <View style={[styles.postCard, { backgroundColor: cardBg, borderColor }]}>
      <View style={styles.postHeader}>
        <View style={styles.postAvatar}>
          <Text style={styles.postAvatarText}>
            {(item.authorName || 'U')[0].toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={[styles.postAuthor, { color: textColor }]} numberOfLines={1}>
            {item.authorName || 'GymSync Member'}
          </Text>
          {isEvent ? (
            <View
              style={[
                styles.eventBadge,
                {
                  backgroundColor: isEventEnded ? 'rgba(239, 68, 68, 0.14)' : 'rgba(16, 185, 129, 0.14)',
                  borderColor: isEventEnded ? 'rgba(239, 68, 68, 0.35)' : 'rgba(16, 185, 129, 0.35)',
                },
              ]}
            >
              <Calendar size={10} color={isEventEnded ? '#ef4444' : '#10b981'} />
              <Text style={{ fontSize: 10, fontWeight: '700', color: isEventEnded ? '#ef4444' : '#10b981' }}>
                {isEventEnded ? 'Event Ended' : 'Event'}
              </Text>
            </View>
          ) : null}
        </View>
        <Pressable
          onPress={() => onOpenMenu(item)}
          hitSlop={10}
          style={styles.menuBtn}
          accessibilityLabel="Post options"
        >
          <MoreHorizontal size={18} color={secondaryColor} />
        </Pressable>
      </View>

      {isEvent && (item.eventStart || item.eventEnd || item.eventLocation || isEventEnded) ? (
        <View
          style={[
            styles.eventBanner,
            {
              backgroundColor: isEventEnded ? 'rgba(239, 68, 68, 0.06)' : 'rgba(16, 185, 129, 0.08)',
              borderColor: isEventEnded ? 'rgba(239, 68, 68, 0.24)' : 'rgba(16, 185, 129, 0.24)',
            },
          ]}
        >
          {hasValidStart ? (
            <View
              style={[
                styles.dateTile,
                {
                  backgroundColor: cardBg,
                  borderColor: isEventEnded ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)',
                },
              ]}
            >
              <View style={{ backgroundColor: isEventEnded ? '#ef4444' : '#10b981', paddingVertical: 2 }}>
                <Text style={styles.dateTileMonth}>{startMonth}</Text>
              </View>
              <Text style={[styles.dateTileDay, { color: textColor }]}>{startDay}</Text>
            </View>
          ) : null}
          <View style={{ flex: 1, gap: 3 }}>
            {item.eventStart ? (
              <Text style={[styles.eventMetaLine, { color: textColor }]}>
                <Text style={{ fontWeight: '700' }}>Starts: </Text>
                {formatEventTime(item.eventStart)}
              </Text>
            ) : null}
            {item.eventEnd ? (
              <Text style={[styles.eventMetaLine, { color: textColor }]}>
                <Text style={{ fontWeight: '700' }}>Ends: </Text>
                {formatEventTime(item.eventEnd)}
              </Text>
            ) : null}
            {item.eventLocation ? (
              <Text style={[styles.eventMetaLine, { color: textColor }]}>
                <Text style={{ fontWeight: '700' }}>Where: </Text>
                {item.eventLocation}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {displayContent ? (
        <Text style={[styles.postContent, { color: textColor }]}>{displayContent}</Text>
      ) : null}

      {item.mediaUrl ? (
        <Image source={{ uri: item.mediaUrl }} style={styles.postMedia} contentFit="cover" />
      ) : null}

      <View style={[styles.postActions, { gap: 18 }]}>
        <Pressable onPress={() => onLike(postId)} style={styles.likeBtn}>
          <Heart
            size={16}
            color={isLiked ? '#ef4444' : secondaryColor}
            fill={isLiked ? '#ef4444' : 'transparent'}
          />
          <Text style={[styles.likeText, { color: isLiked ? '#ef4444' : secondaryColor }]}>
            {likesCount}
          </Text>
        </Pressable>
        <Pressable onPress={() => onOpenComments(item)} style={styles.likeBtn}>
          <MessageCircle size={16} color={secondaryColor} />
          <Text style={[styles.likeText, { color: secondaryColor }]}>
            {Array.isArray(item.comments) ? item.comments.length : 0}
          </Text>
        </Pressable>
      </View>
    </View>
  );
});

export default function HomeTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { userName, role, isGuest, logout } = useAuth();

  const [stats, setStats] = useState<UserSummary>({ points: 0, streak: 0, workoutCount: 0 });
  const [rankInfo, setRankInfo] = useState<RankSummary | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [commentPost, setCommentPost] = useState<PostItem | null>(null);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [newPost, setNewPost] = useState('');
  const [isEventMode, setIsEventMode] = useState(false);
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [posting, setPosting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [menuPost, setMenuPost] = useState<PostItem | null>(null);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [editText, setEditText] = useState('');
  const [editEventStart, setEditEventStart] = useState('');
  const [editEventEnd, setEditEventEnd] = useState('');
  const [editEventLocation, setEditEventLocation] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const isAdmin = ['Admin', 'SuperAdmin', 'ComplaintModerator'].includes(role);
  const canModifyPost = useCallback(
    (post: PostItem | null) => {
      if (!post || isGuest) return false;
      if (isAdmin) return true;
      return Boolean(
        userName &&
          post.authorName &&
          post.authorName.trim().toLowerCase() === userName.trim().toLowerCase()
      );
    },
    [isAdmin, isGuest, userName]
  );

  const loadHomeData = useCallback(async () => {
    try {
      const tasks: Promise<unknown>[] = [
        apiRequest<PostItem[] | { posts?: PostItem[] }>('/posts')
          .then((res) => {
            const list = Array.isArray(res) ? res : res?.posts || [];
            setPosts(list.slice(0, 25));
          })
          .catch(() => {}),
      ];
      if (!isGuest && userName && userName !== 'Guest User') {
        tasks.push(
          apiRequest<UserSummary>(`/users/${encodeURIComponent(userName)}`)
            .then((u) => {
              setStats({
                points: Number(u.points) || 0,
                streak: Number(u.streak) || 0,
                workoutCount: Number(u.workoutCount) || 0,
              });
            })
            .catch(() => {})
        );
        tasks.push(
          apiRequest<{ currentUserRank?: RankSummary }>(
            `/users/rankings?period=weekly&userName=${encodeURIComponent(userName)}`
          )
            .then((r) => {
              if (r?.currentUserRank) setRankInfo(r.currentUserRank);
            })
            .catch(() => {})
        );
      }
      await Promise.all(tasks);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGuest, userName]);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  const handlePostTextChange = (val: string) => {
    if (/(^|\s)@event(?:\s|$)/i.test(val)) {
      const cleaned = val
        .replace(/(^|\s)@event\b\s*/gi, '$1')
        .replace(/^\s+/, '');
      setIsEventMode(true);
      setNewPost(cleaned);
      return;
    }
    setNewPost(val);
  };

  const handleCreatePost = async () => {
    const cleaned = stripEventTrigger(newPost);
    const isEvent = isEventMode || /(^|\s)@event\b/i.test(newPost);
    if (isGuest || (!cleaned && !(isEvent && eventLocation.trim()))) return;
    setPosting(true);
    try {
      const payload: Record<string, unknown> = {
        content: cleaned,
        authorName: userName,
        postType: isEvent ? 'event' : 'announcement',
      };
      if (isEvent) {
        if (eventStart.trim()) payload.eventStart = eventStart.trim();
        if (eventEnd.trim()) payload.eventEnd = eventEnd.trim();
        if (eventLocation.trim()) payload.eventLocation = eventLocation.trim();
      }
      const created = await apiRequest<PostItem>('/posts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (created?._id) {
        setPosts((prev) => [created, ...prev]);
        setNewPost('');
        setIsEventMode(false);
        setEventStart('');
        setEventEnd('');
        setEventLocation('');
      }
    } catch {
      // ignore
    } finally {
      setPosting(false);
    }
  };

  const handleLike = useCallback(
    async (postId: string) => {
      if (isGuest) return;
      try {
        const updated = await apiRequest<PostItem>(`/posts/${postId}/like`, {
          method: 'PUT',
        });
        if (updated?._id) {
          setPosts((prev) => prev.map((p) => ((p._id || p.id) === postId ? updated : p)));
        }
      } catch {
        // ignore
      }
    },
    [isGuest]
  );

  const handleSharePost = async (post: PostItem) => {
    setMenuPost(null);
    const postId = post._id || post.id || '';
    const webOrigin = API_BASE_URL.replace(/\/api$/, '');
    const postUrl = `${webOrigin}/post/${postId}`;
    const snippet = (post.content || 'Check out this post on GymSync!').slice(0, 140);
    try {
      await Share.share({
        title: `${post.authorName} on GymSync`,
        message: `${snippet}\n\n${postUrl}`,
        url: postUrl,
      });
    } catch (err) {
      Alert.alert('Share Failed', err instanceof Error ? err.message : 'Unable to share post');
    }
  };

  const handleStartEdit = (post: PostItem) => {
    setMenuPost(null);
    setEditingPost(post);
    setEditText(stripEventTrigger(post.content || ''));
    setEditEventStart(post.eventStart ? String(post.eventStart).slice(0, 16) : '');
    setEditEventEnd(post.eventEnd ? String(post.eventEnd).slice(0, 16) : '');
    setEditEventLocation(post.eventLocation || '');
  };

  const handleToggleEventEnded = async (post: PostItem) => {
    setMenuPost(null);
    const postId = post._id || post.id || '';
    const nextStatus = post.eventStatus === 'ended' ? 'active' : 'ended';
    try {
      const updated = await apiRequest<PostItem>(`/posts/${postId}`, {
        method: 'PUT',
        body: JSON.stringify({ eventStatus: nextStatus }),
      });
      setPosts((prev) =>
        prev.map((p) =>
          (p._id || p.id) === postId ? { ...p, ...(updated || {}), eventStatus: nextStatus } : p
        )
      );
    } catch (err) {
      Alert.alert('Update Failed', err instanceof Error ? err.message : 'Failed to update event status');
    }
  };

  const handleSaveEdit = async () => {
    if (!editingPost) return;
    const cleaned = stripEventTrigger(editText);
    const isEditingEvent = editingPost.postType === 'event';
    if (!cleaned && !(isEditingEvent && editEventLocation.trim())) return;
    const postId = editingPost._id || editingPost.id || '';
    setSavingEdit(true);
    try {
      const payload: Record<string, unknown> = { content: cleaned };
      if (isEditingEvent) {
        payload.eventStart = editEventStart.trim() || null;
        payload.eventEnd = editEventEnd.trim() || null;
        payload.eventLocation = editEventLocation.trim();
      }
      const updated = await apiRequest<PostItem>(`/posts/${postId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setPosts((prev) =>
        prev.map((p) =>
          (p._id || p.id) === postId ? { ...p, ...(updated || {}), ...payload } : p
        )
      );
      setEditingPost(null);
    } catch (err) {
      Alert.alert('Update Failed', err instanceof Error ? err.message : 'Failed to update post');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePost = (post: PostItem) => {
    setMenuPost(null);
    const postId = post._id || post.id || '';
    Alert.alert('Delete Post', 'Are you sure you want to delete this post?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/posts/${postId}`, { method: 'DELETE' });
            setPosts((prev) => prev.filter((p) => (p._id || p.id) !== postId));
          } catch (err) {
            Alert.alert('Delete Failed', err instanceof Error ? err.message : 'Failed to delete post');
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={posts}
        keyExtractor={(item) => item._id || item.id || String(Math.random())}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadHomeData();
            }}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            {/* Athlete Summary Card */}
            <View
              style={[
                styles.heroCard,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              <View style={styles.heroTop}>
                <View style={styles.heroTextWrap}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>WELCOME BACK</Text>
                  <Text style={[styles.heroTitle, { color: colors.text }]} numberOfLines={1}>
                    {userName}
                  </Text>
                </View>
                {rankInfo?.rank ? (
                  <Pressable
                    onPress={() => router.push('/rankings' as Href)}
                    style={styles.rankChip}
                  >
                    <Crown size={14} color="#f59e0b" />
                    <Text style={styles.rankChipText}>
                      #{rankInfo.rank} &bull; {rankInfo.league}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.metricsRow}>
                <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                  <Flame size={16} color="#f97316" />
                  <Text style={[styles.metricVal, { color: colors.text }]}>{stats.streak ?? 0}</Text>
                  <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>STREAK</Text>
                </View>
                <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                  <Dumbbell size={16} color="#3b82f6" />
                  <Text style={[styles.metricVal, { color: colors.text }]}>
                    {stats.workoutCount ?? 0}
                  </Text>
                  <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>WORKOUTS</Text>
                </View>
                <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                  <Trophy size={16} color="#10b981" />
                  <Text style={[styles.metricVal, { color: colors.text }]}>{stats.points ?? 0}</Text>
                  <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>XP</Text>
                </View>
              </View>
            </View>

            {/* Quick Post Composer */}
            {!isGuest ? (
              <View
                style={[
                  styles.composerWrap,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                <View style={styles.composerBox}>
                  <TextInput
                    value={newPost}
                    onChangeText={handlePostTextChange}
                    placeholder={
                      isEventMode
                        ? 'Describe your event...'
                        : 'Share an update or type @event...'
                    }
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.composerInput, { color: colors.text }]}
                  />
                  {isEventMode ? (
                    <Pressable
                      onPress={() => {
                        setIsEventMode(false);
                        setEventStart('');
                        setEventEnd('');
                        setEventLocation('');
                      }}
                      style={styles.eventModeChip}
                    >
                      <Calendar size={12} color="#10b981" />
                      <Text style={styles.eventModeChipText}>Event</Text>
                      <X size={12} color="#10b981" />
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={handleCreatePost}
                    disabled={posting || (!newPost.trim() && !(isEventMode && eventLocation.trim()))}
                    style={[styles.sendBtn, { backgroundColor: colors.primary }]}
                  >
                    {posting ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Send size={16} color="#ffffff" />
                    )}
                  </Pressable>
                </View>

                {isEventMode ? (
                  <View style={styles.eventFieldsRow}>
                    <View style={[styles.eventFieldPill, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                      <Calendar size={12} color="#10b981" />
                      <TextInput
                        value={eventStart}
                        onChangeText={setEventStart}
                        placeholder="Start (YYYY-MM-DD HH:MM)"
                        placeholderTextColor={colors.textSecondary}
                        style={[styles.eventFieldInput, { color: colors.text }]}
                      />
                    </View>
                    <View style={[styles.eventFieldPill, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                      <Clock size={12} color="#10b981" />
                      <TextInput
                        value={eventEnd}
                        onChangeText={setEventEnd}
                        placeholder="End (YYYY-MM-DD HH:MM)"
                        placeholderTextColor={colors.textSecondary}
                        style={[styles.eventFieldInput, { color: colors.text }]}
                      />
                    </View>
                    <View style={[styles.eventFieldPill, { backgroundColor: colors.inputBg, borderColor: colors.border, minWidth: '100%' }]}>
                      <MapPin size={12} color="#10b981" />
                      <TextInput
                        value={eventLocation}
                        onChangeText={setEventLocation}
                        placeholder="Where (Park, Gym, or Online)"
                        placeholderTextColor={colors.textSecondary}
                        style={[styles.eventFieldInput, { color: colors.text }]}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ) : (
              <View
                style={[
                  styles.guestPostCard,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.guestPostText, { color: colors.textSecondary }]}>
                  Sign in required to create posts.
                </Text>
                <Pressable
                  onPress={() => router.push('/(auth)/login' as Href)}
                  style={[styles.guestSignInBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.guestSignInText}>Sign In</Text>
                </Pressable>
              </View>
            )}

            <Text style={[styles.sectionTitle, { color: colors.text }]}>Community Feed</Text>
            {loading ? <ActivityIndicator color={colors.primary} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <PostCard
            item={item}
            currentUserName={userName}
            onLike={handleLike}
            onOpenComments={setCommentPost}
            onOpenMenu={setMenuPost}
            cardBg={colors.backgroundElement}
            borderColor={colors.border}
            textColor={colors.text}
            secondaryColor={colors.textSecondary}
          />
        )}
      />

      {/* Post Action Menu Modal */}
      <Modal
        visible={Boolean(menuPost)}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuPost(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuPost(null)}>
          <Pressable
            style={[
              styles.menuSheet,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <Pressable
              onPress={() => menuPost && handleSharePost(menuPost)}
              style={styles.menuItem}
            >
              <Share2 size={18} color="#3b82f6" />
              <Text style={[styles.menuItemText, { color: colors.text }]}>Share Post</Text>
            </Pressable>

            {canModifyPost(menuPost) ? (
              <>
                <Pressable
                  onPress={() => menuPost && handleStartEdit(menuPost)}
                  style={styles.menuItem}
                >
                  <Pencil size={18} color="#38bdf8" />
                  <Text style={[styles.menuItemText, { color: colors.text }]}>
                    {menuPost?.postType === 'event' ? 'Edit Event' : 'Edit Post'}
                  </Text>
                </Pressable>

                {menuPost?.postType === 'event' ? (
                  <Pressable
                    onPress={() => menuPost && handleToggleEventEnded(menuPost)}
                    style={styles.menuItem}
                  >
                    {menuPost.eventStatus === 'ended' ? (
                      <RotateCcw size={18} color="#10b981" />
                    ) : (
                      <CheckCircle2 size={18} color="#f59e0b" />
                    )}
                    <Text
                      style={[
                        styles.menuItemText,
                        { color: menuPost.eventStatus === 'ended' ? '#10b981' : '#f59e0b' },
                      ]}
                    >
                      {menuPost.eventStatus === 'ended' ? 'Reopen Event' : 'Mark Event Ended'}
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => menuPost && handleDeletePost(menuPost)}
                  style={styles.menuItem}
                >
                  <Trash2 size={18} color="#ef4444" />
                  <Text style={[styles.menuItemText, { color: '#ef4444' }]}>
                    {menuPost?.postType === 'event' ? 'Delete Event' : 'Delete Post'}
                  </Text>
                </Pressable>
              </>
            ) : null}

            <Pressable
              onPress={() => setMenuPost(null)}
              style={[styles.menuCancelBtn, { borderTopColor: colors.border }]}
            >
              <Text style={[styles.menuCancelText, { color: colors.textSecondary }]}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edit Post Modal */}
      <Modal
        visible={Boolean(editingPost)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!savingEdit) setEditingPost(null);
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (!savingEdit) setEditingPost(null);
          }}
        >
          <Pressable
            style={[
              styles.editModalCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.editModalHeader}>
              <Text style={[styles.editModalTitle, { color: colors.text }]}>Edit Post</Text>
              <Pressable
                onPress={() => !savingEdit && setEditingPost(null)}
                hitSlop={8}
              >
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>

            <TextInput
              value={editText}
              onChangeText={setEditText}
              multiline
              placeholder="Update your post..."
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.editInput,
                {
                  color: colors.text,
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                },
              ]}
            />

            {editingPost?.postType === 'event' ? (
              <View style={styles.eventFieldsRow}>
                <View style={[styles.eventFieldPill, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <Calendar size={12} color="#10b981" />
                  <TextInput
                    value={editEventStart}
                    onChangeText={setEditEventStart}
                    placeholder="Start (YYYY-MM-DD HH:MM)"
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.eventFieldInput, { color: colors.text }]}
                  />
                </View>
                <View style={[styles.eventFieldPill, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <Clock size={12} color="#10b981" />
                  <TextInput
                    value={editEventEnd}
                    onChangeText={setEditEventEnd}
                    placeholder="End (YYYY-MM-DD HH:MM)"
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.eventFieldInput, { color: colors.text }]}
                  />
                </View>
                <View style={[styles.eventFieldPill, { backgroundColor: colors.inputBg, borderColor: colors.border, minWidth: '100%' }]}>
                  <MapPin size={12} color="#10b981" />
                  <TextInput
                    value={editEventLocation}
                    onChangeText={setEditEventLocation}
                    placeholder="Where (Location)"
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.eventFieldInput, { color: colors.text }]}
                  />
                </View>
              </View>
            ) : null}

            <View style={styles.editModalActions}>
              <Pressable
                onPress={() => setEditingPost(null)}
                disabled={savingEdit}
                style={[styles.editCancelBtn, { borderColor: colors.border }]}
              >
                <Text style={[styles.editCancelText, { color: colors.textSecondary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleSaveEdit}
                disabled={savingEdit || !editText.trim()}
                style={[
                  styles.editSaveBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: savingEdit || !editText.trim() ? 0.6 : 1,
                  },
                ]}
              >
                {savingEdit ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.editSaveText}>Save</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Post Comments Modal */}
      <Modal
        visible={Boolean(commentPost)}
        transparent
        animationType="fade"
        onRequestClose={() => setCommentPost(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCommentPost(null)}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.editModalCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.editModalHeader}>
              <Text style={[styles.editModalTitle, { color: colors.text }]}>Comments</Text>
              <Pressable onPress={() => setCommentPost(null)} hitSlop={8}>
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <View style={{ maxHeight: 240, gap: 8 }}>
              {(commentPost?.comments || []).length === 0 ? (
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  No comments yet. Be the first to comment!
                </Text>
              ) : (
                (commentPost?.comments || []).map((c, idx) => (
                  <View
                    key={c._id || idx}
                    style={{
                      padding: 8,
                      borderRadius: 10,
                      backgroundColor: colors.inputBg,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                      {c.author || 'Member'}
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>
                      {c.text}
                    </Text>
                  </View>
                ))
              )}
            </View>
            {!isGuest ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 }}>
                <TextInput
                  style={[
                    styles.editInput,
                    {
                      flex: 1,
                      minHeight: 40,
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Write a comment..."
                  placeholderTextColor={colors.textSecondary}
                  value={commentText}
                  onChangeText={setCommentText}
                />
                <Pressable
                  disabled={submittingComment || !commentText.trim()}
                  onPress={async () => {
                    if (!commentPost || !commentText.trim()) return;
                    const pid = commentPost._id || commentPost.id || '';
                    setSubmittingComment(true);
                    try {
                      const updated = await apiRequest<PostItem>(`/posts/${pid}/comment`, {
                        method: 'POST',
                        body: JSON.stringify({ text: commentText.trim(), author: userName }),
                      });
                      setPosts((prev) =>
                        prev.map((p) => ((p._id || p.id) === pid ? { ...p, comments: updated.comments || [...(p.comments || []), { author: userName, text: commentText.trim() }] } : p))
                      );
                      setCommentPost((prev) =>
                        prev ? { ...prev, comments: updated.comments || [...(prev.comments || []), { author: userName, text: commentText.trim() }] } : null
                      );
                      setCommentText('');
                    } catch {
                      Alert.alert('Error', 'Could not post comment.');
                    } finally {
                      setSubmittingComment(false);
                    }
                  }}
                  style={[
                    styles.editSaveBtn,
                    { backgroundColor: colors.primary, opacity: submittingComment || !commentText.trim() ? 0.6 : 1 },
                  ]}
                >
                  <Text style={styles.editSaveText}>Send</Text>
                </Pressable>
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 10 },
  headerBlock: { gap: 10 },
  heroCard: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroTextWrap: { flex: 1, minWidth: 0, gap: 2 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { fontSize: 20, fontWeight: '900' },
  rankChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  rankChipText: { color: '#f59e0b', fontSize: 12, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingVertical: 10,
    alignItems: 'center',
    gap: 3,
  },
  metricVal: { fontSize: 17, fontWeight: '900' },
  metricLbl: { fontSize: 10, fontWeight: '700' },
  composerWrap: {
    borderWidth: 1,
    borderRadius: 14,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  composerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  composerInput: { flex: 1, fontSize: 14, height: 38 },
  eventModeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  eventModeChipText: { color: '#10b981', fontSize: 11, fontWeight: '700' },
  eventFieldsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  eventFieldPill: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  eventFieldInput: { flex: 1, fontSize: 12, padding: 0 },
  eventBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
    borderWidth: 1,
  },
  eventBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 9,
  },
  dateTile: {
    width: 42,
    height: 44,
    borderRadius: 9,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
  },
  dateTileMonth: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 6,
  },
  dateTileDay: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 26,
  },
  eventMetaLine: { fontSize: 12 },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginTop: 2 },
  postCard: {
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 13,
    gap: 8,
  },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  postAvatar: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  postAvatarText: { color: '#3b82f6', fontSize: 14, fontWeight: '800' },
  postAuthor: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  menuBtn: { padding: 4, borderRadius: 8 },
  postContent: { fontSize: 14, lineHeight: 20 },
  postMedia: { width: '100%', height: 210, borderRadius: 12 },
  postActions: { flexDirection: 'row', alignItems: 'center', paddingTop: 2 },
  likeBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 },
  likeText: { fontSize: 13, fontWeight: '700' },
  guestPostCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    borderCurve: 'continuous',
    padding: 12,
  },
  guestPostText: { flex: 1, fontSize: 13, fontWeight: '600' },
  guestSignInBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    borderCurve: 'continuous',
  },
  guestSignInText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  menuSheet: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    paddingTop: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  menuItemText: { fontSize: 15, fontWeight: '600' },
  menuCancelBtn: {
    borderTopWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  menuCancelText: { fontSize: 14, fontWeight: '700' },
  editModalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  editModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  editModalTitle: { fontSize: 16, fontWeight: '800' },
  editInput: {
    minHeight: 96,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  editModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  editCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  editCancelText: { fontSize: 13, fontWeight: '700' },
  editSaveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    minWidth: 72,
    alignItems: 'center',
  },
  editSaveText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
});

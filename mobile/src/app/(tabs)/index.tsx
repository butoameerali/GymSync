import { Href, useRouter } from 'expo-router';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Dumbbell,
  Film,
  Flag,
  Flame,
  MapPin,
  Pencil,
  RotateCcw,
  Scale,
  Send,
  Share2,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CommentsSheet } from '../../components/social/CommentsSheet';
import { PostCard, PostItem } from '../../components/social/PostCard';
import { AppButton, FilterChip, FormField, ModalSheet } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { API_ORIGIN, apiDelete, apiGet, apiPost, apiPut } from '../../services/api';
import { asArray, isVideoUrl, stripEventTrigger } from '../../utils/format';
import { isAdminRole } from '../../utils/roles';

interface UserSummary {
  points?: number;
  streak?: number;
  workoutCount?: number;
}

interface RankSummary {
  rank?: number;
  league?: string;
}

type FeedFilter = 'all' | 'events' | 'videos';

const REPORT_REASONS = [
  'Inappropriate Content',
  'Spam or Scam',
  'Harassment or Bullying',
  'Misinformation',
];

export default function HomeTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { userName, role, isGuest } = useAuth();

  const [stats, setStats] = useState<UserSummary>({ points: 0, streak: 0, workoutCount: 0 });
  const [rankInfo, setRankInfo] = useState<RankSummary | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Composer
  const [newPost, setNewPost] = useState('');
  const [isEventMode, setIsEventMode] = useState(false);
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [posting, setPosting] = useState(false);

  // Modals
  const [commentPost, setCommentPost] = useState<PostItem | null>(null);
  const [menuPost, setMenuPost] = useState<PostItem | null>(null);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [editText, setEditText] = useState('');
  const [editEventStart, setEditEventStart] = useState('');
  const [editEventEnd, setEditEventEnd] = useState('');
  const [editEventLocation, setEditEventLocation] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [reportPost, setReportPost] = useState<PostItem | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportExplanation, setReportExplanation] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const isAdmin = isAdminRole(role);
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
        apiGet<PostItem[] | { posts?: PostItem[] }>('/posts')
          .then((res) => setPosts(asArray<PostItem>(res, 'posts')))
          .catch(() => {}),
      ];
      if (!isGuest && userName && userName !== 'Guest User') {
        tasks.push(
          apiGet<UserSummary>(`/users/${encodeURIComponent(userName)}`)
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
          apiGet<{ currentUserRank?: RankSummary }>(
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

  const filteredPosts = useMemo(() => {
    if (feedFilter === 'events') {
      return posts.filter(
        (p) => p.postType === 'event' || /(^|\s)@event\b/i.test(p.content || '')
      );
    }
    if (feedFilter === 'videos') {
      return posts.filter(
        (p) => p.mediaUrl && (p.mediaType === 'video' || isVideoUrl(p.mediaUrl))
      );
    }
    return posts;
  }, [feedFilter, posts]);

  const handlePostTextChange = (val: string) => {
    if (/(^|\s)@event(?:\s|$)/i.test(val)) {
      const cleaned = val.replace(/(^|\s)@event\b\s*/gi, '$1').replace(/^\s+/, '');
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

    const tags = Array.from(
      new Set((cleaned.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.slice(1)))
    );

    setPosting(true);
    try {
      const payload: Record<string, unknown> = {
        content: cleaned,
        authorName: userName,
        postType: isEvent ? 'event' : 'announcement',
        tags,
      };
      if (isEvent) {
        if (eventStart.trim()) payload.eventStart = eventStart.trim();
        if (eventEnd.trim()) payload.eventEnd = eventEnd.trim();
        if (eventLocation.trim()) payload.eventLocation = eventLocation.trim();
      }
      const created = await apiPost<PostItem>('/posts', payload);
      if (created?._id) {
        setPosts((prev) => [created, ...prev]);
        setNewPost('');
        setIsEventMode(false);
        setEventStart('');
        setEventEnd('');
        setEventLocation('');
      }
    } catch (err) {
      Alert.alert('Post Failed', err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = useCallback(
    async (postId: string) => {
      if (isGuest) {
        Alert.alert('Sign In Required', 'Sign in to like posts.');
        return;
      }
      // Optimistic toggle
      setPosts((prev) =>
        prev.map((p) => {
          if ((p._id || p.id) !== postId) return p;
          const likes = Array.isArray(p.likes) ? p.likes : [];
          const has = likes.some((l) => l.toLowerCase() === userName.toLowerCase());
          return {
            ...p,
            likes: has
              ? likes.filter((l) => l.toLowerCase() !== userName.toLowerCase())
              : [...likes, userName],
          };
        })
      );
      try {
        const updated = await apiPut<PostItem>(`/posts/${postId}/like`, {});
        if (updated?._id) {
          setPosts((prev) => prev.map((p) => ((p._id || p.id) === postId ? updated : p)));
        }
      } catch {
        loadHomeData();
      }
    },
    [isGuest, loadHomeData, userName]
  );

  const handleSharePost = async (post: PostItem) => {
    setMenuPost(null);
    const postId = post._id || post.id || '';
    const postUrl = `${API_ORIGIN}/post/${postId}`;
    const snippet = stripEventTrigger(post.content || 'Check out this post on GymSync!').slice(0, 140);
    try {
      await Share.share({
        title: `${post.authorName} on GymSync`,
        message: `${snippet}\n\n${postUrl}`,
        url: postUrl,
      });
    } catch {
      // cancelled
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
      const updated = await apiPut<PostItem>(`/posts/${postId}`, { eventStatus: nextStatus });
      setPosts((prev) =>
        prev.map((p) =>
          (p._id || p.id) === postId ? { ...p, ...(updated || {}), eventStatus: nextStatus } : p
        )
      );
    } catch (err) {
      Alert.alert('Update Failed', err instanceof Error ? err.message : 'Unable to update status');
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
      const updated = await apiPut<PostItem>(`/posts/${postId}`, payload);
      setPosts((prev) =>
        prev.map((p) =>
          (p._id || p.id) === postId ? { ...p, ...(updated || {}), ...payload } : p
        )
      );
      setEditingPost(null);
    } catch (err) {
      Alert.alert('Update Failed', err instanceof Error ? err.message : 'Unable to save changes');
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
            await apiDelete(`/posts/${postId}`);
            setPosts((prev) => prev.filter((p) => (p._id || p.id) !== postId));
          } catch (err) {
            Alert.alert('Delete Failed', err instanceof Error ? err.message : 'Unable to delete');
          }
        },
      },
    ]);
  };

  const handleSubmitReport = async () => {
    if (!reportPost || isGuest) return;
    const postId = reportPost._id || reportPost.id || '';
    setSubmittingReport(true);
    try {
      await apiPost(`/posts/${postId}/report`, {
        reason: reportReason,
        explanation: reportExplanation.trim(),
      });
      setReportPost(null);
      setReportExplanation('');
      Alert.alert('Report Submitted', 'Thank you. Our moderation team will review this post.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not submit report');
    } finally {
      setSubmittingReport(false);
    }
  };

  const quickShortcuts = [
    { label: 'Reels', href: '/reels', color: '#ec4899', icon: Film },
    { label: 'Events', href: '/events', color: '#10b981', icon: Calendar },
    { label: 'AI Coach', href: '/ai-coach', color: '#8b5cf6', icon: Sparkles },
    { label: 'Weight Loss', href: '/weight-loss', color: '#10b981', icon: Scale },
    { label: 'Gyms', href: '/gyms', color: '#0ea5e9', icon: MapPin },
    { label: 'Store', href: '/store', color: '#3b82f6', icon: ShoppingBag },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredPosts}
        keyExtractor={(item, idx) => item._id || item.id || `post-${idx}`}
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
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.eyebrow, { color: colors.primary }]}>WELCOME BACK</Text>
                  <Text style={[styles.heroTitle, { color: colors.text }]} numberOfLines={1}>
                    {userName}
                  </Text>
                </View>
                {rankInfo?.rank ? (
                  <Pressable
                    onPress={() => router.push('/rankings' as Href)}
                    style={[styles.rankChip, { backgroundColor: colors.warningSoft }]}
                  >
                    <Crown size={14} color={colors.warning} />
                    <Text style={[styles.rankChipText, { color: colors.warning }]}>
                      #{rankInfo.rank} &bull; {rankInfo.league}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.metricsRow}>
                <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                  <Flame size={15} color="#f97316" />
                  <Text style={[styles.metricVal, { color: colors.text }]}>{stats.streak ?? 0}</Text>
                  <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>STREAK</Text>
                </View>
                <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                  <Dumbbell size={15} color={colors.primary} />
                  <Text style={[styles.metricVal, { color: colors.text }]}>
                    {stats.workoutCount ?? 0}
                  </Text>
                  <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>WORKOUTS</Text>
                </View>
                <View style={[styles.metricBox, { backgroundColor: colors.inputBg }]}>
                  <Trophy size={15} color={colors.success} />
                  <Text style={[styles.metricVal, { color: colors.text }]}>{stats.points ?? 0}</Text>
                  <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>XP</Text>
                </View>
              </View>
            </View>

            {/* Quick Navigation Strip matching Web Sidebar */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shortcutRow}>
              {quickShortcuts.map((s) => {
                const Icon = s.icon;
                return (
                  <Pressable
                    key={s.label}
                    onPress={() => router.push(s.href as Href)}
                    style={[
                      styles.shortcutPill,
                      { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    ]}
                  >
                    <View style={[styles.shortcutIcon, { backgroundColor: `${s.color}20` }]}>
                      <Icon size={14} color={s.color} />
                    </View>
                    <Text style={[styles.shortcutLabel, { color: colors.text }]}>{s.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Quick Post Composer */}
            {!isGuest ? (
              <View
                style={[
                  styles.composerWrap,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                <View style={styles.composerRow}>
                  <TextInput
                    value={newPost}
                    onChangeText={handlePostTextChange}
                    placeholder={isEventMode ? 'Describe your event...' : 'Share progress or type @event...'}
                    placeholderTextColor={colors.textMuted}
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
                      style={[styles.eventChip, { backgroundColor: colors.successSoft }]}
                    >
                      <Calendar size={12} color={colors.success} />
                      <X size={12} color={colors.success} />
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => setIsEventMode(true)}
                      hitSlop={6}
                      style={[styles.eventToggleBtn, { backgroundColor: colors.cardLight }]}
                    >
                      <Calendar size={15} color={colors.success} />
                    </Pressable>
                  )}
                  <Pressable
                    onPress={handleCreatePost}
                    disabled={posting || (!newPost.trim() && !(isEventMode && eventLocation.trim()))}
                    style={[styles.sendBtn, { backgroundColor: colors.primary }]}
                  >
                    {posting ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Send size={15} color="#ffffff" />
                    )}
                  </Pressable>
                </View>

                {isEventMode ? (
                  <View style={styles.eventFields}>
                    <View style={[styles.eventInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                      <Calendar size={12} color={colors.success} />
                      <TextInput
                        value={eventStart}
                        onChangeText={setEventStart}
                        placeholder="Start (YYYY-MM-DD HH:MM)"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.eventInput, { color: colors.text }]}
                      />
                    </View>
                    <View style={[styles.eventInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                      <Clock size={12} color={colors.success} />
                      <TextInput
                        value={eventEnd}
                        onChangeText={setEventEnd}
                        placeholder="End (YYYY-MM-DD HH:MM)"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.eventInput, { color: colors.text }]}
                      />
                    </View>
                    <View style={[styles.eventInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border, width: '100%' }]}>
                      <MapPin size={12} color={colors.success} />
                      <TextInput
                        value={eventLocation}
                        onChangeText={setEventLocation}
                        placeholder="Location (Park, Gym, or Online)"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.eventInput, { color: colors.text }]}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ) : (
              <View
                style={[
                  styles.guestCard,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                <Text style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}>
                  Sign in to share posts, join events, and like updates.
                </Text>
                <AppButton label="Sign In" size="sm" onPress={() => router.push('/(auth)/login' as Href)} />
              </View>
            )}

            {/* Feed Filter Chips */}
            <View style={styles.filterRow}>
              <FilterChip label="All Feed" active={feedFilter === 'all'} onPress={() => setFeedFilter('all')} />
              <FilterChip label="Events" active={feedFilter === 'events'} onPress={() => setFeedFilter('events')} />
              <FilterChip label="Videos" active={feedFilter === 'videos'} onPress={() => setFeedFilter('videos')} />
            </View>

            {loading ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 10 }} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <PostCard
            item={item}
            currentUserName={userName}
            onLike={handleLike}
            onOpenComments={setCommentPost}
            onOpenMenu={setMenuPost}
            onShare={handleSharePost}
          />
        )}
        ListEmptyComponent={
          loading ? undefined : (
            <Text style={{ color: colors.textSecondary, textAlign: 'center', padding: 28, fontSize: 13 }}>
              No posts in this view yet.
            </Text>
          )
        }
      />

      {/* Post Actions Menu */}
      <Modal visible={Boolean(menuPost)} transparent animationType="fade" onRequestClose={() => setMenuPost(null)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setMenuPost(null)}>
          <Pressable
            style={[styles.menuSheet, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Pressable onPress={() => menuPost && handleSharePost(menuPost)} style={styles.menuItem}>
              <Share2 size={18} color={colors.primary} />
              <Text style={[styles.menuItemText, { color: colors.text }]}>Share Post</Text>
            </Pressable>

            {canModifyPost(menuPost) ? (
              <>
                <Pressable onPress={() => menuPost && handleStartEdit(menuPost)} style={styles.menuItem}>
                  <Pencil size={18} color={colors.secondary} />
                  <Text style={[styles.menuItemText, { color: colors.text }]}>
                    {menuPost?.postType === 'event' ? 'Edit Event' : 'Edit Post'}
                  </Text>
                </Pressable>
                {menuPost?.postType === 'event' ? (
                  <Pressable onPress={() => menuPost && handleToggleEventEnded(menuPost)} style={styles.menuItem}>
                    {menuPost.eventStatus === 'ended' ? (
                      <RotateCcw size={18} color={colors.success} />
                    ) : (
                      <CheckCircle2 size={18} color={colors.warning} />
                    )}
                    <Text
                      style={[
                        styles.menuItemText,
                        { color: menuPost.eventStatus === 'ended' ? colors.success : colors.warning },
                      ]}
                    >
                      {menuPost.eventStatus === 'ended' ? 'Reopen Event' : 'Mark Event Ended'}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => menuPost && handleDeletePost(menuPost)} style={styles.menuItem}>
                  <Trash2 size={18} color={colors.danger} />
                  <Text style={[styles.menuItemText, { color: colors.danger }]}>Delete Post</Text>
                </Pressable>
              </>
            ) : !isGuest ? (
              <Pressable
                onPress={() => {
                  const p = menuPost;
                  setMenuPost(null);
                  setReportPost(p);
                }}
                style={styles.menuItem}
              >
                <Flag size={18} color={colors.warning} />
                <Text style={[styles.menuItemText, { color: colors.warning }]}>Report Post</Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edit Post Modal */}
      <ModalSheet
        visible={Boolean(editingPost)}
        title={editingPost?.postType === 'event' ? 'Edit Event' : 'Edit Post'}
        onClose={() => !savingEdit && setEditingPost(null)}
        footer={
          <AppButton label="Save Changes" onPress={handleSaveEdit} loading={savingEdit} />
        }
      >
        <FormField
          label="Content"
          inputProps={{
            value: editText,
            onChangeText: setEditText,
            multiline: true,
            placeholder: 'Update your post...',
          }}
        />
        {editingPost?.postType === 'event' ? (
          <>
            <FormField
              label="Event Start"
              inputProps={{ value: editEventStart, onChangeText: setEditEventStart, placeholder: 'YYYY-MM-DD HH:MM' }}
            />
            <FormField
              label="Event End"
              inputProps={{ value: editEventEnd, onChangeText: setEditEventEnd, placeholder: 'YYYY-MM-DD HH:MM' }}
            />
            <FormField
              label="Location"
              inputProps={{ value: editEventLocation, onChangeText: setEditEventLocation, placeholder: 'Venue or Online' }}
            />
          </>
        ) : null}
      </ModalSheet>

      {/* Report Post Modal */}
      <ModalSheet
        visible={Boolean(reportPost)}
        title="Report Post"
        onClose={() => setReportPost(null)}
        footer={
          <AppButton label="Submit Report" variant="danger" onPress={handleSubmitReport} loading={submittingReport} />
        }
      >
        <Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>Select reason</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {REPORT_REASONS.map((r) => (
            <FilterChip key={r} label={r} active={reportReason === r} onPress={() => setReportReason(r)} />
          ))}
        </View>
        <FormField
          label="Additional details (optional)"
          inputProps={{
            value: reportExplanation,
            onChangeText: setReportExplanation,
            multiline: true,
            placeholder: 'Explain why this post violates guidelines...',
          }}
        />
      </ModalSheet>

      {/* Comments & Nested Replies Sheet */}
      <CommentsSheet
        post={commentPost}
        currentUserName={userName}
        currentRole={role}
        isGuest={isGuest}
        onClose={() => setCommentPost(null)}
        onPostUpdated={(updated) => {
          setCommentPost(updated);
          setPosts((prev) =>
            prev.map((p) => ((p._id || p.id) === (updated._id || updated.id) ? updated : p))
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 12 },
  headerBlock: { gap: 11, marginBottom: 2 },
  heroCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 },
  heroTitle: { fontSize: 20, fontWeight: '900' },
  rankChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  rankChipText: { fontSize: 11.5, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: { flex: 1, borderRadius: 12, paddingVertical: 9, alignItems: 'center', gap: 2 },
  metricVal: { fontSize: 16, fontWeight: '900' },
  metricLbl: { fontSize: 9.5, fontWeight: '700', letterSpacing: 0.5 },
  shortcutRow: { gap: 8, paddingVertical: 2 },
  shortcutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  shortcutIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  shortcutLabel: { fontSize: 12.5, fontWeight: '700' },
  composerWrap: { borderRadius: 16, borderWidth: 1, padding: 10, gap: 8 },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  composerInput: { flex: 1, fontSize: 14, paddingHorizontal: 6, height: 40 },
  eventChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 34, borderRadius: 9 },
  eventToggleBtn: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sendBtn: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  eventFields: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  eventInputBox: {
    flex: 1,
    minWidth: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 9,
    height: 36,
  },
  eventInput: { flex: 1, fontSize: 12 },
  guestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  filterRow: { flexDirection: 'row', gap: 8 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  menuSheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 14 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  menuItemText: { fontSize: 15, fontWeight: '700' },
});

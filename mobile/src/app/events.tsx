import { Calendar, Plus } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { CommentsSheet } from '../components/social/CommentsSheet';
import { PostCard, PostItem } from '../components/social/PostCard';
import {
  AppButton,
  EmptyState,
  FormField,
  LoadingView,
  ModalSheet,
  SegmentedTabs,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/use-theme';
import { API_ORIGIN, apiGet, apiPost, apiPut } from '../services/api';
import { asArray, stripEventTrigger } from '../utils/format';

export default function EventsScreen() {
  const colors = useTheme();
  const { userName, role, isGuest } = useAuth();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [filter, setFilter] = useState<'upcoming' | 'ended' | 'all'>('upcoming');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [commentPost, setCommentPost] = useState<PostItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [desc, setDesc] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [location, setLocation] = useState('');
  const [creating, setCreating] = useState(false);

  const loadEvents = useCallback(async () => {
    try {
      const data = await apiGet<PostItem[] | { posts?: PostItem[] }>('/posts');
      const list = asArray<PostItem>(data, 'posts').filter(
        (p) => p.postType === 'event' || /(^|\s)@event\b/i.test(p.content || '')
      );
      setPosts(list);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const filtered = useMemo(() => {
    const now = new Date();
    return posts.filter((p) => {
      const ended = p.eventStatus === 'ended' || (p.eventEnd ? new Date(p.eventEnd) < now : false);
      if (filter === 'upcoming') return !ended;
      if (filter === 'ended') return ended;
      return true;
    });
  }, [filter, posts]);

  const handleCreateEvent = async () => {
    if (!desc.trim() && !location.trim()) return;
    setCreating(true);
    try {
      const created = await apiPost<PostItem>('/posts', {
        content: desc.trim(),
        authorName: userName,
        postType: 'event',
        eventStart: start.trim() || undefined,
        eventEnd: end.trim() || undefined,
        eventLocation: location.trim() || undefined,
      });
      if (created?._id) {
        setPosts((prev) => [created, ...prev]);
        setCreateOpen(false);
        setDesc('');
        setStart('');
        setEnd('');
        setLocation('');
      }
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to create event');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <LoadingView message="Loading community events..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topControls}>
        <SegmentedTabs
          tabs={[
            { key: 'upcoming', label: 'Upcoming' },
            { key: 'ended', label: 'Ended' },
            { key: 'all', label: 'All' },
          ]}
          value={filter}
          onChange={setFilter}
        />
        {!isGuest ? (
          <AppButton
            label="Host Event"
            icon={<Plus size={16} color="#ffffff" />}
            onPress={() => setCreateOpen(true)}
            size="sm"
          />
        ) : null}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item, idx) => item._id || item.id || `ev-${idx}`}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadEvents();
            }}
          />
        }
        renderItem={({ item }) => (
          <PostCard
            item={item}
            currentUserName={userName}
            onLike={async (postId) => {
              if (isGuest) return;
              const updated = await apiPut<PostItem>(`/posts/${postId}/like`, {}).catch(() => null);
              if (updated?._id) {
                setPosts((prev) => prev.map((p) => (p._id === postId ? updated : p)));
              }
            }}
            onOpenComments={setCommentPost}
            onOpenMenu={(post) => {
              const url = `${API_ORIGIN}/post/${post._id}`;
              Share.share({
                message: `${stripEventTrigger(post.content || 'GymSync Event')}\n${url}`,
                url,
              }).catch(() => {});
            }}
            onShare={(post) => {
              const url = `${API_ORIGIN}/post/${post._id}`;
              Share.share({
                message: `${stripEventTrigger(post.content || 'GymSync Event')}\n${url}`,
                url,
              }).catch(() => {});
            }}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<Calendar size={24} color={colors.success} />}
            title="No Events Found"
            message="Create a group workout, park run, or fitness challenge for the community."
            actionLabel={isGuest ? undefined : 'Host Event'}
            onAction={isGuest ? undefined : () => setCreateOpen(true)}
          />
        }
      />

      <ModalSheet
        visible={createOpen}
        title="Host a Community Event"
        onClose={() => setCreateOpen(false)}
        footer={<AppButton label="Publish Event" onPress={handleCreateEvent} loading={creating} />}
      >
        <FormField
          label="Description"
          inputProps={{ value: desc, onChangeText: setDesc, multiline: true, placeholder: 'Morning 5K run, group HIIT...' }}
        />
        <FormField
          label="Start Date & Time"
          inputProps={{ value: start, onChangeText: setStart, placeholder: 'YYYY-MM-DD HH:MM' }}
        />
        <FormField
          label="End Date & Time"
          inputProps={{ value: end, onChangeText: setEnd, placeholder: 'YYYY-MM-DD HH:MM' }}
        />
        <FormField
          label="Location"
          inputProps={{ value: location, onChangeText: setLocation, placeholder: 'Park, Gym branch, or Online link' }}
        />
      </ModalSheet>

      <CommentsSheet
        post={commentPost}
        currentUserName={userName}
        currentRole={role}
        isGuest={isGuest}
        onClose={() => setCommentPost(null)}
        onPostUpdated={(u) => {
          setCommentPost(u);
          setPosts((prev) => prev.map((p) => (p._id === u._id ? u : p)));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topControls: { padding: 14, paddingBottom: 6, gap: 10 },
  list: { padding: 14, gap: 12 },
});

import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import {
  Calendar,
  Film,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Share2,
} from 'lucide-react-native';
import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../hooks/use-theme';
import { resolveMediaUrl } from '../../services/api';
import { formatFullDateTime, formatRelativeTime, isVideoUrl, stripEventTrigger } from '../../utils/format';
import { StatusBadge, UserAvatar } from '../ui/Primitives';

export interface PostReply {
  _id?: string;
  author?: string;
  authorName?: string;
  text?: string;
  createdAt?: string;
}

export interface PostComment {
  _id?: string;
  author?: string;
  authorName?: string;
  text?: string;
  createdAt?: string;
  replies?: PostReply[];
}

export interface PostItem {
  _id: string;
  id?: string;
  authorName: string;
  authorPic?: string;
  author?: { name?: string; role?: string; profilePic?: string };
  postType?: string;
  content?: string;
  mediaUrl?: string;
  mediaType?: string;
  tags?: string[];
  eventStart?: string | null;
  eventEnd?: string | null;
  eventLocation?: string;
  eventStatus?: 'active' | 'ended';
  likes?: string[];
  comments?: PostComment[];
  createdAt?: string;
}

export const PostCard = memo(function PostCard({
  item,
  currentUserName,
  onLike,
  onOpenComments,
  onOpenMenu,
  onShare,
  hideOpenDetail = false,
}: {
  item: PostItem;
  currentUserName: string;
  onLike: (id: string) => void;
  onOpenComments: (post: PostItem) => void;
  onOpenMenu: (post: PostItem) => void;
  onShare?: (post: PostItem) => void;
  hideOpenDetail?: boolean;
}) {
  const colors = useTheme();
  const router = useRouter();
  const postId = item._id || item.id || '';
  const authorName = item.authorName || item.author?.name || 'GymSync Member';
  const authorPic = item.authorPic || item.author?.profilePic;
  const likesCount = Array.isArray(item.likes) ? item.likes.length : 0;
  const isLiked = Boolean(
    currentUserName &&
      (item.likes || []).some((l) => String(l).toLowerCase() === currentUserName.toLowerCase())
  );

  const isEvent = item.postType === 'event' || /(^|\s)@event\b/i.test(item.content || '');
  const isEventEnded =
    isEvent &&
    (item.eventStatus === 'ended' || (item.eventEnd ? new Date(item.eventEnd) < new Date() : false));
  const displayContent = isEvent ? stripEventTrigger(item.content || '') : String(item.content || '');

  const mediaUrl = resolveMediaUrl(item.mediaUrl);
  const isVideo = Boolean(
    mediaUrl && (item.mediaType === 'video' || isVideoUrl(mediaUrl))
  );

  const startDateObj = item.eventStart ? new Date(item.eventStart) : null;
  const hasValidStart = Boolean(startDateObj && !Number.isNaN(startDateObj.getTime()));
  const startMonth = hasValidStart
    ? startDateObj!.toLocaleString([], { month: 'short' }).toUpperCase()
    : '';
  const startDay = hasValidStart ? startDateObj!.getDate() : '';

  const openProfile = () => {
    if (authorName) {
      router.push(`/profile/${encodeURIComponent(authorName)}` as Href);
    }
  };

  const openDetail = () => {
    if (!hideOpenDetail && postId) {
      router.push(`/post/${postId}` as Href);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.backgroundElement, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <Pressable onPress={openProfile} style={styles.authorBtn}>
          <UserAvatar name={authorName} uri={authorPic} size={38} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={[styles.authorName, { color: colors.text }]} numberOfLines={1}>
                {authorName}
              </Text>
              {isEvent ? (
                <StatusBadge
                  label={isEventEnded ? 'Event Ended' : 'Event'}
                  tone={isEventEnded ? 'danger' : 'success'}
                  icon={<Calendar size={10} color={isEventEnded ? colors.danger : colors.success} />}
                />
              ) : null}
            </View>
            {item.createdAt ? (
              <Text style={[styles.timestamp, { color: colors.textMuted }]}>
                {formatRelativeTime(item.createdAt)}
              </Text>
            ) : null}
          </View>
        </Pressable>

        <Pressable onPress={() => onOpenMenu(item)} hitSlop={10} style={styles.menuBtn}>
          <MoreHorizontal size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      {isEvent && (item.eventStart || item.eventEnd || item.eventLocation || isEventEnded) ? (
        <View
          style={[
            styles.eventBanner,
            {
              backgroundColor: isEventEnded ? colors.dangerSoft : colors.successSoft,
              borderColor: isEventEnded ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)',
            },
          ]}
        >
          {hasValidStart ? (
            <View
              style={[
                styles.dateTile,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: isEventEnded ? 'rgba(239,68,68,0.35)' : 'rgba(16,185,129,0.35)',
                },
              ]}
            >
              <View style={{ backgroundColor: isEventEnded ? colors.danger : colors.success, paddingVertical: 2 }}>
                <Text style={styles.dateMonth}>{startMonth}</Text>
              </View>
              <Text style={[styles.dateDay, { color: colors.text }]}>{startDay}</Text>
            </View>
          ) : null}
          <View style={{ flex: 1, gap: 3 }}>
            {item.eventStart ? (
              <Text style={[styles.eventLine, { color: colors.text }]}>
                <Text style={{ fontWeight: '800' }}>Starts: </Text>
                {formatFullDateTime(item.eventStart)}
              </Text>
            ) : null}
            {item.eventEnd ? (
              <Text style={[styles.eventLine, { color: colors.text }]}>
                <Text style={{ fontWeight: '800' }}>Ends: </Text>
                {formatFullDateTime(item.eventEnd)}
              </Text>
            ) : null}
            {item.eventLocation ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <MapPin size={12} color={isEventEnded ? colors.danger : colors.success} />
                <Text style={[styles.eventLine, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                  {item.eventLocation}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      <Pressable onPress={openDetail} disabled={hideOpenDetail}>
        {displayContent ? (
          <Text style={[styles.content, { color: colors.text }]}>{displayContent}</Text>
        ) : null}
      </Pressable>

      {Array.isArray(item.tags) && item.tags.length > 0 ? (
        <View style={styles.tagsRow}>
          {item.tags.slice(0, 5).map((tag) => (
            <Pressable
              key={tag}
              onPress={() => router.push(`/(tabs)/search` as Href)}
              style={[styles.tagPill, { backgroundColor: colors.primarySoft }]}
            >
              <Text style={[styles.tagText, { color: colors.primary }]}>#{tag}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {mediaUrl ? (
        isVideo ? (
          <Pressable
            onPress={() => router.push(`/reels?postId=${encodeURIComponent(postId)}` as Href)}
            style={[styles.videoPreview, { backgroundColor: '#020617', borderColor: colors.border }]}
          >
            <View style={[styles.playCircle, { backgroundColor: 'rgba(37,99,235,0.9)' }]}>
              <Film size={22} color="#ffffff" />
            </View>
            <Text style={styles.videoLabel}>Watch Reel Video</Text>
          </Pressable>
        ) : (
          <Pressable onPress={openDetail} disabled={hideOpenDetail}>
            <Image
              source={{ uri: mediaUrl }}
              style={[styles.media, { backgroundColor: colors.inputBg }]}
              contentFit="cover"
            />
          </Pressable>
        )
      ) : null}

      <View style={[styles.actions, { borderTopColor: colors.border }]}>
        <Pressable onPress={() => onLike(postId)} style={styles.actionBtn}>
          <Heart
            size={17}
            color={isLiked ? colors.danger : colors.textSecondary}
            fill={isLiked ? colors.danger : 'transparent'}
          />
          <Text style={[styles.actionText, { color: isLiked ? colors.danger : colors.textSecondary }]}>
            {likesCount}
          </Text>
        </Pressable>

        <Pressable onPress={() => onOpenComments(item)} style={styles.actionBtn}>
          <MessageCircle size={17} color={colors.textSecondary} />
          <Text style={[styles.actionText, { color: colors.textSecondary }]}>
            {Array.isArray(item.comments) ? item.comments.length : 0}
          </Text>
        </Pressable>

        {onShare ? (
          <Pressable onPress={() => onShare(item)} style={styles.actionBtn}>
            <Share2 size={16} color={colors.textSecondary} />
            <Text style={[styles.actionText, { color: colors.textSecondary }]}>Share</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  authorBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  authorName: { fontSize: 14.5, fontWeight: '800' },
  timestamp: { fontSize: 11.5 },
  menuBtn: { padding: 4 },
  eventBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  dateTile: {
    width: 46,
    borderRadius: 9,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'stretch',
  },
  dateMonth: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  dateDay: {
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
    paddingVertical: 4,
  },
  eventLine: { fontSize: 12 },
  content: { fontSize: 14.5, lineHeight: 21 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tagPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  tagText: { fontSize: 11.5, fontWeight: '700' },
  media: {
    width: '100%',
    height: 240,
    borderRadius: 12,
  },
  videoPreview: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  playCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoLabel: { color: '#f8fafc', fontSize: 13.5, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  actionText: { fontSize: 13, fontWeight: '700' },
});

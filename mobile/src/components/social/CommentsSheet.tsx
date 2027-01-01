import { CornerDownRight, Send, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '../../hooks/use-theme';
import { apiDelete, apiPost } from '../../services/api';
import { formatRelativeTime } from '../../utils/format';
import { isAdminRole } from '../../utils/roles';
import { ModalSheet, UserAvatar } from '../ui/Primitives';
import { PostComment, PostItem } from './PostCard';

export function CommentsSheet({
  post,
  currentUserName,
  currentRole,
  isGuest,
  onClose,
  onPostUpdated,
}: {
  post: PostItem | null;
  currentUserName: string;
  currentRole: string;
  isGuest: boolean;
  onClose: () => void;
  onPostUpdated: (updated: PostItem) => void;
}) {
  const colors = useTheme();
  const [commentText, setCommentText] = useState('');
  const [replyTarget, setReplyTarget] = useState<{ commentId: string; author: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const postId = post?._id || post?.id || '';
  const comments = Array.isArray(post?.comments) ? post!.comments! : [];
  const isAdmin = isAdminRole(currentRole);

  const handleSubmit = async () => {
    if (!post || !commentText.trim() || isGuest) return;
    setSubmitting(true);
    try {
      let updated: PostItem;
      if (replyTarget) {
        updated = await apiPost<PostItem>(
          `/posts/${postId}/comment/${replyTarget.commentId}/reply`,
          { text: commentText.trim() }
        );
      } else {
        updated = await apiPost<PostItem>(`/posts/${postId}/comment`, {
          text: commentText.trim(),
        });
      }
      if (updated && (updated._id || updated.comments)) {
        onPostUpdated({ ...post, ...updated });
      }
      setCommentText('');
      setReplyTarget(null);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not post comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReply = async (commentId: string, replyId: string) => {
    if (!post) return;
    try {
      const updated = await apiDelete<PostItem>(
        `/posts/${postId}/comment/${commentId}/reply/${replyId}`
      );
      if (updated) onPostUpdated({ ...post, ...updated });
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to delete reply');
    }
  };

  const canDelete = (author?: string) =>
    isAdmin ||
    Boolean(author && currentUserName && author.toLowerCase() === currentUserName.toLowerCase());

  return (
    <ModalSheet
      visible={Boolean(post)}
      title={`Comments (${comments.length})`}
      subtitle={post?.authorName ? `Post by ${post.authorName}` : undefined}
      onClose={() => {
        setReplyTarget(null);
        setCommentText('');
        onClose();
      }}
      footer={
        isGuest ? (
          <Text style={{ color: colors.textSecondary, textAlign: 'center', fontSize: 13 }}>
            Sign in to leave comments and replies.
          </Text>
        ) : (
          <View style={{ gap: 6 }}>
            {replyTarget ? (
              <View style={styles.replyingBar}>
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
                  Replying to {replyTarget.author}
                </Text>
                <Pressable onPress={() => setReplyTarget(null)}>
                  <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700' }}>Cancel</Text>
                </Pressable>
              </View>
            ) : null}
            <View style={styles.inputRow}>
              <TextInput
                value={commentText}
                onChangeText={setCommentText}
                placeholder={replyTarget ? 'Write a reply...' : 'Write a comment...'}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.inputBorder,
                    color: colors.text,
                  },
                ]}
              />
              <Pressable
                onPress={handleSubmit}
                disabled={submitting || !commentText.trim()}
                style={[styles.sendBtn, { backgroundColor: colors.primary }]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Send size={16} color="#ffffff" />
                )}
              </Pressable>
            </View>
          </View>
        )
      }
    >
      {comments.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textSecondary }]}>
          No comments yet. Start the conversation!
        </Text>
      ) : (
        comments.map((c: PostComment, idx) => {
          const cAuthor = c.author || c.authorName || 'Member';
          const cId = c._id || `c-${idx}`;
          const replies = Array.isArray(c.replies) ? c.replies : [];
          return (
            <View key={cId} style={[styles.commentBox, { borderBottomColor: colors.border }]}>
              <View style={styles.commentTop}>
                <UserAvatar name={cAuthor} size={30} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.commentMeta}>
                    <Text style={[styles.author, { color: colors.text }]}>{cAuthor}</Text>
                    {c.createdAt ? (
                      <Text style={[styles.time, { color: colors.textMuted }]}>
                        {formatRelativeTime(c.createdAt)}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.text, { color: colors.text }]}>{c.text}</Text>
                  {!isGuest && c._id ? (
                    <Pressable
                      onPress={() => setReplyTarget({ commentId: c._id!, author: cAuthor })}
                      style={styles.replyBtn}
                    >
                      <CornerDownRight size={12} color={colors.textSecondary} />
                      <Text style={[styles.replyBtnText, { color: colors.textSecondary }]}>Reply</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {replies.length > 0 ? (
                <View style={styles.repliesWrap}>
                  {replies.map((r, rIdx) => {
                    const rAuthor = r.author || r.authorName || 'Member';
                    return (
                      <View
                        key={r._id || `r-${rIdx}`}
                        style={[styles.replyItem, { backgroundColor: colors.inputBg }]}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <View style={styles.commentMeta}>
                            <Text style={[styles.author, { color: colors.text, fontSize: 12.5 }]}>
                              {rAuthor}
                            </Text>
                            {r.createdAt ? (
                              <Text style={[styles.time, { color: colors.textMuted }]}>
                                {formatRelativeTime(r.createdAt)}
                              </Text>
                            ) : null}
                          </View>
                          <Text style={[styles.text, { color: colors.text, fontSize: 13 }]}>
                            {r.text}
                          </Text>
                        </View>
                        {c._id && r._id && canDelete(rAuthor) ? (
                          <Pressable
                            onPress={() => handleDeleteReply(c._id!, r._id!)}
                            hitSlop={8}
                          >
                            <Trash2 size={13} color={colors.danger} />
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  empty: { textAlign: 'center', paddingVertical: 24, fontSize: 13 },
  commentBox: { paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  commentTop: { flexDirection: 'row', gap: 10 },
  commentMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  author: { fontSize: 13, fontWeight: '800' },
  time: { fontSize: 11 },
  text: { fontSize: 13.5, lineHeight: 19 },
  replyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  replyBtnText: { fontSize: 11.5, fontWeight: '700' },
  repliesWrap: { marginLeft: 38, gap: 6 },
  replyItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 9, borderRadius: 10 },
  replyingBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

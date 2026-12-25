import { useCallback } from 'react';
import { toast } from 'react-toastify';
import { postService } from '../../../services/postService';

const matchesPostId = (post, targetId) =>
  String(post?._id || post?.id) === String(targetId);

const extractComments = (res) => {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.comments)) return res.comments;
  return null;
};

/**
 * Shared optimistic handlers for post likes, comments, and replies.
 * Updates UI state immediately and reconciles or rolls back on API completion.
 */
export function useOptimisticPostActions({
  setPosts,
  userName,
  isGuest = false,
  onGuestLike,
}) {
  const handleLikePost = useCallback(async (postId) => {
    if (isGuest) {
      if (onGuestLike) onGuestLike();
      else toast.error('Guests cannot like posts.');
      return;
    }

    let previousLikes = null;
    setPosts((prev) =>
      prev.map((p) => {
        if (!matchesPostId(p, postId)) return p;
        const likes = Array.isArray(p.likes) ? p.likes : [];
        previousLikes = likes;
        const isLiked = likes.includes(userName);
        const nextLikes = isLiked
          ? likes.filter((n) => n !== userName)
          : [...likes, userName];
        return { ...p, likes: nextLikes };
      })
    );

    try {
      const res = await postService.likePost(postId);
      if (res && Array.isArray(res.likes)) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, likes: res.likes } : p))
        );
      }
    } catch (err) {
      if (previousLikes !== null) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, likes: previousLikes } : p))
        );
      }
      toast.error(err?.message || 'Failed to update like');
    }
  }, [setPosts, userName, isGuest, onGuestLike]);

  const handleAddComment = useCallback(async (postId, text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed) return;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticComment = {
      _id: tempId,
      author: userName || 'User',
      authorName: userName || 'User',
      text: trimmed,
      date: new Date().toISOString(),
      replies: [],
    };

    let previousComments = null;
    setPosts((prev) =>
      prev.map((p) => {
        if (!matchesPostId(p, postId)) return p;
        const comments = Array.isArray(p.comments) ? p.comments : [];
        previousComments = comments;
        return { ...p, comments: [...comments, optimisticComment] };
      })
    );

    try {
      const res = await postService.addComment(postId, trimmed);
      const serverComments = extractComments(res);
      if (serverComments) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, comments: serverComments } : p))
        );
      }
    } catch (err) {
      if (previousComments !== null) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, comments: previousComments } : p))
        );
      }
      toast.error(err?.message || 'Failed to add comment');
    }
  }, [setPosts, userName]);

  const handleDeleteComment = useCallback(async (postId, commentId) => {
    let previousComments = null;
    setPosts((prev) =>
      prev.map((p) => {
        if (!matchesPostId(p, postId)) return p;
        const comments = Array.isArray(p.comments) ? p.comments : [];
        previousComments = comments;
        return {
          ...p,
          comments: comments.filter((c) => String(c._id || c.id) !== String(commentId)),
        };
      })
    );

    try {
      const res = await postService.deleteComment(postId, commentId);
      const serverComments = extractComments(res);
      if (serverComments) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, comments: serverComments } : p))
        );
      }
    } catch (err) {
      if (previousComments !== null) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, comments: previousComments } : p))
        );
      }
      toast.error(err?.message || 'Failed to delete comment');
    }
  }, [setPosts]);

  const handleAddReply = useCallback(async (postId, commentId, text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed) return;

    const tempId = `temp-reply-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticReply = {
      _id: tempId,
      author: userName || 'User',
      authorName: userName || 'User',
      text: trimmed,
      date: new Date().toISOString(),
    };

    let previousComments = null;
    setPosts((prev) =>
      prev.map((p) => {
        if (!matchesPostId(p, postId)) return p;
        const comments = Array.isArray(p.comments) ? p.comments : [];
        previousComments = comments;
        return {
          ...p,
          comments: comments.map((c) => {
            if (String(c._id || c.id) !== String(commentId)) return c;
            const replies = Array.isArray(c.replies) ? c.replies : [];
            return { ...c, replies: [...replies, optimisticReply] };
          }),
        };
      })
    );

    try {
      const res = await postService.addReply(postId, commentId, trimmed);
      const serverComments = extractComments(res);
      if (serverComments) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, comments: serverComments } : p))
        );
      }
    } catch (err) {
      if (previousComments !== null) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, comments: previousComments } : p))
        );
      }
      toast.error(err?.message || 'Failed to add reply');
    }
  }, [setPosts, userName]);

  const handleDeleteReply = useCallback(async (postId, commentId, replyId) => {
    let previousComments = null;
    setPosts((prev) =>
      prev.map((p) => {
        if (!matchesPostId(p, postId)) return p;
        const comments = Array.isArray(p.comments) ? p.comments : [];
        previousComments = comments;
        return {
          ...p,
          comments: comments.map((c) => {
            if (String(c._id || c.id) !== String(commentId)) return c;
            const replies = Array.isArray(c.replies) ? c.replies : [];
            return {
              ...c,
              replies: replies.filter((r) => String(r._id || r.id) !== String(replyId)),
            };
          }),
        };
      })
    );

    try {
      const res = await postService.deleteReply(postId, commentId, replyId);
      const serverComments = extractComments(res);
      if (serverComments) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, comments: serverComments } : p))
        );
      }
    } catch (err) {
      if (previousComments !== null) {
        setPosts((prev) =>
          prev.map((p) => (matchesPostId(p, postId) ? { ...p, comments: previousComments } : p))
        );
      }
      toast.error(err?.message || 'Failed to delete reply');
    }
  }, [setPosts]);

  return {
    handleLikePost,
    handleAddComment,
    handleDeleteComment,
    handleAddReply,
    handleDeleteReply,
  };
}

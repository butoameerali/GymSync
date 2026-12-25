import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  Dumbbell, 
  MessageCircle, 
  Share2, 
  ArrowLeft, 
  Trash2, 
  UserPlus, 
  UserCheck, 
  AlertTriangle, 
  MoreHorizontal, 
  Pencil, 
  Send,
  X
} from 'lucide-react';
import { postService } from '../../services/postService';
import UserAvatar from '../../components/common/UserAvatar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { toast } from 'react-toastify';

const PostDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [isFollowing, setIsFollowing] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const menuRef = useRef(null);

  const handleClose = () => {
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate('/home');
    }
  };

  const token = localStorage.getItem('gymsync_token') || '';
  const currentUserName = localStorage.getItem('gymsync_user_name') || 'Guest User';
  const userRole = localStorage.getItem('gymsync_role') || '';
  const isGuest = !token || userRole === 'guest' || currentUserName === 'Guest User';
  const isAdmin = ['Admin', 'SuperAdmin', 'ComplaintModerator'].includes(userRole);

  useEffect(() => {
    const fetchPost = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await postService.getPostById(id);
        setPost(data);
      } catch (err) {
        setError(err.message || 'Post could not be loaded or is under review.');
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchPost();
  }, [id]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    if (showMenu) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  const authorName = post?.authorName || post?.author?.name || 'Athlete';
  const likes = Array.isArray(post?.likes) ? post.likes : [];
  const comments = Array.isArray(post?.comments) ? post.comments : [];
  const isLikedByMe = likes.includes(currentUserName);
  const isAuthor = authorName === currentUserName;

  const promptLogin = (action = 'interact') => {
    toast.info(`Please log in to ${action}`);
  };

  const handleLike = async () => {
    if (isGuest) {
      promptLogin('like this post');
      return;
    }
    const previousLikes = likes;
    const updatedLikes = isLikedByMe
      ? likes.filter(u => u !== currentUserName)
      : [...likes, currentUserName];

    setPost(prev => ({ ...prev, likes: updatedLikes }));

    try {
      const res = await postService.likePost(post._id);
      if (res && Array.isArray(res.likes)) {
        setPost(prev => ({ ...prev, likes: res.likes }));
      }
    } catch (err) {
      setPost(prev => ({ ...prev, likes: previousLikes }));
      console.error('Like failed:', err);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    if (isGuest) {
      promptLogin('leave comments');
      return;
    }

    const previousComments = post.comments || [];
    const newComment = {
      _id: `temp-${Date.now()}`,
      author: currentUserName,
      text: commentInput.trim(),
      createdAt: new Date().toISOString()
    };

    setPost(prev => ({ ...prev, comments: [...(prev.comments || []), newComment] }));
    const commentToSend = commentInput.trim();
    setCommentInput('');

    try {
      const res = await postService.addComment(post._id, commentToSend);
      const serverComments = Array.isArray(res) ? res : res?.comments;
      if (Array.isArray(serverComments)) {
        setPost(prev => ({ ...prev, comments: serverComments }));
      }
    } catch (err) {
      setPost(prev => ({ ...prev, comments: previousComments }));
      toast.error('Failed to post comment');
    }
  };

  const handleDeleteComment = async (commentId) => {
    setPost(prev => ({
      ...prev,
      comments: prev.comments.filter(c => c._id !== commentId)
    }));
    try {
      await postService.deleteComment(post._id, commentId);
      toast.success('Comment deleted');
    } catch (err) {
      toast.error('Failed to delete comment');
    }
  };

  const handleSharePost = async () => {
    setShowMenu(false);
    const postUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${authorName} on GymSync`,
          text: (post?.content || 'Check out this post on GymSync!').slice(0, 140),
          url: postUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    navigator.clipboard.writeText(postUrl);
    toast.success('Public post link copied! Share it anywhere.');
  };

  const handleSaveEdit = async () => {
    if (!post?._id && !post?.id) return;
    setIsSavingEdit(true);
    try {
      const updated = await postService.updatePost(post._id || post.id, { content: editContent });
      setPost(prev => ({ ...prev, ...(updated || {}), content: editContent }));
      setIsEditing(false);
      toast.success('Post updated');
    } catch (err) {
      toast.error(err?.message || 'Failed to update post');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeletePost = async () => {
    setShowMenu(false);
    if (!post?._id && !post?.id) return;
    try {
      await postService.deletePost(post._id || post.id);
      toast.success('Post deleted');
      handleClose();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete post');
    }
  };

  const handleToggleFollow = async () => {
    if (isGuest) {
      promptLogin(`follow @${authorName}`);
      return;
    }
    if (isAuthor) return;

    const nextState = !isFollowing;
    setIsFollowing(nextState);

    try {
      const endpoint = nextState ? '/api/users/follow' : '/api/users/unfollow';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ followerName: currentUserName, targetName: authorName })
      });
      if (!res.ok) {
        setIsFollowing(!nextState);
        toast.error('Failed to update follow status');
      } else {
        toast.success(nextState ? `Following @${authorName}` : `Unfollowed @${authorName}`);
      }
    } catch (err) {
      setIsFollowing(!nextState);
      toast.error('Network error');
    }
  };

  const handleReportPost = async () => {
    if (isGuest) {
      promptLogin('report posts');
      return;
    }
    try {
      await postService.reportPost(post._id, 'Community standard violation', 'Reported from post detail view');
      toast.info('Post reported to moderation queue.');
      setShowMenu(false);
    } catch (err) {
      toast.error('Failed to report post');
    }
  };

  if (loading) {
    return (
      <div className="post-detail-page">
        <LoadingSpinner size="large" message="Loading post details..." />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="post-detail-page">
        <div className="post-detail-container">
          <div className="post-detail-card" style={{ textAlign: 'center', padding: '50px 24px' }}>
            <AlertTriangle size={48} color="#ef4444" style={{ marginBottom: '16px' }} />
            <h3 style={{ color: 'var(--text-primary)', marginBottom: '8px' }}>Post Unavailable</h3>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '440px', margin: '0 auto 24px' }}>
              {error || 'This post may have been removed, holds pending appeals, or does not exist.'}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button onClick={handleClose} className="btn btn-outline">
                <ArrowLeft size={16} /> Go Back
              </button>
              <Link to="/home" className="btn btn-primary">Return to Feed</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="post-detail-page">
      <div className="post-detail-container">
        <div className="post-detail-card">
          {/* Modal Header Bar */}
          <div className="post-detail-modal-header">
            <button 
              type="button" 
              onClick={handleClose} 
              className="post-detail-nav-back"
              title="Return to Feed"
              aria-label="Return to Feed"
            >
              <ArrowLeft size={18} />
              <span>Feed</span>
            </button>
            <span className="post-detail-modal-title">Post by {authorName}</span>
            <button 
              type="button" 
              onClick={handleClose} 
              className="post-detail-modal-close"
              title="Close"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          <div className="post-detail-body">
            {/* Author Header */}
            <div className="post-detail-header">
              <div className="post-detail-author-info">
                <UserAvatar name={authorName} size={46} />
                <div>
                  <Link to={`/profile/${authorName}`} className="post-detail-author-name">
                    {authorName}
                  </Link>
                  <div className="post-detail-timestamp">
                    {post.createdAt ? new Date(post.createdAt).toLocaleString([], { dateStyle: 'long', timeStyle: 'short' }) : 'Recently'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {!isAuthor && !isGuest && (
                  <button
                    type="button"
                    onClick={handleToggleFollow}
                    className="btn btn-outline btn-sm"
                    style={{ borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck size={14} color="#10b981" /> Following
                      </>
                    ) : (
                      <>
                        <UserPlus size={14} /> Follow
                      </>
                    )}
                  </button>
                )}

                {/* 3-Dots Menu */}
                <div style={{ position: 'relative' }} ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setShowMenu(!showMenu)}
                    style={{
                      background: 'var(--card-bg-light)',
                      border: '1px solid var(--card-border)',
                      borderRadius: '50%',
                      width: '36px',
                      height: '36px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer'
                    }}
                    title="Options"
                  >
                    <MoreHorizontal size={18} />
                  </button>

                  {showMenu && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        right: 0,
                        marginTop: '6px',
                        background: 'var(--card-bg)',
                        border: '1px solid var(--card-border)',
                        borderRadius: '12px',
                        boxShadow: 'var(--shadow-md)',
                        padding: '6px',
                        minWidth: '180px',
                        zIndex: 100
                      }}
                    >
                      <button
                        type="button"
                        onClick={handleSharePost}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          width: '100%',
                          padding: '8px 12px',
                          background: 'none',
                          border: 'none',
                          borderRadius: '8px',
                          color: 'var(--text-primary)',
                          fontSize: '0.88rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                          textAlign: 'left'
                        }}
                      >
                        <Share2 size={15} color="#3b82f6" /> Share Post
                      </button>

                      {(isAuthor || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditContent(post?.content || '');
                            setIsEditing(true);
                            setShowMenu(false);
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            width: '100%',
                            padding: '8px 12px',
                            background: 'none',
                            border: 'none',
                            borderRadius: '8px',
                            color: 'var(--text-primary)',
                            fontSize: '0.88rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                        >
                          <Pencil size={15} color="#38bdf8" /> Edit Post
                        </button>
                      )}

                      {(isAuthor || isAdmin) && (
                        <button
                          type="button"
                          onClick={handleDeletePost}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            width: '100%',
                            padding: '8px 12px',
                            background: 'none',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#ef4444',
                            fontSize: '0.88rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                        >
                          <Trash2 size={15} /> Delete Post
                        </button>
                      )}

                      {!isGuest && !isAuthor && (
                        <button
                          type="button"
                          onClick={handleReportPost}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            width: '100%',
                            padding: '8px 12px',
                            background: 'none',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#f59e0b',
                            fontSize: '0.88rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                        >
                          <AlertTriangle size={15} /> Report Post
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Post Text Content */}
            {isEditing ? (
              <div style={{ marginBottom: '14px' }}>
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  rows={4}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--card-border)',
                    background: 'var(--bg-secondary, rgba(255,255,255,0.04))',
                    color: 'var(--text-primary)',
                    fontSize: '0.95rem',
                    marginBottom: '10px',
                    resize: 'vertical'
                  }}
                />
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    disabled={isSavingEdit}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--card-border)',
                      background: 'transparent',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    disabled={isSavingEdit || !editContent.trim()}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'var(--primary-accent, #3b82f6)',
                      color: '#fff',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    {isSavingEdit ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="post-detail-content">
                {post.content}
              </div>
            )}

            {/* Media Player / Image */}
            {post.mediaUrl && (
              <div className="post-detail-media-container">
                {post.mediaUrl.match(/\.(mp4|webm|ogg|mov|m4v)$/i) ? (
                  <video 
                    src={post.mediaUrl} 
                    controls 
                    autoPlay 
                    playsInline 
                    className="post-detail-media" 
                    style={{ width: '100%' }}
                  />
                ) : (
                  <img 
                    src={post.mediaUrl} 
                    alt="Post media" 
                    className="post-detail-media" 
                  />
                )}
              </div>
            )}

            {/* Post Actions Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--card-border)', paddingTop: '12px' }}>
              <div style={{ display: 'flex', gap: '20px' }}>
                <button
                  type="button"
                  onClick={handleLike}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: isLikedByMe ? 'var(--primary-accent)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.92rem',
                    fontWeight: 600
                  }}
                >
                  <Dumbbell size={18} /> {likes.length}
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.92rem', fontWeight: 600 }}>
                  <MessageCircle size={18} /> {comments.length}
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyLink}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.85rem'
                }}
                title="Share post"
              >
                <Share2 size={16} /> Share
              </button>
            </div>

            {/* Comments Section */}
            <div style={{ marginTop: '24px', borderTop: '1px solid var(--card-border)', paddingTop: '16px' }}>
              <h4 style={{ color: 'var(--text-primary)', fontSize: '1rem', fontWeight: 700, marginBottom: '16px' }}>
                Discussion ({comments.length})
              </h4>

              {/* Comment Form (for logged-in athletes) */}
              {!isGuest ? (
                <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
                  <input
                    type="text"
                    placeholder="Join the discussion... (Press Enter to post)"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '12px 18px',
                      borderRadius: '24px',
                      background: 'var(--input-bg)',
                      border: '1px solid var(--input-border)',
                      color: 'var(--text-primary)',
                      fontSize: '0.92rem',
                      outline: 'none'
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      background: 'var(--primary-accent)',
                      border: 'none',
                      borderRadius: '50%',
                      width: '44px',
                      height: '44px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#ffffff',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                    title="Send comment"
                  >
                    <Send size={18} />
                  </button>
                </form>
              ) : null}

              {/* Comments List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {comments.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '20px 0' }}>
                    No comments yet. Be the first to cheer them on!
                  </p>
                ) : (
                  comments.map((c, idx) => {
                    const cAuthor = (typeof c.author === 'object' ? c.author?.name : c.author) || c.authorName || 'User';
                    const canDelete = isAdmin || cAuthor === currentUserName;
                    return (
                      <div key={c._id || idx} style={{ background: 'var(--card-bg-light)', padding: '12px 16px', borderRadius: '14px', border: '1px solid var(--card-border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <Link to={`/profile/${cAuthor}`} style={{ fontWeight: 700, color: 'var(--primary-accent)', fontSize: '0.88rem', textDecoration: 'none' }}>
                            {cAuthor}
                          </Link>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c._id)}
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                              title="Delete comment"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                        <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.9rem', lineHeight: 1.5 }}>
                          {c.text}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Unauthenticated Guest Call-to-Action Banner */}
            {isGuest && (
              <div className="post-detail-guest-banner">
                <div>
                  <strong style={{ color: 'var(--text-primary)', fontSize: '0.98rem', display: 'block', marginBottom: '4px' }}>
                    Log in to interact with GymSync athletes
                  </strong>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                    Sign in to like this post, comment, follow creators, and save your workouts.
                  </span>
                </div>
                <Link 
                  to={`/login?redirect=/post/${post._id}`} 
                  className="btn btn-primary"
                  style={{ padding: '8px 20px', borderRadius: '20px', fontWeight: 600, textDecoration: 'none' }}
                >
                  Log In / Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PostDetailPage;

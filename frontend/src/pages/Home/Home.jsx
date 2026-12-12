import React, { useState, useEffect, useRef } from 'react';
import { ImageIcon, Video, Send, AlertTriangle, Trash2, Calendar, X } from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import PostList from '../../features/social/components/PostList';
import EventFieldsForm from '../../features/social/components/EventFieldsForm';
import UserAvatar from '../../components/common/UserAvatar';
import { rankFeedPosts } from '../../features/social/utils/feedRanking';
import { postService } from '../../services/postService';
import useInfiniteScroll from '../../hooks/useInfiniteScroll';
import './Home.css';

const Home = () => {
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState([]);
  const [newPost, setNewPost] = useState('');
  const [isEventMode, setIsEventMode] = useState(false);
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isPosting, setIsPosting] = useState(false);
  const [globalUsers, setGlobalUsers] = useState({});
  const fileInputRef = useRef(null);
  
  const userRole = localStorage.getItem('gymsync_role') || 'guest';
  const hasToken = Boolean(localStorage.getItem('gymsync_token'));
  const isGuest = userRole === 'guest' || !hasToken;
  const userName = localStorage.getItem('gymsync_user_name') || 'Guest User';
  const [currentUser, setCurrentUser] = useState(null);

  // Lazy Loading / Infinite Scroll State
  const POSTS_PER_PAGE = 6;
  const [visibleCount, setVisibleCount] = useState(POSTS_PER_PAGE);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Admin Removal Modal State
  const [removalPostId, setRemovalPostId] = useState(null);
  const [removalReason, setRemovalReason] = useState('Violation of community guidelines');

  // User Report Modal State
  const [reportPostId, setReportPostId] = useState(null);
  const [reportReason, setReportReason] = useState('Inappropriate Content');
  const [reportExplanation, setReportExplanation] = useState('');

  // Fetch dynamic data on mount
  useEffect(() => {
    setLoading(true);
    if (!isGuest) {
      fetch(`/api/users/${userName}`)
        .then(res => res.ok ? res.json() : null)
        .then(user => {
          if (user && user._id) setCurrentUser(user);
        })
        .catch(err => console.error("Error fetching user data:", err));
    }

    postService.getPosts()
      .then(data => setPosts(data))
      .finally(() => setLoading(false));
      
    const token = localStorage.getItem('gymsync_token');
    fetch('/api/users', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(res => res.ok ? res.json() : [])
      .then(users => {
        const userMap = {};
        if (Array.isArray(users)) {
          users.forEach(u => { if (u && u.name) userMap[u.name] = u.profilePic; });
        }
        setGlobalUsers(userMap);
      })
      .catch(err => console.error(err));
  }, [userName, isGuest]);

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handlePostTextChange = (e) => {
    const val = e.target.value;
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
    if (isGuest) {
      toast.error("Guests cannot post. Please log in.");
      return;
    }

    const contentText = newPost
      .replace(/(^|\s)@event\b/gi, '$1')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
    const isEvent = isEventMode || /(^|\s)@event\b/i.test(newPost);

    if (!contentText && !selectedFile && !(isEvent && eventLocation.trim())) {
      toast.warning("Please enter some text or select a photo/video before publishing.");
      return;
    }

    const extractedTags = Array.from(
      new Set((contentText.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.slice(1)))
    );

    const formData = new FormData();
    formData.append('content', contentText);
    formData.append('postType', isEvent ? 'event' : 'announcement');
    if (isEvent) {
      if (eventStart) formData.append('eventStart', eventStart);
      if (eventEnd) formData.append('eventEnd', eventEnd);
      if (eventLocation.trim()) formData.append('eventLocation', eventLocation.trim());
    }
    if (extractedTags.length > 0) {
      formData.append('tags', JSON.stringify(extractedTags));
    }
    if (selectedFile) {
      formData.append('media', selectedFile);
    }

    setIsPosting(true);
    try {
      const createdPost = await postService.createPost(formData);
      createdPost.author = { name: userName, role: userRole };
      setPosts(prev => [createdPost, ...prev]);
      setVisibleCount(prev => prev + 1);
      setNewPost('');
      setIsEventMode(false);
      setEventStart('');
      setEventEnd('');
      setEventLocation('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = null;
      toast.success(isEvent ? "Event published to Home & Events!" : "Post published to Timeline!");
    } catch (err) {
      toast.error(err.message || "Error creating post");
    } finally {
      setIsPosting(false);
    }
  };

  const handleLikePost = async (id) => {
    if (isGuest) {
      toast.error("Guests cannot like posts.");
      return;
    }
    
    // Optimistic UI Update
    setPosts(prevPosts => prevPosts.map(post => {
      if (post._id === id) {
        const likes = Array.isArray(post.likes) ? post.likes : [];
        const isLiked = likes.includes(userName);
        const newLikes = isLiked 
          ? likes.filter(n => n !== userName) 
          : [...likes, userName];
          
        return { ...post, likes: newLikes };
      }
      return post;
    }));

    try {
      await postService.likePost(id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddComment = async (postId, text) => {
    try {
      const updatedPost = await postService.addComment(postId, text);
      setPosts(prev => prev.map(p => p._id === postId ? updatedPost : p));
      toast.success("Comment added");
    } catch (err) {
      toast.error("Failed to add comment");
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      const updatedPost = await postService.deleteComment(postId, commentId);
      setPosts(prev => prev.map(p => p._id === postId ? updatedPost : p));
      toast.success("Comment deleted");
    } catch (err) {
      toast.error("Failed to delete comment");
    }
  };

  const handleAddReply = async (postId, commentId, text) => {
    try {
      const updatedPost = await postService.addReply(postId, commentId, text);
      setPosts(prev => prev.map(p => p._id === postId ? updatedPost : p));
      toast.success("Reply added");
    } catch (err) {
      toast.error("Failed to add reply");
    }
  };

  const handleDeleteReply = async (postId, commentId, replyId) => {
    try {
      const updatedPost = await postService.deleteReply(postId, commentId, replyId);
      setPosts(prev => prev.map(p => p._id === postId ? updatedPost : p));
      toast.success("Reply deleted");
    } catch (err) {
      toast.error("Failed to delete reply");
    }
  };

  const handleReportPostSubmit = async () => {
    if (!reportPostId) return;
    try {
      await postService.reportPost(reportPostId, reportReason, reportExplanation);
      toast.success("Post report submitted for moderation review.");
      setReportPostId(null);
      setReportExplanation('');
    } catch (err) {
      toast.error(err.message || "Failed to submit report");
    }
  };

  const handleAdminRemovePostSubmit = async () => {
    if (!removalPostId) return;
    try {
      await postService.removePostWithReason(removalPostId, removalReason);
      setPosts(prev => prev.filter(p => p._id !== removalPostId));
      toast.success("Post removed by Admin");
      setRemovalPostId(null);
    } catch (err) {
      toast.error(err.message || "Failed to remove post");
    }
  };

  const handleEditPost = async (postId, updates) => {
    try {
      const updated = await postService.updatePost(postId, updates);
      setPosts(prev => prev.map(p => (p._id === postId ? { ...p, ...updated } : p)));
      toast.success(updates.eventStatus === 'ended' ? 'Event marked as ended' : updates.eventStatus === 'active' ? 'Event reopened' : 'Post updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update post');
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await postService.deletePost(postId);
      setPosts(prev => prev.filter(p => p._id !== postId));
      toast.success('Post deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete post');
    }
  };

  // Rank posts deterministically using feed ranking algorithm
  const rankedPosts = rankFeedPosts(posts, {
    currentUserName: userName,
    userFriends: currentUser?.friends || [],
    userFollowing: currentUser?.following || []
  });

  const hasMore = visibleCount < rankedPosts.length;

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setTimeout(() => {
      setVisibleCount(prev => Math.min(prev + POSTS_PER_PAGE, rankedPosts.length));
      setIsLoadingMore(false);
    }, 250);
  };

  const sentinelRef = useInfiniteScroll({
    onIntersect: handleLoadMore,
    hasMore,
    isLoading: isLoadingMore,
    rootMargin: '300px'
  });

  const visiblePosts = rankedPosts.slice(0, visibleCount);

  return (
    <div className="home-page">
      <div className="feed-container">
        {/* Main Social Feed Column */}
        <div className="feed-main">
          {isGuest && (
            <div
              className="glass-panel"
              style={{
                padding: '12px 16px',
                marginBottom: '12px',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Sign in required to create posts &amp; share photos.
              </span>
              <a
                href="/login"
                style={{
                  padding: '7px 14px',
                  borderRadius: '9px',
                  background: 'var(--primary-accent, #2563eb)',
                  color: '#fff',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  flexShrink: 0,
                }}
              >
                Sign In
              </a>
            </div>
          )}
          {!isGuest && (
            <div className="glass-panel create-post-card">
              <div className="post-input-container">
                <UserAvatar 
                  src={globalUsers[userName]} 
                  name={userName} 
                  size={44} 
                />
                <textarea
                  className="create-post-textarea"
                  placeholder={
                    isEventMode
                      ? 'Describe your event details...'
                      : `What's on your fitness mind, ${userName}? Type @event to create an event, or use #tags`
                  }
                  value={newPost}
                  onChange={handlePostTextChange}
                  rows={2}
                />
              </div>

              {isEventMode && (
                <>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '5px 10px',
                      borderRadius: '999px',
                      background: 'rgba(16, 185, 129, 0.14)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      color: '#10b981',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      marginBottom: '10px',
                    }}
                  >
                    <Calendar size={14} /> Posting as Event (shows in Home &amp; Events)
                    <button
                      type="button"
                      onClick={() => {
                        setIsEventMode(false);
                        setEventStart('');
                        setEventEnd('');
                        setEventLocation('');
                      }}
                      title="Switch back to regular post"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#10b981',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: 0,
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <EventFieldsForm
                    eventStart={eventStart}
                    setEventStart={setEventStart}
                    eventEnd={eventEnd}
                    setEventEnd={setEventEnd}
                    eventLocation={eventLocation}
                    setEventLocation={setEventLocation}
                  />
                </>
              )}

              {selectedFile && (
                <div className="selected-file-preview">
                  <span>Selected file: {selectedFile.name}</span>
                  <button onClick={() => setSelectedFile(null)}>Remove</button>
                </div>
              )}

              <div className="create-post-actions">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  accept="image/*,video/*"
                  style={{ display: 'none' }}
                />
                <div className="media-buttons">
                  <button className="btn-icon" onClick={() => fileInputRef.current?.click()} type="button">
                    <ImageIcon size={16} /> Photo
                  </button>
                  <button className="btn-icon" onClick={() => fileInputRef.current?.click()} type="button">
                    <Video size={16} /> Video
                  </button>
                </div>
                <button className="btn-glow btn-sm" onClick={handleCreatePost} disabled={isPosting}>
                  <Send size={15} /> {isPosting ? 'Posting...' : isEventMode ? 'Post Event' : 'Post'}
                </button>
              </div>
            </div>
          )}

          {/* Social Feed List */}
          {loading ? (
            <LoadingSpinner size="large" message="Loading GymSync timeline..." />
          ) : (
            <>
              <PostList
                posts={visiblePosts}
                currentUserName={userName}
                userRole={userRole}
                globalUsers={globalUsers}
                onLike={handleLikePost}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
                onAddReply={handleAddReply}
                onDeleteReply={handleDeleteReply}
                onReport={(id) => setReportPostId(id)}
                onAdminRemove={(id) => setRemovalPostId(id)}
                onEditPost={handleEditPost}
                onDeletePost={handleDeletePost}
              />

              {/* Infinite Scroll Sentinel & Loader */}
              {hasMore && (
                <div ref={sentinelRef} className="feed-infinite-scroll-trigger">
                  {isLoadingMore ? (
                    <div className="feed-loading-more">
                      <div className="feed-spinner-ring" />
                      <span>Loading more updates...</span>
                    </div>
                  ) : (
                    <div style={{ height: '30px' }} />
                  )}
                </div>
              )}

              {/* End of Feed Indicator */}
              {!hasMore && rankedPosts.length > POSTS_PER_PAGE && (
                <div className="feed-end-message">
                  <div className="feed-end-line" />
                  <span className="feed-end-badge">🎉 You're all caught up!</span>
                  <div className="feed-end-line" />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Admin Removal Reason Modal */}
      {removalPostId && (
        <Modal isOpen={!!removalPostId} onClose={() => setRemovalPostId(null)} title="Admin Post Removal">
          <div className="admin-removal-modal">
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>Select or specify the official reason for removing this community post:</p>
            <select
              value={removalReason}
              onChange={(e) => setRemovalReason(e.target.value)}
              className="search-input"
              style={{ width: '100%', marginBottom: '16px' }}
            >
              <option value="Violation of community guidelines">Violation of community guidelines</option>
              <option value="Inappropriate language or harassment">Inappropriate language or harassment</option>
              <option value="Spam or promotional content">Spam or promotional content</option>
              <option value="Misleading fitness/medical advice">Misleading fitness/medical advice</option>
              <option value="Copyright violation">Copyright violation</option>
            </select>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button className="btn btn-outline" onClick={() => setRemovalPostId(null)}>Cancel</button>
              <button className="btn btn-glow" style={{ background: '#ef4444' }} onClick={handleAdminRemovePostSubmit}>Confirm Removal</button>
            </div>
          </div>
        </Modal>
      )}

      {/* User Post Report Modal */}
      {reportPostId && (
        <Modal isOpen={!!reportPostId} onClose={() => setReportPostId(null)} title="Report Post to Moderation">
          <div className="report-modal">
            <p style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}>Help us keep GymSync safe. Why are you reporting this post?</p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="search-input"
              style={{ width: '100%', marginBottom: '12px' }}
            >
              <option value="Inappropriate Content">Inappropriate Content</option>
              <option value="Harassment / Bullying">Harassment / Bullying</option>
              <option value="Spam">Spam</option>
              <option value="False Fitness Advice">False Fitness Advice</option>
            </select>
            <textarea
              placeholder="Additional details (optional)..."
              value={reportExplanation}
              onChange={(e) => setReportExplanation(e.target.value)}
              style={{ width: '100%', minHeight: '80px', marginBottom: '16px', borderRadius: '8px', padding: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--card-border)', color: 'var(--text-primary)' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button className="btn btn-outline" onClick={() => setReportPostId(null)}>Cancel</button>
              <button className="btn btn-glow" onClick={handleReportPostSubmit}>Submit Report</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Home;

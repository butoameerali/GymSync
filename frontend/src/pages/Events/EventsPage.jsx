import React, { useEffect, useState, useRef } from 'react';
import { Calendar, ImageIcon, Send, Sparkles } from 'lucide-react';
import { toast } from 'react-toastify';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import PostList from '../../features/social/components/PostList';
import EventFieldsForm from '../../features/social/components/EventFieldsForm';
import { postService } from '../../services/postService';

const isEventPost = (post) => {
  if (!post) return false;
  if (String(post.postType || '').toLowerCase() === 'event') return true;
  if (/(^|\s)@event\b/i.test(post.content || '')) return true;
  if (Array.isArray(post.tags) && post.tags.some((t) => String(t).toLowerCase() === 'event')) {
    return true;
  }
  return false;
};

export default function EventsPage() {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [globalUsers, setGlobalUsers] = useState({});
  const [eventText, setEventText] = useState('');
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isPosting, setIsPosting] = useState(false);
  const fileInputRef = useRef(null);

  const userRole = localStorage.getItem('gymsync_role') || 'guest';
  const isGuest = userRole === 'guest' || !localStorage.getItem('gymsync_token');
  const userName = localStorage.getItem('gymsync_user_name') || 'Guest User';

  useEffect(() => {
    setLoading(true);
    postService
      .getPosts()
      .then((all) => {
        const filtered = (Array.isArray(all) ? all : []).filter(isEventPost);
        setEvents(filtered);
      })
      .finally(() => setLoading(false));

    const token = localStorage.getItem('gymsync_token');
    fetch('/api/users', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((res) => (res.ok ? res.json() : []))
      .then((users) => {
        const map = {};
        if (Array.isArray(users)) {
          users.forEach((u) => {
            if (u && u.name) map[u.name] = u.profilePic;
          });
        }
        setGlobalUsers(map);
      })
      .catch(() => {});
  }, []);

  const handlePublishEvent = async () => {
    if (isGuest) {
      toast.info('Please sign in to post an event.');
      return;
    }
    const cleaned = eventText
      .replace(/(^|\s)@event\b/gi, '$1')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
    if (!cleaned && !selectedFile && !eventLocation.trim()) {
      toast.warning('Please describe your event (date, time, location, details).');
      return;
    }
    const extractedTags = Array.from(
      new Set((cleaned.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.slice(1)))
    );

    const formData = new FormData();
    formData.append('content', cleaned);
    formData.append('postType', 'event');
    if (eventStart) formData.append('eventStart', eventStart);
    if (eventEnd) formData.append('eventEnd', eventEnd);
    if (eventLocation.trim()) formData.append('eventLocation', eventLocation.trim());
    if (extractedTags.length > 0) {
      formData.append('tags', JSON.stringify(extractedTags));
    }
    if (selectedFile) {
      formData.append('media', selectedFile);
    }

    setIsPosting(true);
    try {
      const created = await postService.createPost(formData);
      created.author = { name: userName, role: userRole };
      setEvents((prev) => [created, ...prev]);
      setEventText('');
      setEventStart('');
      setEventEnd('');
      setEventLocation('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = null;
      toast.success('Event published to Events & Home!');
    } catch (err) {
      toast.error(err.message || 'Failed to publish event');
    } finally {
      setIsPosting(false);
    }
  };

  const handleLikePost = async (id) => {
    if (isGuest) {
      toast.error('Guests cannot like posts.');
      return;
    }
    setEvents((prev) =>
      prev.map((post) => {
        if (post._id !== id) return post;
        const likes = Array.isArray(post.likes) ? post.likes : [];
        const isLiked = likes.includes(userName);
        return {
          ...post,
          likes: isLiked ? likes.filter((n) => n !== userName) : [...likes, userName],
        };
      })
    );
    try {
      await postService.likePost(id);
    } catch {
      // ignore
    }
  };

  const handleAddComment = async (postId, text) => {
    try {
      const updated = await postService.addComment(postId, text);
      setEvents((prev) => prev.map((p) => (p._id === postId ? updated : p)));
      toast.success('Comment added');
    } catch {
      toast.error('Failed to add comment');
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      const updated = await postService.deleteComment(postId, commentId);
      setEvents((prev) => prev.map((p) => (p._id === postId ? updated : p)));
    } catch {
      toast.error('Failed to delete comment');
    }
  };

  const handleAddReply = async (postId, commentId, text) => {
    try {
      const updated = await postService.addReply(postId, commentId, text);
      setEvents((prev) => prev.map((p) => (p._id === postId ? updated : p)));
    } catch {
      toast.error('Failed to add reply');
    }
  };

  const handleDeleteReply = async (postId, commentId, replyId) => {
    try {
      const updated = await postService.deleteReply(postId, commentId, replyId);
      setEvents((prev) => prev.map((p) => (p._id === postId ? updated : p)));
    } catch {
      toast.error('Failed to delete reply');
    }
  };

  const handleEditPost = async (postId, updates) => {
    try {
      const updated = await postService.updatePost(postId, updates);
      setEvents((prev) => prev.map((p) => (p._id === postId ? { ...p, ...updated } : p)));
      toast.success(
        updates.eventStatus === 'ended'
          ? 'Event marked as ended'
          : updates.eventStatus === 'active'
          ? 'Event reopened'
          : 'Event updated'
      );
    } catch (err) {
      toast.error(err.message || 'Failed to update event');
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await postService.deletePost(postId);
      setEvents((prev) => prev.filter((p) => p._id !== postId));
      toast.success('Event deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete event');
    }
  };

  return (
    <div style={{ width: '100%', maxWidth: '680px', margin: '0 auto', padding: '12px 12px 84px', boxSizing: 'border-box' }}>
      {/* Header */}
      <div
        className="glass-panel"
        style={{
          padding: '18px',
          borderRadius: '16px',
          marginBottom: '16px',
          border: '1px solid rgba(16, 185, 129, 0.25)',
          background: 'rgba(16, 185, 129, 0.06)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
          <Calendar size={22} color="#10b981" />
          <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Community Events
          </h2>
        </div>
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          All events — including posts started with <strong style={{ color: '#10b981' }}>@event</strong> on Home — appear both on Home and here.
        </p>
      </div>

      {/* Quick Event Composer */}
      {!isGuest && (
        <div className="glass-panel" style={{ padding: '14px', borderRadius: '16px', marginBottom: '18px' }}>
          <textarea
            value={eventText}
            onChange={(e) => {
              const val = e.target.value;
              if (/(^|\s)@event(?:\s|$)/i.test(val)) {
                setEventText(val.replace(/(^|\s)@event\b\s*/gi, '$1').replace(/^\s+/, ''));
                return;
              }
              setEventText(val);
            }}
            placeholder="Describe your event (e.g., Morning 5K Run — all fitness levels welcome! #running #community)"
            rows={2}
            className="create-post-textarea"
            style={{ width: '100%', boxSizing: 'border-box', marginBottom: '10px' }}
          />
          <EventFieldsForm
            eventStart={eventStart}
            setEventStart={setEventStart}
            eventEnd={eventEnd}
            setEventEnd={setEventEnd}
            eventLocation={eventLocation}
            setEventLocation={setEventLocation}
          />
          {selectedFile && (
            <div className="selected-file-preview">
              <span>Selected: {selectedFile.name}</span>
              <button type="button" onClick={() => setSelectedFile(null)}>Remove</button>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => e.target.files?.[0] && setSelectedFile(e.target.files[0])}
              accept="image/*,video/*"
              style={{ display: 'none' }}
            />
            <button
              type="button"
              className="btn-icon"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageIcon size={16} /> Poster / Photo
            </button>
            <button
              type="button"
              className="btn-glow btn-sm"
              onClick={handlePublishEvent}
              disabled={isPosting}
            >
              <Send size={15} /> {isPosting ? 'Posting...' : 'Post Event'}
            </button>
          </div>
        </div>
      )}

      {/* Events Feed */}
      {loading ? (
        <LoadingSpinner size="large" message="Loading community events..." />
      ) : events.length === 0 ? (
        <div className="glass-panel" style={{ padding: '32px 20px', borderRadius: '16px', textAlign: 'center' }}>
          <Sparkles size={32} color="#10b981" style={{ marginBottom: '10px' }} />
          <h3 style={{ margin: '0 0 6px 0', color: 'var(--text-primary)' }}>No events posted yet</h3>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Type <strong style={{ color: '#10b981' }}>@event</strong> in any post on Home or create one above!
          </p>
        </div>
      ) : (
        <PostList
          posts={events}
          currentUserName={userName}
          userRole={userRole}
          globalUsers={globalUsers}
          onLike={handleLikePost}
          onAddComment={handleAddComment}
          onDeleteComment={handleDeleteComment}
          onAddReply={handleAddReply}
          onDeleteReply={handleDeleteReply}
          onEditPost={handleEditPost}
          onDeletePost={handleDeletePost}
        />
      )}
    </div>
  );
}

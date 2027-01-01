import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, Heart, MessageSquare, UserPlus, UserCheck, ShieldAlert, ChevronRight, Dumbbell, Utensils, TrendingDown, Award, Clock, BellOff, X, ExternalLink } from 'lucide-react';
import { notificationService } from '../../features/notifications/services/notificationService';

const getNotificationIcon = (type, size = 18) => {
  switch (type) {
    case 'program_review': return <Award className="page-notif-icon review" size={size} color="#ec4899" />;
    case 'workout_reminder': return <Dumbbell className="page-notif-icon workout" size={size} color="#059669" />;
    case 'meal_reminder': return <Utensils className="page-notif-icon meal" size={size} color="#d97706" />;
    case 'progress_reminder': return <TrendingDown className="page-notif-icon progress" size={size} color="#2563eb" />;
    case 'like': return <Heart className="page-notif-icon like" size={size} />;
    case 'comment':
    case 'reply': return <MessageSquare className="page-notif-icon comment" size={size} />;
    case 'friend_request': return <UserPlus className="page-notif-icon request" size={size} />;
    case 'follow': return <UserCheck className="page-notif-icon follow" size={size} />;
    case 'system':
    case 'gmail_verification': return <ShieldAlert className="page-notif-icon system" size={size} />;
    default: return <Bell className="page-notif-icon default" size={size} />;
  }
};

const getNotificationTypeLabel = (type) => {
  switch (type) {
    case 'program_review': return 'Program Review';
    case 'workout_reminder': return 'Workout Reminder';
    case 'meal_reminder': return 'Meal Reminder';
    case 'progress_reminder': return 'Progress Reminder';
    case 'like': return 'Like';
    case 'comment': return 'Comment';
    case 'reply': return 'Reply';
    case 'friend_request': return 'Friend Request';
    case 'follow': return 'New Follower';
    case 'gmail_verification': return 'Email Verification';
    case 'system': return 'System Alert';
    default: return 'Notification';
  }
};

const formatTimestamp = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
};

const formatFullTimestamp = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const groupNotificationsByDate = (notifications) => {
  const groups = { today: [], yesterday: [], older: [] };
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);

  notifications.forEach(notif => {
    const notifDate = new Date(notif.createdAt);
    if (notifDate >= startOfToday) {
      groups.today.push(notif);
    } else if (notifDate >= startOfYesterday) {
      groups.yesterday.push(notif);
    } else {
      groups.older.push(notif);
    }
  });

  return groups;
};

const NotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' or 'unread'
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState(null);
  const navigate = useNavigate();

  const userName = localStorage.getItem('gymsync_user_name') || 'User';

  useEffect(() => {
    if (!selectedNotif) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedNotif(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNotif]);

  const loadNotifications = async (targetPage = 1, isReadFilter = '') => {
    setLoading(true);
    try {
      const res = await notificationService.getNotifications(userName, targetPage, 20, isReadFilter);
      const newItems = res?.notifications || (Array.isArray(res) ? res : []);
      setNotifications(prev => targetPage === 1 ? newItems : [...prev, ...newItems]);
      setUnreadCount(res?.unreadCount || 0);
      setHasMore(targetPage < (res?.pages || 1));
      setLoading(false);
    } catch (err) {
      console.error('Error loading notifications page:', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    const isReadParam = filter === 'unread' ? 'false' : '';
    setPage(1);
    loadNotifications(1, isReadParam);
  }, [filter, userName]);

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead(userName);
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setSelectedNotif(prev => prev ? { ...prev, isRead: true } : null);
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent('gymsync_notifications_read', { detail: { unreadCount: 0 } }));
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const markReadIfNeeded = async (notif) => {
    if (notif.isRead) return;
    try {
      await notificationService.markSingleAsRead(notif._id);
      const readAt = new Date().toISOString();
      setNotifications(prev => prev.map(n => n._id === notif._id ? { ...n, isRead: true, readAt } : n));
      setSelectedNotif(prev => prev && prev._id === notif._id ? { ...prev, isRead: true, readAt } : prev);
      setUnreadCount(prev => Math.max(0, prev - 1));
      window.dispatchEvent(new CustomEvent('gymsync_notifications_read', { detail: { delta: -1 } }));
    } catch (err) {
      console.error('Failed to mark read:', err);
    }
  };

  const handleNotificationClick = (notif) => {
    setSelectedNotif(notif);
    markReadIfNeeded(notif);
  };

  const handleVisitLink = (link) => {
    if (!link) return;
    const trimmed = link.trim();
    if (!trimmed) return;
    setSelectedNotif(null);
    if (/^https?:\/\//i.test(trimmed)) {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
    } else {
      navigate(trimmed);
    }
  };

  const handleQuickVisit = async (e, notif) => {
    e.stopPropagation();
    await markReadIfNeeded(notif);
    handleVisitLink(notif.link);
  };

  const handleDelete = async (e, notifId, isRead) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.deleteNotification(notifId);
      setNotifications(prev => prev.filter(n => n._id !== notifId));
      setSelectedNotif(prev => prev && prev._id === notifId ? null : prev);
      if (!isRead) setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm('Are you sure you want to delete all notifications?')) return;
    try {
      await notificationService.deleteAllNotifications(userName);
      setNotifications([]);
      setSelectedNotif(null);
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent('gymsync_notifications_read', { detail: { unreadCount: 0 } }));
    } catch (err) {
      console.error('Failed to delete all notifications:', err);
    }
  };

  const handleSnooze = async (e, notifId) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.snoozeNotification(notifId, 24);
      setNotifications(prev => prev.filter(n => n._id !== notifId));
      setSelectedNotif(prev => prev && prev._id === notifId ? null : prev);
      setUnreadCount(prev => Math.max(0, prev - 1));
      window.dispatchEvent(new CustomEvent('gymsync_notifications_read', { detail: { delta: -1 } }));
    } catch (err) {
      console.error('Failed to snooze notification:', err);
    }
  };

  const handleStop = async (e, notifId) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.stopNotification(notifId);
      setNotifications(prev => prev.filter(n => n._id !== notifId));
      setSelectedNotif(prev => prev && prev._id === notifId ? null : prev);
      setUnreadCount(prev => Math.max(0, prev - 1));
      window.dispatchEvent(new CustomEvent('gymsync_notifications_read', { detail: { delta: -1 } }));
    } catch (err) {
      console.error('Failed to stop reminders:', err);
    }
  };

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    const isReadParam = filter === 'unread' ? 'false' : '';
    loadNotifications(nextPage, isReadParam);
  };

  const grouped = groupNotificationsByDate(notifications);

  return (
    <div className="notifications-page-container">
      <div className="notifications-page-header glass-panel">
        <div className="header-title-section">
          <h2>Notifications</h2>
          {unreadCount > 0 && <span className="header-unread-badge">{unreadCount} Unread</span>}
        </div>

        <div className="header-actions-section">
          <div className="filter-tab-group">
            <button
              className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All
            </button>
            <button
              className={`filter-tab ${filter === 'unread' ? 'active' : ''}`}
              onClick={() => setFilter('unread')}
            >
              Unread {unreadCount > 0 && `(${unreadCount})`}
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              className="btn-page-mark-all"
              onClick={handleMarkAllRead}
              title="Mark all notifications as read"
              aria-label="Mark all notifications as read"
            >
              <CheckCheck size={16} /> Mark all as read
            </button>
          )}

          {notifications.length > 0 && (
            <button
              className="btn-page-delete-all"
              onClick={handleDeleteAll}
              title="Delete all notifications"
              aria-label="Delete all notifications"
            >
              <Trash2 size={16} /> Delete all
            </button>
          )}
        </div>
      </div>

      <div className="notifications-page-content">
        {loading && notifications.length === 0 ? (
          <div className="page-loading-state glass-panel">
            <p>Loading your notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="page-empty-state glass-panel">
            <Bell size={48} className="empty-state-bell" />
            <h3>No notifications found</h3>
            <p>When you get likes, comments, friend requests or system alerts, they'll show up here.</p>
          </div>
        ) : (
          <div className="notifications-groups-wrapper">
            {grouped.today.length > 0 && (
              <div className="notif-date-group">
                <h4 className="group-heading">Today</h4>
                {grouped.today.map(notif => renderNotifCard(notif, handleNotificationClick, handleQuickVisit, handleDelete, handleSnooze, handleStop))}
              </div>
            )}

            {grouped.yesterday.length > 0 && (
              <div className="notif-date-group">
                <h4 className="group-heading">Yesterday</h4>
                {grouped.yesterday.map(notif => renderNotifCard(notif, handleNotificationClick, handleQuickVisit, handleDelete, handleSnooze, handleStop))}
              </div>
            )}

            {grouped.older.length > 0 && (
              <div className="notif-date-group">
                <h4 className="group-heading">Older</h4>
                {grouped.older.map(notif => renderNotifCard(notif, handleNotificationClick, handleQuickVisit, handleDelete, handleSnooze, handleStop))}
              </div>
            )}

            {hasMore && (
              <div className="load-more-container">
                <button className="btn-load-more" onClick={handleLoadMore} disabled={loading}>
                  {loading ? 'Loading...' : 'Load More Notifications'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {selectedNotif && (
        <div
          className="notif-detail-overlay"
          onClick={() => setSelectedNotif(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="notif-detail-title"
        >
          <div className="notif-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="notif-detail-header">
              <div className="notif-detail-header-left">
                <div className="notif-detail-icon-wrap">
                  {getNotificationIcon(selectedNotif.type, 20)}
                </div>
                <div className="notif-detail-meta-top">
                  <span className="notif-detail-type-badge">
                    {getNotificationTypeLabel(selectedNotif.type)}
                  </span>
                  {selectedNotif.sender && (
                    <span className="notif-detail-sender">From: {selectedNotif.sender}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="notif-detail-close-btn"
                onClick={() => setSelectedNotif(null)}
                aria-label="Close notification"
              >
                <X size={18} />
              </button>
            </div>

            <div className="notif-detail-body">
              <h3 id="notif-detail-title" className="notif-detail-title">
                {selectedNotif.title || getNotificationTypeLabel(selectedNotif.type)}
              </h3>

              <p className="notif-detail-message">{selectedNotif.message}</p>

              {selectedNotif.link && (
                <div className="notif-detail-link-preview">
                  <ExternalLink size={14} style={{ flexShrink: 0 }} />
                  <span>{selectedNotif.link}</span>
                </div>
              )}

              <div className="notif-detail-info-row">
                <span>Received: {formatFullTimestamp(selectedNotif.createdAt)}</span>
                {selectedNotif.readAt && (
                  <span>• Read: {formatTimestamp(selectedNotif.readAt)}</span>
                )}
              </div>
            </div>

            <div className="notif-detail-footer">
              <div className="notif-detail-footer-left">
                {selectedNotif.type === 'program_review' && (
                  <>
                    <button
                      type="button"
                      className="notif-detail-btn snooze"
                      onClick={(e) => handleSnooze(e, selectedNotif._id)}
                    >
                      <Clock size={14} /> Snooze (24h)
                    </button>
                    <button
                      type="button"
                      className="notif-detail-btn delete"
                      onClick={(e) => handleStop(e, selectedNotif._id)}
                    >
                      <BellOff size={14} /> Stop
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="notif-detail-btn delete"
                  onClick={(e) => handleDelete(e, selectedNotif._id, selectedNotif.isRead)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>

              <div className="notif-detail-footer-right">
                <button
                  type="button"
                  className="notif-detail-btn close"
                  onClick={() => setSelectedNotif(null)}
                >
                  Close
                </button>
                {selectedNotif.link && (
                  <button
                    type="button"
                    className="notif-detail-btn visit"
                    onClick={() => handleVisitLink(selectedNotif.link)}
                  >
                    Visit <ExternalLink size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const renderNotifCard = (notif, onClick, onQuickVisit, onDelete, onSnooze, onStop) => (
  <div
    key={notif._id}
    className={`page-notif-card glass-panel ${notif.isRead ? 'read' : 'unread'}`}
    onClick={() => onClick(notif)}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick(notif);
      }
    }}
    role="button"
    tabIndex={0}
  >
    <div className="card-left-col">
      {getNotificationIcon(notif.type)}
      {!notif.isRead && <span className="card-unread-dot" title="Unread" />}
    </div>

    <div className="card-middle-col">
      {notif.title && <h4 className="notif-card-title">{notif.title}</h4>}
      <p className="notif-card-message">{notif.message}</p>

      {/* Action buttons for program review reminders */}
      {notif.type === 'program_review' && (
        <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }} onClick={e => e.stopPropagation()}>
          {notif.link && (
            <button
              type="button"
              onClick={(e) => onQuickVisit(e, notif)}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
                color: '#fff',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Award size={13} /> Review Now
            </button>
          )}
          {onSnooze && (
            <button
              type="button"
              onClick={(e) => onSnooze(e, notif._id)}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'var(--card-bg-light, rgba(255, 255, 255, 0.08))',
                color: 'var(--text-secondary, #64748b)',
                border: '1px solid var(--card-border, rgba(148, 163, 184, 0.3))',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
              title="Snooze reminder for 24 hours"
            >
              <Clock size={13} /> Snooze (24h)
            </button>
          )}
          {onStop && (
            <button
              type="button"
              onClick={(e) => onStop(e, notif._id)}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'rgba(239, 68, 68, 0.12)',
                color: '#ef4444',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
              title="Stop reminding me about this program review"
            >
              <BellOff size={13} /> Stop Reminders
            </button>
          )}
        </div>
      )}

      <span className="notif-card-time" style={{ marginTop: '6px', display: 'inline-block' }}>{formatTimestamp(notif.createdAt)}</span>
    </div>

    <div className="card-right-col">
      <ChevronRight size={18} className="chevron-icon" />
      <button
        className="card-delete-btn"
        onClick={(e) => onDelete(e, notif._id, notif.isRead)}
        title="Delete notification"
        aria-label="Delete notification"
      >
        <Trash2 size={16} />
      </button>
    </div>
  </div>
);

export default NotificationsPage;

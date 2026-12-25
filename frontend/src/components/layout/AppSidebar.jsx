import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Activity, 
  Home, 
  Film, 
  Dumbbell, 
  Building2, 
  Compass, 
  ShoppingBag, 
  MessageSquare, 
  Bell, 
  Menu as MenuIcon, 
  Settings, 
  LifeBuoy, 
  Sun, 
  Moon, 
  LogOut, 
  User as UserIcon, 
  LogIn, 
  ChevronUp, 
  Shield, 
  ShieldAlert, 
  UserCheck,
  Search,
  X,
  Lock,
  Calendar,
  Crown,
  ChevronRight,
  Trophy,
  MapPin,
  HelpCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { notificationService } from '../../features/notifications/services/notificationService';
import { messageService } from '../../features/messages/services/messageService';
import UserAvatar from '../common/UserAvatar';
import ComplaintHubModal from '../common/ComplaintHubModal';

const AppSidebar = ({ isRail = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user, userName: authName, userRole: authRole, logout } = useAuth();

  const token = user?.token || localStorage.getItem('gymsync_token') || '';
  const userRole = authRole || localStorage.getItem('gymsync_role') || '';
  const normalizedRole = userRole.toLowerCase().replace(/[_\s]/g, '');
  const isGuest = userRole === 'guest' || !userRole || !token;
  const isLoggedIn = Boolean(userRole && userRole !== 'guest' && token);
  const userName = authName || user?.name || localStorage.getItem('gymsync_user_name') || 'Guest';

  // Privileged Staff Roles
  const isAdmin = normalizedRole === 'admin' || normalizedRole === 'superadmin';
  const isModerator = normalizedRole === 'complaintmoderator';
  const isGymOwner = normalizedRole === 'gymowner';
  const isFitnessInstructor = normalizedRole === 'fitnessinstructor';
  const isGymTrainer = normalizedRole === 'gymtrainer';
  const isStoreManager = normalizedRole === 'storemanager';
  const isStaff = isAdmin || isModerator || isGymOwner || isFitnessInstructor || isGymTrainer || isStoreManager;

  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [profilePic, setProfilePic] = useState(() => {
    if (user?.profilePic) return user.profilePic;
    if (userName && userName !== 'Guest') {
      return localStorage.getItem(`gymsync_profile_pic_${userName}`) || '';
    }
    return '';
  });
  
  // Popovers
  const [showMenuPopover, setShowMenuPopover] = useState(false);
  const [showProfilePopover, setShowProfilePopover] = useState(false);
  const [showComplaintHub, setShowComplaintHub] = useState(false);

  const menuPopoverRef = useRef(null);
  const profilePopoverRef = useRef(null);

  const handleMenuNavigate = (path) => {
    setShowMenuPopover(false);
    navigate(path);
  };

  // Close popovers on route change
  const [prevPathname, setPrevPathname] = useState(location.pathname);
  if (location.pathname !== prevPathname) {
    setPrevPathname(location.pathname);
    setShowMenuPopover(false);
    setShowProfilePopover(false);
  }

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        navigate('/search');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  // Click outside to dismiss popovers
  useEffect(() => {
    const handleClickOutside = (e) => {
      // Don't close if clicking inside the mobile drawer
      if (e.target && e.target.closest && e.target.closest('.mobile-menu-drawer')) {
        return;
      }
      if (menuPopoverRef.current && !menuPopoverRef.current.contains(e.target)) {
        setShowMenuPopover(false);
      }
      if (profilePopoverRef.current && !profilePopoverRef.current.contains(e.target)) {
        setShowProfilePopover(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (user?.profilePic) {
      setProfilePic(user.profilePic);
      if (userName && userName !== 'Guest') {
        localStorage.setItem(`gymsync_profile_pic_${userName}`, user.profilePic);
      }
    }
  }, [user?.profilePic, userName]);

  // Sync Unread Count & Profile Photo
  useEffect(() => {
    if (isLoggedIn && token) {
      const authHeader = { Authorization: `Bearer ${token}` };

      const syncCounts = async () => {
        try {
          const [notifData, chatData] = await Promise.all([
            notificationService.getNotifications(userName, 1, 10),
            messageService.getUnreadCount()
          ]);
          const notifList = notifData?.notifications || (Array.isArray(notifData) ? notifData : []);
          setUnreadCount(notifData?.unreadCount ?? notifList.filter(n => n && !n.isRead).length);
          setUnreadChatCount(chatData?.unreadCount || 0);
        } catch (err) {
          // Graceful network fallback
        }
      };

      syncCounts();

      fetch('/api/auth/me', { headers: authHeader })
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data && data.profilePic) {
            setProfilePic(data.profilePic);
            if (userName && userName !== 'Guest') {
              localStorage.setItem(`gymsync_profile_pic_${userName}`, data.profilePic);
            }
          }
        })
        .catch(() => {});

      const handleReadEvent = (e) => {
        if (e.detail && typeof e.detail.unreadCount === 'number') {
          setUnreadCount(e.detail.unreadCount);
        } else if (e.detail && typeof e.detail.delta === 'number') {
          setUnreadCount(prev => Math.max(0, prev + e.detail.delta));
        } else {
          setUnreadCount(0);
        }
      };
      window.addEventListener('gymsync_notifications_read', handleReadEvent);

      const interval = setInterval(syncCounts, 12000);
      return () => {
        clearInterval(interval);
        window.removeEventListener('gymsync_notifications_read', handleReadEvent);
      };
    }
  }, [isLoggedIn, token, userName]);

  const handleLogout = () => {
    setShowProfilePopover(false);
    if (logout) {
      logout();
    } else {
      localStorage.removeItem('userInfo');
      localStorage.removeItem('gymsync_token');
      localStorage.removeItem('gymsync_role');
      localStorage.removeItem('gymsync_user_name');
      localStorage.removeItem('gymsync_subscribed');
    }
    window.location.href = '/login';
  };

  const isActive = (path) => {
    if (path === '/home' && (location.pathname === '/' || location.pathname === '/home')) return true;
    return location.pathname.startsWith(path);
  };

  return (
    <>
      <aside className={`app-sidebar ${isRail ? 'rail-mode' : ''}`}>
        {/* Top: Brand Logo & Navigation */}
        <div className="sidebar-top">
          <Link to="/home" className="sidebar-brand">
            <div className="sidebar-brand-icon">
              <Activity size={22} />
            </div>
            <span className="sidebar-brand-title">GymSync</span>
          </Link>

          <nav className="sidebar-nav-group">
            <Link to="/home" className={`sidebar-link ${isActive('/home') ? 'active' : ''}`}>
              <span className="sidebar-icon"><Home size={20} /></span>
              <span className="sidebar-label">Home</span>
            </Link>

            <Link
              to="/search"
              className={`sidebar-link ${isActive('/search') ? 'active' : ''}`}
              title="Search users, gyms, posts & programs (Ctrl+K)"
            >
              <span className="sidebar-icon"><Search size={20} /></span>
              <span className="sidebar-label">Search</span>
            </Link>

            {!isStoreManager && (
              <Link to="/reels" className={`sidebar-link ${isActive('/reels') ? 'active' : ''}`}>
                <span className="sidebar-icon"><Film size={20} /></span>
                <span className="sidebar-label">Reels</span>
              </Link>
            )}

            {isLoggedIn && (
              <Link to="/messages" className={`sidebar-link ${isActive('/messages') || isActive('/chat') ? 'active' : ''}`}>
                <span className="sidebar-icon"><MessageSquare size={20} /></span>
                <span className="sidebar-label">Messages</span>
                {unreadChatCount > 0 && <span className="sidebar-badge">{unreadChatCount}</span>}
              </Link>
            )}

            {isLoggedIn && (
              <Link to="/notifications" className={`sidebar-link hide-on-mobile ${isActive('/notifications') ? 'active' : ''}`}>
                <span className="sidebar-icon"><Bell size={20} /></span>
                <span className="sidebar-label">Notifications</span>
                {unreadCount > 0 && <span className="sidebar-badge">{unreadCount}</span>}
              </Link>
            )}

            {!isStaff && (
              <Link to="/ai-trainer" className={`sidebar-link ${isActive('/ai-trainer') ? 'active' : ''}`}>
                <span className="sidebar-icon"><Dumbbell size={20} /></span>
                <span className="sidebar-label">Workout Hub</span>
              </Link>
            )}

            {!isStaff && (
              <Link to="/your-gym" className={`sidebar-link hide-on-mobile ${isActive('/your-gym') ? 'active' : ''}`}>
                <span className="sidebar-icon"><Building2 size={20} /></span>
                <span className="sidebar-label">Your Gym</span>
              </Link>
            )}

            {!isStaff && (
              <Link to="/explore" className={`sidebar-link hide-on-mobile ${isActive('/explore') ? 'active' : ''}`}>
                <span className="sidebar-icon"><Compass size={20} /></span>
                <span className="sidebar-label">Explore Gyms</span>
              </Link>
            )}

            {/* Direct Staff Portal Access */}
            {isGymTrainer && (
              <Link to="/gym-trainer" className={`sidebar-link ${isActive('/gym-trainer') ? 'active' : ''}`}>
                <span className="sidebar-icon"><UserCheck size={20} /></span>
                <span className="sidebar-label">Trainer Portal</span>
              </Link>
            )}

            {isGymOwner && (
              <Link to="/gym-owner" className={`sidebar-link ${isActive('/gym-owner') ? 'active' : ''}`}>
                <span className="sidebar-icon"><Building2 size={20} /></span>
                <span className="sidebar-label">Owner Portal</span>
              </Link>
            )}

            {isFitnessInstructor && (
              <Link to="/fitness-instructor" className={`sidebar-link ${isActive('/fitness-instructor') ? 'active' : ''}`}>
                <span className="sidebar-icon"><Activity size={20} /></span>
                <span className="sidebar-label">Instructor Portal</span>
              </Link>
            )}

            {isStoreManager && (
              <Link to="/store-manager" className={`sidebar-link ${isActive('/store-manager') ? 'active' : ''}`}>
                <span className="sidebar-icon"><ShoppingBag size={20} /></span>
                <span className="sidebar-label">Store Manager</span>
              </Link>
            )}

            {isAdmin && (
              <Link to="/admin" className={`sidebar-link ${isActive('/admin') ? 'active' : ''}`}>
                <span className="sidebar-icon"><Shield size={20} /></span>
                <span className="sidebar-label">Admin Portal</span>
              </Link>
            )}

            {isModerator && (
              <Link to="/moderator" className={`sidebar-link ${isActive('/moderator') ? 'active' : ''}`}>
                <span className="sidebar-icon"><ShieldAlert size={20} /></span>
                <span className="sidebar-label">Moderator Hub</span>
              </Link>
            )}

            <Link to="/store" className={`sidebar-link hide-on-mobile ${isActive('/store') ? 'active' : ''}`}>
              <span className="sidebar-icon"><ShoppingBag size={20} /></span>
              <span className="sidebar-label">Store</span>
            </Link>

            {/* Menu Button (Desktop & Mobile) */}
            <div className="sidebar-popover-wrapper" ref={menuPopoverRef}>
              <button 
                type="button" 
                className={`sidebar-link ${showMenuPopover ? 'active' : ''}`}
                onClick={() => {
                  setShowMenuPopover(prev => !prev);
                  setShowProfilePopover(false);
                }}
                title="More Options"
              >
                <span className="sidebar-icon"><MenuIcon size={20} /></span>
                <span className="sidebar-label">Menu</span>
              </button>

              {showMenuPopover && (
                <div className="sidebar-popover desktop-only-popover">
                  {/* Your Gym (Mobile shortcut) */}
                  {!isStaff && (
                    <Link to="/your-gym" className="popover-item show-on-mobile-flex" onClick={() => setShowMenuPopover(false)}>
                      <Building2 size={18} color="var(--primary-accent)" />
                      <span>Your Gym</span>
                    </Link>
                  )}

                  {/* Messages (Mobile shortcut) */}
                  {isLoggedIn && (
                    <Link to="/messages" className="popover-item show-on-mobile-flex" onClick={() => setShowMenuPopover(false)}>
                      <MessageSquare size={18} color="#3b82f6" />
                      <span>Messages</span>
                      {unreadChatCount > 0 && <span className="sidebar-badge" style={{ marginLeft: 'auto' }}>{unreadChatCount}</span>}
                    </Link>
                  )}

                  {/* Notifications (Mobile shortcut) */}
                  {isLoggedIn && (
                    <Link to="/notifications" className="popover-item show-on-mobile-flex" onClick={() => setShowMenuPopover(false)}>
                      <Bell size={18} color="#f59e0b" />
                      <span>Notifications</span>
                      {unreadCount > 0 && <span className="sidebar-badge" style={{ marginLeft: 'auto' }}>{unreadCount}</span>}
                    </Link>
                  )}

                  {/* Theme Switcher */}
                  <button 
                    type="button" 
                    className="popover-item"
                    onClick={() => {
                      toggleTheme();
                      setShowMenuPopover(false);
                    }}
                  >
                    {theme === 'dark' ? <Sun size={18} color="#f59e0b" /> : <Moon size={18} color="#3b82f6" />}
                    <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                  </button>

                  {/* League Rankings (Trainee/User only) */}
                  {!isStaff && (
                    <Link to="/rankings" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                      <Crown size={18} color="#f59e0b" />
                      <span>League Rankings</span>
                    </Link>
                  )}

                  {/* Community Events */}
                  <Link to="/events" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                    <Calendar size={18} color="#10b981" />
                    <span>Events</span>
                  </Link>

                  {/* Store Link */}
                  <Link to="/store" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                    <ShoppingBag size={18} color="var(--primary-accent)" />
                    <span>GymSync Store</span>
                  </Link>

                  {/* Settings (App Settings for Guest & User; Security locked for Guest) */}
                  <Link to="/settings" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                    <Settings size={18} />
                    <span>{isGuest ? 'App Settings' : 'Settings & Privacy'}</span>
                  </Link>

                  {/* Help & Support Hub */}
                  <button 
                    type="button" 
                    className="popover-item"
                    onClick={() => {
                      setShowComplaintHub(true);
                      setShowMenuPopover(false);
                    }}
                  >
                    <LifeBuoy size={18} color="#ef4444" />
                    <span>Help & Support</span>
                  </button>

                  {/* Role Specific Management Panels if staff */}
                  {isLoggedIn && isStaff && (
                    <>
                      <div className="popover-divider" />
                      {isAdmin && (
                        <Link to="/admin" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                          <Shield size={18} color="var(--primary-accent)" />
                          <span>Admin Portal</span>
                        </Link>
                      )}
                      {isModerator && (
                        <Link to="/moderator" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                          <ShieldAlert size={18} color="#f59e0b" />
                          <span>Moderation Hub</span>
                        </Link>
                      )}
                      {isGymOwner && (
                        <Link to="/gym-owner" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                          <Building2 size={18} color="#8b5cf6" />
                          <span>Gym Owner Panel</span>
                        </Link>
                      )}
                      {isFitnessInstructor && (
                        <Link to="/fitness-instructor" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                          <Activity size={18} color="#10b981" />
                          <span>Instructor Panel</span>
                        </Link>
                      )}
                      {isGymTrainer && (
                        <Link to="/gym-trainer" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                          <UserCheck size={18} color="#3b82f6" />
                          <span>Trainer Panel</span>
                        </Link>
                      )}
                      {isStoreManager && (
                        <Link to="/store-manager" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                          <ShoppingBag size={18} color="#f59e0b" />
                          <span>Store Manager</span>
                        </Link>
                      )}
                    </>
                  )}

                  {/* Mobile Profile & Logout */}
                  {isLoggedIn ? (
                    <div className="show-on-mobile-flex" style={{ flexDirection: 'column', gap: '4px' }}>
                      <div className="popover-divider" />
                      <Link to="/profile" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                        <UserIcon size={18} color="var(--primary-accent)" />
                        <span>My Profile ({userName})</span>
                      </Link>
                      <button type="button" className="popover-item danger" onClick={handleLogout}>
                        <LogOut size={18} color="#ef4444" />
                        <span>Log Out</span>
                      </button>
                    </div>
                  ) : (
                    <div className="show-on-mobile-flex" style={{ flexDirection: 'column', gap: '4px' }}>
                      <div className="popover-divider" />
                      <Link to="/login" className="popover-item" onClick={() => setShowMenuPopover(false)}>
                        <LogIn size={18} color="var(--primary-accent)" />
                        <span>Log In</span>
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Bottom: Profile Trigger & Popover */}
        <div className="sidebar-bottom">
          {!isGuest ? (
            <div className="sidebar-popover-wrapper" ref={profilePopoverRef}>
              <button 
                type="button" 
                className="sidebar-profile-btn"
                onClick={() => {
                  setShowProfilePopover(prev => !prev);
                  setShowMenuPopover(false);
                }}
              >
                <div className="sidebar-profile-left">
                  <UserAvatar src={profilePic || user?.profilePic} name={userName} size={34} />
                  <div className="sidebar-profile-details">
                    <span className="sidebar-profile-name">{userName}</span>
                    <span className="sidebar-profile-role">{userRole}</span>
                  </div>
                </div>
                <ChevronUp size={16} className="sidebar-profile-arrow" style={{ color: 'var(--text-secondary)' }} />
              </button>

              {/* Profile Popover with View Profile & Logout */}
              {showProfilePopover && (
                <div className="sidebar-popover">
                  <Link 
                    to="/profile" 
                    className="popover-item"
                    onClick={() => setShowProfilePopover(false)}
                  >
                    <UserIcon size={18} color="var(--primary-accent)" />
                    <span>View Profile</span>
                  </Link>

                  {isGymTrainer && (
                    <Link 
                      to="/gym-trainer" 
                      className="popover-item"
                      onClick={() => setShowProfilePopover(false)}
                    >
                      <UserCheck size={18} color="#3b82f6" />
                      <span>Trainer Portal</span>
                    </Link>
                  )}

                  <div className="popover-divider" />

                  <button 
                    type="button" 
                    className="popover-item danger"
                    onClick={handleLogout}
                  >
                    <LogOut size={18} color="#ef4444" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <Link to="/profile" className="sidebar-link" style={{ justifyContent: 'flex-start' }}>
                <UserIcon size={18} color="var(--primary-accent)" />
                <span className="sidebar-label">Guest Profile</span>
              </Link>
              <Link to="/login" className="sidebar-link active" style={{ justifyContent: 'center' }}>
                <LogIn size={18} />
                <span className="sidebar-label">Log In</span>
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Up Menu Drawer Container */}
      {showMenuPopover && (
        <div className="mobile-menu-drawer-backdrop" onClick={() => setShowMenuPopover(false)}>
          <div className="mobile-menu-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-menu-drawer-handle" />
            <div className="mobile-menu-header">
              <div className="mobile-menu-header-left">
                <div className="mobile-menu-brand-mini">
                  <Dumbbell size={13} color="var(--text-secondary)" />
                  <span>GymSync</span>
                </div>
                <span className="mobile-menu-header-title">Menu</span>
              </div>
              <button
                type="button"
                className="mobile-menu-close-btn"
                onClick={() => setShowMenuPopover(false)}
                title="Close"
                aria-label="Close Menu"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mobile-menu-content">
              {/* ACCOUNT & GYM */}
              <div className="mobile-menu-section">
                <div className="mobile-menu-section-label">ACCOUNT &amp; GYM</div>

                <button
                  type="button"
                  className="mobile-menu-item"
                  onClick={() => handleMenuNavigate('/profile')}
                >
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(59, 130, 246, 0.14)' }}>
                    <UserIcon size={18} color="#3b82f6" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">My Profile</span>
                    <span className="mobile-menu-item-sub">
                      {isLoggedIn ? 'View personal account' : 'View local profile & bio'}
                    </span>
                  </div>
                  <ChevronRight size={16} className="mobile-menu-chevron" />
                </button>

                {!isStaff && (
                  <button
                    type="button"
                    className="mobile-menu-item"
                    onClick={() => handleMenuNavigate('/your-gym')}
                  >
                    <div className="mobile-menu-item-icon" style={{ background: 'rgba(139, 92, 246, 0.14)' }}>
                      <Building2 size={18} color="#8b5cf6" />
                    </div>
                    <div className="mobile-menu-item-info">
                      <span className="mobile-menu-item-title">Your Gym</span>
                      <span className="mobile-menu-item-sub">Plans, access &amp; attendance</span>
                    </div>
                    <ChevronRight size={16} className="mobile-menu-chevron" />
                  </button>
                )}

                <button
                  type="button"
                  className="mobile-menu-item"
                  onClick={() => handleMenuNavigate(isLoggedIn ? '/messages' : '/login')}
                >
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(99, 102, 241, 0.14)' }}>
                    <MessageSquare size={18} color="#6366f1" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">Messages</span>
                    <span className="mobile-menu-item-sub">
                      {isLoggedIn ? 'Direct chats & conversations' : 'Sign in to chat with people'}
                    </span>
                  </div>
                  {isLoggedIn && unreadChatCount > 0 ? (
                    <span className="sidebar-badge">{unreadChatCount}</span>
                  ) : isLoggedIn ? (
                    <ChevronRight size={16} className="mobile-menu-chevron" />
                  ) : (
                    <Lock size={15} className="mobile-menu-chevron" />
                  )}
                </button>
              </div>

              {/* FITNESS & COMMUNITY (Hidden for StoreManager) */}
              {!isStoreManager && (
              <div className="mobile-menu-section">
                <div className="mobile-menu-section-label">FITNESS &amp; COMMUNITY</div>

                {!isStaff && (
                  <button
                    type="button"
                    className="mobile-menu-item"
                    onClick={() => handleMenuNavigate('/rankings')}
                  >
                    <div className="mobile-menu-item-icon" style={{ background: 'rgba(234, 179, 8, 0.16)' }}>
                      <Trophy size={18} color="#eab308" />
                    </div>
                    <div className="mobile-menu-item-info">
                      <span className="mobile-menu-item-title">League Rankings</span>
                      <span className="mobile-menu-item-sub">Leaderboards &amp; ranking</span>
                    </div>
                    <ChevronRight size={16} className="mobile-menu-chevron" />
                  </button>
                )}

                <button
                  type="button"
                  className="mobile-menu-item"
                  onClick={() => handleMenuNavigate('/events')}
                >
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(16, 185, 129, 0.14)' }}>
                    <Calendar size={18} color="#10b981" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">Events &amp; Challenges</span>
                    <span className="mobile-menu-item-sub">Community workouts &amp; group runs</span>
                  </div>
                  <ChevronRight size={16} className="mobile-menu-chevron" />
                </button>

                <button
                  type="button"
                  className="mobile-menu-item"
                  onClick={() => handleMenuNavigate('/search')}
                >
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(6, 182, 212, 0.14)' }}>
                    <Search size={18} color="#06b6d4" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">Global Search</span>
                    <span className="mobile-menu-item-sub">Find users, gyms, posts &amp; programs</span>
                  </div>
                  <ChevronRight size={16} className="mobile-menu-chevron" />
                </button>
              </div>
              )}

              {/* EXPLORE & SHOP */}
              <div className="mobile-menu-section">
                <div className="mobile-menu-section-label">EXPLORE &amp; SHOP</div>

                {!isStaff && (
                  <button
                    type="button"
                    className="mobile-menu-item"
                    onClick={() => handleMenuNavigate('/explore')}
                  >
                    <div className="mobile-menu-item-icon" style={{ background: 'rgba(16, 185, 129, 0.14)' }}>
                      <MapPin size={18} color="#10b981" />
                    </div>
                    <div className="mobile-menu-item-info">
                      <span className="mobile-menu-item-title">Explore Partner Gyms</span>
                      <span className="mobile-menu-item-sub">Find facilities &amp; gyms near you</span>
                    </div>
                    <ChevronRight size={16} className="mobile-menu-chevron" />
                  </button>
                )}

                <button
                  type="button"
                  className="mobile-menu-item"
                  onClick={() => handleMenuNavigate('/store')}
                >
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(59, 130, 246, 0.14)' }}>
                    <ShoppingBag size={18} color="#3b82f6" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">GymSync Store</span>
                    <span className="mobile-menu-item-sub">Supplements, gear &amp; apparel</span>
                  </div>
                  <ChevronRight size={16} className="mobile-menu-chevron" />
                </button>
              </div>

              {/* STAFF PORTALS */}
              {isLoggedIn && isStaff && (
                <div className="mobile-menu-section">
                  <div className="mobile-menu-section-label">STAFF PORTALS</div>
                  {isAdmin && (
                    <button type="button" className="mobile-menu-item" onClick={() => handleMenuNavigate('/admin')}>
                      <div className="mobile-menu-item-icon" style={{ background: 'rgba(59, 130, 246, 0.14)' }}><Shield size={18} color="#3b82f6" /></div>
                      <div className="mobile-menu-item-info"><span className="mobile-menu-item-title">Admin Portal</span></div>
                      <ChevronRight size={16} className="mobile-menu-chevron" />
                    </button>
                  )}
                  {isModerator && (
                    <button type="button" className="mobile-menu-item" onClick={() => handleMenuNavigate('/moderator')}>
                      <div className="mobile-menu-item-icon" style={{ background: 'rgba(245, 158, 11, 0.14)' }}><ShieldAlert size={18} color="#f59e0b" /></div>
                      <div className="mobile-menu-item-info"><span className="mobile-menu-item-title">Moderation Hub</span></div>
                      <ChevronRight size={16} className="mobile-menu-chevron" />
                    </button>
                  )}
                  {isGymOwner && (
                    <button type="button" className="mobile-menu-item" onClick={() => handleMenuNavigate('/gym-owner')}>
                      <div className="mobile-menu-item-icon" style={{ background: 'rgba(139, 92, 246, 0.14)' }}><Building2 size={18} color="#8b5cf6" /></div>
                      <div className="mobile-menu-item-info"><span className="mobile-menu-item-title">Gym Owner Panel</span></div>
                      <ChevronRight size={16} className="mobile-menu-chevron" />
                    </button>
                  )}
                  {isFitnessInstructor && (
                    <button type="button" className="mobile-menu-item" onClick={() => handleMenuNavigate('/fitness-instructor')}>
                      <div className="mobile-menu-item-icon" style={{ background: 'rgba(16, 185, 129, 0.14)' }}><Activity size={18} color="#10b981" /></div>
                      <div className="mobile-menu-item-info"><span className="mobile-menu-item-title">Instructor Panel</span></div>
                      <ChevronRight size={16} className="mobile-menu-chevron" />
                    </button>
                  )}
                  {isGymTrainer && (
                    <button type="button" className="mobile-menu-item" onClick={() => handleMenuNavigate('/gym-trainer')}>
                      <div className="mobile-menu-item-icon" style={{ background: 'rgba(59, 130, 246, 0.14)' }}><UserCheck size={18} color="#3b82f6" /></div>
                      <div className="mobile-menu-item-info"><span className="mobile-menu-item-title">Trainer Panel</span></div>
                      <ChevronRight size={16} className="mobile-menu-chevron" />
                    </button>
                  )}
                  {isStoreManager && (
                    <button type="button" className="mobile-menu-item" onClick={() => handleMenuNavigate('/store-manager')}>
                      <div className="mobile-menu-item-icon" style={{ background: 'rgba(245, 158, 11, 0.14)' }}><ShoppingBag size={18} color="#f59e0b" /></div>
                      <div className="mobile-menu-item-info"><span className="mobile-menu-item-title">Store Manager</span></div>
                      <ChevronRight size={16} className="mobile-menu-chevron" />
                    </button>
                  )}
                </div>
              )}

              {/* PREFERENCES & SUPPORT */}
              <div className="mobile-menu-section">
                <div className="mobile-menu-section-label">PREFERENCES &amp; SUPPORT</div>

                <button
                  type="button"
                  className="mobile-menu-item"
                  onClick={toggleTheme}
                >
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(99, 102, 241, 0.14)' }}>
                    {theme === 'dark' ? <Moon size={18} color="#6366f1" /> : <Sun size={18} color="#6366f1" />}
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">Dark Mode</span>
                    <span className="mobile-menu-item-sub">Appearance and theme</span>
                  </div>
                  <div className={`mobile-menu-switch ${theme === 'dark' ? 'on' : ''}`}>
                    <div className="mobile-menu-switch-thumb" />
                  </div>
                </button>

                <button
                  type="button"
                  className="mobile-menu-item"
                  onClick={() => handleMenuNavigate('/settings')}
                >
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(100, 116, 139, 0.14)' }}>
                    <Settings size={18} color="#64748b" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">{isGuest ? 'App Settings' : 'Settings & Privacy'}</span>
                    <span className="mobile-menu-item-sub">
                      {isGuest ? 'NEAT walk tracking & notifications' : 'Account & security settings'}
                    </span>
                  </div>
                  <ChevronRight size={16} className="mobile-menu-chevron" />
                </button>

                <button
                  type="button"
                  className="mobile-menu-item"
                  onClick={() => {
                    setShowComplaintHub(true);
                    setShowMenuPopover(false);
                  }}
                >
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(245, 158, 11, 0.16)' }}>
                    <HelpCircle size={18} color="#f59e0b" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">Help &amp; Support</span>
                    <span className="mobile-menu-item-sub">FAQ, contact &amp; support hub</span>
                  </div>
                  <ChevronRight size={16} className="mobile-menu-chevron" />
                </button>
              </div>

              {/* Log Out / Log In */}
              {isLoggedIn ? (
                <button type="button" className="mobile-menu-item danger" onClick={handleLogout}>
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(239, 68, 68, 0.14)' }}>
                    <LogOut size={18} color="#ef4444" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title" style={{ color: '#ef4444' }}>Log Out</span>
                    <span className="mobile-menu-item-sub">Sign out of your account</span>
                  </div>
                  <ChevronRight size={16} color="#ef4444" style={{ opacity: 0.7 }} />
                </button>
              ) : (
                <button type="button" className="mobile-menu-item" onClick={() => handleMenuNavigate('/login')}>
                  <div className="mobile-menu-item-icon" style={{ background: 'rgba(59, 130, 246, 0.14)' }}>
                    <LogIn size={18} color="#3b82f6" />
                  </div>
                  <div className="mobile-menu-item-info">
                    <span className="mobile-menu-item-title">Log In to GymSync</span>
                    <span className="mobile-menu-item-sub">Unlock cloud backup, chat &amp; store</span>
                  </div>
                  <ChevronRight size={16} className="mobile-menu-chevron" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ComplaintHubModal 
        isOpen={showComplaintHub} 
        onClose={() => setShowComplaintHub(false)} 
      />
    </>
  );
};

export default AppSidebar;

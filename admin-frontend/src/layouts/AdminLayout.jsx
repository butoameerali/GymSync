import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  Shield,
  BarChart2,
  Building,
  Users,
  ShoppingBag,
  ShieldAlert,
  MessageSquare,
  CreditCard,
  Megaphone,
  CheckSquare,
  FileText,
  LogOut,
  Dumbbell,
  Utensils,
  Activity,
  ShieldCheck,
  Settings2,
  Menu,
  X,
  Tag
} from 'lucide-react';

const NavCountBadge = ({ count, color = '#f59e0b' }) => {
  if (!count || count <= 0) return null;
  return (
    <span style={{
      marginLeft: 'auto',
      minWidth: '20px',
      height: '20px',
      padding: '0 6px',
      borderRadius: '999px',
      background: color,
      color: '#0b0f19',
      fontSize: '0.7rem',
      fontWeight: 800,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}>
      {count > 99 ? '99+' : count}
    </span>
  );
};

const AdminLayout = ({ children }) => {
  const { user, role, logout, authHeaders } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [badgeCounts, setBadgeCounts] = useState({
    pendingGymApprovals: 0,
    reportedPosts: 0,
    pendingComplaints: 0,
    pendingPayments: 0
  });

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const roleNormalized = (role || '').toLowerCase().replace(/_/g, '');
  const isSuperAdmin = roleNormalized === 'superadmin';
  const isAdmin = roleNormalized === 'admin' || isSuperAdmin;
  const isModerator = roleNormalized === 'complaintmoderator';
  const isInstructor = roleNormalized === 'fitnessinstructor';
  const isStoreManager = roleNormalized === 'storemanager';

  useEffect(() => {
    if (!isAdmin && !isModerator) return;
    let active = true;
    const loadCounts = async () => {
      try {
        const res = await fetch('/api/admin/stats', { headers: authHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        if (active && data) {
          setBadgeCounts({
            pendingGymApprovals: data.pendingGymApprovals || 0,
            reportedPosts: data.reportedPosts || 0,
            pendingComplaints: data.pendingComplaints || 0,
            pendingPayments: data.pendingPayments || 0
          });
        }
      } catch {
        // Non-blocking sidebar badges
      }
    };
    loadCounts();
    const timer = setInterval(loadCounts, 60000);
    return () => { active = false; clearInterval(timer); };
  }, [isAdmin, isModerator, authHeaders]);

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="admin-layout-container">
      {/* Mobile Sidebar Backdrop */}
      <div
        className={`admin-sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Isolated Admin Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-brand-logo">
            <Shield size={24} color="#3b82f6" />
            <span>GymSync Ops</span>
          </div>
          <span className="admin-badge">
            {isInstructor ? 'Fitness Trainer' : isModerator ? 'Moderator' : isStoreManager ? 'Store Manager' : (role || 'Staff')}
          </span>
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <div className="admin-user-badge-container">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: '#374151',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              color: '#60a5fa'
            }}>
              {(user?.name || 'A').charAt(0).toUpperCase()}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#f3f4f6', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                {user?.name || 'Administrator'}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                {user?.email || ''}
              </div>
            </div>
          </div>
        </div>

        <nav className="admin-nav">
          {isAdmin && (
            <NavLink
              to="/"
              end
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <BarChart2 size={18} />
              <span>Operational Metrics</span>
            </NavLink>
          )}

          {isStoreManager && (
            <>
              <NavLink
                to="/store-inventory"
                className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
              >
                <ShoppingBag size={18} />
                <span>Product Inventory</span>
              </NavLink>
              <NavLink
                to="/store-orders"
                className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
              >
                <FileText size={18} />
                <span>Order Processing</span>
              </NavLink>
            </>
          )}

          {/* Privileged Gym Verification & Multi-Branch Review */}
          {isAdmin && (
            <NavLink
              to="/gym-verifications"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Building size={18} />
              <span>Gym Verifications</span>
              <NavCountBadge count={badgeCounts.pendingGymApprovals} color="#f59e0b" />
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/users"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Users size={18} />
              <span>User & Role Governance</span>
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/app-config" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
              <Settings2 size={18} />
              <span>App Configuration</span>
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/store-oversight"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <ShoppingBag size={18} />
              <span>Store & Managers</span>
            </NavLink>
          )}

          {(isAdmin || isModerator) && (
            <NavLink
              to="/moderation"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <ShieldAlert size={18} />
              <span>Content Moderation</span>
              <NavCountBadge count={badgeCounts.reportedPosts} color="#ef4444" />
            </NavLink>
          )}

          {(isAdmin || isModerator) && (
            <NavLink
              to="/complaints"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <MessageSquare size={18} />
              <span>Complaints Queue</span>
              <NavCountBadge count={badgeCounts.pendingComplaints} color="#f59e0b" />
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/payments"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <CreditCard size={18} />
              <span>Payment Verifications</span>
              <NavCountBadge count={badgeCounts.pendingPayments} color="#34d399" />
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/discount-campaigns"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Tag size={18} />
              <span>Discount Campaigns</span>
            </NavLink>
          )}

          {(isAdmin || isInstructor) && (
            <NavLink
              to="/broadcast"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Megaphone size={18} />
              <span>{isInstructor ? 'Send Notifications' : 'Subscriber Broadcast'}</span>
            </NavLink>
          )}

          {(isAdmin || isInstructor) && (
            <NavLink
              to="/trainer-chat"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <MessageSquare size={18} />
              <span>Messages &amp; Chat</span>
            </NavLink>
          )}

          {(isAdmin || isInstructor) && (
            <NavLink
              to="/programs"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Dumbbell size={18} />
              <span>Workout Programs</span>
            </NavLink>
          )}

          {(isAdmin || isInstructor) && (
            <NavLink
              to="/exercise-library"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Activity size={18} />
              <span>Exercise Library</span>
            </NavLink>
          )}

          {(isAdmin || isInstructor) && (
            <NavLink
              to="/food-library"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Utensils size={18} />
              <span>Food Library</span>
            </NavLink>
          )}

          {(isAdmin || isInstructor) && (
            <NavLink
              to="/instructor-tasks"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <CheckSquare size={18} />
              <span>{isInstructor ? 'Tasks & Reports' : 'Trainer Tasks'}</span>
            </NavLink>
          )}

          {/* Security & 2-Step Verification for all staff */}
          <NavLink
            to="/security"
            className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
          >
            <ShieldCheck size={18} />
            <span>Security &amp; 2-Step</span>
          </NavLink>

          {isSuperAdmin && (
            <NavLink
              to="/audit-logs"
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <FileText size={18} />
              <span>Senior Audit Trail</span>
            </NavLink>
          )}
        </nav>
      </aside>

      {/* Main Administrative Viewport */}
      <div className="admin-main-viewport">
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              className="admin-mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#f3f4f6' }}>
              GymSync Operations Control
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Quick 2-Step Verification Link */}
            <NavLink
              to="/security"
              style={{
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: '6px',
                background: 'rgba(59, 130, 246, 0.1)',
                color: '#60a5fa',
                border: '1px solid rgba(59, 130, 246, 0.3)'
              }}
              title="Configure 2-Step Verification & Passwords"
            >
              <ShieldCheck size={14} />
              <span>2-Step Security</span>
            </NavLink>

            <span style={{
              fontSize: '0.78rem',
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: '6px',
              background: '#1f2937',
              color: '#93c5fd',
              border: '1px solid #374151'
            }}>
              {user?.name} ({role})
            </span>
            <button
              onClick={handleSignOut}
              className="btn-admin btn-admin-secondary"
              title="End session and log out"
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="admin-content-area">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Footprints,
  Lock,
  LogIn,
  Palette,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  User,
  UserX,
} from 'lucide-react';
import { toast } from 'react-toastify';
import ProfileSettingsPanel from '../Profile/ProfileSettingsPanel';
import CardDesignSettings from '../Profile/CardDesignSettings';
import ProfileVerifyEmailModal from '../Profile/ProfileVerifyEmailModal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import NotificationSettingsCard from '../../features/notifications/components/NotificationSettingsCard';
import NeatSettingsCard from '../../components/neat/NeatSettingsCard';
import GuestProfileSettingsCard from './GuestProfileSettingsCard';
import { isNeatEnabled } from '../../utils/neatStorage';

const mapMainTab = (sec) => {
  if (!sec) return 'profile';
  const s = sec.toLowerCase();
  if (s === 'card' || s === 'card-design') return 'card';
  if (s === 'neat' || s === 'tracker') return 'neat';
  if (s === 'notifications' || s === 'notification' || s === 'reminders') return 'notifications';
  if (s === 'security' || s === 'password' || s === 'privacy' || s === 'gdpr' || s === 'delete' || s === 'deactivate') {
    return 'security';
  }
  return 'profile';
};

const mapSecuritySubTab = (sec) => {
  if (!sec) return 'security';
  const s = sec.toLowerCase();
  if (s === 'privacy' || s === 'gdpr') return 'privacy';
  if (s === 'delete' || s === 'deactivate') return 'delete';
  return 'security';
};

const SettingsPage = () => {
  const { section } = useParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState(() => mapMainTab(section));
  const [securitySubTab, setSecuritySubTab] = useState(() => mapSecuritySubTab(section));
  const [neatOn, setNeatOn] = useState(() => isNeatEnabled());
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  const userName = localStorage.getItem('gymsync_user_name') || 'Member';
  const userRole = localStorage.getItem('gymsync_role') || 'User';
  const authToken = localStorage.getItem('gymsync_token') || '';
  const normalizedRole = (userRole || '').toLowerCase().replace(/[_\s]/g, '');
  const isGuest = normalizedRole === 'guest' || !authToken;
  const isStaff = ['admin', 'superadmin', 'complaintmoderator', 'gymowner', 'fitnessinstructor', 'gymtrainer', 'storemanager'].includes(normalizedRole);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Privacy state
  const [hideHealthData, setHideHealthData] = useState(
    () => localStorage.getItem('gymsync_privacy_hideHealth') === 'true'
  );

  // Deactivate & Delete Account modals
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [showDeactivateAccountModal, setShowDeactivateAccountModal] = useState(false);
  const [isDeactivatingAccount, setIsDeactivatingAccount] = useState(false);

  // Email Verification & OTP modal
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [verifyEmailInput, setVerifyEmailInput] = useState('');
  const [otpStep, setOtpStep] = useState(1);
  const [otpInput, setOtpInput] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  useEffect(() => {
    const syncNeat = () => setNeatOn(isNeatEnabled());
    window.addEventListener('gymsync-neat-updated', syncNeat);
    return () => window.removeEventListener('gymsync-neat-updated', syncNeat);
  }, []);

  useEffect(() => {
    if (section) {
      setActiveTab(mapMainTab(section));
      setSecuritySubTab(mapSecuritySubTab(section));
    }
  }, [section]);

  const handleSelectTab = (tab) => {
    setActiveTab(tab);
    window.history.replaceState(null, '', `/settings/${tab}`);
  };

  // Fetch current user settings & profile (for logged-in users)
  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const fetchUserData = async () => {
      try {
        setLoading(true);
        const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
        let res = await fetch(`/api/users/${encodeURIComponent(userName)}`, {
          headers,
          signal: controller.signal,
        });
        if (!res.ok && authToken) {
          res = await fetch('/api/auth/me', { headers, signal: controller.signal });
        }
        if (res.ok) {
          const data = await res.json();
          setUserData(data);
          if (data.email) setVerifyEmailInput(data.email);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('Error loading settings:', err);
        }
      } finally {
        clearTimeout(timeoutId);
        setLoading(false);
      }
    };
    if (!isGuest && userName) {
      fetchUserData();
    } else {
      clearTimeout(timeoutId);
      setLoading(false);
    }
    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [userName, authToken, isGuest]);

  const hasLocalPassword =
    userData?.hasPassword === true
      ? true
      : userData?.hasPassword === false
        ? false
        : !Boolean(userData?.isGoogleApproved);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    if ((hasLocalPassword && !currentPassword) || !newPassword || !confirmPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(hasLocalPassword ? { currentPassword, newPassword } : { newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Password update failed');
      const successMsg = data.message || (hasLocalPassword ? 'Password updated successfully.' : 'Password set successfully.');
      setPasswordMessage(successMsg);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setUserData((prev) => ({ ...(prev || {}), hasPassword: true }));
      toast.success(successMsg);
    } catch (err) {
      setPasswordError(err.message || 'Unable to update password.');
      toast.error(err.message || 'Unable to update password.');
    }
  };

  const handleDeactivateAccount = async (password) => {
    setIsDeactivatingAccount(true);
    try {
      const response = await fetch('/api/users/deactivate', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to deactivate account.');
      ['userInfo', 'gymsync_token', 'gymsync_role', 'gymsync_user_name'].forEach((k) =>
        localStorage.removeItem(k)
      );
      setShowDeactivateAccountModal(false);
      toast.info('Your account has been deactivated. You can reactivate anytime by logging back in.');
      setTimeout(() => {
        window.location.href = '/';
      }, 1200);
    } catch (err) {
      toast.error(err.message || 'Failed to deactivate account');
    } finally {
      setIsDeactivatingAccount(false);
    }
  };

  const handleDeleteAccount = async (password) => {
    setIsDeletingAccount(true);
    try {
      const response = await fetch('/api/users/me', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to delete account.');
      ['userInfo', 'gymsync_token', 'gymsync_role', 'gymsync_user_name'].forEach((k) =>
        localStorage.removeItem(k)
      );
      setShowDeleteAccountModal(false);
      toast.warning('Your account has been deleted.');
      setTimeout(() => {
        window.location.href = '/';
      }, 1500);
    } catch (err) {
      toast.error(err.message || 'Failed to delete account');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleSendEmailOtp = async (e) => {
    e.preventDefault();
    if (!verifyEmailInput.trim()) return;
    setIsSendingOtp(true);
    try {
      const res = await fetch('/api/users/send-verification-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ userName, email: verifyEmailInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to send OTP');
      toast.success(data.message || '6-digit OTP sent to your email address.');
      setOtpStep(2);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyEmailOtp = async (e) => {
    e.preventDefault();
    if (!otpInput.trim()) return;
    setIsVerifyingOtp(true);
    try {
      const res = await fetch('/api/users/verify-email-otp', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ userName, email: verifyEmailInput.trim(), otp: otpInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'OTP Verification failed');
      setUserData((prev) => ({
        ...(prev || {}),
        email: verifyEmailInput.trim(),
        isEmailVerified: true,
        isGoogleApproved: true,
      }));
      toast.success('Email authenticated & updated successfully!');
      setIsVerifyModalOpen(false);
      setOtpStep(1);
      setOtpInput('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: 'calc(100vh - 70px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <LoadingSpinner size="large" message="Loading settings..." />
      </div>
    );
  }

  const navItems = [
    { id: 'profile', label: 'Profile', icon: User },
    ...(!isStaff
      ? [
          { id: 'card', label: 'Card Design', icon: Palette },
          { id: 'neat', label: 'NEAT Tracker', icon: Footprints, badge: neatOn ? 'ON' : 'OFF' },
        ]
      : []),
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Lock, badge: isGuest ? 'Locked' : null },
  ];

  const effectiveTab = isStaff && (activeTab === 'card' || activeTab === 'neat') ? 'profile' : activeTab;

  return (
    <div className="settings-page">
      {/* Header */}
      <div className="settings-header">
        <div className="settings-header-left">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="settings-back-btn"
            title="Go Back"
          >
            <ArrowLeft size={17} />
          </button>
          <div>
            <h2 className="settings-title">
              <Settings size={20} color="var(--primary-accent)" /> Settings
            </h2>
            <span className="settings-subtitle">
              {isGuest
                ? 'Guest Mode • Local Device Settings'
                : isStaff
                ? 'Profile, Notifications & Security'
                : 'Profile, Card Design, NEAT Tracker, Notifications & Security'}
            </span>
          </div>
        </div>

        <Link to="/profile" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
          View Profile
        </Link>
      </div>

      {/* Main Responsive Layout */}
      <div className="settings-layout">
        {/* Mobile Horizontal Pills / Desktop Sidebar */}
        <nav className="settings-nav" aria-label="Settings Sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = effectiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`settings-nav-btn ${active ? 'active' : ''}`}
                onClick={() => handleSelectTab(item.id)}
              >
                <span className="settings-nav-btn-left">
                  <Icon size={17} />
                  <span>{item.label}</span>
                </span>
                {item.badge && <span className="settings-nav-badge">{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        {/* Active Section Content */}
        <section className="settings-content" aria-label="Settings Content">
          {effectiveTab === 'card' && !isStaff && (
            <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
              <CardDesignSettings
                userName={userName}
                userRole={userRole}
                bio={userData?.bioData || {}}
                profilePic={userData?.profilePic || localStorage.getItem(`gymsync_${userName.replace(/\s+/g, '_')}_pic`) || ''}
                userData={userData}
                stats={{ points: userData?.points || 0, streak: userData?.streak || 0 }}
                onProfileUpdate={(updatedUser) => setUserData((prev) => ({ ...(prev || {}), ...updatedUser }))}
                toast={toast}
              />
            </div>
          )}

          {effectiveTab === 'profile' && (
            isGuest ? (
              <GuestProfileSettingsCard />
            ) : (
              <ProfileSettingsPanel
                activeSettingSection="general"
                setActiveSettingSection={(sec) => handleSelectTab(mapMainTab(sec))}
                hideLeftNav
                userName={userName}
                userRole={userRole}
                userData={userData}
                currentPassword={currentPassword}
                setCurrentPassword={setCurrentPassword}
                newPassword={newPassword}
                setNewPassword={setNewPassword}
                confirmPassword={confirmPassword}
                setConfirmPassword={setConfirmPassword}
                passwordMessage={passwordMessage}
                passwordError={passwordError}
                handleChangePassword={handleChangePassword}
                hideHealthData={hideHealthData}
                setHideHealthData={setHideHealthData}
                bio={userData?.bioData || {}}
                stats={{}}
                history={[]}
                myPosts={[]}
                profilePic={userData?.profilePic || localStorage.getItem(`gymsync_${userName.replace(/\s+/g, '_')}_pic`) || ''}
                setShowDeleteAccountModal={setShowDeleteAccountModal}
                setShowDeactivateAccountModal={setShowDeactivateAccountModal}
                setVerifyEmailInput={setVerifyEmailInput}
                setIsVerifyModalOpen={setIsVerifyModalOpen}
                setOtpStep={setOtpStep}
                onProfileUpdate={(updatedUser) => setUserData((prev) => ({ ...(prev || {}), ...updatedUser }))}
                toast={toast}
              />
            )
          )}

          {effectiveTab === 'neat' && !isStaff && <NeatSettingsCard />}

          {effectiveTab === 'notifications' && <NotificationSettingsCard />}

          {effectiveTab === 'security' && (
            isGuest ? (
              <div className="settings-locked-box">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      background: 'rgba(148, 163, 184, 0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Lock size={22} color="#94a3b8" />
                  </div>
                  <div>
                    <h3 className="settings-card-title">Security Settings Locked</h3>
                    <p className="settings-card-desc">
                      Sign in with Google or Email to unlock account security controls.
                    </p>
                  </div>
                </div>

                <div className="settings-locked-items">
                  <div className="settings-locked-item">
                    <ShieldCheck size={15} color="#94a3b8" /> 2-Step Verification (2FA)
                  </div>
                  <div className="settings-locked-item">
                    <Lock size={15} color="#94a3b8" /> Change Account Password
                  </div>
                  <div className="settings-locked-item">
                    <Smartphone size={15} color="#94a3b8" /> Active Devices &amp; Sessions
                  </div>
                  <div className="settings-locked-item">
                    <Shield size={15} color="#94a3b8" /> Privacy &amp; Account Lifecycle
                  </div>
                </div>

                <Link
                  to="/login"
                  className="btn btn-primary"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <LogIn size={16} /> Sign In to Unlock Security
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div
                  className="settings-card"
                  style={{ padding: '10px', display: 'flex', gap: '8px', flexWrap: 'nowrap', overflowX: 'auto' }}
                >
                  <button
                    type="button"
                    onClick={() => setSecuritySubTab('security')}
                    className={`btn btn-sm ${securitySubTab === 'security' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <ShieldCheck size={14} /> 2FA &amp; Password
                  </button>
                  <button
                    type="button"
                    onClick={() => setSecuritySubTab('privacy')}
                    className={`btn btn-sm ${securitySubTab === 'privacy' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <Shield size={14} /> Privacy Controls
                  </button>
                  <button
                    type="button"
                    onClick={() => setSecuritySubTab('delete')}
                    className={`btn btn-sm ${securitySubTab === 'delete' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <UserX size={14} /> Deactivate / Delete
                  </button>
                </div>

                <ProfileSettingsPanel
                  activeSettingSection={securitySubTab}
                  setActiveSettingSection={(sec) => setSecuritySubTab(sec)}
                  hideLeftNav
                  userName={userName}
                  userRole={userRole}
                  userData={userData}
                  currentPassword={currentPassword}
                  setCurrentPassword={setCurrentPassword}
                  newPassword={newPassword}
                  setNewPassword={setNewPassword}
                  confirmPassword={confirmPassword}
                  setConfirmPassword={setConfirmPassword}
                  passwordMessage={passwordMessage}
                  passwordError={passwordError}
                  handleChangePassword={handleChangePassword}
                  hideHealthData={hideHealthData}
                  setHideHealthData={setHideHealthData}
                  bio={userData?.bioData || {}}
                  stats={{}}
                  history={[]}
                  myPosts={[]}
                  profilePic=""
                  setShowDeleteAccountModal={setShowDeleteAccountModal}
                  setShowDeactivateAccountModal={setShowDeactivateAccountModal}
                  setVerifyEmailInput={setVerifyEmailInput}
                  setIsVerifyModalOpen={setIsVerifyModalOpen}
                setOtpStep={setOtpStep}
                  onProfileUpdate={(updatedUser) => setUserData((prev) => ({ ...(prev || {}), ...updatedUser }))}
                  toast={toast}
                />
              </div>
            )
          )}
        </section>
      </div>

      {/* Email Verification & OTP Modal */}
      <ProfileVerifyEmailModal
        isOpen={isVerifyModalOpen}
        onClose={() => {
          setIsVerifyModalOpen(false);
          setOtpStep(1);
          setOtpInput('');
        }}
        otpStep={otpStep}
        setOtpStep={setOtpStep}
        verifyEmailInput={verifyEmailInput}
        setVerifyEmailInput={setVerifyEmailInput}
        otpInput={otpInput}
        setOtpInput={setOtpInput}
        isSendingOtp={isSendingOtp}
        isVerifyingOtp={isVerifyingOtp}
        handleSendEmailOtp={handleSendEmailOtp}
        handleVerifyEmailOtp={handleVerifyEmailOtp}
      />

      {/* Deactivate Account Modal */}
      <ConfirmDialog
        isOpen={showDeactivateAccountModal}
        onClose={() => setShowDeactivateAccountModal(false)}
        onConfirm={handleDeactivateAccount}
        title="Deactivate Account"
        message="Your profile and posts will be hidden from other members, while your workout history and data remain intact. You can reactivate anytime by logging back in."
        confirmText={isDeactivatingAccount ? 'Deactivating...' : 'Deactivate Account'}
        requirePassword={true}
        loading={isDeactivatingAccount}
      />

      {/* Delete Account Modal */}
      <ConfirmDialog
        isOpen={showDeleteAccountModal}
        onClose={() => setShowDeleteAccountModal(false)}
        onConfirm={handleDeleteAccount}
        title="Delete Account"
        message="Your profile will be unlisted immediately and your account will be deleted. If needed, you can restore it within 15 days by logging back in."
        confirmText={isDeletingAccount ? 'Deleting...' : 'Delete Account'}
        isDanger={true}
        requirePassword={true}
        loading={isDeletingAccount}
      />
    </div>
  );
};

export default SettingsPage;

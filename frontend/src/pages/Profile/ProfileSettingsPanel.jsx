import React, { useState, useEffect } from 'react';
import { 
  User, 
  Lock, 
  Shield, 
  Trash2, 
  DownloadCloud, 
  UserX, 
  Clock, 
  Edit3, 
  Save, 
  Compass, 
  MapPin, 
  Target, 
  FileText, 
  CheckCircle, 
  AlertOctagon, 
  Mail, 
  Key,
  X,
  ShieldCheck,
  Smartphone,
  LogOut,
  RefreshCw,
  Palette,
  Camera,
  ChevronRight
} from 'lucide-react';
import { can } from '../../config/permissions';
import Modal from '../../components/common/Modal';
import { getAuthHeaders } from '../../utils/roleUtils';
import CardDesignSettings from './CardDesignSettings';
import useMasterOptions from '../../hooks/useMasterOptions';

const DEFAULT_FITNESS_GOALS = [
  'Muscle Hypertrophy & Strength',
  'Weight Loss & Fat Burn',
  'Athletic Performance & Speed',
  'Endurance & Cardiovascular Health',
  'Functional Fitness & Mobility',
  'General Fitness & Wellness'
];

const ProfileSettingsPanel = ({
  activeSettingSection,
  setActiveSettingSection,
  userName,
  userRole,
  userData,
  currentPassword,
  setCurrentPassword,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  passwordMessage,
  passwordError,
  handleChangePassword,
  hideHealthData,
  setHideHealthData,
  bio,
  stats,
  history,
  myPosts,
  profilePic,
  setShowDeleteAccountModal,
  setShowDeactivateAccountModal,
  setVerifyEmailInput,
  setIsVerifyModalOpen,
  setOtpStep,
  onProfileUpdate,
  toast,
  hideLeftNav = false,
}) => {
  const [privacyPrefs, setPrivacyPrefs] = useState({
    isProfilePublic: userData?.privacySettings?.isProfilePublic ?? true,
    showActivityHistory: userData?.privacySettings?.showActivityHistory ?? true,
    showStats: userData?.privacySettings?.showStats ?? true,
    showHealthBio: userData?.privacySettings?.showHealthBio ?? !hideHealthData,
    showGymMembership: userData?.privacySettings?.showGymMembership ?? true,
    showPrograms: userData?.privacySettings?.showPrograms ?? true
  });
  const [savingPrivacyKey, setSavingPrivacyKey] = useState('');
  const fitnessGoals = useMasterOptions('fitnessGoals', DEFAULT_FITNESS_GOALS);

  useEffect(() => {
    if (userData?.privacySettings) {
      setPrivacyPrefs({
        isProfilePublic: userData.privacySettings.isProfilePublic ?? true,
        showActivityHistory: userData.privacySettings.showActivityHistory ?? true,
        showStats: userData.privacySettings.showStats ?? true,
        showHealthBio: userData.privacySettings.showHealthBio ?? true,
        showGymMembership: userData.privacySettings.showGymMembership ?? true,
        showPrograms: userData.privacySettings.showPrograms ?? true
      });
    }
  }, [userData?.privacySettings]);

  const handlePrivacyToggle = async (key, nextVal, label) => {
    const prevVal = privacyPrefs[key];
    setPrivacyPrefs(prev => ({ ...prev, [key]: nextVal }));
    if (key === 'showHealthBio') {
      const nextHide = !nextVal;
      setHideHealthData(nextHide);
      localStorage.setItem('gymsync_privacy_hideHealth', nextHide ? 'true' : 'false');
    }
    setSavingPrivacyKey(key);
    try {
      const res = await fetch('/api/users/privacy', {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ [key]: nextVal })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Privacy update failed');
      if (onProfileUpdate && data.privacySettings) {
        onProfileUpdate({ privacySettings: data.privacySettings });
      }
      toast.success(`${label} updated (${nextVal ? 'Public' : 'Private'}).`);
    } catch (err) {
      setPrivacyPrefs(prev => ({ ...prev, [key]: prevVal }));
      toast.error(err.message || 'Failed to save privacy preference.');
    } finally {
      setSavingPrivacyKey('');
    }
  };
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [formName, setFormName] = useState(userName || '');
  const [formCity, setFormCity] = useState(userData?.city || '');
  const [formCountry, setFormCountry] = useState(userData?.country || '');
  const [formGoal, setFormGoal] = useState(userData?.fitnessGoal || bio?.fitnessGoals || bio?.mainGoalArea || '');
  const [formBio, setFormBio] = useState(userData?.bio || '');
  const [formHeight, setFormHeight] = useState(bio?.height ? String(bio.height) : '');
  const [formWeight, setFormWeight] = useState(bio?.weight ? String(bio.weight) : '');
  const [formAge, setFormAge] = useState(bio?.age ? String(bio.age) : '');
  const [formGender, setFormGender] = useState(bio?.gender || 'Male');
  const [avatarPreview, setAvatarPreview] = useState(profilePic || userData?.profilePic || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [showNameSudoModal, setShowNameSudoModal] = useState(false);
  const [sudoPassword, setSudoPassword] = useState('');
  const [profileModal, setProfileModal] = useState(null); // 'name' | 'location' | 'bioSpecs' | 'goalBio'

  // 2FA & Session Security States
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(userData?.twoFactorEnabled || false);
  const [togglingTwoFactor, setTogglingTwoFactor] = useState(false);
  const [showTwoFactorVerify, setShowTwoFactorVerify] = useState(false);
  const [twoFactorConfirmText, setTwoFactorConfirmText] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [showAllSessions, setShowAllSessions] = useState(false);

  const isTrainee = userRole === 'User' || userRole === 'Guest';

  useEffect(() => {
    if (userData?.twoFactorEnabled !== undefined) {
      setTwoFactorEnabled(userData.twoFactorEnabled);
    }
  }, [userData]);

  useEffect(() => {
    if (activeSettingSection === 'security') {
      fetchSessions();
    }
  }, [activeSettingSection]);

  const fetchSessions = async () => {
    setLoadingSessions(true);
    try {
      const token = localStorage.getItem('gymsync_token') || '';
      const res = await fetch('/api/auth/sessions', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(Array.isArray(data.sessions) ? data.sessions : []);
      }
    } catch (err) {
      console.error('Failed to load sessions', err);
    } finally {
      setLoadingSessions(false);
    }
  };

  const [twoFactorMode, setTwoFactorMode] = useState(userData?.twoFactorMode || 'trusted_device');
  const [trustedDevices, setTrustedDevices] = useState([]);
  const [loadingTrustedDevices, setLoadingTrustedDevices] = useState(false);

  const fetchTrustedDevices = async () => {
    setLoadingTrustedDevices(true);
    try {
      const token = localStorage.getItem('gymsync_token') || '';
      const res = await fetch('/api/auth/trusted-devices', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTrustedDevices(Array.isArray(data.devices) ? data.devices : []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingTrustedDevices(false);
    }
  };

  useEffect(() => {
    if (userData?.twoFactorMode) setTwoFactorMode(userData.twoFactorMode);
  }, [userData?.twoFactorMode]);

  useEffect(() => {
    if (activeSettingSection === 'security' && twoFactorEnabled) {
      fetchTrustedDevices();
    }
  }, [activeSettingSection, twoFactorEnabled]);

  const handleUpdateTwoFactorMode = async (nextMode) => {
    setTogglingTwoFactor(true);
    try {
      const token = localStorage.getItem('gymsync_token') || '';
      const res = await fetch('/api/auth/two-factor', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ mode: nextMode })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update 2FA mode');
      setTwoFactorMode(data.twoFactorMode || nextMode);
      toast.success(data.message || '2FA verification mode updated.');
      if (nextMode === 'every_login') setTrustedDevices([]);
      if (onProfileUpdate) {
        onProfileUpdate({ ...userData, twoFactorMode: data.twoFactorMode || nextMode });
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingTwoFactor(false);
    }
  };

  const handleRemoveTrustedDevice = async (deviceId) => {
    try {
      const token = localStorage.getItem('gymsync_token') || '';
      const res = await fetch(`/api/auth/trusted-devices/${deviceId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to remove trusted device');
      setTrustedDevices((prev) => prev.filter((d) => String(d._id) !== String(deviceId)));
      toast.success('Trusted device removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleTwoFactor = async () => {
    const privilegedRoles = ['Admin', 'SuperAdmin', 'ComplaintModerator', 'FitnessInstructor'];
    if (privilegedRoles.includes(userRole) && twoFactorEnabled) {
      toast.warning('Two-factor authentication is strictly enforced for privileged staff.');
      return;
    }

    setTogglingTwoFactor(true);
    try {
      const token = localStorage.getItem('gymsync_token') || '';
      const res = await fetch('/api/auth/two-factor', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ enabled: !twoFactorEnabled })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update 2FA setting');

      setTwoFactorEnabled(data.twoFactorEnabled);
      toast.success(data.message || `Two-factor authentication ${data.twoFactorEnabled ? 'enabled' : 'disabled'}.`);
      if (onProfileUpdate) {
        onProfileUpdate({ ...userData, twoFactorEnabled: data.twoFactorEnabled });
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingTwoFactor(false);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    setRevokingSessionId(sessionId);
    try {
      const token = localStorage.getItem('gymsync_token') || '';
      const res = await fetch(`/api/auth/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to revoke session');

      toast.success('Session revoked successfully.');
      setSessions(prev => prev.filter(s => s._id !== sessionId));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRevokingSessionId(null);
    }
  };

  const handleRevokeAllOtherSessions = async () => {
    setRevokingOthers(true);
    try {
      const token = localStorage.getItem('gymsync_token') || '';
      const res = await fetch('/api/auth/sessions/revoke-others', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to revoke other sessions');

      toast.success(data.message || 'All other active sessions have been revoked.');
      fetchSessions();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRevokingOthers(false);
    }
  };

  useEffect(() => {
    if (userName) setFormName(userName);
    if (userData) {
      if (userData.city !== undefined) setFormCity(userData.city || '');
      if (userData.country !== undefined) setFormCountry(userData.country || '');
      if (userData.fitnessGoal !== undefined) setFormGoal(userData.fitnessGoal || '');
      if (userData.bio !== undefined) setFormBio(userData.bio || '');
      if (userData.profilePic) setAvatarPreview(userData.profilePic);
    }
    const b = userData?.bioData || bio;
    if (b) {
      if (b.height) setFormHeight(String(b.height));
      if (b.weight) setFormWeight(String(b.weight));
      if (b.age) setFormAge(String(b.age));
      if (b.gender) setFormGender(b.gender);
      if (!userData?.fitnessGoal && (b.mainGoalArea || b.fitnessGoals)) {
        setFormGoal(b.mainGoalArea || b.fitnessGoals);
      }
    }
    if (profilePic) setAvatarPreview(profilePic);
  }, [userName, userData, bio, profilePic]);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      setAvatarPreview(dataUrl);
      setUploadingAvatar(true);
      try {
        const token = localStorage.getItem('gymsync_token') || '';
        const res = await fetch('/api/users/profile-pic', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ profilePic: dataUrl, userName }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to update photo');
        const updatedPic = data.profilePic || data.url || dataUrl;
        setAvatarPreview(updatedPic);
        const userKey = (userName || 'Member').replace(/\s+/g, '_');
        localStorage.setItem(`gymsync_${userKey}_pic`, updatedPic);
        if (onProfileUpdate) onProfileUpdate({ profilePic: updatedPic });
        window.dispatchEvent(new Event('gymsync_user_updated'));
        toast.success('Profile photo updated!');
      } catch (err) {
        toast.error(err.message || 'Failed to upload photo');
      } finally {
        setUploadingAvatar(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const fallbackIpDetect = async () => {
    try {
      const res = await fetch('https://ipapi.co/json/');
      if (res.ok) {
        const data = await res.json();
        if (data.city) setFormCity(data.city);
        if (data.country_name) setFormCountry(data.country_name);
        toast.success(`Location detected: ${[data.city, data.country_name].filter(Boolean).join(', ')}`);
      } else {
        toast.error('Could not auto-detect location. Please enter manually.');
      }
    } catch (err) {
      toast.error('Could not auto-detect location. Please enter manually.');
    } finally {
      setIsDetectingLocation(false);
    }
  };

  const detectLocation = async () => {
    setIsDetectingLocation(true);
    try {
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            try {
              const { latitude, longitude } = pos.coords;
              const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
              if (res.ok) {
                const data = await res.json();
                const city = data.address?.city || data.address?.town || data.address?.village || data.address?.county || '';
                const country = data.address?.country || '';
                if (city) setFormCity(city);
                if (country) setFormCountry(country);
                toast.success(`Location detected: ${[city, country].filter(Boolean).join(', ')}`);
                setIsDetectingLocation(false);
                return;
              }
            } catch (e) {
              // fallback
            }
            fallbackIpDetect();
          },
          () => {
            fallbackIpDetect();
          },
          { timeout: 7000 }
        );
      } else {
        fallbackIpDetect();
      }
    } catch (e) {
      fallbackIpDetect();
    }
  };

  const executeSaveProfile = async (passwordForSudo = '') => {
    setIsSaving(true);
    try {
      const token = localStorage.getItem('gymsync_token') || '';
      const bodyPayload = {
        name: formName.trim(),
        city: formCity.trim(),
        country: formCountry.trim(),
        fitnessGoal: formGoal.trim(),
        bio: formBio.trim()
      };
      if (passwordForSudo) {
        bodyPayload.sudoPassword = passwordForSudo;
      }

      const res = await fetch('/api/users/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(bodyPayload)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update profile settings');

      // Also sync Physical Bio fields for Trainees
      let updatedBioData = userData?.bioData || bio || {};
      if (isTrainee && (formHeight || formWeight || formAge || formGender || formGoal)) {
        const bioPayload = {
          ...updatedBioData,
          ...(formHeight ? { height: Number(formHeight) } : {}),
          ...(formWeight ? { weight: Number(formWeight) } : {}),
          ...(formAge ? { age: Number(formAge) } : {}),
          ...(formGender ? { gender: formGender } : {}),
          ...(formGoal ? { mainGoalArea: formGoal.trim(), fitnessGoals: formGoal.trim() } : {}),
        };
        const bioRes = await fetch('/api/users/bio', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(bioPayload)
        });
        if (bioRes.ok) {
          const bioJson = await bioRes.json().catch(() => ({}));
          updatedBioData = bioJson.bioData || bioPayload;
        }
      }

      toast.success('Account profile updated successfully!');
      setIsEditingProfile(false);
      setProfileModal(null);
      setShowNameSudoModal(false);
      setSudoPassword('');

      if (onProfileUpdate && data.user) {
        onProfileUpdate({ ...data.user, bioData: updatedBioData });
      } else if (data.user?.name && data.user.name !== userName) {
        localStorage.setItem('gymsync_user_name', data.user.name);
        window.dispatchEvent(new Event('gymsync_user_updated'));
      }
    } catch (err) {
      toast.error(err.message || 'Error updating profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    if (!formName.trim()) {
      toast.error('Full Name cannot be empty.');
      return;
    }

    // If member is changing their name, require password verification for 2MFA
    if (formName.trim() !== userName) {
      setShowNameSudoModal(true);
      return;
    }

    await executeSaveProfile('');
  };

  const handleConfirmNameChange = async (e) => {
    e.preventDefault();
    if (!sudoPassword.trim()) {
      toast.error('Password is required to verify name change.');
      return;
    }
    await executeSaveProfile(sudoPassword.trim());
  };

  return (
    <div
      className="fb-settings-container"
      style={hideLeftNav ? { gridTemplateColumns: '1fr' } : undefined}
    >
      {/* Left Settings Nav */}
      {!hideLeftNav && (
        <div className="glass-panel fb-settings-nav">
          <button
            className={`fb-settings-nav-btn ${activeSettingSection === 'general' ? 'active' : ''}`}
            onClick={() => setActiveSettingSection('general')}
          >
            <User size={18} /> General Account
          </button>
          <button
            className={`fb-settings-nav-btn ${activeSettingSection === 'card' ? 'active' : ''}`}
            onClick={() => setActiveSettingSection('card')}
          >
            <Palette size={18} /> Card Design
          </button>
          <button
            className={`fb-settings-nav-btn ${activeSettingSection === 'security' ? 'active' : ''}`}
            onClick={() => setActiveSettingSection('security')}
          >
            <Lock size={18} /> Security &amp; Password
          </button>
          <button
            className={`fb-settings-nav-btn ${activeSettingSection === 'privacy' ? 'active' : ''}`}
            onClick={() => setActiveSettingSection('privacy')}
          >
            <Shield size={18} /> Privacy Controls
          </button>
          <button
            className={`fb-settings-nav-btn ${activeSettingSection === 'delete' ? 'active' : ''}`}
            onClick={() => setActiveSettingSection('delete')}
          >
            <UserX size={18} /> Deactivate or Delete
          </button>
        </div>
      )}

      {/* Right Settings Content Card */}
      <div className="glass-panel fb-settings-card">
        {activeSettingSection === 'card' && (
          <CardDesignSettings
            userName={userName}
            userRole={userRole}
            bio={bio}
            profilePic={profilePic}
            userData={userData}
            stats={stats}
            onProfileUpdate={onProfileUpdate}
            toast={toast}
          />
        )}

        {activeSettingSection === 'general' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Card 1: Profile Photo & Identity */}
            <div
              className="settings-card"
              style={{
                marginBottom: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  overflow: 'hidden',
                  background: 'rgba(37, 99, 235, 0.1)',
                  border: '2px solid rgba(37, 99, 235, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt={userName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <User size={26} color="var(--primary-accent)" />
                )}
              </div>
              <div style={{ flex: 1, minWidth: '180px' }}>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                  {userName}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {userData?.email || 'Manage your profile photo & account details'}
                </div>
              </div>
              <label
                className="btn btn-primary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: uploadingAvatar ? 'wait' : 'pointer', margin: 0 }}
              >
                <Camera size={14} /> {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarChange}
                  disabled={uploadingAvatar}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {/* Card 2: Clickable Profile Details (Each opens its own popup) */}
            <div className="settings-card" style={{ marginBottom: 0 }}>
              <h3 className="settings-card-title" style={{ margin: 0 }}>Profile &amp; Account Details</h3>
              <p className="settings-card-desc" style={{ marginBottom: '14px' }}>
                Tap any item to edit it in a popup.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* Full Name Row */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setProfileModal('name')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setProfileModal('name');
                    }
                  }}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--card-border)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                    <User size={18} color="var(--primary-accent)" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Full Name</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{userName}</div>
                    </div>
                  </div>
                  <ChevronRight size={16} color="var(--text-secondary)" />
                </div>

                {/* Email Row */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setVerifyEmailInput(userData?.isEmailVerified ? '' : (userData?.email || ''));
                    if (typeof setOtpStep === 'function') {
                      setOtpStep(userData?.isEmailVerified ? 0 : 1);
                    }
                    setIsVerifyModalOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setVerifyEmailInput(userData?.isEmailVerified ? '' : (userData?.email || ''));
                      if (typeof setOtpStep === 'function') {
                        setOtpStep(userData?.isEmailVerified ? 0 : 1);
                      }
                      setIsVerifyModalOpen(true);
                    }
                  }}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--card-border)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                    <Mail size={18} color="#38bdf8" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Email Address</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        {userData?.email || 'Not connected'}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        background: userData?.isEmailVerified ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                        color: userData?.isEmailVerified ? '#10b981' : '#f59e0b',
                      }}
                    >
                      {userData?.isEmailVerified ? 'Verified' : 'Verify'}
                    </span>
                    <ChevronRight size={16} color="var(--text-secondary)" />
                  </div>
                </div>

                {/* Location Row */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setProfileModal('location')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setProfileModal('location');
                    }
                  }}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--card-border)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                    <MapPin size={18} color="#f59e0b" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Location</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        {formCity || formCountry ? `${formCity}${formCity && formCountry ? ', ' : ''}${formCountry}` : (userData?.location || 'Not set')}
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} color="var(--text-secondary)" />
                </div>

                {/* Trainee-Only Rows: Physical Bio + Goal & Bio */}
                {isTrainee && (
                  <>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setProfileModal('bioSpecs')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setProfileModal('bioSpecs');
                        }
                      }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--card-border)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                        <Compass size={18} color="#10b981" />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Physical Bio</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            {[
                              formHeight ? `${formHeight} cm` : null,
                              formWeight ? `${formWeight} kg` : null,
                              formAge ? `${formAge} yrs` : null,
                              formGender || null,
                            ].filter(Boolean).join(' • ') || 'Tap to set height, weight & age'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight size={16} color="var(--text-secondary)" />
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setProfileModal('goalBio')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setProfileModal('goalBio');
                        }
                      }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--card-border)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                        <Target size={18} color="#a78bfa" />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Fitness Goal &amp; Bio</div>
                          <div
                            style={{
                              fontSize: '0.78rem',
                              color: 'var(--text-secondary)',
                              marginTop: '2px',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {formGoal || 'General Fitness'}{formBio ? ` • ${formBio}` : ''}
                          </div>
                        </div>
                      </div>
                      <ChevronRight size={16} color="var(--text-secondary)" />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Popup: Edit Full Name */}
            <Modal
              isOpen={profileModal === 'name'}
              onClose={() => setProfileModal(null)}
              title="Edit Full Name"
              maxWidth="420px"
            >
              <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: '14px' }}>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Changing your name requires password verification for security.
                </p>
                <div className="settings-field">
                  <label className="settings-label">Full Name</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="settings-input"
                    placeholder="Your Full Name"
                    required
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setProfileModal(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={isSaving}>
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            </Modal>

            {/* Popup: Edit Location */}
            <Modal
              isOpen={profileModal === 'location'}
              onClose={() => setProfileModal(null)}
              title="Edit Location"
              maxWidth="440px"
            >
              <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: '14px' }}>
                <div className="settings-form-grid">
                  <div className="settings-field">
                    <label className="settings-label">City</label>
                    <input
                      type="text"
                      value={formCity}
                      onChange={(e) => setFormCity(e.target.value)}
                      className="settings-input"
                      placeholder="e.g. Lahore"
                    />
                  </div>
                  <div className="settings-field">
                    <label className="settings-label">Country</label>
                    <input
                      type="text"
                      value={formCountry}
                      onChange={(e) => setFormCountry(e.target.value)}
                      className="settings-input"
                      placeholder="e.g. Pakistan"
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setProfileModal(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={isSaving}>
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            </Modal>

            {/* Popup: Edit Physical Bio */}
            <Modal
              isOpen={profileModal === 'bioSpecs'}
              onClose={() => setProfileModal(null)}
              title="Edit Physical Bio"
              maxWidth="460px"
            >
              <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: '14px' }}>
                <div className="settings-form-grid">
                  <div className="settings-field">
                    <label className="settings-label">Height (cm)</label>
                    <input
                      type="number"
                      min="100"
                      max="250"
                      value={formHeight}
                      onChange={(e) => setFormHeight(e.target.value)}
                      className="settings-input"
                      placeholder="175"
                    />
                  </div>
                  <div className="settings-field">
                    <label className="settings-label">Weight (kg)</label>
                    <input
                      type="number"
                      min="25"
                      max="300"
                      value={formWeight}
                      onChange={(e) => setFormWeight(e.target.value)}
                      className="settings-input"
                      placeholder="75"
                    />
                  </div>
                  <div className="settings-field">
                    <label className="settings-label">Age</label>
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={formAge}
                      onChange={(e) => setFormAge(e.target.value)}
                      className="settings-input"
                      placeholder="24"
                    />
                  </div>
                  <div className="settings-field">
                    <label className="settings-label">Gender</label>
                    <select
                      value={formGender}
                      onChange={(e) => setFormGender(e.target.value)}
                      className="settings-input"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setProfileModal(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={isSaving}>
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            </Modal>

            {/* Popup: Edit Fitness Goal & Bio */}
            <Modal
              isOpen={profileModal === 'goalBio'}
              onClose={() => setProfileModal(null)}
              title="Fitness Goal & Bio"
              maxWidth="460px"
            >
              <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: '14px' }}>
                <div className="settings-field">
                  <label className="settings-label">Primary Fitness Goal</label>
                  <select
                    value={formGoal}
                    onChange={(e) => setFormGoal(e.target.value)}
                    className="settings-input"
                  >
                    <option value="">-- Select Goal --</option>
                    {fitnessGoals.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="settings-field">
                  <label className="settings-label">About / Bio Summary</label>
                  <textarea
                    value={formBio}
                    onChange={(e) => setFormBio(e.target.value)}
                    className="settings-input"
                    rows={3}
                    placeholder="Tell other athletes about your fitness journey..."
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setProfileModal(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={isSaving}>
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            </Modal>

            {/* Sudo Password Confirmation Modal for Name Change */}
            {showNameSudoModal && (
              <div className="modal-overlay" style={{ zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setShowNameSudoModal(false)}>
                <div 
                  className="modal-content glass-panel" 
                  style={{ maxWidth: '420px', width: '90%', borderRadius: '16px', padding: '24px', background: 'var(--card-bg, #111827)' }}
                  onClick={e => e.stopPropagation()}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Key size={20} color="var(--primary-accent)" />
                      <h3 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.1rem' }}>2MFA Password Verification</h3>
                    </div>
                    <button onClick={() => setShowNameSudoModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                      <X size={18} />
                    </button>
                  </div>

                  <form onSubmit={handleConfirmNameChange} style={{ display: 'grid', gap: '14px' }}>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: 0, lineHeight: 1.5 }}>
                      Changing your account username from <strong>{userName}</strong> to <strong>{formName}</strong> requires password verification for security.
                    </p>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: '6px' }}>
                        Current Password *
                      </label>
                      <input
                        type="password"
                        required
                        value={sudoPassword}
                        onChange={e => setSudoPassword(e.target.value)}
                        placeholder="Enter your current password"
                        className="input-field"
                        autoFocus
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                      <button type="button" className="btn btn-outline" onClick={() => setShowNameSudoModal(false)} style={{ flex: 1 }}>
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary" disabled={isSaving} style={{ flex: 2 }}>
                        {isSaving ? 'Verifying...' : 'Confirm & Update Name'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {activeSettingSection === 'security' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {/* TWO-FACTOR AUTHENTICATION (2FA) */}
            <div style={{
              background: 'var(--card-bg)',
              padding: '24px',
              borderRadius: '14px',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: '210px' }}>
                  <div style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: twoFactorEnabled ? 'rgba(16, 185, 129, 0.15)' : 'rgba(148, 163, 184, 0.14)',
                    color: twoFactorEnabled ? '#10b981' : '#94a3b8'
                  }}>
                    <ShieldCheck size={22} />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-primary)', fontWeight: 700 }}>Two-Factor Email Verification (2FA)</h4>
                    <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.82rem', lineHeight: '1.4' }}>
                      Email OTP only (no authenticator app). Active only when turned ON.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setTwoFactorConfirmText('');
                    setShowTwoFactorVerify(true);
                  }}
                  disabled={togglingTwoFactor}
                  style={{
                    minWidth: '72px',
                    padding: '7px 16px',
                    borderRadius: '999px',
                    border: 'none',
                    background: twoFactorEnabled ? '#10b981' : 'var(--card-bg-light)',
                    color: twoFactorEnabled ? '#ffffff' : 'var(--text-secondary)',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  {twoFactorEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              {twoFactorEnabled && (
                <div style={{ marginTop: '18px', paddingTop: '16px', borderTop: '1px solid var(--card-border)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                      When to ask for Email OTP
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                      <button
                        type="button"
                        disabled={togglingTwoFactor}
                        onClick={() => handleUpdateTwoFactorMode('trusted_device')}
                        style={{
                          textAlign: 'left',
                          padding: '12px 14px',
                          borderRadius: '10px',
                          border: twoFactorMode === 'trusted_device' ? '1.5px solid #10b981' : '1px solid var(--card-border)',
                          background: twoFactorMode === 'trusted_device' ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Trust This Device</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                          {userRole === 'User'
                            ? 'No 30-day limit — stays trusted until you remove it.'
                            : 'Skip email OTP on trusted devices for 30 days.'}
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={togglingTwoFactor}
                        onClick={() => handleUpdateTwoFactorMode('every_login')}
                        style={{
                          textAlign: 'left',
                          padding: '12px 14px',
                          borderRadius: '10px',
                          border: twoFactorMode === 'every_login' ? '1.5px solid #3b82f6' : '1px solid var(--card-border)',
                          background: twoFactorMode === 'every_login' ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Every Login</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                          Always send a 6-digit email code on every sign-in.
                        </div>
                      </button>
                    </div>
                  </div>

                  {twoFactorMode === 'trusted_device' && (
                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        Trusted Devices ({trustedDevices.length})
                      </div>
                      {loadingTrustedDevices ? (
                        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Loading...</p>
                      ) : trustedDevices.length === 0 ? (
                        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          No trusted devices saved yet. Check "Trust this device" next time you enter an email OTP.
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {trustedDevices.map((d) => (
                            <div key={d._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '8px 12px', borderRadius: '8px', background: 'rgba(148,163,184,0.08)', fontSize: '0.82rem' }}>
                              <div>
                                <strong>{d.label || 'Trusted Browser'}</strong>
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                  Added {new Date(d.trustedAt).toLocaleDateString()} ·{' '}
                                  {d.expiresAt ? `Expires ${new Date(d.expiresAt).toLocaleDateString()}` : 'Never expires'}
                                </div>
                              </div>
                              <button type="button" className="btn btn-outline btn-sm" style={{ color: '#ef4444' }} onClick={() => handleRemoveTrustedDevice(d._id)}>
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <Modal
                isOpen={showTwoFactorVerify}
                onClose={() => {
                  setShowTwoFactorVerify(false);
                  setTwoFactorConfirmText('');
                }}
                title={`${twoFactorEnabled ? 'Disable' : 'Enable'} Two-Factor Authentication`}
                maxWidth="420px"
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Type <strong style={{ color: 'var(--text-primary)' }}>CONFIRM</strong> below to {twoFactorEnabled ? 'disable' : 'enable'} 2-Step Verification.
                  </p>
                  <input
                    type="text"
                    value={twoFactorConfirmText}
                    onChange={(e) => setTwoFactorConfirmText(e.target.value)}
                    placeholder="Type CONFIRM"
                    className="input-field"
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowTwoFactorVerify(false);
                        setTwoFactorConfirmText('');
                      }}
                      className="btn btn-outline"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={togglingTwoFactor || twoFactorConfirmText.trim().toUpperCase() !== 'CONFIRM'}
                      onClick={async () => {
                        await handleToggleTwoFactor();
                        setShowTwoFactorVerify(false);
                        setTwoFactorConfirmText('');
                      }}
                      className="btn btn-primary"
                    >
                      {togglingTwoFactor ? 'Updating...' : 'Confirm'}
                    </button>
                  </div>
                </div>
              </Modal>
            </div>

            {/* SET / CHANGE PASSWORD */}
            {(() => {
              const hasLocalPassword =
                userData?.hasPassword === true
                  ? true
                  : userData?.hasPassword === false
                    ? false
                    : !Boolean(userData?.isGoogleApproved);

              return (
                <div style={{
                  background: 'var(--card-bg)',
                  padding: '20px 24px',
                  borderRadius: '14px',
                  border: '1px solid var(--card-border)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h3 className="settings-card-title" style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Lock size={18} /> {hasLocalPassword ? 'Change Account Password' : 'Set Account Password'}
                      </h3>
                      <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                        {hasLocalPassword
                          ? 'Verify your current password before setting a new password.'
                          : 'You signed in with Google. Set a password if you also want to log in with email and password.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPasswordForm(true)}
                      className="btn btn-outline btn-sm"
                    >
                      {hasLocalPassword ? 'Update Password' : 'Set Password'}
                    </button>
                  </div>

                  <Modal
                    isOpen={showPasswordForm}
                    onClose={() => setShowPasswordForm(false)}
                    title={hasLocalPassword ? 'Change Account Password' : 'Set Account Password'}
                    maxWidth="440px"
                  >
                    <form onSubmit={handleChangePassword} style={{ display: 'grid', gap: '14px' }}>
                      {hasLocalPassword && (
                        <label>
                          Current Password
                          <input
                            type="password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Enter current password"
                            className="input-field"
                          />
                        </label>
                      )}
                      <label>
                        {hasLocalPassword ? 'New Password' : 'Password'}
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter password (min 8 characters)"
                          className="input-field"
                        />
                      </label>
                      <label>
                        {hasLocalPassword ? 'Confirm New Password' : 'Confirm Password'}
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Confirm password"
                          className="input-field"
                        />
                      </label>
                      {passwordError && <p style={{ color: '#ef4444', margin: 0, fontSize: '0.85rem' }}>{passwordError}</p>}
                      {passwordMessage && <p style={{ color: '#10b981', margin: 0, fontSize: '0.85rem' }}>{passwordMessage}</p>}
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                        <button
                          type="button"
                          onClick={() => setShowPasswordForm(false)}
                          className="btn btn-outline"
                        >
                          Cancel
                        </button>
                        <button type="submit" className="btn btn-primary">
                          {hasLocalPassword ? 'Update Password' : 'Set Password'}
                        </button>
                      </div>
                    </form>
                  </Modal>
                </div>
              );
            })()}

            {/* RECOGNIZED SESSIONS & ACTIVE DEVICES */}
            <div style={{
              background: 'var(--card-bg)',
              padding: '24px',
              borderRadius: '14px',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 className="settings-card-title" style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Smartphone size={18} color="var(--primary-accent)" /> Recognized Devices &amp; Active Sessions
                  </h3>
                  <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                    Manage sessions that have accessed your account. Revoke suspicious or lost devices immediately.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={fetchSessions}
                    disabled={loadingSessions}
                    className="btn btn-outline btn-sm"
                    title="Refresh Session List"
                  >
                    <RefreshCw size={14} className={loadingSessions ? 'spin' : ''} />
                  </button>
                  {sessions.length > 1 && (
                    <button
                      type="button"
                      onClick={handleRevokeAllOtherSessions}
                      disabled={revokingOthers}
                      className="btn btn-outline btn-sm"
                      style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                    >
                      <LogOut size={14} /> {revokingOthers ? 'Revoking...' : 'Revoke All Other Devices'}
                    </button>
                  )}
                </div>
              </div>

              {loadingSessions ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Loading active sessions...</p>
              ) : sessions.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>No recognized sessions found.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(showAllSessions ? sessions : sessions.slice(0, 3)).map(s => (
                    <div
                      key={s._id}
                      style={{
                        padding: '14px 16px',
                        borderRadius: '10px',
                        background: s.isCurrent ? 'rgba(59, 130, 246, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                        border: s.isCurrent ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid rgba(255, 255, 255, 0.06)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Smartphone size={20} color={s.isCurrent ? '#3b82f6' : '#94a3b8'} />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                              {typeof s.deviceInfo === 'string'
                                ? s.deviceInfo
                                : [s.deviceInfo?.browser, s.deviceInfo?.os || s.deviceInfo?.deviceType].filter(Boolean).join(' • ') || 'Web Browser'}
                            </span>
                            {s.isCurrent && (
                              <span style={{
                                background: 'rgba(59, 130, 246, 0.2)',
                                color: '#3b82f6',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '0.72rem',
                                fontWeight: 600
                              }}>
                                This Device
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            IP: {s.ip || (typeof s.deviceInfo === 'object' ? s.deviceInfo?.ip : '') || '127.0.0.1'} • Last active: {new Date(s.lastActive).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>

                      {!s.isCurrent && (
                        <button
                          type="button"
                          onClick={() => handleRevokeSession(s._id)}
                          disabled={revokingSessionId === s._id}
                          className="btn btn-outline btn-sm"
                          style={{
                            fontSize: '0.78rem',
                            color: '#ef4444',
                            borderColor: 'rgba(239, 68, 68, 0.3)',
                            padding: '4px 10px'
                          }}
                        >
                          {revokingSessionId === s._id ? 'Revoking...' : 'Revoke Access'}
                        </button>
                      )}
                    </div>
                  ))}
                  {sessions.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllSessions((v) => !v)}
                      className="btn btn-outline btn-sm"
                      style={{ alignSelf: 'flex-start', marginTop: '4px' }}
                    >
                      {showAllSessions ? 'Show Fewer Sessions' : `Show All (${sessions.length}) Sessions`}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeSettingSection === 'privacy' && (
          <div>
            <h3 className="settings-card-title" style={{ marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}><Shield size={20} color="var(--primary-accent)" /> Privacy Controls</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>Manage what other members can view on your public profile and export your stored data.</p>

            <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {[
                { key: 'isProfilePublic', label: 'Public Profile Visibility', desc: 'Allow other users to find your profile in Global Search and view your public records.' },
                { key: 'showActivityHistory', label: 'Public Workout & Exercise History', desc: 'Let visitors see your completed exercises, daily sessions, and workout records.' },
                { key: 'showPrograms', label: 'Public Active & Last Program', desc: 'Display your active and most recently completed workout program on your profile.' },
                { key: 'showStats', label: 'Public Stats & Streak', desc: 'Display your points, streak days, and total completed workouts.' },
                { key: 'showGymMembership', label: 'Show Gym Membership', desc: 'Display your joined gym name on your profile.' }
              ].map((item) => {
                const isOn = Boolean(privacyPrefs[item.key]);
                return (
                <div key={item.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--card-border)' }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.96rem' }}>{item.label}</h4>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    disabled={savingPrivacyKey === item.key}
                    onClick={() => handlePrivacyToggle(item.key, !isOn, item.label)}
                    style={{
                      minWidth: '72px',
                      padding: '7px 16px',
                      borderRadius: '999px',
                      border: 'none',
                      background: isOn ? '#10b981' : 'var(--card-bg-light)',
                      color: isOn ? '#ffffff' : 'var(--text-secondary)',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {isOn ? 'ON' : 'OFF'}
                  </button>
                </div>
                );
              })}

              {can(userRole, 'profile', 'health_bio_privacy') && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <div>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}><Lock size={16}/> Private Health Bio</h4>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>Hide your Height, Weight, and Health Bio data from your public profile.</p>
                  </div>
                  <button
                    type="button"
                    disabled={savingPrivacyKey === 'showHealthBio'}
                    onClick={() => handlePrivacyToggle('showHealthBio', !privacyPrefs.showHealthBio, 'Health Bio Privacy')}
                    style={{
                      minWidth: '72px',
                      padding: '7px 16px',
                      borderRadius: '999px',
                      border: 'none',
                      background: !privacyPrefs.showHealthBio ? '#10b981' : 'var(--card-bg-light)',
                      color: !privacyPrefs.showHealthBio ? '#ffffff' : 'var(--text-secondary)',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {!privacyPrefs.showHealthBio ? 'ON' : 'OFF'}
                  </button>
                </div>
              )}
            </div>

            <div style={{ background: 'var(--card-bg)', padding: '20px', borderRadius: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><DownloadCloud size={16}/> Download My Personal Data</h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '5px 0 0 0' }}>Export a JSON archive of your bio, workouts, and posts.</p>
                </div>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    const data = { bio, stats, history, myPosts, profilePic: !!profilePic };
                    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `GymSync_Data_${userName}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  Export JSON
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSettingSection === 'delete' && (
          <div style={{ display: 'grid', gap: '16px' }}>
            {/* Deactivate Account */}
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', padding: '20px', borderRadius: '12px' }}>
              <h3 className="settings-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--primary-accent)', margin: 0 }}>
                <UserX size={20} /> Deactivate Account
              </h3>
              <p style={{ color: 'var(--text-secondary)', marginTop: '8px', marginBottom: '14px', lineHeight: '1.5', fontSize: '0.9rem' }}>
                Temporarily pause your account. You can reactivate anytime by logging back in.
              </p>
              <button
                type="button"
                className="btn btn-outline"
                style={{ borderColor: 'var(--primary-accent)', color: 'var(--primary-accent)' }}
                onClick={() => setShowDeactivateAccountModal(true)}
              >
                Deactivate Account
              </button>
            </div>

            {/* Delete Account */}
            <div style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '20px', borderRadius: '12px' }}>
              <h3 className="settings-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#ef4444', margin: 0 }}>
                <Trash2 size={20} /> Delete Account
              </h3>
              <p style={{ color: 'var(--text-secondary)', marginTop: '8px', marginBottom: '14px', lineHeight: '1.5', fontSize: '0.9rem' }}>
                Permanently delete your account and remove your profile from GymSync.
              </p>
              <button
                type="button"
                className="btn"
                style={{ background: '#ef4444', color: '#fff', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                onClick={() => setShowDeleteAccountModal(true)}
              >
                <Trash2 size={16} /> Delete Account
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfileSettingsPanel;

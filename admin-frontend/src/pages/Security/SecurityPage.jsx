import React, { useState, useEffect } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { ShieldCheck, Lock, User, Edit2, Check, X, KeyRound } from 'lucide-react';
import { toast } from 'react-toastify';

const SecurityPage = () => {
  const { user, role, authHeaders } = useAdminAuth();

  const [displayName, setDisplayName] = useState(user?.name || '');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [loading2FA, setLoading2FA] = useState(true);
  const [toggling2FA, setToggling2FA] = useState(false);
  const [confirmEnableModal, setConfirmEnableModal] = useState(false);
  const [disableOtpStep, setDisableOtpStep] = useState(false);
  const [disableOtpCode, setDisableOtpCode] = useState('');

  // Password change state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const fetchSecurityDetails = async () => {
    try {
      setLoading2FA(true);
      const res = await fetch('/api/auth/me', { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setTwoFactorEnabled(Boolean(data.twoFactorEnabled));
        if (data.name) {
          setDisplayName(data.name);
          setNameDraft(data.name);
        }
      }
    } catch (err) {
      console.error('Failed to load security details:', err);
    } finally {
      setLoading2FA(false);
    }
  };

  useEffect(() => {
    fetchSecurityDetails();
  }, []);

  const handleSaveName = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed || trimmed.length < 2) {
      return toast.warning('Name must be at least 2 characters.');
    }
    try {
      setSavingName(true);
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ name: trimmed })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update name');

      setDisplayName(data.name);
      setEditingName(false);
      // Sync localStorage so sidebar updates on next read
      try {
        const stored = JSON.parse(localStorage.getItem('gymsync_admin_user') || '{}');
        localStorage.setItem('gymsync_admin_user', JSON.stringify({ ...stored, name: data.name }));
      } catch {}
      toast.success('Name updated successfully!');
    } catch (err) {
      toast.error(err.message || 'Failed to update name');
    } finally {
      setSavingName(false);
    }
  };

  const handleEnable2FA = async () => {
    try {
      setToggling2FA(true);
      const res = await fetch('/api/auth/two-factor', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ enabled: true })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to enable 2-Step Verification');
      setTwoFactorEnabled(true);
      setConfirmEnableModal(false);
      toast.success('2-Step Verification turned ON.');
    } catch (err) {
      toast.error(err.message || 'Failed to enable 2-Step Verification');
    } finally {
      setToggling2FA(false);
    }
  };

  const handleStartDisable2FA = async () => {
    if (['Admin', 'SuperAdmin'].includes(role)) {
      return toast.warning('2-Step Verification is mandatory for Admin accounts and cannot be turned off.');
    }
    try {
      setToggling2FA(true);
      const res = await fetch('/api/auth/two-factor', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ enabled: false, action: 'send_disable_otp' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to initiate 2-Step check');
      if (data.requiresOtp) {
        setDisableOtpStep(true);
        setDisableOtpCode('');
        toast.info(data.message || 'Verification code sent to your email.');
      }
    } catch (err) {
      toast.error(err.message || 'Could not start 2-Step verification');
    } finally {
      setToggling2FA(false);
    }
  };

  const handleConfirmDisable2FA = async (e) => {
    e.preventDefault();
    if (!disableOtpCode.trim()) return toast.warning('Enter the 6-digit verification code.');
    try {
      setToggling2FA(true);
      const res = await fetch('/api/auth/two-factor', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ enabled: false, otpCode: disableOtpCode.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Invalid verification code');
      setTwoFactorEnabled(false);
      setDisableOtpStep(false);
      setDisableOtpCode('');
      toast.success('2-Step Verification turned OFF.');
    } catch (err) {
      toast.error(err.message || 'Verification failed');
    } finally {
      setToggling2FA(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      return toast.warning('Please enter current and new passwords.');
    }
    if (newPassword !== confirmPassword) {
      return toast.warning('New password and confirm password do not match.');
    }
    if (newPassword.length < 6) {
      return toast.warning('New password must be at least 6 characters.');
    }

    try {
      setUpdatingPassword(true);
      const res = await fetch('/api/auth/change-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Password update failed');

      toast.success('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordForm(false);
    } catch (err) {
      toast.error(err.message || 'Could not change password');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const roleLabel = role === 'FitnessInstructor' ? 'Fitness Trainer' : (role || 'Staff');

  return (
    <div style={{ padding: '24px', maxWidth: '820px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#f8fafc', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ShieldCheck size={26} color="#3b82f6" /> Account &amp; Security Settings
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginTop: '6px' }}>
          Manage your profile name, password, and 2-Step Verification.
        </p>
      </div>

      {/* Unified Professional Settings List */}
      <div style={{
        background: '#111827',
        border: '1px solid #1f2937',
        borderRadius: '14px',
        overflow: 'hidden'
      }}>
        {/* 1. Profile Name Row with Edit Icon */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid #1f2937',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#60a5fa' }}>
              <User size={20} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>Display Name</div>
              {editingName ? (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    style={{
                      background: '#1e293b',
                      border: '1px solid #3b82f6',
                      borderRadius: '8px',
                      padding: '7px 12px',
                      color: '#f8fafc',
                      fontSize: '0.92rem',
                      minWidth: '220px'
                    }}
                  />
                  <button
                    onClick={handleSaveName}
                    disabled={savingName}
                    className="btn btn-primary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Check size={14} /> {savingName ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    onClick={() => { setEditingName(false); setNameDraft(displayName); }}
                    className="btn btn-outline btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <X size={14} /> Cancel
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '2px' }}>
                  <strong style={{ color: '#f8fafc', fontSize: '1rem' }}>{displayName || user?.name || 'Trainer'}</strong>
                  <button
                    onClick={() => { setNameDraft(displayName || user?.name || ''); setEditingName(true); }}
                    title="Edit Name"
                    style={{
                      background: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      color: '#93c5fd',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.75rem'
                    }}
                  >
                    <Edit2 size={13} /> Edit
                  </button>
                </div>
              )}
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '4px' }}>
                {user?.email || ''} • <span style={{ color: '#60a5fa' }}>{roleLabel}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Password Row */}
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #1f2937' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a78bfa' }}>
                <Lock size={20} />
              </div>
              <div>
                <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#f8fafc' }}>Password</div>
                <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Change your account password anytime (minimum 6 characters).</div>
              </div>
            </div>

            <button
              onClick={() => setShowPasswordForm(v => !v)}
              className="btn btn-outline btn-sm"
            >
              {showPasswordForm ? 'Close' : 'Change Password'}
            </button>
          </div>

          {showPasswordForm && (
            <form onSubmit={handleChangePassword} style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #1f2937', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <input
                type="password"
                placeholder="Current Password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '9px 12px', color: '#f8fafc', fontSize: '0.88rem' }}
              />
              <input
                type="password"
                placeholder="New Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '9px 12px', color: '#f8fafc', fontSize: '0.88rem' }}
              />
              <input
                type="password"
                placeholder="Confirm New Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '9px 12px', color: '#f8fafc', fontSize: '0.88rem' }}
              />
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={updatingPassword}>
                  {updatingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 3. 2-Step Verification Row */}
        <div style={{ padding: '20px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: twoFactorEnabled ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: twoFactorEnabled ? '#10b981' : '#f59e0b'
              }}>
                <KeyRound size={20} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.98rem', fontWeight: 700, color: '#f8fafc' }}>2-Step Verification</span>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    background: twoFactorEnabled ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                    color: twoFactorEnabled ? '#34d399' : '#f87171'
                  }}>
                    {loading2FA ? '...' : twoFactorEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '2px' }}>
                  Require a 6-digit email verification code when signing in.
                </div>
              </div>
            </div>

            {!twoFactorEnabled ? (
              <button
                onClick={() => setConfirmEnableModal(true)}
                disabled={toggling2FA || loading2FA}
                style={{
                  background: '#10b981',
                  color: '#000',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 16px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Turn ON
              </button>
            ) : (
              <button
                onClick={handleStartDisable2FA}
                disabled={toggling2FA || loading2FA}
                style={{
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#f87171',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  borderRadius: '8px',
                  padding: '8px 16px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Turn OFF
              </button>
            )}
          </div>

          {/* Confirmation Box when turning ON */}
          {confirmEnableModal && !twoFactorEnabled && (
            <div style={{
              marginTop: '16px',
              background: '#0f172a',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              borderRadius: '10px',
              padding: '14px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap'
            }}>
              <span style={{ fontSize: '0.86rem', color: '#e2e8f0' }}>
                Confirm turning <strong>ON</strong> 2-Step Verification? Next time you log in, a 6-digit code will be sent to <strong>{user?.email}</strong>.
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={() => setConfirmEnableModal(false)} className="btn btn-outline btn-sm">Cancel</button>
                <button onClick={handleEnable2FA} disabled={toggling2FA} className="btn btn-primary btn-sm">
                  {toggling2FA ? 'Enabling...' : 'Confirm & Turn ON'}
                </button>
              </div>
            </div>
          )}

          {/* 2-Step OTP Verification Box required to turn OFF */}
          {disableOtpStep && twoFactorEnabled && (
            <form
              onSubmit={handleConfirmDisable2FA}
              style={{
                marginTop: '16px',
                background: '#0f172a',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                borderRadius: '10px',
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ fontSize: '0.84rem', color: '#fde68a' }}>
                Enter the 6-digit code sent to <strong>{user?.email}</strong> to turn OFF 2-Step Verification:
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-digit OTP"
                  value={disableOtpCode}
                  onChange={(e) => setDisableOtpCode(e.target.value)}
                  style={{
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '7px 12px',
                    color: '#f8fafc',
                    fontSize: '0.9rem',
                    width: '130px',
                    letterSpacing: '2px'
                  }}
                />
                <button type="submit" disabled={toggling2FA} className="btn btn-primary btn-sm">
                  {toggling2FA ? 'Verifying...' : 'Verify & Turn OFF'}
                </button>
                <button type="button" onClick={() => setDisableOtpStep(false)} className="btn btn-outline btn-sm">
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default SecurityPage;

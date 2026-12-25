import React, { useState, useEffect } from 'react';
import Modal from '../../components/common/Modal';
import { getAuthHeaders } from '../../utils/roleUtils';

const ProfileVerifyEmailModal = ({
  isOpen,
  onClose,
  otpStep,
  setOtpStep,
  verifyEmailInput,
  setVerifyEmailInput,
  otpInput,
  setOtpInput,
  isSendingOtp,
  isVerifyingOtp,
  handleSendEmailOtp,
  handleVerifyEmailOtp,
}) => {
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isCheckingPassword, setIsCheckingPassword] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmPassword('');
      setPasswordError('');
    }
  }, [isOpen]);

  const handlePasswordConfirm = async (e) => {
    e.preventDefault();
    if (!confirmPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    setIsCheckingPassword(true);
    setPasswordError('');
    try {
      const res = await fetch('/api/users/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ password: confirmPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordError(data.message || 'Incorrect password.');
        return;
      }
      setConfirmPassword('');
      setOtpStep(1);
    } catch {
      setPasswordError('Could not verify password. Please try again.');
    } finally {
      setIsCheckingPassword(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={otpStep === 0 ? 'Confirm Your Identity' : 'Update & Verify Email'}>
      {otpStep === 0 ? (
        <form onSubmit={handlePasswordConfirm} style={{ display: 'grid', gap: '16px', padding: '10px 0' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0, lineHeight: '1.5' }}>
            Step 1: Enter your current password to confirm before changing your email address.
          </p>
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: 600, color: 'var(--text-primary)' }}>Current Password</label>
            <input
              type="password"
              required
              autoFocus
              className="search-input"
              style={{ width: '100%', padding: '12px' }}
              placeholder="Enter current password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
            />
          </div>
          {passwordError && (
            <div style={{ color: '#ef4444', fontSize: '0.85rem', fontWeight: 500 }}>{passwordError}</div>
          )}
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px', background: '#3b82f6', borderColor: '#3b82f6', marginTop: '4px' }}
            disabled={isCheckingPassword}
          >
            {isCheckingPassword ? 'Verifying...' : 'Continue'}
          </button>
        </form>
      ) : otpStep === 1 ? (
        <form onSubmit={handleSendEmailOtp} style={{ display: 'grid', gap: '16px', padding: '10px 0' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0, lineHeight: '1.5' }}>
            Enter your new email address. We will send a 6-digit verification code to confirm it.
          </p>
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: 600, color: 'var(--text-primary)' }}>New Email Address</label>
            <input
              type="email"
              required
              className="search-input"
              style={{ width: '100%', padding: '12px' }}
              placeholder="name@example.com"
              value={verifyEmailInput}
              onChange={e => setVerifyEmailInput(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px', background: '#3b82f6', borderColor: '#3b82f6', marginTop: '10px' }}
            disabled={isSendingOtp}
          >
            {isSendingOtp ? 'Sending Verification Code...' : 'Send 6-Digit Verification Code'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyEmailOtp} style={{ display: 'grid', gap: '16px', padding: '10px 0' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0, lineHeight: '1.5' }}>
            Enter the 6-digit verification code sent to <strong style={{ color: 'var(--primary-accent)' }}>{verifyEmailInput}</strong>.
          </p>
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: 600, color: 'var(--text-primary)' }}>6-Digit Code</label>
            <input
              type="text"
              required
              maxLength={6}
              className="search-input"
              style={{ width: '100%', padding: '12px', letterSpacing: '6px', textAlign: 'center', fontSize: '1.4rem', fontWeight: 'bold' }}
              placeholder="123456"
              value={otpInput}
              onChange={e => setOtpInput(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="button" className="btn btn-outline" style={{ flex: 1, padding: '12px' }} onClick={() => setOtpStep(1)}>
              Back
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 2, padding: '12px', background: '#10b981', borderColor: '#10b981' }}
              disabled={isVerifyingOtp}
            >
              {isVerifyingOtp ? 'Verifying...' : 'Confirm & Save Email'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default ProfileVerifyEmailModal;

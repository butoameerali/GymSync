import React, { useState, useEffect } from 'react';
import { Mail, ShieldAlert, RotateCw } from 'lucide-react';
import { toast } from 'react-toastify';

const parseJsonSafe = async (res) => {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: res.ok ? 'Invalid server response' : `Server unreachable or returned an invalid response (${res.status}).` };
  }
};

export default function LoginOTPStep({
  email,
  tempToken,
  canTrustDevice = true,
  trustDurationDays = null,
  onVerify,
  onCancel,
}) {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [currentTempToken, setCurrentTempToken] = useState(tempToken);
  const [trustThisDevice, setTrustThisDevice] = useState(Boolean(canTrustDevice));

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(prev => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (otp.length !== 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-login-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          otp,
          tempToken: currentTempToken,
          trustThisDevice: Boolean(canTrustDevice && trustThisDevice),
        })
      });
      const data = await parseJsonSafe(res);
      
      if (!res.ok) {
        if (res.status === 429) {
          setOtp('');
        }
        throw new Error(data.message || 'OTP verification failed');
      }

      if (data.trustedDeviceToken && email) {
        try {
          localStorage.setItem(
            `gymsync_trusted_device_${String(email).trim().toLowerCase()}`,
            data.trustedDeviceToken
          );
        } catch {
          // ignore storage quota issues
        }
      }
      
      toast.success('Two-factor email verification successful!');
      onVerify(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    setError('');
    try {
      const res = await fetch('/api/auth/resend-login-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, tempToken: currentTempToken })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(data.message || 'Failed to resend security code');
      }
      toast.success(data.message || 'New OTP sent to your email!');
      if (data.tempToken) {
        setCurrentTempToken(data.tempToken);
      }
      setResendCooldown(60);
      setOtp('');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-card">
      <div className="auth-header">
        <div className="brand-logo">
          <span className="brand-icon">⚡</span>
          <h2>GymSync Security</h2>
        </div>
        <p className="auth-subtitle">Two-Factor Authentication Required</p>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem', fontSize: '0.9rem', textAlign: 'center' }}>
          We've sent a 6-digit security code to <strong>{email}</strong>.<br />
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Valid for 5 minutes (Max 3 attempts)</span>
        </p>
        
        {error && (
          <div className="auth-error" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
            <ShieldAlert size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}
        
        <div className="form-group">
          <label>Security Code (OTP)</label>
          <div className="input-wrapper">
            <Mail size={18} className="input-icon" />
            <input 
              type="text" 
              maxLength={6}
              required 
              placeholder="000000" 
              value={otp} 
              onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
              style={{ letterSpacing: '8px', textAlign: 'center', fontSize: '1.2rem', paddingInline: '44px' }}
            />
          </div>
        </div>

        {canTrustDevice && (
          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              marginBottom: '1rem',
              fontSize: '0.84rem',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              lineHeight: 1.4,
            }}
          >
            <input
              type="checkbox"
              checked={trustThisDevice}
              onChange={(e) => setTrustThisDevice(e.target.checked)}
              style={{ marginTop: '2px', accentColor: '#3b82f6' }}
            />
            <span>
              <strong style={{ color: 'var(--text-primary)' }}>Trust this device</strong>{' '}
              {trustDurationDays
                ? `(skip email code for ${trustDurationDays} days)`
                : '(no 30-day limit — stays trusted until removed)'}
            </span>
          </label>
        )}

        <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={loading}>
          {loading ? 'Verifying...' : 'Verify Login'}
        </button>

        <div style={{ textAlign: 'center', marginTop: '1rem' }}>
          <button
            type="button"
            onClick={handleResend}
            disabled={resendCooldown > 0 || resending}
            style={{
              background: 'none',
              border: 'none',
              color: resendCooldown > 0 ? 'var(--text-secondary, #64748b)' : 'var(--primary-accent, #3b82f6)',
              cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
              fontSize: '0.875rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <RotateCw size={14} className={resending ? 'spin' : ''} />
            {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Security Code'}
          </button>
        </div>
        
        <button type="button" className="btn btn-secondary" style={{ width: '100%', marginTop: '0.75rem' }} onClick={onCancel}>
          Back to Login
        </button>
      </form>
    </div>
  );
}

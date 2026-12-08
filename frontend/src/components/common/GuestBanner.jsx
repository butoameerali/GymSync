import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const GuestBanner = () => {
  const { isGuest } = useAuth();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);

  if (!isGuest || dismissed) return null;

  return (
    <div
      style={{
        background: 'linear-gradient(90deg, rgba(37, 99, 235, 0.16), rgba(14, 165, 233, 0.14))',
        border: '1px solid rgba(59, 130, 246, 0.35)',
        borderRadius: '12px',
        padding: '10px 14px',
        margin: '8px 12px 12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '220px' }}>
        <ShieldAlert size={18} color="#38bdf8" style={{ flexShrink: 0 }} />
        <span style={{ fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.4 }}>
          <strong>Guest Mode:</strong> Your workouts &amp; NEAT walk records are saved locally on this device.{' '}
          <span style={{ color: 'var(--text-secondary)' }}>
            Sign in with Google or Email to backup to cloud, upload posts, or buy from the store.
          </span>
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          type="button"
          onClick={() => navigate('/login')}
          style={{
            background: 'var(--primary-accent, #2563eb)',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            padding: '6px 12px',
            fontSize: '0.82rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
          }}
        >
          <LogIn size={14} />
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss guest notice"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            padding: '4px',
          }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};

export default GuestBanner;

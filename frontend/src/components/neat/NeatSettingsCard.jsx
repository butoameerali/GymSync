import React, { useEffect, useState } from 'react';
import { Cloud, Footprints } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  isCloudBackupEnabled,
  isNeatEnabled,
  setCloudBackupEnabled,
  setNeatEnabled,
} from '../../utils/neatStorage';

const NeatSettingsCard = () => {
  const [neatOn, setNeatOn] = useState(() => isNeatEnabled());
  const [backupOn, setBackupOn] = useState(() => isCloudBackupEnabled());

  const role = (localStorage.getItem('gymsync_role') || '').toLowerCase();
  const token = localStorage.getItem('gymsync_token');
  const isGuest = role === 'guest' || !token;

  useEffect(() => {
    const sync = () => setNeatOn(isNeatEnabled());
    window.addEventListener('gymsync-neat-updated', sync);
    return () => window.removeEventListener('gymsync-neat-updated', sync);
  }, []);

  const handleToggleNeat = () => {
    const next = !neatOn;
    setNeatEnabled(next);
    setNeatOn(next);
    toast.success(
      next
        ? 'Walk & NEAT Tracking turned ON! Check My Plan to start & Profile for daily records.'
        : 'Walk & NEAT Tracking turned OFF. Record hidden from Profile.'
    );
  };

  const handleToggleBackup = () => {
    if (isGuest) {
      toast.info('Guest mode saves locally on this device. Sign in to enable cloud backup.');
      return;
    }
    const next = !backupOn;
    setCloudBackupEnabled(next);
    setBackupOn(next);
    toast.success(next ? 'Cloud backup enabled for NEAT & workouts.' : 'Cloud backup paused (local only).');
  };

  return (
    <div
      style={{
        background: 'var(--card-bg)',
        border: '1px solid var(--card-border)',
        borderRadius: '16px',
        padding: '18px',
        marginBottom: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '220px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: neatOn ? 'rgba(16, 185, 129, 0.16)' : 'rgba(148, 163, 184, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Footprints size={20} color={neatOn ? '#10b981' : '#94a3b8'} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>
              Walk &amp; NEAT Tracking
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Track daily steps, walk/run distance (m/km), time &amp; calories burned. Shows in My Plan &amp; Profile when ON.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleNeat}
          style={{
            minWidth: '88px',
            padding: '9px 18px',
            borderRadius: '999px',
            border: 'none',
            background: neatOn ? '#10b981' : 'var(--card-bg-light)',
            color: neatOn ? '#ffffff' : 'var(--text-secondary)',
            fontWeight: 800,
            fontSize: '0.85rem',
            cursor: 'pointer',
            borderColor: 'var(--card-border)',
          }}
        >
          {neatOn ? 'ON' : 'OFF'}
        </button>
      </div>

      <div
        style={{
          borderTop: '1px solid var(--card-border)',
          paddingTop: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
          <Cloud size={18} color={isGuest ? '#64748b' : '#38bdf8'} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
              Database Cloud Backup
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {isGuest
                ? 'Guest Mode saves exercise & NEAT records locally. Sign in with Google or Email to backup.'
                : 'Sync your NEAT activity & exercise logs to your GymSync account.'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleBackup}
          style={{
            minWidth: '88px',
            padding: '7px 16px',
            borderRadius: '999px',
            border: '1px solid var(--card-border)',
            background: !isGuest && backupOn ? 'rgba(37, 99, 235, 0.2)' : 'var(--card-bg-light)',
            color: !isGuest && backupOn ? '#60a5fa' : 'var(--text-secondary)',
            fontWeight: 700,
            fontSize: '0.8rem',
            cursor: 'pointer',
          }}
        >
          {isGuest ? 'Local Only' : backupOn ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
};

export default NeatSettingsCard;

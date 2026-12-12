import React, { useEffect, useState } from 'react';
import { Cloud, Footprints, HardDrive, Timer, Ruler } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  getNeatCheckpointConfig,
  isCloudBackupEnabled,
  isNeatEnabled,
  setCloudBackupEnabled,
  setNeatCheckpointConfig,
  setNeatEnabled,
} from '../../utils/neatStorage';

const DISTANCE_PRESETS = [
  { label: '100 m', value: 100, unit: 'm' },
  { label: '250 m', value: 250, unit: 'm' },
  { label: '500 m (Default)', value: 500, unit: 'm' },
  { label: '1 km', value: 1, unit: 'km' },
];

const TIME_PRESETS = [
  { label: '10 sec', value: 10, unit: 'sec' },
  { label: '30 sec', value: 30, unit: 'sec' },
  { label: '1 min', value: 1, unit: 'min' },
  { label: '5 min', value: 5, unit: 'min' },
];

const NeatSettingsCard = () => {
  const [neatOn, setNeatOn] = useState(() => isNeatEnabled());
  const [backupOn, setBackupOn] = useState(() => isCloudBackupEnabled());
  const [cpConfig, setCpConfig] = useState(() => getNeatCheckpointConfig());

  const role = (localStorage.getItem('gymsync_role') || '').toLowerCase();
  const token = localStorage.getItem('gymsync_token');
  const isGuest = role === 'guest' || !token;

  useEffect(() => {
    const sync = () => {
      setNeatOn(isNeatEnabled());
      setCpConfig(getNeatCheckpointConfig());
    };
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
        : 'Walk & NEAT Tracking turned OFF.'
    );
  };

  const handleToggleBackup = () => {
    if (isGuest) {
      toast.info('Guest mode saves locally on this device. Sign in to enable optional cloud backup.');
      return;
    }
    const next = !backupOn;
    setCloudBackupEnabled(next);
    setBackupOn(next);
    toast.success(next ? 'Optional cloud storage backup enabled.' : 'Cloud storage backup turned OFF (local only).');
  };

  const updateCheckpoint = (next) => {
    const saved = setNeatCheckpointConfig(next);
    setCpConfig(saved);
    toast.success(`NEAT checkpoint set to every ${saved.value} ${saved.unit}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '20px' }}>
      {/* Card 1: NEAT Tracking & Checkpoint Interval */}
      <div
        style={{
          background: 'var(--card-bg)',
          border: '1px solid var(--card-border)',
          borderRadius: '16px',
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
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
                Track steps, walk/run distance (m/km), time, calories burned &amp; split checkpoints.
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
            }}
          >
            {neatOn ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Checkpoint Recording Interval Settings */}
        <div
          style={{
            borderTop: '1px solid var(--card-border)',
            paddingTop: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
              Checkpoint Recording Interval
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Choose how NEAT records your progress checkpoints during a walk or run (Default: every 500 m).
            </div>
          </div>

          {/* Mode Selector: Distance vs Time */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => updateCheckpoint({ mode: 'distance', value: 500, unit: 'm' })}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '10px',
                border: cpConfig.mode === 'distance' ? '1px solid #10b981' : '1px solid var(--card-border)',
                background: cpConfig.mode === 'distance' ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-secondary)',
                color: cpConfig.mode === 'distance' ? '#10b981' : 'var(--text-secondary)',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <Ruler size={14} /> By Distance (m / km)
            </button>
            <button
              type="button"
              onClick={() => updateCheckpoint({ mode: 'time', value: 1, unit: 'min' })}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '10px',
                border: cpConfig.mode === 'time' ? '1px solid #10b981' : '1px solid var(--card-border)',
                background: cpConfig.mode === 'time' ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-secondary)',
                color: cpConfig.mode === 'time' ? '#10b981' : 'var(--text-secondary)',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <Timer size={14} /> By Time (sec / min)
            </button>
          </div>

          {/* Quick Presets */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(cpConfig.mode === 'distance' ? DISTANCE_PRESETS : TIME_PRESETS).map((preset) => {
              const active = cpConfig.value === preset.value && cpConfig.unit === preset.unit;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateCheckpoint({ mode: cpConfig.mode, value: preset.value, unit: preset.unit })}
                  style={{
                    padding: '5px 11px',
                    borderRadius: '999px',
                    border: active ? '1px solid #10b981' : '1px solid var(--card-border)',
                    background: active ? '#10b981' : 'var(--bg-secondary)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Custom Value + Unit */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Custom every:
            </span>
            <input
              type="number"
              min="1"
              value={cpConfig.value}
              onChange={(e) => {
                const v = Math.max(1, Number(e.target.value) || 1);
                setCpConfig((prev) => ({ ...prev, value: v }));
              }}
              onBlur={() => updateCheckpoint(cpConfig)}
              style={{
                width: '84px',
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid var(--card-border)',
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontSize: '0.84rem',
                fontWeight: 700,
              }}
            />
            <select
              value={cpConfig.unit}
              onChange={(e) => updateCheckpoint({ ...cpConfig, unit: e.target.value })}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid var(--card-border)',
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontSize: '0.84rem',
                fontWeight: 700,
              }}
            >
              {cpConfig.mode === 'distance' ? (
                <>
                  <option value="m">meters (m)</option>
                  <option value="km">kilometers (km)</option>
                </>
              ) : (
                <>
                  <option value="sec">seconds (sec)</option>
                  <option value="min">minutes (min)</option>
                </>
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Card 2: Separate Storage & Optional Cloud Backup Setting */}
      <div
        style={{
          background: 'var(--card-bg)',
          border: '1px solid var(--card-border)',
          borderRadius: '16px',
          padding: '16px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <HardDrive size={18} color="#10b981" />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
              Local Device Storage: Active
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Your NEAT sessions, checkpoints, and workout history are always saved safely on this device.
            </div>
          </div>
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
                Optional Cloud Storage Backup
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {isGuest
                  ? 'Sign in if you want to back up your local records to cloud storage.'
                  : 'Turn ON only if you want a backup copy synced to your cloud storage.'}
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
    </div>
  );
};

export default NeatSettingsCard;

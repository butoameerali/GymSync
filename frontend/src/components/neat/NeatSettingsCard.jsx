import React, { useEffect, useState } from 'react';
import { Footprints, Timer, Ruler, ChevronRight } from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '../common/Modal';
import {
  getNeatCheckpointConfig,
  isNeatEnabled,
  setNeatCheckpointConfig,
  setNeatEnabled,
} from '../../utils/neatStorage';

const PILL_BTN_STYLE = (isOn) => ({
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
});

const NeatSettingsCard = () => {
  const [neatOn, setNeatOn] = useState(() => isNeatEnabled());
  const [cpConfig, setCpConfig] = useState(() => getNeatCheckpointConfig());
  const [showCpModal, setShowCpModal] = useState(false);
  const [draftConfig, setDraftConfig] = useState(() => getNeatCheckpointConfig());
  const [customInput, setCustomInput] = useState(() => String(getNeatCheckpointConfig().value || 500));

  useEffect(() => {
    const sync = () => {
      setNeatOn(isNeatEnabled());
      const latest = getNeatCheckpointConfig();
      setCpConfig(latest);
      setCustomInput(String(latest.value));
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

  const handleToggleCheckpointRow = (e) => {
    e.stopPropagation();
    const nextEnabled = !cpConfig.enabled;
    const saved = setNeatCheckpointConfig({ ...cpConfig, enabled: nextEnabled });
    setCpConfig(saved);
    toast.success(
      nextEnabled
        ? `Checkpoint recording ON (every ${saved.value} ${saved.unit}).`
        : 'Checkpoint recording turned OFF.'
    );
  };

  const openCheckpointModal = () => {
    setDraftConfig({ ...cpConfig });
    setCustomInput(String(cpConfig.value || 500));
    setShowCpModal(true);
  };

  const handleSaveCheckpointModal = (e) => {
    e.preventDefault();
    const parsedVal = Math.max(1, Math.round(Number(customInput) || draftConfig.value || 1));
    const saved = setNeatCheckpointConfig({ ...draftConfig, value: parsedVal });
    setCpConfig(saved);
    setShowCpModal(false);
    toast.success(
      saved.enabled
        ? `Checkpoint recording set to every ${saved.value} ${saved.unit}`
        : 'Checkpoint recording turned OFF.'
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '20px' }}>
      <div className="settings-card" style={{ marginBottom: 0 }}>
        {/* Walk & NEAT Tracking Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '210px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: neatOn ? 'rgba(16, 185, 129, 0.16)' : 'rgba(148, 163, 184, 0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Footprints size={20} color={neatOn ? '#10b981' : '#94a3b8'} />
            </div>
            <div>
              <h3 className="settings-card-title" style={{ margin: 0 }}>Walk &amp; NEAT Tracking</h3>
              <p className="settings-card-desc" style={{ margin: '2px 0 0 0' }}>
                Track steps, walk/run distance (m/km), time &amp; calories burned.
              </p>
            </div>
          </div>

          <button type="button" onClick={handleToggleNeat} style={PILL_BTN_STYLE(neatOn)}>
            {neatOn ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Checkpoint Recording Interval Row (opens popup) */}
        <div
          style={{
            marginTop: '14px',
            padding: '12px 14px',
            borderRadius: '12px',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--card-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div
            role="button"
            tabIndex={0}
            onClick={openCheckpointModal}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openCheckpointModal();
              }
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '180px', cursor: 'pointer' }}
          >
            {cpConfig.mode === 'time' ? (
              <Timer size={18} color="#38bdf8" />
            ) : (
              <Ruler size={18} color="#10b981" />
            )}
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                Checkpoint Recording Interval
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {cpConfig.enabled ? `Every ${cpConfig.value} ${cpConfig.unit}` : 'Tap to configure'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={handleToggleCheckpointRow}
              style={PILL_BTN_STYLE(cpConfig.enabled)}
            >
              {cpConfig.enabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={openCheckpointModal}
              aria-label="Configure Checkpoint Recording Interval"
              style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
            >
              <ChevronRight size={16} color="var(--text-secondary)" />
            </button>
          </div>
        </div>
      </div>

      {/* Checkpoint Recording Interval Popup */}
      <Modal
        isOpen={showCpModal}
        onClose={() => setShowCpModal(false)}
        title="Checkpoint Recording Interval"
        maxWidth="440px"
      >
        <form onSubmit={handleSaveCheckpointModal} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Record progress checkpoints automatically during a walk or run at your custom distance or time.
          </p>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--card-border)',
            }}
          >
            <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
              Enable Checkpoints
            </span>
            <button
              type="button"
              onClick={() => setDraftConfig((d) => ({ ...d, enabled: !d.enabled }))}
              style={PILL_BTN_STYLE(Boolean(draftConfig.enabled))}
            >
              {draftConfig.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Mode Selector */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setDraftConfig((d) => ({ ...d, mode: 'distance', unit: 'm' }))}
              style={{
                flex: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px 14px',
                borderRadius: '10px',
                border: draftConfig.mode === 'distance' ? '1px solid #10b981' : '1px solid var(--card-border)',
                background: draftConfig.mode === 'distance' ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-secondary)',
                color: draftConfig.mode === 'distance' ? '#10b981' : 'var(--text-secondary)',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Ruler size={14} /> By Distance
            </button>
            <button
              type="button"
              onClick={() => setDraftConfig((d) => ({ ...d, mode: 'time', unit: 'min' }))}
              style={{
                flex: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px 14px',
                borderRadius: '10px',
                border: draftConfig.mode === 'time' ? '1px solid #10b981' : '1px solid var(--card-border)',
                background: draftConfig.mode === 'time' ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-secondary)',
                color: draftConfig.mode === 'time' ? '#10b981' : 'var(--text-secondary)',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Timer size={14} /> By Time
            </button>
          </div>

          {/* Custom Value + Unit */}
          <div className="settings-form-grid">
            <div className="settings-field">
              <label className="settings-label">Interval Value</label>
              <input
                type="number"
                min="1"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder={draftConfig.mode === 'distance' ? 'e.g. 500' : 'e.g. 5'}
                className="settings-input"
              />
            </div>
            <div className="settings-field">
              <label className="settings-label">Unit</label>
              <select
                value={draftConfig.unit}
                onChange={(e) => setDraftConfig((d) => ({ ...d, unit: e.target.value }))}
                className="settings-input"
              >
                {draftConfig.mode === 'distance' ? (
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

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
            <button type="button" className="btn btn-outline" onClick={() => setShowCpModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default NeatSettingsCard;

import React, { useState, useEffect } from 'react';
import { Palette, Sparkles, Eye, Save, RotateCcw, Check, Type, ChevronRight, Sliders } from 'lucide-react';
import Modal from '../../components/common/Modal';
import ProfileHeader from './ProfileHeader';
import {
  CARD_COLORS,
  CARD_DESIGNS,
  DEFAULT_CARD_SETTINGS,
  getStoredCardSettings,
  saveStoredCardSettings,
} from '../../utils/cardSettings';
import { getAuthHeaders } from '../../utils/roleUtils';

const VISIBILITY_TOGGLES = [
  {
    key: 'showPowerRank',
    label: 'Power OVR & Rank Banner',
    desc: 'Show the Power Rating & League Rank pill on the stats card.',
  },
  {
    key: 'showStreak',
    label: 'Streak Tile',
    desc: 'Display your current daily workout streak.',
  },
  {
    key: 'showWorkouts',
    label: 'Workouts Tile',
    desc: 'Display total completed workouts count.',
  },
  {
    key: 'showXp',
    label: 'XP Points Tile',
    desc: 'Display earned XP points.',
  },
  {
    key: 'showPhysicalSpecs',
    label: 'Physical Specs Box',
    desc: 'Display Height, Weight, and Base/Body Type.',
  },
  {
    key: 'showSocialCounts',
    label: 'Followers & Following Pill',
    desc: 'Display your follower and following counts.',
  },
  {
    key: 'showMotto',
    label: 'Photo Card Motto',
    desc: 'Show your custom tagline on the portrait card.',
  },
  {
    key: 'showPhotoRankBadge',
    label: 'Portrait Rank Badge',
    desc: 'Show your rank & league badge in the bottom-right of the portrait card.',
  },
];

const RADIUS_OPTIONS = [
  { id: '10px', label: 'Sharp (10px)' },
  { id: '18px', label: 'Classic (18px)' },
  { id: '28px', label: 'Smooth (28px)' },
];

const FONT_OPTIONS = [
  { id: 'default', label: 'Modern Sans' },
  { id: 'athletic', label: 'Athletic Bold' },
  { id: 'mono', label: 'Tech Mono' },
];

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

const CardDesignSettings = ({
  userName,
  userRole,
  bio,
  profilePic,
  userData,
  stats,
  onProfileUpdate,
  toast,
}) => {
  const [draft, setDraft] = useState(() =>
    getStoredCardSettings(userName, userData?.cardSettings)
  );
  const [saving, setSaving] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'theme' | 'style' | 'motto' | 'visibility'

  useEffect(() => {
    setDraft(getStoredCardSettings(userName, userData?.cardSettings));
  }, [userName, userData?.cardSettings]);

  const handleSave = async () => {
    setSaving(true);
    const saved = saveStoredCardSettings(userName, draft);
    try {
      const token = localStorage.getItem('gymsync_token');
      if (token && userName && userName !== 'Guest User') {
        const res = await fetch('/api/users/card-settings', {
          method: 'PUT',
          headers: getAuthHeaders(true),
          body: JSON.stringify(saved),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.cardSettings && onProfileUpdate) {
          onProfileUpdate({ cardSettings: data.cardSettings });
        }
      }
      toast?.success('Card design saved!');
    } catch {
      toast?.success('Card design saved locally.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraft({ ...DEFAULT_CARD_SETTINGS });
    toast?.info('Reset to default design. Click Save to apply.');
  };

  const activeThemeName =
    draft.color === 'custom'
      ? `Custom (${draft.customPrimary} → ${draft.customSecondary})`
      : CARD_COLORS.find((c) => c.id === draft.color)?.name || 'Championship Gold';

  const activeDesignName =
    CARD_DESIGNS.find((d) => d.id === draft.design)?.name || 'Metallic Foil';

  const visibleCount = VISIBILITY_TOGGLES.filter((v) => draft[v.key] !== false).length;

  const SETTING_ROWS = [
    {
      id: 'theme',
      icon: Palette,
      color: '#3b82f6',
      title: 'Color & Custom Gradient',
      summary: activeThemeName,
    },
    {
      id: 'style',
      icon: Sparkles,
      color: '#f59e0b',
      title: 'Card Finish, Shape & Font',
      summary: `${activeDesignName} • ${draft.cardRadius || '18px'}`,
    },
    {
      id: 'motto',
      icon: Type,
      color: '#10b981',
      title: 'Portrait Card Motto',
      summary: draft.motto ? `"${draft.motto}"` : 'No motto set',
    },
    {
      id: 'visibility',
      icon: Eye,
      color: '#a78bfa',
      title: 'Visible Stats & Elements',
      summary: `${visibleCount} of ${VISIBILITY_TOGGLES.length} enabled`,
    },
  ];

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '18px',
        }}
      >
        <div>
          <h3 className="settings-card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Palette size={20} color="var(--primary-accent)" /> Card Design Studio
          </h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Tap any option below to customize colors, finish, motto, and visible stats with live preview.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleReset}
            disabled={saving}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RotateCcw size={14} /> Reset
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSave}
            disabled={saving}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Save size={14} /> {saving ? 'Saving...' : 'Save Card Design'}
          </button>
        </div>
      </div>

      <div className="card-studio-grid">
        {/* Live Interactive Preview */}
        <div className="card-studio-preview-col">
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              letterSpacing: '0.8px',
              textTransform: 'uppercase',
              color: 'var(--text-secondary)',
              marginBottom: '8px',
              textAlign: 'center',
            }}
          >
            Live Preview (Swipe / Click Dots)
          </div>
          <div
            style={{
              borderRadius: draft.cardRadius || '18px',
              fontFamily:
                draft.fontStyle === 'mono'
                  ? 'monospace'
                  : draft.fontStyle === 'athletic'
                  ? '"Impact", "Arial Black", sans-serif'
                  : 'inherit',
            }}
          >
            <ProfileHeader
              userName={userName || 'Athlete'}
              userRole={userRole}
              bio={bio}
              profilePic={profilePic}
              userData={userData}
              stats={stats}
              isOwnProfile={true}
              previewCardSettings={draft}
            />
          </div>
        </div>

        {/* Clean Organized Setting Rows (Each opens its own dynamic popup) */}
        <div className="settings-card" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <Sliders size={17} color="var(--primary-accent)" />
            <h4 className="settings-card-title" style={{ margin: 0, fontSize: '1rem' }}>
              Customize Card
            </h4>
          </div>
          <p className="settings-card-desc" style={{ marginBottom: '14px' }}>
            Each section opens a popup with full dynamic controls.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {SETTING_ROWS.map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveModal(row.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveModal(row.id);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '13px 14px',
                    borderRadius: '12px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--card-border)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                    <Icon size={18} color={row.color} style={{ flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                        {row.title}
                      </div>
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
                        {row.summary}
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} color="var(--text-secondary)" style={{ flexShrink: 0 }} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Popup 1: Color & Custom Gradient */}
      <Modal
        isOpen={activeModal === 'theme'}
        onClose={() => setActiveModal(null)}
        title="Color & Custom Gradient"
        maxWidth="520px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Quick Themes
            </div>
            <div className="card-color-grid">
              {CARD_COLORS.map((c) => {
                const active = draft.color === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`card-color-chip ${active ? 'active' : ''}`}
                    onClick={() => setDraft((prev) => ({ ...prev, color: c.id }))}
                  >
                    <span className="card-color-swatch" style={{ background: c.swatch }} />
                    <span style={{ flex: 1 }}>{c.name}</span>
                    {active && <Check size={14} color="var(--primary-accent)" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--card-border)',
              paddingTop: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                Custom Color Builder
              </span>
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, color: 'custom' }))}
                style={PILL_BTN_STYLE(draft.color === 'custom')}
              >
                {draft.color === 'custom' ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="settings-form-grid">
              {[
                { key: 'customPrimary', label: 'Primary Color' },
                { key: 'customSecondary', label: 'Secondary Color' },
                { key: 'customAccent', label: 'Accent / Border' },
                { key: 'customText', label: 'Text Color' },
              ].map((cp) => (
                <div key={cp.key} className="settings-field">
                  <label className="settings-label">{cp.label}</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="color"
                      value={draft[cp.key] || '#1e293b'}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, color: 'custom', [cp.key]: e.target.value }))
                      }
                      style={{ width: '42px', height: '36px', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
                    />
                    <input
                      type="text"
                      value={draft[cp.key] || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, color: 'custom', [cp.key]: e.target.value }))
                      }
                      className="settings-input"
                      style={{ flex: 1, fontFamily: 'monospace' }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="settings-field">
              <label className="settings-label">Gradient Angle ({draft.gradientAngle || 150}°)</label>
              <input
                type="range"
                min="0"
                max="360"
                value={draft.gradientAngle || 150}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, color: 'custom', gradientAngle: Number(e.target.value) }))
                }
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={() => setActiveModal(null)}>
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Popup 2: Card Finish, Shape & Font */}
      <Modal
        isOpen={activeModal === 'style'}
        onClose={() => setActiveModal(null)}
        title="Card Finish, Shape & Font"
        maxWidth="480px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Surface Finish
            </div>
            <div className="card-design-grid">
              {CARD_DESIGNS.map((d) => {
                const active = draft.design === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    className={`card-design-option ${active ? 'active' : ''}`}
                    onClick={() => setDraft((prev) => ({ ...prev, design: d.id }))}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.88rem' }}>
                      <span>{d.name}</span>
                      {active && <Check size={14} color="var(--primary-accent)" />}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      {d.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Corner Style
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {RADIUS_OPTIONS.map((r) => {
                const active = (draft.cardRadius || '18px') === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, cardRadius: r.id }))}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Font Style
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {FONT_OPTIONS.map((f) => {
                const active = (draft.fontStyle || 'default') === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, fontStyle: f.id }))}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={() => setActiveModal(null)}>
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Popup 3: Portrait Card Motto */}
      <Modal
        isOpen={activeModal === 'motto'}
        onClose={() => setActiveModal(null)}
        title="Portrait Card Motto"
        maxWidth="440px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Enter your own custom tagline shown on your portrait card (max 60 characters).
          </p>
          <input
            type="text"
            className="settings-input"
            maxLength={60}
            value={draft.motto || ''}
            onChange={(e) => setDraft((prev) => ({ ...prev, motto: e.target.value }))}
            placeholder="Write your own motto..."
            style={{ width: '100%' }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setDraft((prev) => ({ ...prev, motto: '' }))}
            >
              Clear
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setActiveModal(null)}>
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Popup 4: Visible Stats & Elements */}
      <Modal
        isOpen={activeModal === 'visibility'}
        onClose={() => setActiveModal(null)}
        title="Visible Stats & Elements"
        maxWidth="480px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {VISIBILITY_TOGGLES.map((item) => {
            const isOn = draft[item.key] !== false;
            return (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--card-border)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    {item.desc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, [item.key]: !isOn }))}
                  style={PILL_BTN_STYLE(isOn)}
                >
                  {isOn ? 'ON' : 'OFF'}
                </button>
              </div>
            );
          })}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
            <button type="button" className="btn btn-primary" onClick={() => setActiveModal(null)}>
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default CardDesignSettings;

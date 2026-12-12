import React, { useState, useEffect } from 'react';
import { Palette, Sparkles, Eye, Save, RotateCcw, Check, Type } from 'lucide-react';
import ProfileHeader from './ProfileHeader';
import {
  CARD_COLORS,
  CARD_DESIGNS,
  DEFAULT_CARD_SETTINGS,
  getStoredCardSettings,
  saveStoredCardSettings,
} from '../../utils/cardSettings';
import { getAuthHeaders } from '../../utils/roleUtils';
import './ProfileGamingCard.css';

const VISIBILITY_TOGGLES = [
  {
    key: 'showPowerRank',
    label: 'Power OVR & Rank Banner',
    desc: 'Show the⚡ Power Rating & League Rank pill on the stats card.',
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
    desc: 'Show your custom motivational tagline on the second (portrait) card.',
  },
  {
    key: 'showPhotoRankBadge',
    label: 'Portrait Bottom-Right Rank Badge',
    desc: 'Show your rank & league badge in the bottom-right of the portrait card.',
  },
];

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
    toast?.info('Reset to default Championship Gold design. Click Save to apply.');
  };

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
          <h3 className="section-title" style={{ margin: 0 }}>
            <Palette size={20} color="var(--primary-accent)" /> Card Design &amp; Visibility
          </h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Customize your 2-slide collector profile card color, finish, and visible stats.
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

        {/* Controls */}
        <div>
          {/* Color Theme */}
          <div className="card-studio-section">
            <h4 className="card-studio-section-title">
              <Palette size={16} color="var(--primary-accent)" /> Card Color Theme
            </h4>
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
                    <span
                      className="card-color-swatch"
                      style={{ background: c.swatch }}
                    />
                    <span style={{ flex: 1 }}>{c.name}</span>
                    {active && <Check size={14} color="var(--primary-accent)" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card Design / Finish */}
          <div className="card-studio-section">
            <h4 className="card-studio-section-title">
              <Sparkles size={16} color="var(--primary-accent)" /> Card Finish &amp; Style
            </h4>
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
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontWeight: 800,
                        fontSize: '0.88rem',
                      }}
                    >
                      <span>{d.name}</span>
                      {active && <Check size={14} color="var(--primary-accent)" />}
                    </div>
                    <div
                      style={{
                        fontSize: '0.76rem',
                        color: 'var(--text-secondary)',
                        marginTop: '4px',
                      }}
                    >
                      {d.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Motto */}
          <div className="card-studio-section">
            <h4 className="card-studio-section-title">
              <Type size={16} color="var(--primary-accent)" /> Portrait Card Motto
            </h4>
            <input
              type="text"
              className="form-input"
              maxLength={60}
              value={draft.motto || ''}
              onChange={(e) => setDraft((prev) => ({ ...prev, motto: e.target.value }))}
              placeholder="TRAIN HARD. GROW STRONGER."
              style={{ width: '100%' }}
            />
          </div>

          {/* Visibility Toggles */}
          <div className="card-studio-section">
            <h4 className="card-studio-section-title">
              <Eye size={16} color="var(--primary-accent)" /> What to Show on Card
            </h4>
            <div className="card-toggle-list">
              {VISIBILITY_TOGGLES.map((item) => (
                <div key={item.key} className="card-toggle-row">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{item.label}</div>
                    <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                      {item.desc}
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={draft[item.key] !== false}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      style={{ transform: 'scale(1.35)', cursor: 'pointer' }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CardDesignSettings;

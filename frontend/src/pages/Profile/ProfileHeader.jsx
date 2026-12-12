import React, { useState, useEffect, useRef } from 'react';
import {
  Flame,
  Dumbbell,
  Trophy,
  UserPlus,
  Check,
  MessageCircle,
  Loader2,
  Camera,
  Edit3,
  Crown,
  Ruler,
  Scale,
  HeartPulse,
  Zap,
  Users,
  Palette,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import './Profile.css';
import './ProfileGamingCard.css';
import { getCardColorTheme, getStoredCardSettings } from '../../utils/cardSettings';

function computeFallbackLeague(points, streak) {
  const score = (Number(points) || 0) + (Number(streak) || 0) * 10;
  if (score >= 800) return { name: 'Diamond', color: '#38bdf8' };
  if (score >= 400) return { name: 'Platinum', color: '#a855f7' };
  if (score >= 200) return { name: 'Gold', color: '#eab308' };
  if (score >= 75) return { name: 'Silver', color: '#94a3b8' };
  return { name: 'Bronze', color: '#f59e0b' };
}

const ProfileHeader = ({
  userName,
  userRole,
  bio,
  profilePic,
  userData,
  stats,
  fileInputRef,
  handlePicUpload,
  workoutProgress,
  history,
  setActiveTab,
  setActiveSettingSection,
  isOwnProfile = true,
  isFollowing = false,
  isFollowPending = false,
  handleFollowToggle,
  handleOpenMessage,
  previewCardSettings = null,
}) => {
  const [imgError, setImgError] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [rankInfo, setRankInfo] = useState(null);
  const [storedCardSettings, setStoredCardSettings] = useState(() =>
    getStoredCardSettings(userName, userData?.cardSettings)
  );
  const touchStartXRef = useRef(0);
  const touchStartYRef = useRef(0);

  useEffect(() => {
    setImgError(false);
  }, [profilePic]);

  useEffect(() => {
    setStoredCardSettings(getStoredCardSettings(userName, userData?.cardSettings));
  }, [userName, userData?.cardSettings]);

  useEffect(() => {
    const onSettingsUpdated = (e) => {
      if (!e?.detail?.userName || e.detail.userName === userName) {
        setStoredCardSettings(getStoredCardSettings(userName, userData?.cardSettings));
      }
    };
    window.addEventListener('gymsync-card-settings-updated', onSettingsUpdated);
    return () => window.removeEventListener('gymsync-card-settings-updated', onSettingsUpdated);
  }, [userName, userData?.cardSettings]);

  useEffect(() => {
    if (!userName || userName === 'Guest User') return;
    let active = true;
    fetch(`/api/users/rankings?period=weekly&userName=${encodeURIComponent(userName)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.currentUserRank) {
          setRankInfo(data.currentUserRank);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userName]);

  const cardConfig = previewCardSettings || storedCardSettings;
  const theme = getCardColorTheme(cardConfig.color);

  const points = stats?.points ?? userData?.points ?? 0;
  const streak = stats?.streak ?? userData?.streak ?? 0;
  const totalExercises =
    workoutProgress?.completedExercises?.length ||
    history?.reduce((acc, h) => acc + (h.exercises?.length || 1), 0) ||
    userData?.workoutCount ||
    (points ? Math.floor(points / 10) : 0);

  const powerRating = Math.min(
    99,
    Math.max(50, 50 + Math.floor(points / 25) + streak * 2 + Math.floor(totalExercises / 3))
  );

  const privacy = userData?.privacySettings || {};
  const showBioMeasurements = isOwnProfile || privacy.showHealthBio !== false;
  const showStatsBoxes = isOwnProfile || privacy.showStats !== false;

  const rawHeight = showBioMeasurements ? bio?.height || userData?.bioData?.height : null;
  const heightVal = rawHeight
    ? String(rawHeight).includes('cm') || String(rawHeight).includes("'")
      ? rawHeight
      : `${rawHeight} cm`
    : '170 cm';
  const rawWeight = showBioMeasurements ? bio?.weight || userData?.bioData?.weight : null;
  const weightVal = rawWeight
    ? String(rawWeight).includes('kg')
      ? rawWeight
      : `${rawWeight} kg`
    : '68 kg';
  const bodyTypeVal = showBioMeasurements
    ? bio?.bodyType || userData?.bioData?.bodyType || 'healthy'
    : 'Private';

  const initials = userName
    ? userName
        .trim()
        .split(' ')
        .map((n) => n[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'U';

  const hasValidPic = Boolean(
    profilePic && typeof profilePic === 'string' && profilePic.trim() !== '' && !imgError
  );

  const fallbackLeague = computeFallbackLeague(points, streak);
  const displayLeague = rankInfo?.league || fallbackLeague.name;
  const displayRankLabel = rankInfo?.rank ? `#${rankInfo.rank}` : '#7';

  const subtitleText =
    bio?.fitnessGoals ||
    (userRole === 'GymTrainer' ? 'Certified Trainer Profile' : 'Fitness & Strength Profile');
  const mottoText = (cardConfig.motto || 'TRAIN HARD. GROW STRONGER.').trim();

  const cardCssVars = {
    '--pgc-surface': theme.surfaceGradient,
    '--pgc-border': theme.borderColor,
    '--pgc-accent': theme.accent,
    '--pgc-text': theme.text,
    '--pgc-subtext': theme.subText,
    '--pgc-pill-bg': theme.pillBg,
    '--pgc-pill-text': theme.pillText,
    '--pgc-tile-bg': theme.tileBg,
    '--pgc-tile-border': theme.tileBorder,
    '--pgc-btn-bg': theme.btnBg,
    '--pgc-btn-text': theme.btnText,
    '--pgc-photo-frame': theme.photoFrameBg,
  };

  const handleCardTouchStart = (e) => {
    touchStartXRef.current = e.targetTouches[0].clientX;
    touchStartYRef.current = e.targetTouches[0].clientY;
  };

  const handleCardTouchEnd = (e) => {
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const dx = endX - touchStartXRef.current;
    const dy = endY - touchStartYRef.current;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      setIsFlipped((prev) => !prev);
    }
  };

  const visibleStatTiles = [
    cardConfig.showStreak !== false && {
      key: 'streak',
      icon: <Flame size={18} color="#f97316" />,
      val: streak,
      lbl: 'STREAK',
    },
    cardConfig.showWorkouts !== false && {
      key: 'workouts',
      icon: <Dumbbell size={18} color="#2563eb" />,
      val: totalExercises,
      lbl: 'WORKOUTS',
    },
    cardConfig.showXp !== false && {
      key: 'xp',
      icon: <Trophy size={18} color="#16a34a" />,
      val: points.toLocaleString(),
      lbl: 'XP POINTS',
    },
  ].filter(Boolean);

  const renderStatsCard = (extraClass = '') => (
    <div
      className={`pgc-face design-${cardConfig.design || 'metallic'} ${
        theme.isDark ? 'is-dark' : ''
      } ${extraClass}`}
      style={cardCssVars}
    >
      {hasValidPic && (
        <img
          src={profilePic}
          alt=""
          aria-hidden="true"
          className="pgc-bg-blur-photo"
        />
      )}
      <div className="pgc-bg-scrim" />
      <div className="pgc-inner-rim" />

      <div className="pgc-content-z">
        {/* Header */}
        <div className="pgc-stats-header">
          <div className="pgc-stats-title-col">
            <h2 className="pgc-stats-name" title={userName}>
              {userName}
            </h2>
            <div className="pgc-stats-sub">{subtitleText}</div>
          </div>
        </div>

        {/* Power & Rank Pill */}
        {cardConfig.showPowerRank !== false && (
          <div className="pgc-power-pill">
            <span className="pgc-power-part">
              <Zap size={15} />
              <span>POWER {powerRating} OVR</span>
            </span>
            <span className="pgc-power-divider" />
            <span className="pgc-power-part">
              <Crown size={14} />
              <span>
                {displayRankLabel} &middot; {displayLeague}
              </span>
            </span>
          </div>
        )}

        {/* 3 Stat Tiles */}
        {showStatsBoxes ? (
          visibleStatTiles.length > 0 && (
            <div
              className="pgc-stats-grid"
              style={{
                gridTemplateColumns: `repeat(${visibleStatTiles.length}, minmax(0, 1fr))`,
              }}
            >
              {visibleStatTiles.map((tile) => (
                <div key={tile.key} className="pgc-stat-tile">
                  {tile.icon}
                  <span className="pgc-stat-val">{tile.val}</span>
                  <span className="pgc-stat-lbl">{tile.lbl}</span>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="pgc-private-pill">Performance stats are private</div>
        )}

        {/* Physical Specs */}
        {cardConfig.showPhysicalSpecs !== false && (
          <div className="pgc-physical-box">
            <div className="pgc-physical-title">Physical Specs</div>
            <div className="pgc-physical-grid">
              <div className="pgc-phys-item">
                <Ruler size={14} />
                <span className="pgc-phys-lbl">Height</span>
                <strong className="pgc-phys-val">{heightVal}</strong>
              </div>
              <div className="pgc-phys-item">
                <Scale size={14} />
                <span className="pgc-phys-lbl">Weight</span>
                <strong className="pgc-phys-val">{weightVal}</strong>
              </div>
              <div className="pgc-phys-item">
                <HeartPulse size={14} />
                <span className="pgc-phys-lbl">Base</span>
                <strong className="pgc-phys-val">{bodyTypeVal}</strong>
              </div>
            </div>
          </div>
        )}

        {/* Social Counts */}
        {cardConfig.showSocialCounts !== false && (
          <div className="pgc-social-row">
            <div className="pgc-social-item">
              <Users size={14} />
              <strong>{userData?.followers?.length || 0}</strong>
              <span>Followers</span>
            </div>
            <span className="pgc-social-divider" />
            <div className="pgc-social-item">
              <strong>{userData?.following?.length || 0}</strong>
              <span>Following</span>
            </div>
          </div>
        )}

        {/* Action Button(s) - only shown when viewing another user's profile */}
        {!previewCardSettings && !isOwnProfile && (
          <div className="pgc-actions">
            <button
              type="button"
              className="pgc-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleFollowToggle();
              }}
              disabled={isFollowPending}
            >
              {isFollowPending ? (
                <Loader2 size={15} className="animate-spin" />
              ) : isFollowing ? (
                <Check size={15} />
              ) : (
                <UserPlus size={15} />
              )}
              <span>{isFollowing ? 'Following' : 'Follow'}</span>
            </button>
            <button
              type="button"
              className="pgc-action-btn is-secondary"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenMessage();
              }}
            >
              <MessageCircle size={15} />
              <span>Message</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const renderPhotoCard = (extraClass = '') => (
    <div
      className={`pgc-face pgc-face-photo design-${cardConfig.design || 'metallic'} ${
        theme.isDark ? 'is-dark' : ''
      } ${extraClass}`}
      style={cardCssVars}
    >
      <div className="pgc-photo-inner">
        {hasValidPic ? (
          <img
            src={profilePic}
            alt={userName}
            onError={() => setImgError(true)}
            className="pgc-photo-img"
          />
        ) : (
          <div className="pgc-photo-initials">{initials}</div>
        )}

        <div className="pgc-photo-sheen" />

        {cardConfig.showPhotoRankBadge !== false && (
          <div
            className="pgc-top-rank-badge"
            title={`Rank ${displayRankLabel} in ${displayLeague} League`}
          >
            <div className="pgc-top-rank-crown">
              <Crown size={20} color="#fde047" fill="#eab308" />
            </div>
            <div className="pgc-top-rank-pill">
              <span className="pgc-top-rank-lbl">TOP</span>
              <span className="pgc-top-rank-num">
                {String(displayRankLabel).replace('#', '')}
              </span>
            </div>
          </div>
        )}

        <div className="pgc-photo-bottom-centered">
          <h2 className="pgc-photo-name" title={userName}>
            {userName}
          </h2>
          {cardConfig.showMotto !== false && (
            <div className="pgc-photo-motto">{mottoText}</div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className={`pgc-scene ${previewCardSettings ? 'is-preview' : ''}`}>
      {/* Desktop: Dual Side-by-Side Cards (Front & Back visible together, no scroll) */}
      {!previewCardSettings && (
        <div className="pgc-desktop-dual">
          {renderStatsCard()}
          {renderPhotoCard()}
        </div>
      )}

      {/* Mobile (and Settings Preview): 3D Flippable Card (Tap or Swipe to Flip) */}
      <div className={`pgc-mobile-flip-wrap ${previewCardSettings ? 'always-show' : ''}`}>
        <div
          className={`pgc-flip-stage ${isFlipped ? 'is-flipped' : ''}`}
          onClick={() => setIsFlipped((prev) => !prev)}
          onTouchStart={handleCardTouchStart}
          onTouchEnd={handleCardTouchEnd}
          role="button"
          tabIndex={0}
          aria-label="Tap or swipe card to flip between stats and portrait"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsFlipped((prev) => !prev);
            }
          }}
        >
          {renderStatsCard('pgc-flip-front')}
          {renderPhotoCard('pgc-flip-back')}
        </div>

        <div className="pgc-flip-hint">
          <div className="pgc-dots">
            <button
              type="button"
              className={`pgc-dot-pill ${!isFlipped ? 'active' : ''}`}
              onClick={() => setIsFlipped(false)}
              aria-label="Front Stats"
            />
            <button
              type="button"
              className={`pgc-dot-pill ${isFlipped ? 'active' : ''}`}
              onClick={() => setIsFlipped(true)}
              aria-label="Back Portrait"
            />
          </div>
          <span className="pgc-flip-hint-text">Tap or swipe card to flip</span>
        </div>
      </div>

      {isOwnProfile && !previewCardSettings && (
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handlePicUpload}
        />
      )}
    </div>
  );
};

export default ProfileHeader;

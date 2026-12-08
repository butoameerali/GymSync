import React, { useState, useEffect } from 'react';
import {
  Flame,
  Dumbbell,
  Trophy,
  UserPlus,
  Check,
  MessageCircle,
  Loader2,
  Camera,
  Calendar,
  MapPin,
  Edit3,
  RotateCw,
  Crown,
  ChevronRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './Profile.css';
import './ProfileGamingCard.css';

function computeFallbackLeague(points, streak) {
  const score = (Number(points) || 0) + (Number(streak) || 0) * 10;
  if (score >= 800) return { name: 'Diamond', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.18)' };
  if (score >= 400) return { name: 'Platinum', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.18)' };
  if (score >= 200) return { name: 'Gold', color: '#eab308', bg: 'rgba(234, 179, 8, 0.18)' };
  if (score >= 75) return { name: 'Silver', color: '#64748b', bg: 'rgba(148, 163, 184, 0.18)' };
  return { name: 'Bronze', color: '#d97706', bg: 'rgba(217, 119, 6, 0.16)' };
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
  isOwnProfile = true,
  isFollowing = false,
  isFollowPending = false,
  handleFollowToggle,
  handleOpenMessage,
}) => {
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [rankInfo, setRankInfo] = useState(null);

  useEffect(() => {
    setImgError(false);
  }, [profilePic]);

  useEffect(() => {
    if (!userName || userName === 'Guest User') return;
    let active = true;
    fetch(`/api/users/rankings?period=weekly&userName=${encodeURIComponent(userName)}`)
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (active && data?.currentUserRank) {
          setRankInfo(data.currentUserRank);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userName]);

  const points = stats?.points || userData?.points || 0;
  const streak = stats?.streak || userData?.streak || 0;

  const totalExercises =
    (workoutProgress?.completedExercises?.length) ||
    (history?.reduce((acc, h) => acc + (h.exercises?.length || 1), 0)) ||
    (points ? Math.floor(points / 10) : 0);

  const joinDate = userData?.createdAt
    ? new Date(userData.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : 'Oct 2026';

  const privacy = userData?.privacySettings || {};
  const showBioMeasurements = isOwnProfile || privacy.showHealthBio !== false;
  const showStatsBoxes = isOwnProfile || privacy.showStats !== false;

  const rawHeight = showBioMeasurements ? (bio?.height || userData?.bioData?.height) : null;
  const heightVal = rawHeight ? (String(rawHeight).includes('cm') || String(rawHeight).includes("'") ? rawHeight : `${rawHeight} cm`) : null;
  const rawWeight = showBioMeasurements ? (bio?.weight || userData?.bioData?.weight) : null;
  const weightVal = rawWeight ? (String(rawWeight).includes('kg') ? rawWeight : `${rawWeight} kg`) : null;
  const locationVal = bio?.location || userData?.city || userData?.location || null;

  const initials = userName
    ? userName.trim().split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
    : 'U';

  const hasValidPic = Boolean(profilePic && typeof profilePic === 'string' && profilePic.trim() !== '' && !imgError);

  const fallbackLeague = computeFallbackLeague(points, streak);
  const displayLeague = rankInfo?.league || fallbackLeague.name;
  const displayLeagueColor = rankInfo?.leagueColor || fallbackLeague.color;
  const displayLeagueBg = rankInfo?.leagueBg || fallbackLeague.bg;
  const displayRankLabel = rankInfo?.rank ? `#${rankInfo.rank}` : 'Unranked';

  const handleEditBio = () => {
    if (setActiveTab) {
      setActiveTab('settings');
    } else {
      window.dispatchEvent(new Event('open-onboarding'));
    }
  };

  return (
    <div className="pgc-scene">
      <div className={`pgc-card ${isFlipped ? 'is-flipped' : ''}`}>

        {/* ── FRONT FACE: Full-Card Hero Photo + Nameplate + Rank + Rotate ── */}
        <div className="pgc-face pgc-face-front">
          {hasValidPic && (
            <>
              <img
                src={profilePic}
                alt={userName}
                onError={() => setImgError(true)}
                className="pgc-hero-photo"
              />
              <div className="pgc-bottom-scrim" aria-hidden="true" />
            </>
          )}

          <div className="pgc-content">
            <div className="pgc-top-row">
              <button
                type="button"
                className="pgc-rank-pill"
                onClick={() => navigate('/rankings')}
                style={{ background: displayLeagueBg, color: displayLeagueColor, cursor: 'pointer' }}
                title="View League Rankings"
              >
                <Crown size={13} />
                <span>{displayRankLabel} &bull; {displayLeague}</span>
              </button>

              <div className="pgc-top-actions">
                {isOwnProfile && (
                  <button
                    type="button"
                    className="pgc-icon-btn"
                    onClick={() => fileInputRef?.current && fileInputRef.current.click()}
                    title="Upload Profile Photo"
                    aria-label="Upload Profile Photo"
                  >
                    <Camera size={16} />
                  </button>
                )}
                <button
                  type="button"
                  className="pgc-icon-btn"
                  onClick={() => setIsFlipped(true)}
                  title="Flip Card for Stats"
                  aria-label="Rotate Card to Stats"
                >
                  <RotateCw size={16} />
                </button>
              </div>
            </div>

            {!hasValidPic && (
              <div className="pgc-empty-portrait">
                <div className="pgc-avatar-initials-circle">{initials}</div>
              </div>
            )}

            <div className="pgc-front-footer">
              <div className="pgc-nameplate">
                <h2 className="pgc-name" title={userName}>{userName}</h2>
                <span className="pgc-handle">
                  @{userName ? userName.toLowerCase().replace(/[^a-z0-9]/g, '') : 'user'}
                </span>
                <p className="pgc-goal">
                  {bio?.fitnessGoals || (userRole === 'GymTrainer' ? 'Certified Gym Trainer' : 'GymSync Athlete')}
                </p>
              </div>

              <div className="pgc-flip-hint">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Calendar size={12} /> Since {joinDate}
                </span>
                <span>Tap rotate for stats &rarr;</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── BACK FACE: Stats (Followers, Streak, Points, Height, Weight, Rank) ── */}
        <div className="pgc-face pgc-face-back">
          <div className="pgc-content">
            <div className="pgc-top-row">
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.96rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {userName}
                </div>
                <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Athlete Card Stats</div>
              </div>

              <button
                type="button"
                className="pgc-icon-btn"
                onClick={() => setIsFlipped(false)}
                title="Flip Card to Front"
                aria-label="Rotate Card to Front"
              >
                <RotateCw size={16} />
              </button>
            </div>

            <button
              type="button"
              className="pgc-rank-banner"
              onClick={() => navigate('/rankings')}
              style={{ borderColor: displayLeagueColor, background: displayLeagueBg }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: displayLeagueColor }}>
                <Crown size={15} />
                <span>{displayRankLabel} &bull; {displayLeague} League</span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', fontSize: '0.74rem', opacity: 0.85 }}>
                Rankings <ChevronRight size={14} />
              </span>
            </button>

            {showStatsBoxes ? (
              <div className="pgc-back-stats-grid">
                <div className="pgc-stat-tile">
                  <Flame size={16} color="#f97316" />
                  <span className="pgc-stat-val">{streak}</span>
                  <span className="pgc-stat-lbl">STREAK</span>
                </div>
                <div className="pgc-stat-tile">
                  <Dumbbell size={16} color="#3b82f6" />
                  <span className="pgc-stat-val">{totalExercises}</span>
                  <span className="pgc-stat-lbl">WORKOUTS</span>
                </div>
                <div className="pgc-stat-tile">
                  <Trophy size={16} color="#10b981" />
                  <span className="pgc-stat-val">{points.toLocaleString()}</span>
                  <span className="pgc-stat-lbl">XP POINTS</span>
                </div>
              </div>
            ) : (
              <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(148,163,184,0.1)', fontSize: '0.76rem', textAlign: 'center' }}>
                Performance stats are private
              </div>
            )}

            {(heightVal || weightVal || locationVal) && (
              <div className="pgc-body-chips">
                {heightVal && <span className="pgc-chip">Height: {heightVal}</span>}
                {weightVal && <span className="pgc-chip">Weight: {weightVal}</span>}
                {locationVal && <span className="pgc-chip"><MapPin size={12} /> {locationVal}</span>}
              </div>
            )}

            <div className="pgc-social-row">
              <div className="pgc-social-item">
                <strong>{userData?.followers?.length || 0}</strong>
                <span style={{ opacity: 0.72 }}>Followers</span>
              </div>
              <span style={{ opacity: 0.25 }}>|</span>
              <div className="pgc-social-item">
                <strong>{userData?.following?.length || 0}</strong>
                <span style={{ opacity: 0.72 }}>Following</span>
              </div>
            </div>

            <div className="pgc-actions">
              {!isOwnProfile ? (
                <>
                  <button
                    type="button"
                    className={`pgc-action-btn ${isFollowing ? '' : 'is-primary'}`}
                    onClick={handleFollowToggle}
                    disabled={isFollowPending}
                  >
                    {isFollowPending ? <Loader2 size={15} className="animate-spin" /> : isFollowing ? <Check size={15} /> : <UserPlus size={15} />}
                    <span>{isFollowing ? 'Following' : 'Follow'}</span>
                  </button>
                  <button
                    type="button"
                    className="pgc-action-btn"
                    onClick={handleOpenMessage}
                  >
                    <MessageCircle size={15} />
                    <span>Message</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="pgc-action-btn"
                  onClick={handleEditBio}
                >
                  <Edit3 size={15} />
                  <span>Edit Profile / Bio</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {isOwnProfile && (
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

import React, { useState, useEffect } from 'react';
import { Crown, Trophy, Flame, Dumbbell, Info, Clock, AlertTriangle } from 'lucide-react';
import './RankingsPage.css';

const PERIODS = [
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

const RankingsPage = () => {
  const [period, setPeriod] = useState('weekly');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const currentUserName = localStorage.getItem('gymsync_user_name') || '';

  useEffect(() => {
    let active = true;
    setLoading(true);
    const query = `period=${period}${currentUserName ? `&userName=${encodeURIComponent(currentUserName)}` : ''}`;
    fetch(`/api/users/rankings?${query}`)
      .then(res => (res.ok ? res.json() : null))
      .then(json => {
        if (active) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, currentUserName]);

  const topWinners = data?.topWinners || [];
  const leaderboard = data?.leaderboard || [];
  const myRank = data?.currentUserRank || null;

  return (
    <div className="rnk-page">
      {/* Header */}
      <div className="rnk-header">
        <div className="rnk-title-wrap">
          <div className="rnk-title-icon">
            <Crown size={20} />
          </div>
          <div>
            <h1 className="rnk-title">League Rankings</h1>
            <div className="rnk-sub">Daily XP, Exercises &amp; Streak</div>
          </div>
        </div>

        {data?.daysRemaining !== undefined && (
          <span className="rnk-season-pill">
            <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
            {data.daysRemaining}d left
          </span>
        )}
      </div>

      {/* Period Tabs */}
      <div className="rnk-tabs" role="tablist">
        {PERIODS.map(p => (
          <button
            key={p.key}
            type="button"
            role="tab"
            aria-selected={period === p.key}
            className={`rnk-tab ${period === p.key ? 'is-active' : ''}`}
            onClick={() => setPeriod(p.key)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Period End Winners Announcement Podium */}
      {topWinners.length > 0 && (
        <div className="rnk-announce-card">
          <div className="rnk-announce-top">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Trophy size={14} /> {data?.periodLabel || 'Current'} Top Leaders
            </span>
            <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>
              Announced at period end
            </span>
          </div>

          <div className="rnk-podium">
            {topWinners.map((winner, idx) => (
              <div key={winner.userId} className={`rnk-podium-slot ${idx === 0 ? 'is-first' : ''}`}>
                <span className="rnk-podium-rank" style={{ color: winner.leagueColor }}>
                  #{winner.rank} {winner.league}
                </span>
                <div className="rnk-podium-avatar">
                  {winner.profilePic ? (
                    <img src={winner.profilePic} alt={winner.name} />
                  ) : (
                    <span>{(winner.name || 'U')[0].toUpperCase()}</span>
                  )}
                </div>
                <div className="rnk-podium-name">{winner.name}</div>
                <div className="rnk-podium-score">{winner.rankScore} pts</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scoring & Penalty Rule */}
      <div className="rnk-rule-strip">
        <Info size={14} color="#3b82f6" style={{ flexShrink: 0 }} />
        <span>
          Score = Daily XP + Exercises + Streak Bonus. Missing workout days deducts <strong>-15 pts/day</strong>.
        </span>
      </div>

      {/* My Current Rank Card */}
      {myRank && (
        <div className="rnk-my-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <span style={{ fontSize: '1rem', fontWeight: 900, color: '#3b82f6' }}>#{myRank.rank}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Your Rank ({myRank.league})
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                {myRank.exercisesCount} exercises &bull; {myRank.streak}d streak
                {myRank.missedDays > 0 && (
                  <span style={{ color: '#ef4444', marginLeft: '6px' }}>
                    (-{myRank.penaltyPoints} missed)
                  </span>
                )}
              </div>
            </div>
          </div>
          <span style={{ fontSize: '0.92rem', fontWeight: 900, color: '#3b82f6' }}>
            {myRank.rankScore} pts
          </span>
        </div>
      )}

      {/* Full Leaderboard */}
      <div className="rnk-list">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
            Loading {period} rank board...
          </div>
        ) : leaderboard.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
            No ranked athletes yet for this period. Complete a workout to enter!
          </div>
        ) : (
          leaderboard.map((user) => {
            const isMe = currentUserName && user.name.toLowerCase() === currentUserName.toLowerCase();
            return (
              <div key={user.userId} className={`rnk-row ${isMe ? 'is-me' : ''}`}>
                <div className="rnk-row-left">
                  <span className={`rnk-pos ${user.rank <= 3 ? 'is-top' : ''}`}>
                    #{user.rank}
                  </span>
                  <div className="rnk-avatar">
                    {user.profilePic ? (
                      <img src={user.profilePic} alt={user.name} />
                    ) : (
                      <span>{(user.name || 'U')[0].toUpperCase()}</span>
                    )}
                  </div>
                  <div className="rnk-user-meta">
                    <div className="rnk-user-name">
                      {user.name} {isMe ? '(You)' : ''}
                    </div>
                    <div className="rnk-user-sub">
                      <span><Dumbbell size={11} style={{ verticalAlign: 'middle' }} /> {user.exercisesCount}</span>
                      <span><Flame size={11} color="#f97316" style={{ verticalAlign: 'middle' }} /> {user.streak}d</span>
                      {user.missedDays > 0 && (
                        <span style={{ color: '#ef4444' }}>
                          <AlertTriangle size={10} style={{ verticalAlign: 'middle' }} /> -{user.penaltyPoints}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="rnk-row-right">
                  <span
                    className="rnk-league-badge"
                    style={{ background: user.leagueBg, color: user.leagueColor }}
                  >
                    {user.league}
                  </span>
                  <span className="rnk-score">{user.rankScore} pts</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default RankingsPage;

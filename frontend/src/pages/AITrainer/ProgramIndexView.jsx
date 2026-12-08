/**
 * ProgramIndexView.jsx
 *
 * Coursera / Book-Index style Program syllabus & Day navigation view.
 *
 * Views:
 *   1. 'index' (default): Full syllabus table-of-contents with all weeks listed.
 *      Clicking any day row navigates to that day's dedicated view.
 *   2. 'day': Dedicated full-page view for the selected day with breadcrumb back,
 *      schedule & meal timings, warm-up, full exercise list with GIFs, cool-down,
 *      and Start Mission / Mark Complete actions.
 *
 * Theme:
 *   Sleek dark UI using GymSync brand tokens (slate dark surfaces, blue accents,
 *   subtle borders, zero aggressive neon green glow).
 */

import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CheckCircle,
  Play,
  Dumbbell,
  Calendar,
  Flame,
  ArrowRight,
  Info,
  Award,
  X,
  Layers,
  BookOpen,
  Lock,
  Sparkles
} from 'lucide-react';
import './ProgramIndexView.css';

// ── Helpers ──────────────────────────────────────────────────────────────────

function isSessionCompleted(prog, weekNum, dayNum) {
  return (prog?.progress?.completedSessions || []).some(
    s => Number(s.weekNumber) === Number(weekNum) && Number(s.dayNumber) === Number(dayNum)
  );
}

function isDayLocked(prog, weeks, weekNum, dayNum) {
  if (isSessionCompleted(prog, weekNum, dayNum)) return { locked: false };
  for (const wk of (weeks || [])) {
    for (const d of (wk.days || [])) {
      if (!d.isRestDay && !isSessionCompleted(prog, wk.weekNumber, d.dayNumber)) {
        if (Number(weekNum) > Number(wk.weekNumber)) {
          return { locked: true, requiredWeek: wk.weekNumber, requiredDay: d.dayNumber };
        }
        if (Number(weekNum) === Number(wk.weekNumber) && Number(dayNum) > Number(d.dayNumber)) {
          return { locked: true, requiredWeek: wk.weekNumber, requiredDay: d.dayNumber };
        }
        return { locked: false };
      }
    }
  }
  return { locked: false };
}

function getCompletedCount(prog) {
  return (prog?.progress?.completedSessions || []).length;
}

function getTotalWorkoutDays(weeksOrProg) {
  const weeks = Array.isArray(weeksOrProg) ? weeksOrProg : (weeksOrProg?.weeks || []);
  return weeks.reduce((acc, w) => acc + (w.days || []).filter(d => !d.isRestDay).length, 0);
}


// ── Main Component ───────────────────────────────────────────────────────────

const ProgramIndexView = ({
  program,
  onStartDay,
  onCompleteDay,
  onUnenroll,
  onBack,
  onOpenReview
}) => {
  const prog = program?.rawProgram || program;
  const rawWeeks = prog?.weeks || [];
  const targetDurationWeeks = Number(prog?.durationWeeks) || (rawWeeks.length > 0 ? rawWeeks.length : 4);

  // Dynamically expand weeks if trainer provided repeating block templates (e.g. 2 weeks defined for a 4-week program)
  const weeks = (() => {
    if (rawWeeks.length === 0) return [];
    if (rawWeeks.length >= targetDurationWeeks) return rawWeeks;
    const expanded = [...rawWeeks];
    const templateWeeks = [...rawWeeks];
    while (expanded.length < targetDurationWeeks) {
      const nextIndex = expanded.length;
      const source = templateWeeks[nextIndex % templateWeeks.length];
      const newWeekNum = nextIndex + 1;
      expanded.push({
        ...source,
        weekNumber: newWeekNum,
        focus: source.focus ? `${source.focus} (Progression Week ${newWeekNum})` : `Week ${newWeekNum} Progression`
      });
    }
    return expanded;
  })();

  // Consistent week count: matches actual syllabus weeks
  const totalWeeks = weeks.length > 0 ? weeks.length : targetDurationWeeks;

  const currentWeek = prog?.progress?.currentWeek || 1;
  const currentDay = prog?.progress?.currentDay || 1;

  // Find next incomplete session for CTA button
  const nextIncomplete = (() => {
    for (const wk of weeks) {
      for (const d of (wk.days || [])) {
        if (!d.isRestDay && !isSessionCompleted(prog, wk.weekNumber, d.dayNumber)) {
          return { weekNum: wk.weekNumber, dayNum: d.dayNumber, day: d };
        }
      }
    }
    return null;
  })();

  const activeWk = nextIncomplete?.weekNum || currentWeek || 1;
  const [viewState, setViewState] = useState('index');
  const [activeDayInfo, setActiveDayInfo] = useState(null); // { weekNum, dayObj }
  const [expandedWeeks, setExpandedWeeks] = useState(() => ({ [activeWk]: true }));
  const [showWarmup, setShowWarmup] = useState(false);
  const [showCooldown, setShowCooldown] = useState(false);

  if (!prog) return null;

  const completedCount = getCompletedCount(prog);
  const totalWorkout = getTotalWorkoutDays(weeks);
  const progressPct = totalWorkout > 0 ? Math.round((completedCount / totalWorkout) * 100) : 0;

  const toggleWeek = (wNum) => {
    setExpandedWeeks(prev => ({
      ...prev,
      [wNum]: !prev[wNum]
    }));
  };

  const allWeeksExpanded = weeks.length > 0 && weeks.every(w => expandedWeeks[w.weekNumber]);
  const toggleAllWeeks = () => {
    if (allWeeksExpanded) {
      setExpandedWeeks({});
    } else {
      const all = {};
      weeks.forEach(w => { all[w.weekNumber] = true; });
      setExpandedWeeks(all);
    }
  };

  const handleOpenDay = (weekNum, dayObj) => {
    setActiveDayInfo({ weekNum, dayObj });
    setShowWarmup(false);
    setShowCooldown(false);
    setViewState('day');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartOrContinue = () => {
    if (nextIncomplete) {
      handleOpenDay(nextIncomplete.weekNum, nextIncomplete.day);
    } else if (weeks.length > 0 && weeks[0].days?.length > 0) {
      handleOpenDay(weeks[0].weekNumber || 1, weeks[0].days[0]);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // VIEW 1: DEDICATED DAY DETAIL VIEW (Compact, Essential Info, No Scroll Waste)
  // ══════════════════════════════════════════════════════════════════════════
  if (viewState === 'day' && activeDayInfo) {
    const { weekNum, dayObj: day } = activeDayInfo;
    const isDone = isSessionCompleted(prog, weekNum, day.dayNumber);
    const lockInfo = isDayLocked(prog, weeks, weekNum, day.dayNumber);
    const exercises = day.exercises || [];
    const warmup = day.warmup || [];
    const cooldown = day.cooldown || [];

    const currentWk = weeks.find(w => w.weekNumber === weekNum);
    const dayIndexInWeek = (currentWk?.days || []).findIndex(d => d.dayNumber === day.dayNumber);
    const prevDay = dayIndexInWeek > 0 ? currentWk.days[dayIndexInWeek - 1] : null;
    const nextDay = dayIndexInWeek < (currentWk?.days || []).length - 1 ? currentWk.days[dayIndexInWeek + 1] : null;

    const goToRequiredDay = () => {
      const reqWk = weeks.find(w => w.weekNumber === lockInfo.requiredWeek);
      const reqDay = (reqWk?.days || []).find(d => d.dayNumber === lockInfo.requiredDay);
      if (reqDay) handleOpenDay(lockInfo.requiredWeek, reqDay);
    };

    return (
      <div className="piv-container">
        {/* ── COMPACT TOP BAR (Back + Day Switcher) ─────────────────── */}
        <div className="piv-topbar">
          <button
            type="button"
            className="piv-back-btn"
            onClick={() => setViewState('index')}
          >
            <ChevronLeft size={16} /> Plans
          </button>

          <div className="piv-day-nav-group">
            <span className="piv-day-badge">
              W{weekNum} &bull; Day {day.dayNumber}
            </span>
            <button
              type="button"
              className="piv-icon-btn"
              disabled={!prevDay}
              onClick={() => prevDay && handleOpenDay(weekNum, prevDay)}
              aria-label="Previous Day"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="piv-icon-btn"
              disabled={!nextDay}
              onClick={() => nextDay && handleOpenDay(weekNum, nextDay)}
              aria-label="Next Day"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* ── COMPACT DAY HERO ──────────────────────────────────────── */}
        <div className={`piv-day-hero ${lockInfo.locked ? 'is-locked' : ''}`}>
          <div>
            <h2 className="piv-day-hero-title">
              {day.focus || day.title || 'Workout Session'}
            </h2>
            <div className="piv-day-meta" style={{ marginTop: '4px' }}>
              <span>{exercises.length} Exercise{exercises.length !== 1 ? 's' : ''}</span>
              {day.estimatedCalories > 0 && (
                <span>&bull; ~{day.estimatedCalories} kcal</span>
              )}
              {isDone && (
                <span className="piv-tag-done">&check; Done</span>
              )}
              {lockInfo.locked && (
                <span style={{ color: '#ef4444', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Lock size={12} /> Complete W{lockInfo.requiredWeek} D{lockInfo.requiredDay} first
                </span>
              )}
            </div>
          </div>

          <div className="piv-day-actions">
            {lockInfo.locked ? (
              <button
                type="button"
                className="piv-start-btn"
                onClick={goToRequiredDay}
              >
                <ArrowRight size={16} /> Go to W{lockInfo.requiredWeek} &bull; Day {lockInfo.requiredDay}
              </button>
            ) : !isDone && (
              <>
                {exercises.length > 0 && onStartDay && (
                  <button
                    type="button"
                    className="piv-start-btn"
                    style={{ flex: 1 }}
                    onClick={() => onStartDay(weekNum, day.dayNumber, exercises, day)}
                  >
                    <Play size={16} /> Start Workout
                  </button>
                )}
                {onCompleteDay && (
                  <button
                    type="button"
                    className="piv-secondary-btn"
                    onClick={() => onCompleteDay(prog._id, weekNum, day.dayNumber)}
                  >
                    <CheckCircle size={15} color="#10b981" /> Done
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* ── ESSENTIAL WORKOUT MOVEMENTS ───────────────────────────── */}
        <div className="piv-exercises-card">
          <h3 className="piv-section-heading">
            <Dumbbell size={16} color="#3b82f6" />
            Exercises ({exercises.length})
          </h3>

          {exercises.map((ex, idx) => (
            <div key={idx} className="piv-exercise-row">
              <div className="piv-exercise-thumb">
                {(ex.gifUrl || ex.mediaUrl) ? (
                  <img
                    src={ex.gifUrl || ex.mediaUrl}
                    alt={ex.name}
                    onError={e => { e.target.style.display = 'none'; }}
                  />
                ) : (
                  <span>#{idx + 1}</span>
                )}
              </div>

              <div className="piv-exercise-body">
                <h4 className="piv-exercise-name">{ex.name}</h4>
                <div className="piv-exercise-metrics">
                  <strong>{ex.sets} sets &times; {ex.reps}</strong>
                  {ex.restSeconds > 0 && <span>&bull; {ex.restSeconds}s rest</span>}
                  {ex.targetMuscle && <span>&bull; {ex.targetMuscle}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ── COLLAPSIBLE WARM-UP & COOL-DOWN (Zero scroll clutter) ─── */}
        {warmup.length > 0 && (
          <div className="piv-collapsible">
            <button
              type="button"
              className="piv-collapsible-trigger"
              onClick={() => setShowWarmup(prev => !prev)}
            >
              <span>Warm-Up ({warmup.length})</span>
              {showWarmup ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {showWarmup && (
              <div className="piv-collapsible-body">
                {warmup.map((w, i) => (
                  <div key={i} className="piv-routine-item">
                    <span>{w.text || w}</span>
                    {w.duration && <span style={{ color: '#38bdf8', fontWeight: 600 }}>{w.duration}m</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {cooldown.length > 0 && (
          <div className="piv-collapsible">
            <button
              type="button"
              className="piv-collapsible-trigger"
              onClick={() => setShowCooldown(prev => !prev)}
            >
              <span>Cool-Down ({cooldown.length})</span>
              {showCooldown ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {showCooldown && (
              <div className="piv-collapsible-body">
                {cooldown.map((c, i) => (
                  <div key={i} className="piv-routine-item">
                    <span>{c.text || c}</span>
                    {c.duration && <span style={{ color: '#a855f7', fontWeight: 600 }}>{c.duration}m</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VIEW 2: PROGRAM INDEX / SYLLABUS TABLE OF CONTENTS VIEW (Default)
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div className="piv-container">

      {/* ── TOP ACTION BAR (Back to Plans + Expand/Collapse) ───────── */}
      <div className="piv-topbar">
        {onBack ? (
          <button
            type="button"
            className="piv-back-btn"
            onClick={onBack}
          >
            <ChevronLeft size={16} /> Back to Plans
          </button>
        ) : <span />}

        {weeks.length > 1 && (
          <button
            type="button"
            className="piv-text-btn"
            onClick={toggleAllWeeks}
          >
            {allWeeksExpanded ? 'Collapse All' : 'Expand All'}
          </button>
        )}
      </div>

      {/* ── PROGRAM HERO HEADER (Full-width Title + Progress + CTA) ── */}
      <div className="piv-hero-card">
        <div className="piv-hero-top">
          <div className="piv-hero-icon">
            <Dumbbell size={20} />
          </div>
          <h2 className="piv-hero-title">
            {prog.title}
          </h2>
        </div>

        <div className="piv-progress-block">
          <div className="piv-progress-meta">
            <span>Week {currentWeek} &bull; Day {currentDay}</span>
            <span className={`piv-progress-pct ${progressPct === 100 ? 'is-done' : ''}`}>
              {progressPct}% ({completedCount}/{totalWorkout})
            </span>
          </div>
          <div className="piv-progress-track">
            <div
              className={`piv-progress-fill ${progressPct === 100 ? 'is-done' : ''}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="piv-cta-row">
          {nextIncomplete ? (
            <button
              type="button"
              className="piv-start-btn"
              onClick={handleStartOrContinue}
            >
              {completedCount === 0 ? (
                <><Play size={16} /> Start Week {nextIncomplete.weekNum} &bull; Day {nextIncomplete.dayNum}</>
              ) : (
                <><ArrowRight size={16} /> Continue Week {nextIncomplete.weekNum} &bull; Day {nextIncomplete.dayNum}</>
              )}
            </button>
          ) : (totalWorkout > 0 && completedCount >= totalWorkout) ? (
            <>
              <div className="piv-complete-pill">
                <Award size={16} /> All {totalWeeks} Weeks Completed!
              </div>
              {onOpenReview && (
                <button
                  type="button"
                  className="piv-review-btn"
                  onClick={() => onOpenReview(prog)}
                  style={{
                    background: prog.outcomeReport?.successScore
                      ? 'linear-gradient(135deg, #3b82f6, #2563eb)'
                      : 'linear-gradient(135deg, #f59e0b, #d97706)',
                  }}
                >
                  {prog.outcomeReport?.successScore ? (
                    <><Award size={15} /> Report ({prog.outcomeReport.successScore}%)</>
                  ) : (
                    <><Sparkles size={15} /> Review Results</>
                  )}
                </button>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* ── WEEKS ACCORDION ─────────────────────────────────────────── */}
      <div className="piv-weeks-list">
        {weeks.map((wk, wkIdx) => {
          const wNum = wk.weekNumber || wkIdx + 1;
          const wkDays = wk.days || [];
          const wkCompletedCount = wkDays.filter(d => !d.isRestDay && isSessionCompleted(prog, wNum, d.dayNumber)).length;
          const wkTotalWorkout = wkDays.filter(d => !d.isRestDay).length;
          const isAllDone = wkTotalWorkout > 0 && wkCompletedCount === wkTotalWorkout;
          const isCurrent = wNum === currentWeek;
          const isExpanded = Boolean(expandedWeeks[wNum]);

          return (
            <div
              key={wNum}
              className={`piv-week-card ${isCurrent ? 'is-current' : ''}`}
            >
              <button
                type="button"
                className={`piv-week-trigger ${isExpanded ? 'is-expanded' : ''}`}
                onClick={() => toggleWeek(wNum)}
              >
                <div className="piv-week-left">
                  <span className={`piv-week-badge ${isAllDone ? 'is-done' : ''}`}>
                    {isAllDone ? <CheckCircle size={15} /> : `W${wNum}`}
                  </span>
                  <div className="piv-week-info">
                    <div className="piv-week-title-row">
                      <span className="piv-week-title">Week {wNum}</span>
                      {isCurrent && <span className="piv-tag-current">Current</span>}
                      {isAllDone && <span className="piv-tag-done">&check; Done</span>}
                    </div>
                    {wk.focus && (
                      <div className="piv-week-focus">{wk.focus}</div>
                    )}
                  </div>
                </div>

                <div className="piv-week-right">
                  <span>{wkCompletedCount}/{wkTotalWorkout}</span>
                  {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </div>
              </button>

              {isExpanded && (
                <div className="piv-days-wrap">
                  {wkDays.map(day => {
                    const isDone = !day.isRestDay && isSessionCompleted(prog, wNum, day.dayNumber);
                    const dayLock = !day.isRestDay ? isDayLocked(prog, weeks, wNum, day.dayNumber) : { locked: false };
                    const exerciseCount = (day.exercises || []).length;

                    return (
                      <button
                        key={day.dayNumber}
                        type="button"
                        className={`piv-day-row ${day.isRestDay ? 'is-rest' : ''}`}
                        onClick={() => {
                          if (day.isRestDay) {
                            if (nextIncomplete) {
                              handleOpenDay(nextIncomplete.weekNum, nextIncomplete.day);
                            }
                          } else {
                            handleOpenDay(wNum, day);
                          }
                        }}
                      >
                        <div className="piv-day-left">
                          <div className={`piv-day-num ${isDone ? 'is-done' : (day.isRestDay || dayLock.locked) ? 'is-muted' : ''}`}>
                            {isDone ? <CheckCircle size={13} /> : dayLock.locked ? <Lock size={11} /> : day.dayNumber}
                          </div>

                          <div className="piv-day-text">
                            <div className="piv-day-title">
                              Day {day.dayNumber}: {day.focus || day.title || (day.isRestDay ? 'Rest & Recovery' : 'Workout')}
                            </div>
                            <div className="piv-day-sub">
                              {day.isRestDay
                                ? 'Rest Day'
                                : `${exerciseCount} Exercise${exerciseCount !== 1 ? 's' : ''}`}
                            </div>
                          </div>
                        </div>

                        {isDone && (
                          <span className="piv-tag-done">&check; Done</span>
                        )}
                        {!day.isRestDay && dayLock.locked && (
                          <span className="piv-day-locked">
                            <Lock size={11} /> Locked
                          </span>
                        )}
                        {!day.isRestDay && !isDone && !dayLock.locked && (
                          <span className="piv-day-action">
                            Start <ChevronRight size={14} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

    </div>
  );
};

export default ProgramIndexView;

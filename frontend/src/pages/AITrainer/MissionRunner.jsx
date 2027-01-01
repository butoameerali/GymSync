import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  Target, Zap, Activity, CheckCircle, CameraOff, Play, 
  RotateCcw, Plus, SkipForward, ArrowRight, Video, Sparkles, 
  ChevronRight, Dumbbell, Clock, ThumbsUp, Flame, Award, X, RefreshCw, Info
} from 'lucide-react';
import AIDetectorContainer from '../../ai-detectors/AIDetectorContainer';

const exerciseMediaCache = new Map();

const parseSafeReps = (val, fallback = 10) => {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return Math.round(val);
  if (typeof val === 'string') {
    const match = val.match(/\d+/);
    if (match) {
      const parsed = parseInt(match[0], 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  return fallback;
};

const parseSafeSets = (val, fallback = 3) => {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return Math.round(val);
  if (typeof val === 'string') {
    const match = val.match(/\d+/);
    if (match) {
      const parsed = parseInt(match[0], 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  return fallback;
};

const getGuaranteedMedia = (ex) => {
  if (!ex) return '';
  const direct = ex.gifUrl || ex.mediaUrl || ex.videoUrl;
  if (typeof direct !== 'string' || !direct.trim()) return '';
  return direct.includes('0043-s6bYM8w') ? direct.replace('0043-s6bYM8w', '0043-qXTaZnJ') : direct;
};

export const MissionRunner = ({ 
  dayTitle, 
  exercises = [], 
  initialExerciseIndex = 0,
  completedExerciseIndices = [],
  onExerciseComplete,
  onComplete, 
  onCancel 
}) => {
  // Overall Workout Phases:
  // 'brief' -> 'active' -> 'rest' -> 'celebration'
  const [phase, setPhase] = useState('brief');

  // Prevent background scrolling while MissionRunner overlay is active
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  const renderOverlay = (node) => {
    if (typeof document !== 'undefined') {
      return createPortal(node, document.body);
    }
    return node;
  };
  
  // Exercise & Set Tracking State
  const [currentExIndex, setCurrentExIndex] = useState(initialExerciseIndex || 0);
  const [currentSet, setCurrentSet] = useState(1);
  const [repsDone, setRepsDone] = useState(10);
  const [aiModeChoice, setAiModeChoice] = useState(null); // null | 'with_ai' | 'without_ai'
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const [showExerciseInfo, setShowExerciseInfo] = useState(false);

  useEffect(() => {
    if (typeof initialExerciseIndex === 'number' && initialExerciseIndex >= 0) {
      setCurrentExIndex(initialExerciseIndex);
    }
  }, [initialExerciseIndex]);

  useEffect(() => {
    setMediaLoadError(false);
    setShowExerciseInfo(false);
  }, [currentExIndex]);
  
  // Rest Timer State
  const [restCountdown, setRestCountdown] = useState(45);
  const restTimerRef = useRef(null);

  // Time & Gamification State
  const [, setStartTime] = useState(null);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [earnedXP, setEarnedXP] = useState(0);
  const [burnedKcal, setBurnedKcal] = useState(0);

  // Feedback State
  const [workoutFeeling, setWorkoutFeeling] = useState('good'); // 'easy' | 'good' | 'hard'
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // Issue report state
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportType, setReportType] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [reportMsg, setReportMsg] = useState('');

  // Mutable workout exercises state (supports real-time equipment swap)
  const [workoutExercises, setWorkoutExercises] = useState(() => (
    Array.isArray(exercises) ? exercises : []
  ));

  useEffect(() => {
    setWorkoutExercises(Array.isArray(exercises) ? exercises : []);
  }, [exercises]);

  const currentEx = workoutExercises[currentExIndex] || workoutExercises[0] || null;
  const totalExercises = workoutExercises.length;
  const totalSetsForCurrent = parseSafeSets(currentEx?.sets || currentEx?.defaultSets, 3);
  const targetRepsForCurrent = parseSafeReps(currentEx?.reps || currentEx?.defaultReps, 10);

  // Alternative equipment swap state
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [availableAlternatives, setAvailableAlternatives] = useState([]);
  const [loadingAlternatives, setLoadingAlternatives] = useState(false);

  const handleOpenSwapModal = async () => {
    if (!currentEx) return;
    setShowSwapModal(true);
    setLoadingAlternatives(true);

    const targetMuscle = String(currentEx.targetMuscle || currentEx.category || currentEx.name || 'Full Body').toLowerCase();
    setAvailableAlternatives([]);

    // Alternatives come from the exercise library; there are no sample exercises in the player.
    try {
      const searchKey = targetMuscle.replace(/[^a-z]/g, ' ').trim().split(/\s+/)[0] || '';
      const res = await fetch(`/api/exercises?search=${encodeURIComponent(searchKey)}&limit=10`);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.items || []);
        if (list.length > 0) {
          const apiFiltered = list
            .filter(e => e.name.toLowerCase() !== (currentEx.name || '').toLowerCase())
            .map(e => ({
              name: e.name,
              equipmentRequired: e.equipmentRequired || 'Bodyweight / Free',
              targetMuscle: e.targetMuscles?.[0] || e.category || 'Target Muscle',
              instructions: e.instructions || 'Perform with controlled form and full range of motion.',
              gifUrl: e.gifUrl || e.mediaUrl || '',
              mediaUrl: e.mediaUrl || e.gifUrl || ''
            }));
          if (apiFiltered.length > 0) {
            setAvailableAlternatives(apiFiltered.slice(0, 6));
          }
        }
      }
    } catch (e) {
      console.warn('Failed to query dynamic alternatives:', e);
    } finally {
      setLoadingAlternatives(false);
    }
  };

  const handleSelectSwap = (alt) => {
    const updated = [...workoutExercises];
    updated[currentExIndex] = {
      ...currentEx,
      name: alt.name,
      equipmentRequired: alt.equipmentRequired,
      targetMuscle: alt.targetMuscle || currentEx.targetMuscle,
      instructions: alt.instructions || currentEx.instructions,
      gifUrl: alt.gifUrl || '',
      mediaUrl: alt.mediaUrl || '',
      isSwapped: true
    };
    setWorkoutExercises(updated);
    setCurrentSet(1);
    setResolvedMedia(alt.gifUrl || alt.mediaUrl || '');
    setShowSwapModal(false);
  };

  // Helper: check if the current exercise has AI computer vision support
  const checkExerciseSupportsAI = (ex) => {
    if (!ex) return false;
    const id = String(ex.exerciseId || ex.id || '').toLowerCase();
    const name = String(ex.name || ex.exerciseName || ex.title || '').toLowerCase();
    return Boolean(
      ex.aiDetection?.enabled ||
      ex.isAiTrackable ||
      id.includes('pushup') ||
      name.includes('pushup') ||
      name.includes('push-up') ||
      id.includes('push_up') ||
      id.includes('running') ||
      name.includes('run')
    );
  };

  const isCurrentExAiSupported = checkExerciseSupportsAI(currentEx);

  // Calculate Initial Estimates
  useEffect(() => {
    const totalSetsAll = workoutExercises.reduce((acc, ex) => acc + parseSafeSets(ex.sets || ex.defaultSets, 3), 0);
    setEarnedXP(totalSetsAll * 25 + 50); // Base 50 XP + 25 per set
    setBurnedKcal(Math.round(totalSetsAll * 12.5)); // ~12.5 kcal per completed set
  }, [workoutExercises]);

  // Sync target reps when exercise changes
  useEffect(() => {
    if (!currentEx) return;
    setRepsDone(parseSafeReps(targetRepsForCurrent, 10));
    // If exercise doesn't have AI support, default directly to manual game mode
    if (!isCurrentExAiSupported) {
      setAiModeChoice('without_ai');
    } else {
      setAiModeChoice(null); // Prompt choice for AI-enabled exercise
    }
  }, [currentExIndex, targetRepsForCurrent, isCurrentExAiSupported]);

  // Dynamic media resolution for exercises where gifUrl/mediaUrl is not embedded directly in the routine
  const [resolvedMedia, setResolvedMedia] = useState(
    () => currentEx?.gifUrl || currentEx?.mediaUrl || currentEx?.videoUrl || getGuaranteedMedia(currentEx)
  );

  useEffect(() => {
    if (!currentEx) {
      setResolvedMedia('');
      return;
    }
    const directMedia = currentEx.gifUrl || currentEx.mediaUrl || currentEx.videoUrl;
    if (directMedia) {
      setResolvedMedia(directMedia);
      return;
    }

    const exName = (currentEx.name || currentEx.exerciseName || currentEx.title || '').trim();
    if (!exName) {
      setResolvedMedia(getGuaranteedMedia(currentEx));
      return;
    }

    const cacheKey = exName.toLowerCase();
    if (exerciseMediaCache.has(cacheKey)) {
      setResolvedMedia(exerciseMediaCache.get(cacheKey));
      return;
    }

    let isMounted = true;
    fetch(`/api/exercises?search=${encodeURIComponent(exName)}`)
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (!isMounted) return;
        const list = Array.isArray(data) ? data : (data.items || []);
        const target = exName.trim().toLowerCase();

        // Smart ranking: prioritize direct barbell/dumbbell and non-band variants
        const withMedia = list.filter(e => Boolean(e.mediaUrl || e.gifUrl));
        let matched = null;

        if (withMedia.length > 0) {
          // 1. Exact name match
          matched = withMedia.find(e => e.name.trim().toLowerCase() === target);

          // 2. Exact match with barbell prefix (e.g. "bench press" -> "barbell bench press")
          if (!matched) {
            matched = withMedia.find(e => e.name.toLowerCase() === `barbell ${target}`);
          }

          // 3. Exact match with dumbbell prefix
          if (!matched) {
            matched = withMedia.find(e => e.name.toLowerCase() === `dumbbell ${target}`);
          }

          // 4. Non-band, non-smith match that contains target word
          if (!matched) {
            matched = withMedia.find(e => {
              const n = e.name.toLowerCase();
              if (!target.includes('band') && (n.includes('band') || n.includes('resistance'))) return false;
              if (!target.includes('smith') && n.includes('smith')) return false;
              return n.includes(target);
            });
          }

          // 5. Any non-band match
          if (!matched) {
            matched = withMedia.find(e => !e.name.toLowerCase().includes('band'));
          }

          // 6. Fallback
          if (!matched) {
            matched = withMedia[0];
          }
        }

        if (matched) {
          const media = matched.mediaUrl || matched.gifUrl;
          exerciseMediaCache.set(cacheKey, media);
          setResolvedMedia(media);
        } else {
          setResolvedMedia(getGuaranteedMedia(currentEx));
        }
      })
      .catch(() => {
        if (isMounted) setResolvedMedia(getGuaranteedMedia(currentEx));
      });

    return () => { isMounted = false; };
  }, [currentEx?.name, currentEx?.exerciseName, currentEx?.title, currentEx?.gifUrl, currentEx?.mediaUrl, currentEx?.videoUrl]);

  // Workout Duration Timer
  useEffect(() => {
    let interval = null;
    if (phase === 'active' || phase === 'rest') {
      interval = setInterval(() => {
        setElapsedSecs(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [phase]);

  // Rest Countdown Interval
  useEffect(() => {
    if (phase === 'rest') {
      restTimerRef.current = setInterval(() => {
        setRestCountdown(prev => {
          if (prev <= 1) {
            clearInterval(restTimerRef.current);
            advanceToNextSetOrExercise();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(restTimerRef.current);
  }, [phase, currentSet, currentExIndex]);

  // Start the Workout Session
  const handleStartWorkout = () => {
    setStartTime(Date.now());
    setPhase('active');
  };

  // Complete a Set (Manual or AI)
  const handleCompleteSet = () => {

    const hasMoreSets = currentSet < totalSetsForCurrent;
    const hasMoreExercises = currentExIndex < totalExercises - 1;

    if (hasMoreSets) {
      // Trigger Game-Style Rest Countdown for next set of current movement
      const restDuration = Number(currentEx.restTime) || (currentEx.isWarmup ? 15 : 45);
      setRestCountdown(restDuration);
      setPhase('rest');
    } else {
      // All sets of THIS exercise are finished! Save progress immediately!
      if (onExerciseComplete) {
        onExerciseComplete(currentExIndex, currentEx.name);
      }

      if (hasMoreExercises) {
        const restDuration = Number(currentEx.restTime) || (currentEx.isWarmup ? 15 : 60);
        setRestCountdown(restDuration);
        setPhase('rest');
      } else {
        // All sets of all exercises completed!
        setPhase('celebration');
      }
    }
  };

  // Advance logic after Rest finishes or is skipped
  const advanceToNextSetOrExercise = () => {
    if (currentSet < totalSetsForCurrent) {
      // Next set of same exercise
      setCurrentSet(prev => prev + 1);
      if (isCurrentExAiSupported) {
        setAiModeChoice(null); // Re-prompt or keep choice
      } else {
        setAiModeChoice('without_ai');
      }
      setPhase('active');
    } else if (currentExIndex < totalExercises - 1) {
      // Next exercise in mission
      setCurrentExIndex(prev => prev + 1);
      setCurrentSet(1);
      setPhase('active');
    } else {
      // Finished
      setPhase('celebration');
    }
  };

  // Rest controls
  const handleAddRestTime = (seconds = 15) => {
    setRestCountdown(prev => prev + seconds);
  };

  const handleSkipRest = () => {
    if (restTimerRef.current) clearInterval(restTimerRef.current);
    advanceToNextSetOrExercise();
  };

  // Skip current exercise entirely
  const handleSkipCurrentExercise = () => {
    if (currentExIndex < totalExercises - 1) {
      setCurrentExIndex(prev => prev + 1);
      setCurrentSet(1);
      setPhase('active');
    } else {
      setPhase('celebration');
    }
  };

  // Format MM:SS helper
  const formatTime = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Final completion handler
  const handleFinishMission = () => {
    if (onComplete) {
      onComplete({
        xp: earnedXP,
        calories: burnedKcal,
        durationMinutes: Math.max(1, Math.round(elapsedSecs / 60)),
        feeling: workoutFeeling,
        completedExercisesCount: totalExercises
      });
    }
  };

  if (!currentEx) {
    return renderOverlay(
      <div className="mission-runner-overlay">
        <div className="mission-runner-content" style={{ textAlign: 'center' }}>
          <button className="mission-close-btn" onClick={onCancel} title="Exit Workout"><X size={20} /></button>
          <Dumbbell size={42} style={{ opacity: 0.55, marginBottom: 12 }} />
          <h2 className="mission-title">No exercises in this workout</h2>
          <p>This session will be available after an exercise plan is added.</p>
          <button className="btn btn-primary" onClick={onCancel}>Back</button>
        </div>
      </div>
    );
  }

  // ── 1. BRIEF PHASE (Mission Overview) ──────────────────────────────────
  if (phase === 'brief') {
    return renderOverlay(
      <div className="mission-runner-overlay">
        <div className="mission-runner-content">
          <button 
            className="mission-close-btn"
            onClick={onCancel}
            title="Exit Workout"
          >
            <X size={20} />
          </button>
          
          <div className="mission-badge">
            <Target size={16} /> READY TO TRAIN
          </div>
          
          <h2 className="mission-title">{dayTitle || "Today's Active Mission"}</h2>
          
          <div className="mission-details">
            <div className="mission-detail-item">
              <span className="mission-detail-label">Exercises to Complete</span>
              <span className="mission-detail-value">{totalExercises} Movements</span>
            </div>
            <div className="mission-detail-item">
              <span className="mission-detail-label">Target Volume</span>
              <span className="mission-detail-value">
                {workoutExercises.reduce((acc, ex) => acc + parseSafeSets(ex.sets || ex.defaultSets, 3), 0)} Total Sets
              </span>
            </div>
            <div className="mission-detail-item">
              <span className="mission-detail-label">Estimated Energy Burn</span>
              <span className="mission-detail-value mission-burn-val">
                <Flame size={16} /> ~{burnedKcal} kcal
              </span>
            </div>
            <div className="mission-detail-item">
              <span className="mission-detail-label">Reward Points</span>
              <span className="mission-detail-value mission-reward-val">
                <Award size={16} /> +{earnedXP} XP
              </span>
            </div>
          </div>

          {/* Exercise Preview List */}
          <div className="mission-exercise-preview-list">
            <p className="mission-preview-heading">SESSION MOVEMENTS ({totalExercises})</p>
            {workoutExercises.map((ex, idx) => {
              const hasAi = checkExerciseSupportsAI(ex);
              const isAlreadyDone = completedExerciseIndices.includes(idx);
              const isCurrent = idx === currentExIndex;
              return (
                <div 
                  key={idx} 
                  className={`mission-preview-card ${isCurrent && !isAlreadyDone ? 'is-current' : ''} ${isAlreadyDone ? 'is-done' : ''}`}
                >
                  <div 
                    className={`mission-preview-number ${isAlreadyDone ? 'is-done' : ''} ${ex.isWarmup && !isAlreadyDone ? 'is-warmup' : ''}`}
                  >
                    {isAlreadyDone ? '✓' : idx + 1}
                  </div>
                  <div className="mission-preview-info">
                    <span 
                      className="mission-preview-name"
                      style={{ textDecoration: isAlreadyDone ? 'line-through' : 'none' }}
                    >
                      {ex.name || ex.exerciseName || ex.title || 'Exercise'}
                    </span>
                    <span className="mission-preview-sub">
                      {ex.isWarmup ? '🔥 Warm-Up • ' : ''}
                      {ex.sets || ex.defaultSets || 1} set{Number(ex.sets || 1) > 1 ? 's' : ''} × {ex.reps || ex.defaultReps || '60s'} • {ex.targetMuscle || ex.target || ex.muscle || 'Full Body'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    {isAlreadyDone && (
                      <span className="mission-status-pill done">
                        ✓ Done
                      </span>
                    )}
                    {isCurrent && !isAlreadyDone && (
                      <span className="mission-status-pill start-here">
                        👉 Start Here
                      </span>
                    )}
                    {ex.isWarmup && (
                      <span className="mission-status-pill warmup">
                        Warm-Up
                      </span>
                    )}
                    {hasAi && (
                      <span className="mission-ai-tag">
                        <Sparkles size={12} /> AI Available
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button className="mission-btn mission-btn-start" onClick={handleStartWorkout}>
            <Play size={20} /> {completedExerciseIndices.length > 0 ? `RESUME WORKOUT (Movement ${currentExIndex + 1})` : 'START WORKOUT NOW'}
          </button>
        </div>
      </div>
    );
  }

  // ── 2. ACTIVE EXERCISE PHASE ──────────────────────────────────────────
  if (phase === 'active') {
    const progressPercent = Math.round(((currentExIndex) / totalExercises) * 100);

    // Full-screen AI Camera mode — clean camera viewport with only a Back button
    if (isCurrentExAiSupported && aiModeChoice === 'with_ai') {
      return renderOverlay(
        <div className="mission-camera-fullscreen">
          <AIDetectorContainer
            fullScreen
            detectorId={currentEx.aiDetection?.detectorId || 'pushup_v1'}
            exerciseName={currentEx.name || currentEx.exerciseName || currentEx.title || 'Exercise'}
            onCompleteSession={(result) => {
              const detectedCount = typeof result?.reps === 'number'
                ? result.reps
                : typeof result?.count === 'number'
                  ? result.count
                  : (result?.repCount || targetRepsForCurrent);
              handleCompleteSet('ai', detectedCount);
            }}
            onFallbackToManual={() => setAiModeChoice(null)}
          />
        </div>
      );
    }

    return renderOverlay(
      <div className="mission-runner-overlay">
        <div className={`mission-runner-content active-exercise-card${aiModeChoice === null ? ' no-scroll' : ''}`}>
          
          {/* Top Header Bar */}
          <div className="mission-active-header">
            <div className="mission-header-info">
              <span className="mission-step-counter" style={{ color: currentEx.isWarmup ? '#f59e0b' : '#3b82f6' }}>
                {currentEx.isWarmup ? '🔥 WARM-UP' : 'MOVEMENT'} {currentExIndex + 1} OF {totalExercises}
              </span>
              <div className="mission-time-badge">
                <Clock size={14} /> {formatTime(elapsedSecs)}
              </div>
            </div>
            
            <button 
              className="mission-exit-btn"
              onClick={() => setShowExitConfirm(true)}
              title="Exit Workout"
              aria-label="Exit Workout"
            >
              <X size={20} />
            </button>
          </div>

          {/* Progress Bar */}
          <div className="mission-progress-bar-bg">
            <div 
              className="mission-progress-bar-fill" 
              style={{ width: `${Math.max(5, progressPercent)}%` }} 
            />
          </div>

          {/* Exit Confirmation Modal */}
          {showExitConfirm && (
            <div className="mission-exit-confirm-overlay">
              <div className="mission-exit-confirm-card">
                <h3>Leave Workout?</h3>
                <p>Your session is in progress. Are you sure you want to stop now?</p>
                <div className="mission-confirm-actions">
                  <button className="btn btn-secondary" onClick={() => setShowExitConfirm(false)}>
                    Keep Training
                  </button>
                  <button className="btn btn-danger" onClick={onCancel}>
                    Exit Workout
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Exercise Heading */}
          <div className="mission-active-title-block">
            <div className="mission-exercise-title-row">
              <h2 className="mission-exercise-name">
                {currentEx.name || currentEx.exerciseName || currentEx.title || 'Exercise'}
              </h2>
              <button
                type="button"
                className="mission-info-btn"
                onClick={() => setShowExerciseInfo(true)}
                title="Exercise Info, Form Cue & Alternatives"
                aria-label="Exercise Info"
              >
                <Info size={16} />
                <span>Info</span>
              </button>
            </div>
            <div className="mission-active-tags">
              <span className="mission-tag-badge highlight">
                Set {currentSet} of {totalSetsForCurrent}
              </span>
            </div>
          </div>

          {/* Exercise Info Modal (Target Muscle, Form Cue, Alternatives & Swap) */}
          {showExerciseInfo && (
            <div className="mission-exit-confirm-overlay" onClick={() => setShowExerciseInfo(false)}>
              <div
                className="mission-exit-confirm-card mission-info-popup"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mission-info-popup-header">
                  <h3>{currentEx.name || currentEx.exerciseName || currentEx.title || 'Exercise Info'}</h3>
                  <button
                    type="button"
                    className="mission-exit-btn"
                    onClick={() => setShowExerciseInfo(false)}
                    aria-label="Close Info"
                    style={{ width: 30, height: 30, minWidth: 30 }}
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="mission-info-popup-body">
                  {(currentEx.targetMuscle || currentEx.target || currentEx.muscle) && (
                    <div className="mission-info-section">
                      <strong>Target Muscle:</strong> {currentEx.targetMuscle || currentEx.target || currentEx.muscle}
                    </div>
                  )}

                  {currentEx.keyCue && (
                    <div className="mission-info-section cue">
                      <strong>Form Cue:</strong> {currentEx.keyCue}
                    </div>
                  )}

                  {(currentEx.easierOption || currentEx.harderOption) && (
                    <div className="mission-info-section alternatives">
                      {currentEx.easierOption && (
                        <div>
                          <span style={{ color: '#10b981', fontWeight: 700 }}>Easier:</span> {currentEx.easierOption}
                        </div>
                      )}
                      {currentEx.harderOption && (
                        <div>
                          <span style={{ color: '#f59e0b', fontWeight: 700 }}>Harder:</span> {currentEx.harderOption}
                        </div>
                      )}
                    </div>
                  )}

                  {currentEx.instructions && currentEx.instructions !== 'Follow AI targets' && (
                    <div className="mission-info-section">
                      <strong>Instructions:</strong> {currentEx.instructions}
                    </div>
                  )}

                  {!currentEx.keyCue && !currentEx.easierOption && !currentEx.harderOption && (!currentEx.instructions || currentEx.instructions === 'Follow AI targets') && (
                    <div className="mission-info-section">
                      Focus on controlled movement and full range of motion.
                    </div>
                  )}
                </div>

                <div className="mission-info-popup-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setShowExerciseInfo(false);
                      handleOpenSwapModal();
                    }}
                    className="mission-info-swap-btn"
                  >
                    <RefreshCw size={14} /> Swap Exercise
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setShowExerciseInfo(false)}
                  >
                    Got It
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── SCENARIO A: AI Choice Mode for AI-Supported Exercises ── */}
          {isCurrentExAiSupported && aiModeChoice === null && (
            <div className="mission-ai-choice-panel">
              <div className="mission-ai-choice-header">
                <h3>Choose How to Track Set {currentSet}</h3>
              </div>

              <div className="mission-ai-choice-cards">
                <button 
                  className="mission-choice-card ai-choice"
                  onClick={() => setAiModeChoice('with_ai')}
                >
                  <div className="choice-icon-wrap">
                    <Video size={26} color="#10b981" />
                  </div>
                  <div className="choice-text">
                    <h4>Track with AI Camera</h4>
                    <p>Full-screen camera & auto rep counting</p>
                  </div>
                  <ChevronRight size={20} color="#10b981" />
                </button>

                <button 
                  className="mission-choice-card manual-choice"
                  onClick={() => setAiModeChoice('without_ai')}
                >
                  <div className="choice-icon-wrap">
                    <Play size={26} color="#3b82f6" />
                  </div>
                  <div className="choice-text">
                    <h4>Track Manually</h4>
                    <p>Log reps with rest timer</p>
                  </div>
                  <ChevronRight size={20} color="#3b82f6" />
                </button>
              </div>
            </div>
          )}

          {/* ── SCENARIO C: Manual Game Mode (For all exercises without AI or chosen manual) ── */}
          {aiModeChoice === 'without_ai' && (
            <div className="mission-manual-game-container">
              
              {/* Exercise Demo Animation / Illustration Placeholder */}
              {(() => {
                const guaranteed = getGuaranteedMedia(currentEx);
                const rawMedia = currentEx.gifUrl || currentEx.mediaUrl || currentEx.videoUrl || resolvedMedia || guaranteed;
                // Auto-fix any legacy cached broken hash for Barbell Squat
                let exerciseMedia = (typeof rawMedia === 'string' && rawMedia.includes('0043-s6bYM8w'))
                  ? rawMedia.replace('0043-s6bYM8w', '0043-qXTaZnJ')
                  : rawMedia;

                if (!exerciseMedia || (mediaLoadError && exerciseMedia !== guaranteed)) {
                  exerciseMedia = guaranteed;
                }

                const isVideo = typeof exerciseMedia === 'string' && (exerciseMedia.endsWith('.mp4') || exerciseMedia.endsWith('.webm'));
                const showMedia = Boolean(exerciseMedia);

                return (
                  <div className={`mission-manual-visual-card ${showMedia ? 'has-gif' : 'no-gif'}`}>
                    {showMedia ? (
                      isVideo ? (
                        <video
                          key={exerciseMedia}
                          src={exerciseMedia}
                          autoPlay
                          loop
                          muted
                          playsInline
                          onError={() => {
                            setResolvedMedia(guaranteed);
                            setMediaLoadError(true);
                          }}
                          className="mission-exercise-gif"
                        />
                      ) : (
                        <img 
                          key={exerciseMedia}
                          src={exerciseMedia} 
                          alt={currentEx.name} 
                          onError={(e) => {
                            if (e.currentTarget.src !== guaranteed) {
                              e.currentTarget.src = guaranteed;
                            } else {
                              setMediaLoadError(true);
                            }
                          }}
                          className="mission-exercise-gif"
                        />
                      )
                    ) : (
                      <div className="mission-exercise-icon-placeholder">
                        <Dumbbell size={24} color="#3b82f6" />
                        <p>{currentEx.instructions && currentEx.instructions !== 'Follow AI targets' ? currentEx.instructions : 'Focus on controlled movement & full range of motion'}</p>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Set Tracker & Rep Controller */}
              <div className="mission-set-controller-card">
                <span className="mission-set-title">SET {currentSet} OF {totalSetsForCurrent}</span>
                
                <div className="mission-reps-counter-wrap">
                  <button 
                    className="mission-counter-btn"
                    onClick={() => setRepsDone(prev => Math.max(1, (Number.isFinite(prev) ? prev : 10) - 1))}
                    title="Decrease Reps"
                  >
                    -
                  </button>

                  <div className="mission-reps-number-block">
                    <span className="mission-reps-number">{Number.isFinite(repsDone) ? repsDone : 10}</span>
                    <span className="mission-reps-label">REPS COMPLETED</span>
                  </div>

                  <button 
                    className="mission-counter-btn"
                    onClick={() => setRepsDone(prev => (Number.isFinite(prev) ? prev : 10) + 1)}
                    title="Increase Reps"
                  >
                    +
                  </button>
                </div>

                <span className="mission-target-hint">
                  Target for this set: <strong>
                    {currentEx.isWarmup 
                      ? (typeof currentEx.duration === 'string' && currentEx.duration.includes('sec') ? currentEx.duration : `${targetRepsForCurrent} reps`) 
                      : `${targetRepsForCurrent} reps`}
                  </strong>
                </span>
              </div>

              {/* Main Interactive Action Buttons */}
              <div className="mission-action-bar">
                <button 
                  className="mission-btn mission-btn-start mission-btn-log"
                  onClick={() => handleCompleteSet('manual', Number.isFinite(repsDone) ? repsDone : targetRepsForCurrent)}
                >
                  <CheckCircle size={22} /> {currentEx.isWarmup ? `COMPLETE WARM-UP SET ${currentSet}` : `COMPLETE SET ${currentSet}`}
                </button>

                <div className="mission-sub-actions">

                  <button 
                    className="mission-text-action-btn"
                    onClick={handleSkipCurrentExercise}
                  >
                    <SkipForward size={16} /> Skip This Exercise
                  </button>
                  
                  {isCurrentExAiSupported && (
                    <button 
                      className="mission-text-action-btn highlight"
                      onClick={() => setAiModeChoice('with_ai')}
                    >
                      <Video size={16} /> Turn on AI Camera
                    </button>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* ── ALTERNATIVE MOVEMENT / EQUIPMENT SWAP MODAL ── */}
          {showSwapModal && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.8)',
              backdropFilter: 'blur(6px)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px'
            }}>
              <div style={{
                background: 'var(--card-bg, #1e293b)',
                border: '1px solid var(--card-border, #334155)',
                borderRadius: '20px',
                width: '100%',
                maxWidth: '520px',
                maxHeight: '85vh',
                overflowY: 'auto',
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                color: '#f8fafc'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#3b82f6', textTransform: 'uppercase' }}>
                      Equipment Alternative
                    </span>
                    <h3 style={{ margin: '4px 0 0', fontSize: '1.15rem', fontWeight: 800 }}>
                      Swap {currentEx.name}
                    </h3>
                  </div>
                  <button 
                    onClick={() => setShowSwapModal(false)}
                    style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <p style={{ margin: 0, fontSize: '0.85rem', color: '#94a3b8', lineHeight: 1.5 }}>
                  Don't have this equipment in your gym or training at home? Swap to a bodyweight or dumbbell alternative targeting the same muscle group:
                </p>

                {loadingAlternatives ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                    Finding alternatives...
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {availableAlternatives.map((alt, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: '14px',
                          borderRadius: '12px',
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px'
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#ffffff' }}>
                              {alt.name}
                            </span>
                            <span style={{
                              fontSize: '0.7rem',
                              padding: '2px 8px',
                              borderRadius: '10px',
                              background: 'rgba(16, 185, 129, 0.15)',
                              color: '#10b981',
                              fontWeight: 600
                            }}>
                              {alt.equipmentRequired}
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.4 }}>
                            {alt.instructions}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectSwap(alt)}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            background: '#3b82f6',
                            color: '#ffffff',
                            border: 'none',
                            fontWeight: 600,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          Swap
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowSwapModal(false)}
                  style={{
                    marginTop: '8px',
                    padding: '10px',
                    borderRadius: '10px',
                    background: 'transparent',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#94a3b8',
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  Keep Current Movement
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    );
  }

  // ── 3. REST COUNTDOWN PHASE ───────────────────────────────────────────
  if (phase === 'rest') {
    const hasMoreSetsForCurrent = currentSet < totalSetsForCurrent;
    const nextExerciseObj = workoutExercises[currentExIndex + 1];

    return renderOverlay(
      <div className="mission-runner-overlay">
        <div className="mission-runner-content mission-rest-card">
          <button 
            className="mission-close-btn"
            onClick={() => setShowExitConfirm(true)}
            title="Exit Workout"
            aria-label="Exit Workout"
          >
            <X size={20} />
          </button>

          {/* Exit Confirmation Modal */}
          {showExitConfirm && (
            <div className="mission-exit-confirm-overlay">
              <div className="mission-exit-confirm-card">
                <h3>Leave Workout?</h3>
                <p>Your session is in progress. Are you sure you want to stop now?</p>
                <div className="mission-confirm-actions">
                  <button className="btn btn-secondary" onClick={() => setShowExitConfirm(false)}>
                    Keep Training
                  </button>
                  <button className="btn btn-danger" onClick={onCancel}>
                    Exit Workout
                  </button>
                </div>
              </div>
            </div>
          )}
          
          <div className="mission-badge" style={{ color: '#3b82f6' }}>
            <Activity size={16} /> RECOVERY PERIOD
          </div>
          
          <h2 className="mission-rest-title">Take a Breath</h2>
          <p className="mission-rest-subtitle">Rest fuels muscle recovery and maximum power output.</p>

          {/* Large Game-Style Countdown Circle */}
          <div className="mission-rest-timer-circle">
            <span className="mission-rest-countdown-digits">
              {formatTime(restCountdown)}
            </span>
            <span className="mission-rest-countdown-label">REST REMAINING</span>
          </div>

          {/* Up Next Preview */}
          <div className="mission-up-next-banner">
            <span className="up-next-label">UP NEXT:</span>
            <span className="up-next-value">
              {hasMoreSetsForCurrent 
                ? `Set ${currentSet + 1} of ${totalSetsForCurrent} • ${currentEx.name || 'Exercise'}`
                : `Next Movement: ${nextExerciseObj?.name || 'Next Exercise'}`
              }
            </span>
          </div>

          {/* Rest Control Buttons */}
          <div className="mission-rest-actions-row">
            <button 
              className="mission-btn mission-btn-fallback"
              onClick={() => handleAddRestTime(15)}
            >
              <Plus size={18} /> +15 SECONDS
            </button>

            <button 
              className="mission-btn mission-btn-start"
              style={{ background: '#3b82f6' }}
              onClick={handleSkipRest}
            >
              <SkipForward size={18} /> SKIP REST & START
            </button>
          </div>

        </div>
      </div>
    );
  }

  // ── 4. CELEBRATION PHASE (Mission Complete) ───────────────────────────
  if (phase === 'celebration') {
    return renderOverlay(
      <div className="mission-runner-overlay">
        <div className="mission-runner-content mission-celebration">
          <button 
            className="mission-close-btn"
            onClick={onCancel}
            title="Close"
            aria-label="Close"
          >
            <X size={20} />
          </button>
          
          <div className="mission-celebration-trophy">
            <CheckCircle size={72} color="#10b981" />
          </div>

          <h2 className="mission-celebration-heading">MISSION COMPLETE!</h2>
          <p className="mission-celebration-sub">
            Incredible dedication. Every set brings you closer to your fitness goals.
          </p>

          {/* Gamification Stats Card */}
          <div className="mission-stats-summary-grid">
            <div className="mission-stat-box">
              <Flame size={24} color="#f59e0b" />
              <span className="stat-number">~{burnedKcal}</span>
              <span className="stat-label">KCAL BURNED</span>
            </div>

            <div className="mission-stat-box">
              <Award size={24} color="#10b981" />
              <span className="stat-number">+{earnedXP}</span>
              <span className="stat-label">XP EARNED</span>
            </div>

            <div className="mission-stat-box">
              <Clock size={24} color="#3b82f6" />
              <span className="stat-number">{Math.max(1, Math.round(elapsedSecs / 60))}m</span>
              <span className="stat-label">TOTAL TIME</span>
            </div>
          </div>

          {/* Quick Feeling Feedback (Easy / Good / Hard) */}
          <div className="mission-feedback-section">
            <p className="feedback-question">HOW DID THIS WORKOUT FEEL?</p>
            <div className="feedback-options-row">
              <button 
                className={`feedback-chip ${workoutFeeling === 'easy' ? 'active easy' : ''}`}
                onClick={() => setWorkoutFeeling('easy')}
              >
                🟢 Too Easy
              </button>
              <button 
                className={`feedback-chip ${workoutFeeling === 'good' ? 'active good' : ''}`}
                onClick={() => setWorkoutFeeling('good')}
              >
                🔵 Just Right
              </button>
              <button 
                className={`feedback-chip ${workoutFeeling === 'hard' ? 'active hard' : ''}`}
                onClick={() => setWorkoutFeeling('hard')}
              >
                🔴 Very Hard
              </button>
            </div>
          </div>

          <button 
            className="mission-btn mission-btn-start" 
            style={{ fontSize: '1.2rem', padding: '18px' }}
            onClick={handleFinishMission}
          >
            <CheckCircle size={22} /> LOG & COMPLETE SESSION
          </button>

          {/* Issue Report Option */}
          <div style={{ marginTop: '20px' }}>
            {!showReportForm ? (
              <button
                onClick={() => setShowReportForm(true)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '0.85rem', cursor: 'pointer', textDecoration: 'underline' }}
              >
                Did something go wrong? Report an issue
              </button>
            ) : (
              <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '12px', padding: '16px', marginTop: '8px', textAlign: 'left' }}>
                <p style={{ color: '#f87171', fontWeight: 'bold', marginBottom: '8px', fontSize: '0.85rem' }}>Report Completion Discrepancy</p>
                <select
                  value={reportType}
                  onChange={e => setReportType(e.target.value)}
                  style={{ width: '100%', background: 'var(--input-bg)', color: 'var(--text-primary)', border: '1px solid var(--card-border)', borderRadius: '8px', padding: '8px', marginBottom: '8px', fontSize: '0.85rem' }}
                >
                  <option value="">Select reason…</option>
                  <option value="MinorIssue">Minor issue (display glitch or wrong rep count)</option>
                  <option value="FormFraud">Marked done but did not complete exercises</option>
                  <option value="CalorieAdjustment">Adjust calories down</option>
                </select>
                <textarea
                  value={reportDesc}
                  onChange={e => setReportDesc(e.target.value)}
                  placeholder="Additional details (optional)…"
                  rows={2}
                  style={{ width: '100%', background: 'var(--input-bg)', color: 'var(--text-primary)', border: '1px solid var(--card-border)', borderRadius: '8px', padding: '8px', fontSize: '0.8rem', resize: 'none' }}
                />
                <button 
                  className="btn btn-sm btn-secondary" 
                  style={{ marginTop: '8px' }}
                  onClick={async () => {
                    if (!reportType) {
                      setReportMsg('Please select a reason first.');
                      return;
                    }
                    try {
                      const token = localStorage.getItem('gymsync_token');
                      const res = await fetch('/api/complaints', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          ...(token ? { Authorization: `Bearer ${token}` } : {})
                        },
                        body: JSON.stringify({
                          reportedEntityType: 'WorkoutSession',
                          reportedEntityTitle: dayTitle || 'Workout Session',
                          reason: reportType,
                          description: reportDesc || 'Submitted from MissionRunner completion screen'
                        })
                      });
                      if (res.ok) {
                        setShowReportForm(false);
                        setReportMsg('Report submitted to support.');
                      } else {
                        setReportMsg('Failed to submit report.');
                      }
                    } catch {
                      setReportMsg('Network error submitting report.');
                    }
                  }}
                >
                  Submit Feedback
                </button>
              </div>
            )}
            {reportMsg && <p style={{ color: '#10b981', fontSize: '0.8rem', marginTop: '8px' }}>{reportMsg}</p>}
          </div>

        </div>
      </div>
    );
  }

  return null;
};

export default MissionRunner;

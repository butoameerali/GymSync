import React, { useState, useEffect, useMemo } from 'react';
import {
  Utensils,
  CheckCircle,
  Calendar,
  Flame,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Award,
  Scale,
  History,
  Sparkles,
  Info,
  Dumbbell,
  X
} from 'lucide-react';
import MedicalDisclaimer from '../../components/common/MedicalDisclaimer';
import foodLogService from '../../features/foodLogging/foodLogService';
import DietProgramIndexView from '../../features/foodLogging/DietProgramIndexView';
import BodyMeasurementModal from '../../features/foodLogging/BodyMeasurementModal';
import BodyMeasurementHistoryView from '../../features/foodLogging/BodyMeasurementHistoryView';

/**
 * AITrainerDietMode
 *
 * Professional English UI matching AITrainerAIMode and ProgramIndexView:
 * 1. If no instructor workout program is active, display a clean empty state.
 * 2. Daily calories and nutrition targets are prescribed strictly by the instructor.
 * 3. When training finishes/unenrolls, the nutrition plan completes as well.
 */
const AITrainerDietMode = ({ activeProgram, onBrowsePrograms }) => {
  const [selectedPlanForView, setSelectedPlanForView] = useState(null);
  const [activeCoachTick, setActiveCoachTick] = useState(null);
  const [showBodyModal, setShowBodyModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [isReviewMode, setIsReviewMode] = useState(false);

  // Authoritative diet plan state from backend
  const [dbActiveDiet, setDbActiveDiet] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchActiveDiet = () => {
    setIsLoading(true);
    foodLogService.getActiveDietPlan()
      .then(diet => {
        setDbActiveDiet(diet || null);
      })
      .catch(err => {
        console.warn('Could not fetch active diet:', err?.message);
        setDbActiveDiet(null);
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchActiveDiet();
  }, [activeProgram]);

  // Construct unified authoritative diet program ONLY if active
  const unifiedDietPlan = useMemo(() => {
    if (dbActiveDiet && dbActiveDiet.isActive) {
      return {
        _id: dbActiveDiet._id,
        title: dbActiveDiet.title || 'Instructor Nutrition Protocol',
        goal: dbActiveDiet.goal || 'General Fitness',
        instructorName: dbActiveDiet.instructorName || 'Fitness Instructor',
        durationWeeks: dbActiveDiet.durationWeeks || 4,
        daysPerWeek: 7,
        calories: dbActiveDiet.calories || 2000,
        protein: dbActiveDiet.protein || 140,
        carbs: dbActiveDiet.carbs || 200,
        fat: dbActiveDiet.fat || 60,
        vitamins: dbActiveDiet.vitamins || 'Multivitamin (Vitamin C, D3, B-Complex & Zinc)',
        meals: dbActiveDiet.meals || [],
        startDate: dbActiveDiet.startDate || new Date(),
        isActive: true,
        programVersion: dbActiveDiet.dietVersion || 1,
        rawProgram: dbActiveDiet
      };
    }

    if (activeProgram && activeProgram.isActive && !activeProgram.isCompleted) {
      const raw = activeProgram.rawProgram || activeProgram;
      if (raw.connectedDietPlanId || raw.calories) {
        const totalWeeks = Number(raw.durationWeeks) || 4;
        return {
          _id: raw._id || 'active_diet_plan',
          title: raw.title ? `${raw.title} Nutrition Protocol` : `${totalWeeks}-Week Training Nutrition Plan`,
          goal: raw.goal || 'Fat Loss & Conditioning',
          instructorName: raw.instructorName || 'Fitness Instructor',
          durationWeeks: totalWeeks,
          daysPerWeek: 7,
          calories: raw.calories || 2000,
          protein: raw.protein || 140,
          carbs: raw.carbs || 200,
          fat: raw.fat || 60,
          vitamins: raw.vitamins || 'Multivitamin (Vitamin C, D3, B-Complex & Zinc)',
          meals: raw.meals || [],
          startDate: raw.startDate || new Date(),
          isActive: true,
          programVersion: raw.programVersion || 1,
          rawProgram: raw
        };
      }
    }

    return null;
  }, [dbActiveDiet, activeProgram]);

  const storageKey = `gymsync_diet_completed_${unifiedDietPlan?._id || 'default'}`;
  const [completedSessionsCount, setCompletedSessionsCount] = useState(() => {
    if (!unifiedDietPlan) return 0;
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved).length : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (unifiedDietPlan) {
      try {
        const saved = localStorage.getItem(`gymsync_diet_completed_${unifiedDietPlan._id}`);
        setCompletedSessionsCount(saved ? JSON.parse(saved).length : 0);
      } catch {}
    }
  }, [unifiedDietPlan]);

  const totalDays = unifiedDietPlan ? (unifiedDietPlan.durationWeeks || 4) * 7 : 0;
  const progressPct = totalDays > 0 ? Math.round((completedSessionsCount / totalDays) * 100) : 0;
  const isFullyCompleted = totalDays > 0 && completedSessionsCount >= totalDays;

  const triggerOpenCoach = (sourceId, command = null) => {
    setActiveCoachTick(sourceId);
    setTimeout(() => {
      setActiveCoachTick(prev => (prev === sourceId ? null : prev));
    }, 1800);

    const detail = {
      userName: 'ai',
      initialMessage: command || '',
      command: command || ''
    };
    window.dispatchEvent(new CustomEvent('open_chat', { detail }));
    window.dispatchEvent(new CustomEvent('gymsync_open_coach', { detail }));
    if (command) {
      window.dispatchEvent(new CustomEvent('gymsync_open_coach_command', { detail }));
    }
  };

  return (
    <div className="ai-plan-view glass-panel" style={{ padding: '20px', overflow: 'visible' }}>
      
      {/* ── CASE 1: NO ACTIVE DIET PLAN ────────────────────────────────────── */}
      {!unifiedDietPlan ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <MedicalDisclaimer variant="banner" style={{ margin: '0 0 10px 0' }} />

          <div
            style={{
              textAlign: 'center',
              padding: '60px 24px',
              background: 'var(--card-bg)',
              borderRadius: '20px',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--shadow-md)',
              margin: '10px 0'
            }}
          >
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 20px auto',
                color: '#34d399'
              }}
            >
              <Utensils size={36} />
            </div>

            <h3 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '10px' }}>
              No Active Diet Plan
            </h3>

            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '0.96rem',
                maxWidth: '560px',
                margin: '0 auto 24px auto',
                lineHeight: 1.6
              }}
            >
              {activeProgram?.title ? (
                <>
                  You are currently enrolled in <strong>&ldquo;{activeProgram.title}&rdquo;</strong>. However, your fitness instructor has not attached a specific nutrition protocol to this program. Daily targets and dietary guidelines are configured directly by instructors.
                </>
              ) : (
                <>
                  You do not have an active workout program. Nutrition plans and daily calorie targets are prescribed directly by fitness instructors upon starting a training program. When your instructor assigns a nutrition plan, your daily schedule and targets will appear here.
                </>
              )}
            </p>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {onBrowsePrograms && (
                <button
                  type="button"
                  onClick={onBrowsePrograms}
                  className="btn btn-primary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                    border: 'none',
                    padding: '12px 24px',
                    borderRadius: '12px',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)',
                    cursor: 'pointer'
                  }}
                >
                  <Dumbbell size={18} /> Explore Training Programs
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsReviewMode(false);
                  setShowBodyModal(true);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  padding: '12px 20px',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  cursor: 'pointer'
                }}
              >
                <Scale size={18} color="#60a5fa" /> Record Weight &amp; Body Stats
              </button>
            </div>
          </div>
        </div>
      ) : !selectedPlanForView ? (
        /* ── CASE 2: ACTIVE PLAN EXISTS — SCREEN 1: HUB CARDS VIEW ── */
        <div className="ai-plans-hub" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <MedicalDisclaimer variant="banner" style={{ margin: '0 0 10px 0' }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Top Hub Header Row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Utensils size={20} color="#10b981" /> Your Diet Plans (1)
              </h3>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  className="hub-header-coach-btn"
                  style={{
                    borderColor: activeCoachTick === 'header' ? '#10b981' : undefined,
                    color: activeCoachTick === 'header' ? '#10b981' : undefined,
                    background: activeCoachTick === 'header' ? 'rgba(16, 185, 129, 0.12)' : undefined
                  }}
                  onClick={() => triggerOpenCoach('header')}
                >
                  {activeCoachTick === 'header' ? (
                    <>
                      <CheckCircle size={16} color="#10b981" />
                      <span>✓ Opened</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>Open AI Coach</span>
                    </>
                  )}
                </button>

                {/* Weight / Measurement Update Button */}
                <button
                  type="button"
                  onClick={() => {
                    setIsReviewMode(false);
                    setShowBodyModal(true);
                  }}
                  className="btn btn-primary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    border: 'none',
                    padding: '8px 16px',
                    borderRadius: '12px',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
                  }}
                >
                  <Scale size={16} /> Update Weight &amp; Body Stats
                </button>

                {/* Weight History Button */}
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    padding: '8px 14px',
                    borderRadius: '12px',
                    color: 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    cursor: 'pointer'
                  }}
                >
                  <History size={15} /> Measurement History
                </button>
              </div>
            </div>

            {/* Diet Plan Cards Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                gap: '18px',
                alignItems: 'stretch'
              }}
            >
              <div
                className={`hub-plan-card ${isFullyCompleted ? 'completed-program' : 'active-program'}`}
                onClick={() => setSelectedPlanForView(unifiedDietPlan)}
                style={{ cursor: 'pointer' }}
              >
                <div>
                  {/* Top Badge & Duration */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <span className={`hub-plan-badge ${isFullyCompleted ? 'completed' : 'instructor'}`}>
                      {isFullyCompleted ? (
                        <>
                          <CheckCircle size={14} /> Completed Nutrition Protocol (v{unifiedDietPlan.programVersion || 1})
                        </>
                      ) : (
                        <>
                          🥗 Instructor Nutrition Plan (v{unifiedDietPlan.programVersion || 1})
                        </>
                      )}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="hub-plan-duration-tag">
                        {unifiedDietPlan.durationWeeks} Weeks • 7 Days/Wk
                      </span>
                    </div>
                  </div>

                  {/* Title */}
                  <h4
                    className="hub-plan-title"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlanForView(unifiedDietPlan);
                    }}
                    title="Click to view full syllabus index"
                  >
                    {unifiedDietPlan.title}
                  </h4>

                  {/* Details */}
                  <div className="hub-plan-details">
                    <div><strong>Goal:</strong> {unifiedDietPlan.goal}</div>
                    <div><strong>Instructor:</strong> {unifiedDietPlan.instructorName}</div>
                    <div><strong>Daily Targets:</strong> {unifiedDietPlan.calories} kcal • {unifiedDietPlan.protein}g Protein • {unifiedDietPlan.carbs}g Carbs • {unifiedDietPlan.fat}g Fat</div>
                    <div><strong>Vitamins:</strong> {unifiedDietPlan.vitamins}</div>
                  </div>
                </div>

                {/* Bottom Progress & Action Link */}
                <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                    <span>Diet Progress</span>
                    <strong style={{ color: progressPct === 100 ? '#34d399' : '#10b981' }}>{progressPct}% ({completedSessionsCount}/{totalDays} Days)</strong>
                  </div>
                  <div style={{ height: '6px', borderRadius: '99px', background: 'rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${progressPct}%`,
                        background: progressPct === 100 ? '#10b981' : 'linear-gradient(90deg, #10b981, #059669)',
                        borderRadius: '99px',
                        transition: 'width 0.4s ease'
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                    <span style={{ fontSize: '0.78rem', color: '#60a5fa', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      View Syllabus &amp; Daily Meals <ArrowRight size={14} />
                    </span>
                    {isFullyCompleted && (
                      <span style={{ fontSize: '0.75rem', color: '#34d399', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Award size={13} /> Completed
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ── CASE 3: SELECTED PLAN SYLLABUS & DAY VIEW (ProgramIndexView Style) ── */
        <div className="ai-structured-plan">
          <DietProgramIndexView
            program={selectedPlanForView}
            onBack={() => {
              setSelectedPlanForView(null);
              try {
                const saved = localStorage.getItem(storageKey);
                setCompletedSessionsCount(saved ? JSON.parse(saved).length : 0);
              } catch {}
            }}
            onOpenMeasurements={() => {
              setIsReviewMode(false);
              setShowBodyModal(true);
            }}
            onOpenHistory={() => setShowHistoryModal(true)}
            onOpenReview={() => {
              setIsReviewMode(true);
              setShowBodyModal(true);
            }}
          />
        </div>
      )}

      {/* ── BODY MEASUREMENT MODAL ────────────────────────────────────────── */}
      <BodyMeasurementModal
        isOpen={showBodyModal}
        onClose={() => setShowBodyModal(false)}
        isProgramReview={isReviewMode}
        programTitle={unifiedDietPlan?.title || 'Nutrition & Training Routine'}
        programId={unifiedDietPlan?._id}
        onSuccess={() => {
          fetchActiveDiet();
        }}
      />

      {/* ── WEIGHT & MEASUREMENT HISTORY MODAL ────────────────────────────── */}
      {showHistoryModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: '16px'
        }}>
          <div style={{
            background: 'var(--card-bg, #0f172a)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '20px',
            width: '100%',
            maxWidth: '920px',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: '28px',
            position: 'relative',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)'
          }}>
            <button
              type="button"
              onClick={() => setShowHistoryModal(false)}
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: 'none',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={18} />
            </button>

            <BodyMeasurementHistoryView
              onOpenAddModal={() => {
                setShowHistoryModal(false);
                setIsReviewMode(false);
                setShowBodyModal(true);
              }}
            />
          </div>
        </div>
      )}

    </div>
  );
};

export default AITrainerDietMode;

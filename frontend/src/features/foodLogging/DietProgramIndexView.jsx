/**
 * DietProgramIndexView.jsx
 *
 * Professional English Syllabus & Day Navigation View for Nutrition Plans.
 * Styled identically to ProgramIndexView.jsx (clean dark surfaces, emerald/blue accents,
 * subtle borders, progress bar, weeks accordion, day rows, dedicated day meal timeline).
 *
 * Views:
 *   1. 'index' (default): Full syllabus table-of-contents with all weeks listed.
 *      Clicking any day row navigates to that day's dedicated meal view.
 *   2. 'day': Dedicated full-page view for the selected day with breadcrumb back,
 *      schedule & 5 meal slots (Breakfast, Lunch, Evening Snack, Dinner, Extra),
 *      what was eaten history, manual & AI coach data input, and Mark Complete action.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CheckCircle,
  Play,
  Calendar,
  Flame,
  Coffee,
  Sun,
  Moon,
  Cookie,
  Utensils,
  Zap,
  ArrowRight,
  Info,
  Award,
  X,
  BookOpen,
  Plus,
  Trash2,
  Sparkles,
  Search,
  Scale,
  History
} from 'lucide-react';
import foodLogService from './foodLogService';
import BodyMeasurementModal from './BodyMeasurementModal';
import useMasterOptions from '../../hooks/useMasterOptions';

const DEFAULT_MEAL_SLOTS = [
  { id: 'breakfast', label: 'Breakfast', icon: 'Coffee', color: '#f59e0b', desc: 'Complex carbs + high protein' },
  { id: 'lunch', label: 'Lunch', icon: 'Sun', color: '#10b981', desc: 'Main balanced meal (Lean protein + Carbs + Greens)' },
  { id: 'snack', label: 'Evening Snack', icon: 'Zap', color: '#8b5cf6', desc: 'Pre-workout booster or light tea & nuts' },
  { id: 'dinner', label: 'Dinner', icon: 'Moon', color: '#3b82f6', desc: 'Light protein + vegetables & moderate hydration' },
  { id: 'extra', label: 'Extra / Post-Workout', icon: 'Cookie', color: '#ec4899', desc: 'Recovery shake, fruit, or interim snacks' }
];

export const DietProgramIndexView = ({
  program,
  onBack,
  onOpenMeasurements,
  onOpenHistory,
  onOpenReview
}) => {
  const mealSlots = useMasterOptions('dietMealSlots', DEFAULT_MEAL_SLOTS);
  const mealSlotIcons = { Coffee, Sun, Zap, Moon, Cookie };
  const [popularFoods, setPopularFoods] = useState([]);
  useEffect(() => {
    let active = true;
    foodLogService.searchFoods('', 'all', 12)
      .then((response) => {
        if (!active) return;
        const foods = (response?.foods || []).map((food) => ({
          ...food,
          unit: food.typicalServing?.unit || food.portionLabel || `${food.typicalServing?.grams || 100} g`,
        }));
        setPopularFoods(foods);
      })
      .catch(() => { if (active) setPopularFoods([]); });
    return () => { active = false; };
  }, []);
  const prog = program?.rawProgram || program;
  const initialDuration = Number(prog?.durationWeeks) || 4;
  const totalWeeks = initialDuration;
  const programTitle = prog?.title || `${totalWeeks}-Week Training Nutrition Plan`;
  const instructorName = prog?.instructorName || 'Fitness Instructor';

  // Authoritative Fitness Trainer Prescribed Targets
  const trainerCalories = Number(prog?.calories) || 2000;
  const trainerProtein = Number(prog?.protein) || 140;
  const trainerCarbs = Number(prog?.carbs) || 200;
  const trainerFat = Number(prog?.fat) || 60;
  const trainerVitamins = prog?.vitamins || 'Multivitamin (Vitamin C, D3, B-Complex & Zinc)';

  // Helper to map trainer's prescribed meal items to slots
  const getTrainerPrescribedMealForSlot = (slotId) => {
    const rawMeals = Array.isArray(prog?.meals) && prog.meals.length > 0 ? prog.meals : null;
    if (rawMeals) {
      const match = rawMeals.find(m => {
        const type = (m.mealType || '').toLowerCase();
        if (slotId === 'breakfast') return type.includes('breakfast');
        if (slotId === 'lunch') return type.includes('lunch');
        if (slotId === 'snack') return type.includes('snack') || type.includes('tea');
        if (slotId === 'dinner') return type.includes('dinner');
        return false;
      });
      if (match) {
        const itemsText = (match.foodItems || []).map(f => `${f.name} (${f.quantity || ''}${f.unit || ''})`).join(' • ');
        return {
          name: match.name || `${match.mealType} Prescription`,
          itemsText: itemsText || 'Prescribed balanced portion',
          calories: match.calories || Math.round(trainerCalories / 4)
        };
      }
    }

    const defaults = {
      breakfast: {
        name: 'High-Protein Breakfast (Eggs & Oats)',
        itemsText: '2 Whole Eggs / Omelette • Oatmeal (80g) • Green Tea',
        calories: Math.round(trainerCalories * 0.25)
      },
      lunch: {
        name: 'Balanced Mid-day Meal (Lean Protein + Rice/Bread + Salad)',
        itemsText: 'Chicken Breast / Lentil Daal • Steamed Rice (180g) • Fresh Garden Salad',
        calories: Math.round(trainerCalories * 0.35)
      },
      snack: {
        name: 'Afternoon Energy Booster (Nuts / Tea)',
        itemsText: 'Green Tea / Low-sugar Latte • Roasted Almonds & Chickpeas (30g)',
        calories: Math.round(trainerCalories * 0.15)
      },
      dinner: {
        name: 'Lean Protein & Vegetables',
        itemsText: 'Lean Meat / Sautéed Vegetables • 1 Whole Wheat Roti • Cucumber Slices',
        calories: Math.round(trainerCalories * 0.25)
      },
      extra: {
        name: 'Hydration & Post-Workout Nutrition',
        itemsText: 'Water (3-4 Liters daily) • 1 Seasonal Fruit (Apple / Citrus)',
        calories: 60
      }
    };
    return defaults[slotId] || defaults.lunch;
  };

  // Build the 4 weeks diet syllabus structure
  const dietWeeks = useMemo(() => {
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const weekFocuses = [
      'Metabolic Adaptation & Calorie Deficit',
      'Macronutrient Balance & Consistent Hydration',
      'Sustained Energy & Active Recovery Nutrition',
      'Plateau Breaking & Lean Mass Preservation'
    ];

    const weeks = [];
    for (let w = 1; w <= totalWeeks; w++) {
      const days = [];
      for (let d = 1; d <= 7; d++) {
        days.push({
          dayNumber: d,
          dayName: dayNames[(d - 1) % 7],
          title: `Daily Nutrition Schedule`,
          estimatedCalories: trainerCalories,
          targetProtein: trainerProtein,
          targetCarbs: trainerCarbs,
          targetFat: trainerFat,
          targetVitamins: trainerVitamins
        });
      }
      weeks.push({
        weekNumber: w,
        focus: weekFocuses[(w - 1) % weekFocuses.length],
        days
      });
    }
    return weeks;
  }, [totalWeeks, trainerCalories, trainerProtein, trainerCarbs, trainerFat, trainerVitamins]);

  // View state: 'index' (Syllabus) or 'day' (Dedicated Day Detail)
  const [viewState, setViewState] = useState('index');
  const [activeDayInfo, setActiveDayInfo] = useState(null);

  // Accordion state for weeks
  const [expandedWeeks, setExpandedWeeks] = useState({ 1: true });
  const toggleWeek = (wNum) => {
    setExpandedWeeks(prev => ({ ...prev, [wNum]: !prev[wNum] }));
  };
  const allWeeksExpanded = dietWeeks.length > 0 && dietWeeks.every(w => expandedWeeks[w.weekNumber]);
  const toggleAllWeeks = () => {
    if (allWeeksExpanded) {
      setExpandedWeeks({});
    } else {
      const all = {};
      dietWeeks.forEach(w => { all[w.weekNumber] = true; });
      setExpandedWeeks(all);
    }
  };

  // Completed sessions tracking
  const storageKey = `gymsync_diet_completed_${prog?._id || 'default'}`;
  const [completedSessions, setCompletedSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const markDayCompleted = (wNum, dNum) => {
    const key = `W${wNum}_D${dNum}`;
    let updated;
    if (completedSessions.includes(key)) {
      updated = completedSessions.filter(k => k !== key);
    } else {
      updated = [...completedSessions, key];
    }
    setCompletedSessions(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.warn('Storage save error:', e);
    }
  };

  const isDayCompleted = (wNum, dNum) => completedSessions.includes(`W${wNum}_D${dNum}`);
  const totalDays = totalWeeks * 7;
  const completedCount = completedSessions.length;
  const progressPct = totalDays > 0 ? Math.round((completedCount / totalDays) * 100) : 0;
  const isAllProgramCompleted = completedCount >= totalDays;

  // Calculate calendar date for day
  const getCalculatedDate = useCallback((wNum, dNum) => {
    let baseDate = null;
    if (prog?.startDate) {
      const d = new Date(prog.startDate);
      if (!isNaN(d.getTime())) baseDate = d;
    }
    if (!baseDate) {
      const now = new Date();
      const currentDayOfWeek = (now.getDay() + 6) % 7;
      baseDate = new Date(now);
      baseDate.setDate(now.getDate() - currentDayOfWeek);
    }

    const targetDate = new Date(baseDate);
    const dayOffset = (wNum - 1) * 7 + (dNum - 1);
    targetDate.setDate(baseDate.getDate() + dayOffset);
    return targetDate.toISOString().split('T')[0];
  }, [prog?.startDate]);

  // Day View State & Logs
  const activeWeekNum = activeDayInfo?.weekNum || 1;
  const activeDayObj = activeDayInfo?.dayObj || dietWeeks[0]?.days[0];
  const activeDateStr = getCalculatedDate(activeWeekNum, activeDayObj?.dayNumber || 1);
  const todayStr = new Date().toISOString().split('T')[0];
  const isToday = activeDateStr === todayStr;

  const [dailyLogs, setDailyLogs] = useState([]);
  const [, setDailySummary] = useState(null);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState(null);
  const [isDeletingLog, setIsDeletingLog] = useState(false);

  // Quick Add Meal Modal State
  const [activeSlotForAdd, setActiveSlotForAdd] = useState(null);
  const [modalSearchQuery, setModalSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedFoodToLog, setSelectedFoodToLog] = useState(null);
  const [logQuantity, setLogQuantity] = useState(1);
  const [logNotes, setLogNotes] = useState('');
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);
  const [statusNotice, setStatusNotice] = useState(null);

  // Fetch Daily Logs when day view is active
  const fetchLogsForDay = useCallback(async (date) => {
    setIsLoadingLogs(true);
    try {
      const data = await foodLogService.getFoodLogs(date);
      if (data.success) {
        setDailyLogs(data.logs || []);
        setDailySummary(data.summary || null);
      }
    } catch (err) {
      console.warn('Failed to load food logs for day:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    if (viewState === 'day') {
      fetchLogsForDay(activeDateStr);
    }
  }, [viewState, activeDateStr, fetchLogsForDay]);

  // Food search in quick-add modal
  useEffect(() => {
    if (!activeSlotForAdd) return;
    if (!modalSearchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await foodLogService.searchFoods(modalSearchQuery.trim(), 'all', 20);
        if (res.success) {
          setSearchResults(res.foods || []);
        }
      } catch (err) {
        console.warn('Search failed:', err);
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [modalSearchQuery, activeSlotForAdd]);

  // Submit Food Log
  const handleSaveMealLog = async () => {
    if (!selectedFoodToLog || !activeSlotForAdd) return;

    setIsSubmittingLog(true);
    try {
      const payload = {
        date: activeDateStr,
        mealSlot: activeSlotForAdd,
        items: [{
          foodId: selectedFoodToLog.foodId,
          quantity: logQuantity
        }],
        notes: logNotes
      };

      const res = await foodLogService.logMeal(payload);
      if (res.success) {
        setStatusNotice({
          type: 'success',
          text: `${selectedFoodToLog.name} successfully logged in ${activeSlotForAdd.toUpperCase()}`
        });
        setActiveSlotForAdd(null);
        setSelectedFoodToLog(null);
        setModalSearchQuery('');
        setLogQuantity(1);
        setLogNotes('');
        fetchLogsForDay(activeDateStr);
      }
    } catch (err) {
      setStatusNotice({ type: 'error', text: err.message || 'Failed to log food.' });
    } finally {
      setIsSubmittingLog(false);
    }
  };

  const handleDeleteLog = (logId) => {
    setDeletingLogId(logId);
  };

  const confirmDeleteLog = async () => {
    if (!deletingLogId) return;
    setIsDeletingLog(true);
    try {
      await foodLogService.deleteFoodLog(deletingLogId);
      setStatusNotice({ type: 'success', text: 'Food log entry removed.' });
      setDeletingLogId(null);
      fetchLogsForDay(activeDateStr);
    } catch (err) {
      setStatusNotice({ type: 'error', text: err?.message || 'Failed to delete log entry.' });
    } finally {
      setIsDeletingLog(false);
    }
  };

  const handleOpenDay = (weekNum, dayObj) => {
    setExpandedWeeks(prev => ({ ...prev, [weekNum]: true }));
    setActiveDayInfo({ weekNum, dayObj });
    setViewState('day');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Find next incomplete day for Continue CTA
  const nextIncomplete = (() => {
    for (const wk of dietWeeks) {
      for (const d of wk.days) {
        if (!isDayCompleted(wk.weekNumber, d.dayNumber)) {
          return { weekNum: wk.weekNumber, dayObj: d };
        }
      }
    }
    return null;
  })();

  const handleStartOrContinue = () => {
    if (nextIncomplete) {
      handleOpenDay(nextIncomplete.weekNum, nextIncomplete.dayObj);
    } else if (dietWeeks.length > 0 && dietWeeks[0].days?.length > 0) {
      handleOpenDay(dietWeeks[0].weekNumber || 1, dietWeeks[0].days[0]);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // VIEW 1: DEDICATED DAY VIEW (Exact match to ProgramIndexView Day View)
  // ══════════════════════════════════════════════════════════════════════════
  if (viewState === 'day' && activeDayInfo) {
    const isDone = isDayCompleted(activeWeekNum, activeDayObj.dayNumber);

    const allDaysLinear = [];
    dietWeeks.forEach(w => {
      w.days.forEach(d => allDaysLinear.push({ weekNum: w.weekNumber, dayObj: d }));
    });
    const currentIndex = allDaysLinear.findIndex(
      item => item.weekNum === activeWeekNum && item.dayObj.dayNumber === activeDayObj.dayNumber
    );
    const prevDayItem = currentIndex > 0 ? allDaysLinear[currentIndex - 1] : null;
    const nextDayItem = currentIndex < allDaysLinear.length - 1 ? allDaysLinear[currentIndex + 1] : null;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1000px', margin: '0 auto', width: '100%' }}>

        {/* ── BREADCRUMB NAVIGATION ───────────────────────────────────── */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          paddingBottom: '8px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <button
            type="button"
            onClick={() => setViewState('index')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              fontWeight: 600,
              padding: '8px 14px',
              cursor: 'pointer',
              transition: 'background 0.2s'
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
          >
            <ChevronLeft size={16} /> Back to Program Index
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <span>{programTitle}</span>
            <span>&bull;</span>
            <span>Week {activeWeekNum}</span>
            <span>&bull;</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Day {activeDayObj.dayNumber}</span>
          </div>
        </div>

        {/* ── DAY HERO HEADER ────────────────────────────────────────── */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(30, 41, 59, 0.7) 100%)',
          border: '1px solid rgba(16, 185, 129, 0.25)',
          borderRadius: '16px',
          padding: '24px 28px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
              <span style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: '6px',
                background: 'rgba(16, 185, 129, 0.2)',
                color: '#34d399',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                Week {activeWeekNum} &bull; Day {activeDayObj.dayNumber}
              </span>
              {isDone ? (
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '6px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: '#34d399'
                }}>
                  ✓ Day Log Completed
                </span>
              ) : isToday ? (
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '6px',
                  background: 'rgba(59, 130, 246, 0.15)',
                  color: '#60a5fa'
                }}>
                  • Today
                </span>
              ) : (
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '6px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: 'var(--text-secondary)'
                }}>
                  Scheduled Diet Day
                </span>
              )}
            </div>

            <h2 style={{ margin: '0 0 6px 0', fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Week {activeWeekNum} &bull; Day {activeDayObj.dayNumber} Schedule ({activeDayObj.dayName})
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '0.84rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
              <span><Calendar size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />Date: {activeDateStr}</span>
              <span><Flame size={14} color="#f59e0b" style={{ verticalAlign: 'middle', marginRight: '4px' }} />Target Calories: ~{trainerCalories} kcal</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={() => markDayCompleted(activeWeekNum, activeDayObj.dayNumber)}
              style={{
                padding: '12px 20px',
                borderRadius: '10px',
                border: isDone ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.15)',
                background: isDone ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                color: isDone ? '#34d399' : 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <CheckCircle size={16} color={isDone ? '#34d399' : 'var(--text-secondary)'} />
              {isDone ? 'Day Completed ✓' : 'Mark Day Complete'}
            </button>
          </div>
        </div>

        {/* ── TRAINER'S DAILY GUIDANCE ── */}
        <div style={{
          padding: '14px 18px',
          borderRadius: '12px',
          background: 'rgba(59, 130, 246, 0.06)',
          border: '1px solid rgba(59, 130, 246, 0.2)',
          fontSize: '0.88rem',
          color: 'var(--text-secondary)',
          display: 'flex',
          gap: '10px',
          alignItems: 'flex-start'
        }}>
          <Info size={16} color="#60a5fa" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong style={{ color: '#60a5fa' }}>Instructor's Daily Guidance:</strong> Daily target is <strong>{trainerCalories} kcal</strong>, with <strong>{trainerProtein}g Protein</strong>, <strong>{trainerCarbs}g Carbs</strong>, <strong>{trainerFat}g Fat</strong>, and <strong>{trainerVitamins}</strong>. Unless custom food items are logged, authoritative prescribed values are applied by default.
          </div>
        </div>

        {/* ── SECTION: DAILY MEAL ROUTINE (5 SLOTS) ── */}
        <div style={{
          background: 'var(--card-bg, #0f172a)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '16px',
          padding: '22px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Utensils size={18} color="#10b981" />
              Daily Meal Routine (5 Slots)
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {isLoadingLogs ? 'Syncing meal logs...' : 'Breakfast, Lunch, Evening Snack, Dinner, Extra'}
            </span>
          </div>

          {statusNotice && (
            <div
              style={{
                marginBottom: '14px',
                padding: '10px 14px',
                borderRadius: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                fontSize: '0.86rem',
                background: statusNotice.type === 'error' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                border: `1px solid ${statusNotice.type === 'error' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                color: statusNotice.type === 'error' ? '#fca5a5' : '#6ee7b7'
              }}
            >
              <span>{statusNotice.text}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 700 }}
                aria-label="Dismiss notice"
              >
                ×
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {mealSlots.map((slot) => {
              const SlotIcon = mealSlotIcons[slot.icon] || Utensils;
              const slotLogs = dailyLogs.filter(l => (l.mealSlot || '').toLowerCase() === slot.id);
              const hasCustomLogs = slotLogs.length > 0;
              const prescribed = getTrainerPrescribedMealForSlot(slot.id);

              return (
                <div
                  key={slot.id}
                  style={{
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '12px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}
                >
                  {/* Slot Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '10px',
                        background: `${slot.color}15`,
                        border: `1px solid ${slot.color}35`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: slot.color,
                        flexShrink: 0
                      }}>
                        <SlotIcon size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {slot.label}
                        </h4>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                          {slot.desc}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveSlotForAdd(slot.id);
                        setSelectedFoodToLog(null);
                        setModalSearchQuery('');
                        setLogQuantity(1);
                        setLogNotes('');
                      }}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: '1px solid rgba(16, 185, 129, 0.35)',
                        background: 'rgba(16, 185, 129, 0.1)',
                        color: '#34d399',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Plus size={13} /> Log Meal
                    </button>
                  </div>

                  {/* Slot Items: Custom Logged or Trainer Default */}
                  {hasCustomLogs ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {slotLogs.map((log) => (
                        <div
                          key={log._id}
                          style={{
                            padding: '10px 14px',
                            borderRadius: '8px',
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid rgba(255, 255, 255, 0.06)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.86rem'
                          }}
                        >
                          <div>
                            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                              {(log.items || []).map(it => `${it.foodName || 'Item'} (${it.quantity || 1}x)`).join(', ')}
                            </span>
                            {log.notes && (
                              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginLeft: '8px', fontStyle: 'italic' }}>
                                &bull; {log.notes}
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ color: '#f59e0b', fontWeight: 800, fontSize: '0.85rem' }}>
                              ~{log.totalCalories || 0} kcal
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteLog(log._id)}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#ef4444',
                                cursor: 'pointer',
                                padding: '2px'
                              }}
                              title="Delete this entry"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: 'rgba(16, 185, 129, 0.03)',
                      border: '1px dashed rgba(16, 185, 129, 0.2)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      fontSize: '0.84rem'
                    }}>
                      <div>
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '4px',
                          background: 'rgba(16, 185, 129, 0.15)',
                          color: '#34d399',
                          marginRight: '8px'
                        }}>
                          ✓ Prescribed by Instructor (Taken by default)
                        </span>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                          {prescribed.itemsText}
                        </span>
                      </div>
                      <span style={{ color: '#f59e0b', fontWeight: 700, fontSize: '0.82rem' }}>
                        ~{prescribed.calories} kcal
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── DAY PAGINATION FOOTER ── */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          paddingTop: '8px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <div>
            {prevDayItem && (
              <button
                type="button"
                onClick={() => handleOpenDay(prevDayItem.weekNum, prevDayItem.dayObj)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.86rem',
                  fontWeight: 600
                }}
              >
                <ChevronLeft size={16} /> Day {prevDayItem.dayObj.dayNumber}: {prevDayItem.dayObj.dayName}
              </button>
            )}
          </div>

          <div>
            <button
              type="button"
              onClick={() => markDayCompleted(activeWeekNum, activeDayObj.dayNumber)}
              style={{
                padding: '11px 22px',
                borderRadius: '10px',
                border: 'none',
                background: isDone ? 'rgba(16, 185, 129, 0.2)' : 'linear-gradient(135deg, #10b981, #059669)',
                color: isDone ? '#34d399' : '#fff',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: isDone ? 'none' : '0 4px 14px rgba(16, 185, 129, 0.35)'
              }}
            >
              <CheckCircle size={16} />
              {isDone ? 'Day Marked Complete ✓' : 'Mark Day Complete'}
            </button>
          </div>

          <div>
            {nextDayItem && (
              <button
                type="button"
                onClick={() => handleOpenDay(nextDayItem.weekNum, nextDayItem.dayObj)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.86rem',
                  fontWeight: 600
                }}
              >
                Day {nextDayItem.dayObj.dayNumber}: {nextDayItem.dayObj.dayName} <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>

        {/* ── MODAL: LOG FOOD IN SLOT ── */}
        {activeSlotForAdd && (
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
              borderRadius: '16px',
              width: '100%',
              maxWidth: '540px',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Log Food ({activeSlotForAdd.toUpperCase()})
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSlotForAdd(null)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Popular Foods Quick Pick */}
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>
                  Quick Select Common Foods:
                </span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {popularFoods.map((food) => {
                    const isSelected = selectedFoodToLog?.foodId === food.foodId;
                    return (
                      <button
                        key={food.foodId}
                        type="button"
                        onClick={() => setSelectedFoodToLog(food)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.1)',
                          background: isSelected ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255, 255, 255, 0.05)',
                          color: isSelected ? '#10b981' : 'var(--text-primary)',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {food.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Search Bar */}
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  placeholder="Or search any recipe or food item..."
                  value={modalSearchQuery}
                  onChange={(e) => setModalSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px 10px 36px',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    background: 'rgba(0,0,0,0.25)',
                    color: '#fff',
                    fontSize: '0.85rem'
                  }}
                />
                <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '12px' }} />
              </div>

              {/* Search Results */}
              {isSearching ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'center', padding: '10px' }}>
                  Searching foods...
                </div>
              ) : searchResults.length > 0 ? (
                <div style={{ maxHeight: '140px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {searchResults.map((f) => (
                    <div
                      key={f.foodId}
                      onClick={() => setSelectedFoodToLog(f)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: selectedFoodToLog?.foodId === f.foodId ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                        border: selectedFoodToLog?.foodId === f.foodId ? '1px solid #10b981' : '1px solid transparent',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{f.name}</span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f59e0b' }}>~{f.calories} kcal</span>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Selected dish & Portion */}
              {selectedFoodToLog && (
                <div style={{
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: '#34d399', fontSize: '0.92rem' }}>{selectedFoodToLog.name}</strong>
                    <strong style={{ color: '#f59e0b', fontSize: '1rem' }}>
                      ~{Math.round((selectedFoodToLog.calories || 200) * logQuantity)} kcal
                    </strong>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {[0.5, 1, 1.5, 2, 2.5, 3].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setLogQuantity(qty)}
                        style={{
                          flex: 1,
                          padding: '6px',
                          borderRadius: '6px',
                          border: logQuantity === qty ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.1)',
                          background: logQuantity === qty ? '#10b981' : 'rgba(255, 255, 255, 0.05)',
                          color: logQuantity === qty ? '#fff' : 'var(--text-secondary)',
                          fontWeight: 700,
                          fontSize: '0.75rem',
                          cursor: 'pointer'
                        }}
                      >
                        {qty}x
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Modal Buttons */}
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setActiveSlotForAdd(null)}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedFoodToLog || isSubmittingLog}
                  onClick={handleSaveMealLog}
                  style={{
                    flex: 2,
                    padding: '10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: selectedFoodToLog ? 'linear-gradient(135deg, #10b981, #059669)' : 'rgba(255, 255, 255, 0.1)',
                    color: '#fff',
                    fontWeight: 700,
                    cursor: selectedFoodToLog ? 'pointer' : 'not-allowed'
                  }}
                >
                  {isSubmittingLog ? 'Saving...' : 'Save Food Entry'}
                </button>
              </div>
            </div>
          </div>
        )}

      <ConfirmDialog
        isOpen={Boolean(deletingLogId)}
        onClose={() => setDeletingLogId(null)}
        onConfirm={confirmDeleteLog}
        title="Delete Food Log Entry?"
        message="Are you sure you want to delete this logged food item?"
        confirmText="Delete Entry"
        cancelText="Keep"
        variant="danger"
        isLoading={isDeletingLog}
      />
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VIEW 2: PROGRAM INDEX / SYLLABUS TABLE OF CONTENTS (ProgramIndexView Style)
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1000px', margin: '0 auto', width: '100%' }}>

      {/* ── BACK BUTTON ─────────────────────────────────────────── */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          style={{
            alignSelf: 'flex-start',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'none',
            border: 'none',
            color: 'var(--text-secondary)',
            fontSize: '0.88rem',
            cursor: 'pointer',
            fontWeight: 600,
            padding: '4px 0',
            transition: 'color 0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.color = '#10b981'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <ChevronLeft size={16} /> Back to My Plans
        </button>
      )}

      {/* ── PROGRAM HERO HEADER (Exact ProgramIndexView Style) ─── */}
      <div style={{
        background: 'var(--card-bg, #0f172a)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '16px',
        padding: '18px 22px',
        position: 'relative'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
            {/* Diet Program Icon */}
            <div style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              color: '#34d399'
            }}>
              <Utensils size={24} />
            </div>

            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25 }}>
                {programTitle}
              </h2>
            </div>
          </div>

          {/* Progress stats */}
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '2px' }}>Your Progress</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 900, color: progressPct === 100 ? '#34d399' : '#10b981', lineHeight: 1 }}>
              {progressPct}%
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
              {completedCount} of {totalDays} days recorded
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ marginTop: '14px' }}>
          <div style={{
            height: '6px',
            borderRadius: '99px',
            background: 'rgba(255, 255, 255, 0.08)',
            overflow: 'hidden'
          }}>
            <div style={{
              height: '100%',
              width: `${progressPct}%`,
              borderRadius: '99px',
              background: progressPct === 100
                ? '#10b981'
                : 'linear-gradient(90deg, #10b981, #059669)',
              transition: 'width 0.4s ease'
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
            <span>Week {Math.min(totalWeeks, Math.floor(completedCount / 7) + 1)} in progress</span>
            <span>{Math.max(0, totalDays - completedCount)} days remaining</span>
          </div>
        </div>

        {/* Authoritative Fitness Trainer Prescribed Targets Strip */}
        <div style={{
          marginTop: '12px',
          padding: '10px 14px',
          borderRadius: '10px',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          fontSize: '0.82rem'
        }}>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontWeight: 600 }}>
            <span style={{ color: '#f59e0b' }}>🔥 Calories: {trainerCalories} kcal</span>
            <span style={{ color: '#34d399' }}>🥩 Protein: {trainerProtein}g</span>
            <span style={{ color: '#60a5fa' }}>🌾 Carbs: {trainerCarbs}g</span>
            <span style={{ color: '#eab308' }}>🥑 Fat: {trainerFat}g</span>
            <span style={{ color: '#c084fc' }}>💊 Vitamins: {trainerVitamins}</span>
          </div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
            Prescribed by {instructorName} (No Code Calculations)
          </span>
        </div>

        {/* CTA Buttons */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
          {nextIncomplete ? (
            <button
              type="button"
              onClick={handleStartOrContinue}
              style={{
                padding: '9px 20px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)'
              }}
            >
              {completedCount === 0 ? (
                <><Play size={16} /> Start Diet Program (Week 1 &bull; Day 1)</>
              ) : (
                <><ArrowRight size={16} /> Continue — Week {nextIncomplete.weekNum}, Day {nextIncomplete.dayObj.dayNumber}</>
              )}
            </button>
          ) : isAllProgramCompleted ? (
            <div style={{
              padding: '9px 16px',
              borderRadius: '10px',
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              color: '#34d399',
              fontWeight: 700,
              fontSize: '0.88rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <Award size={16} /> All {totalWeeks} Weeks Completed! 🎉
            </div>
          ) : null}

          {onOpenMeasurements && (
            <button
              type="button"
              onClick={onOpenMeasurements}
              style={{
                padding: '9px 16px',
                borderRadius: '10px',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                background: 'rgba(16, 185, 129, 0.12)',
                color: '#34d399',
                fontWeight: 700,
                fontSize: '0.86rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Scale size={15} /> Update Weight &amp; Body Stats
            </button>
          )}

          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              style={{
                padding: '9px 16px',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                background: 'rgba(255, 255, 255, 0.05)',
                color: 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <History size={15} /> Measurement History
            </button>
          )}

          {isAllProgramCompleted && onOpenReview && (
            <button
              type="button"
              onClick={onOpenReview}
              style={{
                padding: '9px 18px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.86rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
              }}
            >
              <Sparkles size={15} /> ✨ Review Outcome &amp; Update Measurements
            </button>
          )}
        </div>
      </div>

      {/* ── WEEKS ACCORDION (Exact match to ProgramIndexView) ─── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
          <button
            type="button"
            onClick={toggleAllWeeks}
            style={{
              background: 'none',
              border: 'none',
              color: '#34d399',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
              padding: '2px 6px'
            }}
          >
            {allWeeksExpanded ? 'Collapse All Weeks' : 'Expand All Weeks'}
          </button>
        </div>

        {dietWeeks.map((wk, wkIdx) => {
          const wNum = wk.weekNumber || wkIdx + 1;
          const wkDays = wk.days || [];
          const wkCompletedCount = wkDays.filter(d => isDayCompleted(wNum, d.dayNumber)).length;
          const isAllDone = wkCompletedCount === 7;
          const isCurrent = wNum === Math.min(totalWeeks, Math.floor(completedCount / 7) + 1);
          const isExpanded = Boolean(expandedWeeks[wNum]);

          return (
            <div
              key={wNum}
              style={{
                background: 'var(--card-bg, #0f172a)',
                border: isCurrent
                  ? '1px solid rgba(16, 185, 129, 0.35)'
                  : '1px solid rgba(255, 255, 255, 0.07)',
                borderRadius: '14px',
                overflow: 'hidden'
              }}
            >
              {/* Week Header */}
              <button
                type="button"
                onClick={() => toggleWeek(wNum)}
                style={{
                  width: '100%',
                  padding: '14px 18px',
                  background: isExpanded ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.015)',
                  border: 'none',
                  borderBottom: isExpanded ? '1px solid rgba(255, 255, 255, 0.06)' : 'none',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s ease'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
                onMouseLeave={e => e.currentTarget.style.background = isExpanded ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.015)'}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: isAllDone ? 'rgba(16, 185, 129, 0.15)' : 'rgba(59, 130, 246, 0.12)',
                    color: isAllDone ? '#34d399' : '#60a5fa',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '0.82rem'
                  }}>
                    {isAllDone ? <CheckCircle size={16} /> : `W${wNum}`}
                  </span>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Week {wNum}
                      </span>
                      {isCurrent && (
                        <span style={{ fontSize: '0.68rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', fontWeight: 700 }}>
                          Current
                        </span>
                      )}
                      {isAllDone && (
                        <span style={{ fontSize: '0.68rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.12)', color: '#34d399', fontWeight: 600 }}>
                          ✓ Completed
                        </span>
                      )}
                    </div>
                    {wk.focus && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        {wk.focus}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    {wkCompletedCount} of 7 days recorded
                  </span>
                  {isExpanded ? (
                    <ChevronDown size={18} color="var(--text-secondary)" />
                  ) : (
                    <ChevronRight size={18} color="var(--text-secondary)" />
                  )}
                </div>
              </button>

              {/* Day rows (Shown when week is expanded) */}
              {isExpanded && (
                <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {wkDays.map((day) => {
                    const isDone = isDayCompleted(wNum, day.dayNumber);
                    const dayDate = getCalculatedDate(wNum, day.dayNumber);
                    const isDayToday = dayDate === todayStr;

                    return (
                      <button
                        key={day.dayNumber}
                        type="button"
                        onClick={() => handleOpenDay(wNum, day)}
                        style={{
                          width: '100%',
                          padding: '12px 14px',
                          borderRadius: '8px',
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: isDayToday ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255, 255, 255, 0.04)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          textAlign: 'left',
                          transition: 'background 0.15s, border-color 0.15s'
                        }}
                        onMouseEnter={e => {
                          e.currentTarget.style.background = 'rgba(16, 185, 129, 0.06)';
                          e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.2)';
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)';
                          e.currentTarget.style.borderColor = isDayToday ? 'rgba(16, 185, 129, 0.4)' : 'rgba(255, 255, 255, 0.04)';
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                          <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '6px',
                            background: isDone
                              ? 'rgba(16, 185, 129, 0.15)'
                              : isDayToday
                              ? 'rgba(16, 185, 129, 0.25)'
                              : 'rgba(59, 130, 246, 0.1)',
                            color: isDone
                              ? '#34d399'
                              : isDayToday
                              ? '#10b981'
                              : '#60a5fa',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            flexShrink: 0
                          }}>
                            {isDone ? <CheckCircle size={14} /> : day.dayNumber}
                          </div>

                          <div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              Day {day.dayNumber}: {day.dayName} &bull; {day.title}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                              5 Meal Slots &bull; Prescribed Target: ~{day.estimatedCalories} kcal
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          {isDone ? (
                            <span style={{ fontSize: '0.72rem', color: '#34d399', fontWeight: 600 }}>
                              ✓ Completed
                            </span>
                          ) : (
                            <span style={{ color: '#10b981', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                              View Meals <ChevronRight size={14} />
                            </span>
                          )}
                        </div>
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

export default DietProgramIndexView;

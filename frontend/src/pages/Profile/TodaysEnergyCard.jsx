import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Flame,
  Utensils,
  Dumbbell,
  Footprints,
  Play,
  Target,
  Calendar,
} from 'lucide-react';
import {
  formatDistance,
  formatDuration,
  getAllNeatHistory,
  getTodayNeatRecord,
  isNeatEnabled,
} from '../../utils/neatStorage';

/**
 * TodaysEnergyCard (Profile Component)
 *
 * Unified card combining Today's Energy Balance + NEAT Activity summary.
 * Links directly to the new NEAT Activity Tracker in Workout Hub (/ai-trainer?tab=neat).
 */
export const TodaysEnergyCard = ({ bio, currentWeight }) => {
  const navigate = useNavigate();
  const [energyData, setEnergyData] = useState({
    eatenKcal: 0,
    workoutKcal: 0,
    walkingKcal: 0,
    balance: 0,
  });
  const [goal, setGoal] = useState(null);
  const [neatEnabled, setNeatEnabled] = useState(() => isNeatEnabled());
  const [todayRecord, setTodayRecord] = useState(() => getTodayNeatRecord());
  const [neatHistory, setNeatHistory] = useState(() => getAllNeatHistory());

  const todayStr = useMemo(() => new Date().toLocaleDateString('en-CA'), []);

  // Fetch energy metrics from backend
  const fetchEnergy = async () => {
    try {
      const token = localStorage.getItem('gymsync_token');
      if (!token) return;

      const res = await fetch(`/api/activity/today-energy?date=${todayStr}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const json = await res.json();
        if (json.energy) {
          setEnergyData({
            eatenKcal: json.energy.eatenKcal || 0,
            workoutKcal: json.energy.workoutKcal || 0,
            walkingKcal: json.energy.walkingKcal || 0,
            balance: json.energy.balance || 0,
          });
        }
        if (json.goal) {
          setGoal(json.goal);
        }
      }
    } catch (err) {
      console.warn('Could not fetch daily energy data:', err);
    }
  };

  useEffect(() => {
    fetchEnergy();
    const interval = setInterval(fetchEnergy, 60000);
    return () => clearInterval(interval);
  }, [todayStr]);

  useEffect(() => {
    const syncNeat = () => {
      setNeatEnabled(isNeatEnabled());
      setTodayRecord(getTodayNeatRecord());
      setNeatHistory(getAllNeatHistory());
    };
    window.addEventListener('gymsync-neat-updated', syncNeat);
    return () => window.removeEventListener('gymsync-neat-updated', syncNeat);
  }, []);

  // Unified Calorie Calculations (combining backend walkingKcal with NEAT tracker burn)
  const neatBurnKcal = neatEnabled ? (todayRecord.caloriesBurned || 0) : 0;
  const totalWalkingKcal = Math.max(energyData.walkingKcal || 0, neatBurnKcal);
  const totalWorkoutKcal = energyData.workoutKcal || 0;
  const totalEatenKcal = energyData.eatenKcal || 0;
  const unifiedBurnedKcal = totalWorkoutKcal + totalWalkingKcal;
  const unifiedBalance = totalEatenKcal - unifiedBurnedKcal;

  const isBalancePositive = unifiedBalance <= 0;

  return (
    <div className="profile-energy-wrapper">
      <div className="profile-energy-card">
        <div className="profile-energy-header">
          <div className="profile-energy-title">
            <Activity size={20} color="var(--primary-accent)" />
            <span>Today&apos;s Energy Balance</span>
          </div>

          <button
            type="button"
            className="energy-neat-launch-btn"
            onClick={() => navigate('/ai-trainer?tab=neat')}
          >
            <Play size={13} fill="currentColor" />
            <span>NEAT Tracker</span>
          </button>
        </div>

        {/* 4-Metric Energy Grid */}
        <div className="profile-energy-grid">
          <div className="profile-energy-stat">
            <span className="profile-energy-label">
              <Utensils size={13} color="#3b82f6" /> Eaten
            </span>
            <span className="profile-energy-val eaten">
              ~{totalEatenKcal}
            </span>
          </div>

          <div className="profile-energy-stat">
            <span className="profile-energy-label">
              <Dumbbell size={13} color="#f59e0b" /> Workout
            </span>
            <span className="profile-energy-val workout">
              ~{totalWorkoutKcal}
            </span>
          </div>

          <div className="profile-energy-stat">
            <span className="profile-energy-label">
              <Footprints size={13} color="#10b981" /> Walking
            </span>
            <span className="profile-energy-val walking">
              ~{totalWalkingKcal}
            </span>
          </div>

          <div className="profile-energy-stat">
            <span className="profile-energy-label">
              <Flame size={13} color={isBalancePositive ? '#10b981' : '#ef4444'} /> Balance
            </span>
            <span className={`profile-energy-val ${isBalancePositive ? 'balance-pos' : 'balance-neg'}`}>
              {unifiedBalance > 0 ? `+${unifiedBalance}` : unifiedBalance}
            </span>
          </div>
        </div>

        {/* Goal Progress Bar */}
        {goal && (
          <div className="profile-energy-goal-box">
            <div className="profile-energy-goal-row">
              <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Target size={14} color="#10b981" /> {goal.title || 'Target Progress'}
              </span>
              <span>{goal.currentWeightKg} kg / {goal.targetWeightKg} kg</span>
            </div>
            <div className="profile-energy-goal-track">
              <div
                className="profile-energy-goal-fill"
                style={{
                  width: `${Math.min(100, Math.max(5, (Math.abs(goal.startWeightKg - goal.currentWeightKg) / Math.max(1, Math.abs(goal.startWeightKg - goal.targetWeightKg))) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Unified NEAT Activity Summary (merged into Today's Energy Balance without duplicating Walking kcal) */}
        {neatEnabled && (
          <div className="profile-neat-section">
            <div className="profile-neat-history-row">
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Footprints size={14} color="#10b981" />
                NEAT Today ({todayRecord.date})
              </strong>
              <span>
                {(todayRecord.steps || 0).toLocaleString()} steps · {formatDistance(todayRecord.distanceMeters || 0)} · {formatDuration(todayRecord.durationSeconds || 0)}
              </span>
            </div>

            {neatHistory.filter((day) => day.date !== todayRecord.date).length > 0 && (
              <div className="profile-neat-history">
                <div className="profile-neat-history-title">
                  <Calendar size={13} /> Daily NEAT Records
                </div>
                {neatHistory
                  .filter((day) => day.date !== todayRecord.date)
                  .slice(0, 4)
                  .map((day) => (
                    <div key={day.date} className="profile-neat-history-row">
                      <strong>{day.date}</strong>
                      <span>
                        {(day.steps || 0).toLocaleString()} steps · {formatDistance(day.distanceMeters || 0)} · {formatDuration(day.durationSeconds || 0)}
                      </span>
                      <span className="profile-neat-history-kcal">
                        {day.caloriesBurned || 0} kcal
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TodaysEnergyCard;


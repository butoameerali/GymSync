import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Calendar, Flame, Footprints, MapPin, Play, Timer } from 'lucide-react';
import {
  formatDistance,
  formatDuration,
  getAllNeatHistory,
  getTodayNeatRecord,
  isNeatEnabled,
} from '../../utils/neatStorage';

const NeatProfileCard = () => {
  const navigate = useNavigate();
  const [enabled, setEnabled] = useState(() => isNeatEnabled());
  const [todayRecord, setTodayRecord] = useState(() => getTodayNeatRecord());
  const [history, setHistory] = useState(() => getAllNeatHistory());

  useEffect(() => {
    const sync = () => {
      setEnabled(isNeatEnabled());
      setTodayRecord(getTodayNeatRecord());
      setHistory(getAllNeatHistory());
    };
    window.addEventListener('gymsync-neat-updated', sync);
    return () => window.removeEventListener('gymsync-neat-updated', sync);
  }, []);

  // Only show NEAT record in Profile when turned ON in Settings
  if (!enabled) return null;

  return (
    <div
      style={{
        background: 'var(--card-bg)',
        border: '1px solid var(--card-border)',
        borderRadius: '18px',
        padding: '18px',
        marginBottom: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '11px',
              background: 'rgba(16, 185, 129, 0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Activity size={20} color="#10b981" />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              NEAT (Non-Exercise Activity Thermogenesis)
            </h3>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Daily Walk &amp; Run Summary ({todayRecord.date})
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/ai-trainer')}
          style={{
            background: 'var(--primary-accent, #2563eb)',
            color: '#fff',
            border: 'none',
            borderRadius: '9px',
            padding: '7px 12px',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
          }}
        >
          <Play size={13} fill="#fff" />
          Track in My Plan
        </button>
      </div>

      {/* Today's 4 Key Metrics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: '10px',
        }}
      >
        <div style={{ background: 'var(--card-bg-light)', padding: '12px', borderRadius: '12px' }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Footprints size={13} color="#38bdf8" /> Daily Steps
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
            {(todayRecord.steps || 0).toLocaleString()}
          </div>
        </div>

        <div style={{ background: 'var(--card-bg-light)', padding: '12px', borderRadius: '12px' }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <MapPin size={13} color="#60a5fa" /> Distance
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
            {formatDistance(todayRecord.distanceMeters || 0)}
          </div>
        </div>

        <div style={{ background: 'var(--card-bg-light)', padding: '12px', borderRadius: '12px' }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Timer size={13} color="#f59e0b" /> Time Active
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
            {formatDuration(todayRecord.durationSeconds || 0)}
          </div>
        </div>

        <div style={{ background: 'var(--card-bg-light)', padding: '12px', borderRadius: '12px' }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Flame size={13} color="#10b981" /> Calories Burned
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#10b981', marginTop: '4px' }}>
            {todayRecord.caloriesBurned || 0} kcal
          </div>
        </div>
      </div>

      {/* Daily History */}
      {history.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Calendar size={14} /> Daily NEAT Records
          </div>
          {history.slice(0, 5).map((day) => (
            <div
              key={day.date}
              style={{
                background: 'var(--card-bg-light)',
                borderRadius: '10px',
                padding: '10px 12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
                fontSize: '0.82rem',
              }}
            >
              <strong style={{ color: 'var(--text-primary)' }}>{day.date}</strong>
              <span style={{ color: 'var(--text-secondary)' }}>
                {(day.steps || 0).toLocaleString()} steps • {formatDistance(day.distanceMeters || 0)} • {formatDuration(day.durationSeconds || 0)}
              </span>
              <span style={{ color: '#10b981', fontWeight: 700 }}>
                {day.caloriesBurned || 0} kcal
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NeatProfileCard;

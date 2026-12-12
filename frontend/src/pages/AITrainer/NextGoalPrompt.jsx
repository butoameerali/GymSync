import React from 'react';
import { Dumbbell, Activity, Scale, Zap, Target } from 'lucide-react';
import useMasterOptions from '../../hooks/useMasterOptions';

const DEFAULT_NEXT_GOALS = [
  { id: 'MuscleBuilding', icon: 'Dumbbell', color: '#6366f1', label: '💪 Build Muscle', desc: 'Hypertrophy & progressive overload' },
  { id: 'Endurance', icon: 'Activity', color: '#22d3ee', label: '🏃 Improve Endurance', desc: 'Cardiovascular capacity & stamina' },
  { id: 'MaintainWeight', icon: 'Scale', color: '#10b981', label: '⚖️ Maintain Weight', desc: 'Metabolic equilibrium & healthy habits' },
  { id: 'Strength', icon: 'Zap', color: '#f59e0b', label: '⚡ Increase Strength', desc: 'Maximum power & compound strength' },
  { id: 'CustomGoal', icon: 'Target', color: '#f472b6', label: '🎯 Custom Goal', desc: 'Personalized adaptive roadmap with AI Coach' }
];

/**
 * NextGoalPrompt — Part 20
 * Shown after AchievementCard is dismissed.
 * Selecting a goal pre-fills the Mini-Coach first step.
 */
export const NextGoalPrompt = ({ onSelectGoal, onSkip }) => {
  const goals = useMasterOptions('nextGoals', DEFAULT_NEXT_GOALS);
  const icons = { Dumbbell, Activity, Scale, Zap, Target };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.92)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', padding: '32px', maxWidth: '480px', width: '100%' }}>

        <h2 style={{ margin: '0 0 6px 0', textAlign: 'center', fontSize: '1.4rem' }}>What's next?</h2>
        <p style={{ color: 'var(--text-secondary)', textAlign: 'center', margin: '0 0 24px 0', fontSize: '0.9rem' }}>
          Pick your next goal and I'll build a new plan around it.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {goals.map(goal => {
            const GoalIcon = icons[goal.icon] || Target;
            const id = goal.id || goal.key;
            return (
            <button
              key={id}
              onClick={() => onSelectGoal(id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '14px',
                background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '14px', padding: '16px 18px', cursor: 'pointer',
                textAlign: 'left', width: '100%', transition: 'background 0.15s'
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
            >
              <GoalIcon size={28} color={goal.color || '#6366f1'} />
              <div>
                <div style={{ fontWeight: '600', color: 'var(--text-primary)', marginBottom: '2px' }}>{goal.label}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{goal.desc}</div>
              </div>
            </button>
          );})}
        </div>

        <button
          onClick={onSkip}
          style={{ display: 'block', margin: '20px auto 0', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '0.85rem' }}
        >
          I'll decide later
        </button>
      </div>
    </div>
  );
};

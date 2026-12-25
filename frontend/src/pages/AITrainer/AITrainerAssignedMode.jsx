import React, { useState, useEffect } from 'react';
import { Dumbbell, Eye, Building2, ArrowRight, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import MedicalDisclaimer from '../../components/common/MedicalDisclaimer';

/**
 * AITrainerAssignedMode
 *
 * Case A (Gym Member): Renders trainer-assigned exercises in clean My AI Workout style.
 * Case B (Non-Gym Member): Informs user that this is for gym members and directs to Explore Gyms.
 */
const AITrainerAssignedMode = () => {
  const navigate = useNavigate();
  const token = localStorage.getItem('gymsync_token');
  const userName = localStorage.getItem('gymsync_user_name');
  const [gymName, setGymName] = useState(() => (token && userName ? (localStorage.getItem('gymsync_user_gym') || '') : ''));
  const [assignedPlans, setAssignedPlans] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(token && userName));

  useEffect(() => {
    if (!token || !userName) {
      return;
    }

    // Verify gym subscription with backend profile
    fetch(`/api/users/${userName}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => (res.ok ? res.json() : null))
      .then(async user => {
        if (user && user.subscribedGymName) {
          setGymName(user.subscribedGymName);
          localStorage.setItem('gymsync_user_gym', user.subscribedGymName);
          try {
            const gymRes = await fetch(`/api/gyms/my-gym-data/${encodeURIComponent(userName)}`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            if (gymRes.ok) {
              const gymData = await gymRes.json();
              setAssignedPlans(Array.isArray(gymData?.plans) ? gymData.plans : []);
            }
          } catch {
            // keep empty assignedPlans
          }
        } else {
          setGymName('');
          setAssignedPlans([]);
          localStorage.removeItem('gymsync_user_gym');
        }
      })
      .catch(err => console.warn('Failed to verify gym subscription:', err))
      .finally(() => setIsLoading(false));
  }, [token, userName]);

  // Loading state while verifying gym membership & assigned plans
  if (isLoading) {
    return (
      <div
        className="glass-panel"
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          borderRadius: '16px',
          border: '1px solid var(--card-border)',
          maxWidth: '640px',
          margin: '30px auto'
        }}
      >
        <div className="spinner" style={{ margin: '0 auto 14px' }} />
        <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.95rem' }}>
          Checking your gym membership and trainer-assigned plans...
        </p>
      </div>
    );
  }

  // Case B: Not a gym member
  if (!token || !gymName) {
    return (
      <div
        className="glass-panel"
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          borderRadius: '16px',
          border: '1px solid var(--card-border)',
          maxWidth: '640px',
          margin: '30px auto'
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'rgba(59,130,246,0.12)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '20px'
          }}
        >
          <Building2 size={32} color="#3b82f6" />
        </div>
        <h2 style={{ fontSize: '1.35rem', color: 'var(--text-primary)', marginBottom: '10px' }}>
          Trainer Assigned Workouts
        </h2>
        <p
          style={{
            color: 'var(--text-secondary)',
            fontSize: '0.94rem',
            lineHeight: 1.6,
            maxWidth: '500px',
            margin: '0 auto 24px auto'
          }}
        >
          This feature is built for registered gym members whose personal trainers prescribe customized workouts. Join a partner gym to unlock trainer-guided routines!
        </p>
        <button
          type="button"
          className="btn btn-primary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 24px',
            borderRadius: '10px',
            fontSize: '0.95rem'
          }}
          onClick={() => navigate('/explore')}
        >
          Explore Gyms &amp; Join <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  // Case A: Gym Member
  return (
    <div className="assigned-view glass-panel" style={{ padding: '24px', borderRadius: '16px' }}>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span
              style={{
                background: 'rgba(16,185,129,0.15)',
                color: '#10b981',
                padding: '4px 10px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <UserCheck size={14} /> Active Member: {gymName}
            </span>
          </div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)', margin: 0, fontSize: '1.4rem' }}>
            <Dumbbell size={24} color="var(--primary-accent)" /> Trainer Assigned Exercises
          </h2>
          <p style={{ color: 'var(--text-secondary)', margin: '6px 0 0 0', fontSize: '0.88rem' }}>
            Workout routines prescribed directly by your instructor at {gymName}.
          </p>
          <MedicalDisclaimer variant="banner" style={{ margin: '10px 0 0 0' }} />
        </div>
      </div>

      <div className="exercise-grid">
        {assignedPlans.length > 0 ? assignedPlans.map((plan, idx) => (
          <div
            key={plan._id || idx}
            className="exercise-card"
            style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
          >
            <div>
              <div className="ex-card-header">
                <h4 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>{plan.title}</h4>
                <span
                  className="category-badge"
                  style={{
                    background: 'rgba(16, 185, 129, 0.2)',
                    color: '#10b981',
                    fontSize: '0.72rem',
                    padding: '2px 8px',
                    borderRadius: '10px',
                  }}
                >
                  {plan.planType || 'Trainer Prescribed'}
                </span>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '8px 0' }}>
                {plan.description || 'Custom routine assigned by your gym trainer.'}
              </p>
              <span style={{ fontSize: '0.78rem', color: '#3b82f6' }}>Assigned by: {plan.assignedBy || 'Gym Trainer'}</span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ marginTop: '12px' }}
              onClick={() => navigate('/your-gym')}
            >
              Open Full Plan <Eye size={14} />
            </button>
          </div>
        )) : (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
            No trainer-assigned plans yet at {gymName}. Ask your gym trainer to assign a routine, or explore Your Gym.
          </div>
        )}
      </div>
      <MedicalDisclaimer variant="footer" />
    </div>
  );
};

export default AITrainerAssignedMode;

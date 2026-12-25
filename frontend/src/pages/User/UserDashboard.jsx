import React, { useState, useEffect, useCallback } from 'react';
import { Activity, Dumbbell, Flame, MapPin, Calendar, Award, AlertTriangle, FileText, ChevronRight, PlusCircle, Building } from 'lucide-react';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import Modal from '../../components/common/Modal';
import ComplaintModal from '../../components/common/ComplaintModal';
import DashboardShell from '../../components/layout/DashboardShell';
import StatCard from '../../components/ui/StatCard';
import { ActivityTrackerCard } from './ActivityTrackerCard';
import DailyCheckInCard from '../../components/wellbeing/DailyCheckInCard';

const UserDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'plans', 'complaints'
  const [userData, setUserData] = useState(null);
  const [profileSummary, setProfileSummary] = useState(null);
  const [workoutProgress, setWorkoutProgress] = useState(null);
  const [gymData, setGymData] = useState(null);
  const [userComplaints, setUserComplaints] = useState([]);
  const [todayEnergy, setTodayEnergy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isComplaintModalOpen, setIsComplaintModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [chatInput, setChatInput] = useState('');
  const [showDailyCheckIn, setShowDailyCheckIn] = useState(false);
  const [loadWarning, setLoadWarning] = useState('');

  const navigate = useNavigate();
  const userName = localStorage.getItem('gymsync_user_name') || 'Fitness User';

  const fetchUserData = useCallback(async () => {
    setLoading(true);
    setLoadWarning('');
    const token = localStorage.getItem('gymsync_token') || '';
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const today = new Date().toISOString().split('T')[0];

    try {
      const results = await Promise.allSettled([
        fetch(`/api/users/dashboard/${encodeURIComponent(userName)}`, { headers }),
        fetch('/api/users/workout-progress', { headers }),
        fetch(`/api/gyms/my-gym-data/${encodeURIComponent(userName)}`, { headers }),
        fetch('/api/complaints', { headers }),
        fetch('/api/wellbeing/check-in', { headers }),
        fetch(`/api/activity/today-energy?date=${today}`, { headers }),
        fetch(`/api/users/${encodeURIComponent(userName)}`, { headers })
      ]);
      const [userDashRes, progressRes, gymRes, complaintsRes, checkInRes, energyRes, profileRes] = results;

      const coreFailed = [userDashRes, progressRes].some(
        r => r.status === 'rejected' || (r.status === 'fulfilled' && !r.value.ok)
      );
      if (coreFailed) {
        setLoadWarning('Some dashboard metrics could not be loaded. Showing available data.');
      }

      if (userDashRes.status === 'fulfilled' && userDashRes.value.ok) {
        const data = await userDashRes.value.json().catch(() => null);
        if (data) setUserData(data);
      }

      if (progressRes.status === 'fulfilled' && progressRes.value.ok) {
        const pData = await progressRes.value.json().catch(() => null);
        if (pData) setWorkoutProgress(pData);
      }

      if (gymRes.status === 'fulfilled' && gymRes.value.ok) {
        const gData = await gymRes.value.json().catch(() => null);
        if (gData) setGymData(gData);
      }

      if (complaintsRes.status === 'fulfilled' && complaintsRes.value.ok) {
        const cData = await complaintsRes.value.json().catch(() => null);
        if (cData) setUserComplaints(cData);
      }

      if (checkInRes.status === 'fulfilled' && checkInRes.value.ok) {
        const checkIns = await checkInRes.value.json().catch(() => []);
        if (Array.isArray(checkIns) && !checkIns.some(c => c.date === today)) {
          setShowDailyCheckIn(true);
        }
      }

      if (energyRes.status === 'fulfilled' && energyRes.value.ok) {
        const eData = await energyRes.value.json().catch(() => null);
        if (eData) setTodayEnergy(eData);
      }

      if (profileRes.status === 'fulfilled' && profileRes.value.ok) {
        const prof = await profileRes.value.json().catch(() => null);
        if (prof) setProfileSummary(prof);
      }
    } catch (err) {
      console.error('Error fetching user dashboard:', err);
      setLoadWarning('Network error loading dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [userName]);

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  const handleSendChatMessage = async (complaintId) => {
    if (!chatInput.trim()) return;
    try {
      const res = await fetch(`/api/complaints/${complaintId}/chat`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('gymsync_token') || ''}`
        },
        body: JSON.stringify({ text: chatInput, senderName: userName })
      });
      if (res.ok) {
        setChatInput('');
        toast.success('Reply sent to complaint thread');
        fetchUserData();
        
        // Update selected complaint in memory
        const updatedChat = await res.json();
        if (selectedComplaint && selectedComplaint._id === complaintId) {
          setSelectedComplaint({ ...selectedComplaint, chatMessages: updatedChat });
        }
      }
    } catch (err) {
      toast.error('Failed to send message');
    }
  };

  return (
    <DashboardShell
      userRole="User"
      userName={userName}
      title="User Fitness Portal"
      subtitle="Track your workouts, gym membership, and assigned training plans"
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <div className="user-dashboard-page">
        {/* Header */}
      <div className="user-dashboard-header glass-panel">
        <div className="container header-flex">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div className="user-avatar-badge">
              <Activity size={32} color="#3b82f6" />
            </div>
            <div>
              <h2>Welcome back, {userName}!</h2>
              <p>Track your workouts, gym memberships, custom plans, and platform tickets.</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button 
              className="btn btn-outline btn-sm"
              onClick={() => setIsComplaintModalOpen(true)}
            >
              <AlertTriangle size={16} /> File Report / Complaint
            </button>
            <button 
              className="btn btn-primary btn-sm"
              onClick={() => navigate('/ai-trainer')}
            >
              Launch AI Trainer <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="container" style={{ marginTop: '20px' }}>
          <div className="user-nav-tabs">
            <button 
              className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              Overview & Progress
            </button>
            <button 
              className={`tab-btn ${activeTab === 'plans' ? 'active' : ''}`}
              onClick={() => setActiveTab('plans')}
            >
              <FileText size={16} /> Assigned Workout & Diet Plans
            </button>
            <button 
              className={`tab-btn ${activeTab === 'complaints' ? 'active' : ''}`}
              onClick={() => setActiveTab('complaints')}
            >
              <AlertTriangle size={16} /> My Reports & Complaints ({userComplaints.length})
            </button>
          </div>
        </div>
      </div>

      <div className="container user-dashboard-content">
        {loadWarning && !loading && (
          <div className="glass-panel" style={{ padding: '12px 16px', marginBottom: '16px', border: '1px solid rgba(245, 158, 11, 0.35)', background: 'rgba(245, 158, 11, 0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.88rem', color: '#fbbf24' }}>{loadWarning}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={fetchUserData}>
              Retry
            </button>
          </div>
        )}
        {loading ? (
          <div style={{ padding: '40px 0' }}>
            <SkeletonLoader height="120px" borderRadius="16px" />
            <div style={{ marginTop: '20px' }}>
              <SkeletonLoader height="300px" borderRadius="16px" />
            </div>
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (() => {
              const totalWorkouts = workoutProgress?.completedDays?.length ?? userData?.stats?.totalWorkouts ?? 0;
              const trackedCalories = todayEnergy?.energy?.actualBurnedCalories || 0;
              const caloriesBurned = trackedCalories > 0 
                ? trackedCalories 
                : (userData?.stats?.caloriesBurned ?? (totalWorkouts * 240));
              const trackedDistance = todayEnergy?.energy?.outdoorDistanceKm || 0;
              const runningDistance = trackedDistance > 0 
                ? trackedDistance 
                : (userData?.stats?.runningDistanceKm ?? 0);
              const streak = workoutProgress?.streak ?? userData?.stats?.currentStreakDays ?? 0;
              
              const cachedPlan = (() => {
                try {
                  const userKey = userName.replace(/\s+/g, '_');
                  return JSON.parse(localStorage.getItem(`gymsync_${userKey}_ai_plan`) || 'null');
                } catch (e) {
                  return null;
                }
              })();

              const completedDays = workoutProgress?.completedDays || [];
              const calendar = cachedPlan?.interactive_calendar || [];
              // Dynamically pick first uncompleted day in the plan, or the latest available day
              const activeDayItem = (calendar.length > 0 && calendar.find(d => !completedDays.includes(d.day_number))) 
                || calendar[0] 
                || null;
              const activeDayNum = activeDayItem?.day_number || 1;
              const isTodayCompleted = completedDays.includes(activeDayNum);

              return (
                <div className="overview-container">
                  {showDailyCheckIn && (
                    <DailyCheckInCard onDismiss={() => setShowDailyCheckIn(false)} />
                  )}
                  
                  <ActivityTrackerCard />
                  {/* Stats Grid */}
                  <div className="stats-grid">
                    <div className="stat-card glass-panel">
                      <div className="stat-icon blue"><Dumbbell size={24} /></div>
                      <div>
                        <span className="stat-label">Total Workouts</span>
                        <h3 className="stat-value">{totalWorkouts}</h3>
                      </div>
                    </div>

                    <div className="stat-card glass-panel">
                      <div className="stat-icon amber"><Flame size={24} /></div>
                      <div>
                        <span className="stat-label">Calories Burned</span>
                        <h3 className="stat-value">{caloriesBurned} kcal</h3>
                      </div>
                    </div>

                    <div className="stat-card glass-panel">
                      <div className="stat-icon green"><Activity size={24} /></div>
                      <div>
                        <span className="stat-label">Outdoor Run Distance</span>
                        <h3 className="stat-value">{runningDistance} km</h3>
                      </div>
                    </div>

                    <div className="stat-card glass-panel">
                      <div className="stat-icon purple"><Award size={24} /></div>
                      <div>
                        <span className="stat-label">Current Active Streak</span>
                        <h3 className="stat-value">{streak} Days 🔥</h3>
                      </div>
                    </div>
                  </div>

                  {/* Today's Workout Command Center Card */}
                  <div className="glass-panel" style={{ padding: '24px', marginTop: '24px', border: '1px solid rgba(59, 130, 246, 0.3)' }}>
                    {activeDayItem ? (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <span className="badge" style={{ background: 'rgba(59,130,246,0.15)', color: '#60a5fa', padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                              {`DAY ${activeDayItem.day_number || activeDayNum} MISSION`}
                            </span>
                          </div>
                          <h3 style={{ margin: '0 0 6px 0', fontSize: '1.25rem' }}>
                            {activeDayItem.workout_title || `Day ${activeDayNum} Workout`}
                          </h3>
                          <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.88rem' }}>
                            {isTodayCompleted
                              ? `✅ Day ${activeDayNum} workout completed! Great job on your consistency.`
                              : `${activeDayItem.exercises?.length || 0} Exercises scheduled • AI form verification & sequential tracking enabled.`}
                          </p>
                        </div>
                        <button 
                          className="btn btn-primary"
                          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px', fontSize: '0.95rem' }}
                          onClick={() => navigate('/ai-trainer')}
                        >
                          <Dumbbell size={18} />
                          {isTodayCompleted ? "Review Today's Workout" : "Start Today's Workout"}
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <span className="badge" style={{ background: 'rgba(59,130,246,0.15)', color: '#60a5fa', padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                              GET STARTED
                            </span>
                          </div>
                          <h3 style={{ margin: '0 0 6px 0', fontSize: '1.25rem' }}>
                            No active workout plan yet
                          </h3>
                          <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.88rem' }}>
                            Start an AI-tailored workout split or browse certified programs to unlock your daily missions.
                          </p>
                        </div>
                        <button 
                          className="btn btn-primary"
                          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px', fontSize: '0.95rem' }}
                          onClick={() => navigate('/ai-trainer')}
                        >
                          <PlusCircle size={18} />
                          Start or Browse a Program
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Active / Last Program & Recent Exercises Snapshot */}
                  {(profileSummary?.activeProgramSummary || profileSummary?.lastProgram || (profileSummary?.exerciseHistory?.length > 0)) && (
                    <div className="glass-panel" style={{ padding: '22px', marginTop: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Training Program &amp; Record History</h3>
                          <p style={{ margin: '2px 0 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                            Your saved active program, previous program completion, and logged exercises.
                          </p>
                        </div>
                        <button className="btn btn-outline btn-sm" onClick={() => navigate('/profile')}>
                          View Full History <ChevronRight size={15} />
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                        {profileSummary?.activeProgramSummary && (
                          <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#60a5fa', textTransform: 'uppercase' }}>Active Program</div>
                            <div style={{ fontWeight: 700, marginTop: '4px' }}>{profileSummary.activeProgramSummary.title}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                              {profileSummary.activeProgramSummary.goal || 'Fitness'} • {profileSummary.activeProgramSummary.completedDaysCount ?? 0}/{profileSummary.activeProgramSummary.totalScheduledDays || (profileSummary.activeProgramSummary.durationWeeks * (profileSummary.activeProgramSummary.daysPerWeek || 4))} days done
                            </div>
                          </div>
                        )}
                        {profileSummary?.lastProgram && (
                          <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#34d399', textTransform: 'uppercase' }}>Last Program</div>
                            <div style={{ fontWeight: 700, marginTop: '4px' }}>{profileSummary.lastProgram.title}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                              {profileSummary.lastProgram.goal || 'Fitness'} • {profileSummary.lastProgram.completionPercent != null ? `${profileSummary.lastProgram.completionPercent}% complete` : 'Completed'}
                            </div>
                          </div>
                        )}
                      </div>

                      {profileSummary?.exerciseHistory?.length > 0 && (
                        <div style={{ marginTop: '12px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {profileSummary.exerciseHistory.slice(0, 6).map((ex, i) => (
                            <span key={ex._id || i} style={{ padding: '5px 10px', borderRadius: '8px', background: 'var(--card-bg)', border: '1px solid var(--card-border)', fontSize: '0.78rem' }}>
                              <strong>{ex.exerciseName}</strong> ({ex.setsCompleted || 0}×{ex.repsPerSet || '—'})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Action Hub */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginTop: '20px' }}>
                    <div className="glass-panel" onClick={() => navigate('/ai-trainer')} style={{ cursor: 'pointer', padding: '16px', textAlign: 'center', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                      <Dumbbell size={24} color="#3b82f6" style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>Workout Hub</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>AI & Manual Sets</div>
                    </div>
                    <div className="glass-panel" onClick={() => navigate('/running')} style={{ cursor: 'pointer', padding: '16px', textAlign: 'center', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                      <Activity size={24} color="#10b981" style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>Outdoor Run</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Live GPS Tracker</div>
                    </div>
                    <div className="glass-panel" onClick={() => navigate('/explore')} style={{ cursor: 'pointer', padding: '16px', textAlign: 'center', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                      <MapPin size={24} color="#f59e0b" style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>Find Gyms</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Discovery & Tours</div>
                    </div>
                    <div className="glass-panel" onClick={() => setActiveTab('plans')} style={{ cursor: 'pointer', padding: '16px', textAlign: 'center', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                      <FileText size={24} color="#a855f7" style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>My Routines</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Assigned Programs</div>
                    </div>
                  </div>

                  {/* Gym Membership Card */}
                  {gymData?.gym?.name || userData?.user?.subscribedGymName ? (
                    <div className="glass-panel" style={{ padding: '24px', marginTop: '24px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <Building size={28} color="var(--primary-accent)" />
                          <div>
                            <h3 style={{ margin: 0 }}>{gymData?.gym?.name || userData?.user?.subscribedGymName}</h3>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                              {gymData?.membershipType || userData?.user?.gymMembershipType || 'Active Pass'} • Subscribed
                            </p>
                          </div>
                        </div>
                        <button className="btn btn-outline btn-sm" onClick={() => navigate('/your-gym')}>
                          View Gym Facilities <ChevronRight size={16} />
                        </button>
                      </div>
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '12px' }}>
                        <p style={{ color: 'var(--text-primary)', margin: 0 }}>
                          <strong>Today's Facility Tip:</strong> {gymData?.gym?.todayTrainingTip?.today || "Dynamic warm-up recommended before heavy lifting. Keep hydrated."}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="glass-panel" style={{ padding: '24px', marginTop: '24px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.04)' }}>
                            <Building size={28} color="var(--text-secondary)" />
                          </div>
                          <div>
                            <h3 style={{ margin: '0 0 4px 0' }}>No Active Gym Membership</h3>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0 }}>
                              Find certified fitness centers, schedule physical facility tours, and train with professional trainers.
                            </p>
                          </div>
                        </div>
                        <button className="btn btn-primary btn-sm" onClick={() => navigate('/explore')}>
                          <MapPin size={16} /> Explore Nearby Gyms
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ASSIGNED PLANS TAB */}
            {activeTab === 'plans' && (
              <div className="glass-panel" style={{ padding: '24px' }}>
                <h3>Assigned Workout & Nutrition Routines</h3>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>Plans assigned by your Gym Owner, Trainer, or GymSync AI Trainer</p>

                {gymData?.plans && gymData.plans.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                    {gymData.plans.map((p, idx) => (
                      <div key={p._id || idx} className="glass-panel" style={{ padding: '20px', background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                          <span className="feature-tag" style={{ background: p.planType === 'Diet' ? '#10b981' : 'var(--primary-accent)', color: '#fff' }}>{p.planType || 'Workout'} Routine</span>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Assigned by {p.assignedBy || 'Gym Owner'}</span>
                        </div>
                        <h4>{p.title}</h4>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '10px 0' }}>
                          {p.description}
                        </p>
                        <button className="btn btn-primary btn-sm" onClick={() => navigate('/your-gym')}>
                          View Full Routine on Your Gym Page
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                    <div className="glass-panel" style={{ padding: '20px', background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <span className="feature-tag" style={{ background: 'var(--primary-accent)', color: 'var(--text-primary)' }}>Workout Routine</span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Standard Template</span>
                      </div>
                      <h4>4-Week Hypertrophy & Power Plan</h4>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '10px 0' }}>
                        3 sets of Push-ups, Bodyweight Squats, Romanian Deadlifts, and 45s Planks.
                      </p>
                      <button className="btn btn-outline btn-sm" onClick={() => navigate('/ai-trainer')}>
                        Browse Certified Programs
                      </button>
                    </div>

                    <div className="glass-panel" style={{ padding: '20px', background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <span className="feature-tag" style={{ background: '#10b981', color: 'var(--text-primary)' }}>Nutrition Guide</span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Daily Retrospective</span>
                      </div>
                      <h4>Balanced Recovery Diet Guidelines</h4>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '10px 0' }}>
                        Track your meals, log foods from the Food Library, and view daily energy intake vs expenditure.
                      </p>
                      <button className="btn btn-outline btn-sm" onClick={() => navigate('/food-log')}>
                        Open Food Log
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MEMBERSHIP TAB (from DashboardShell sidebar) */}
            {activeTab === 'membership' && (
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <Building size={28} color="var(--primary-accent)" />
                    <div>
                      <h3 style={{ margin: 0 }}>{gymData?.gym?.name || userData?.user?.subscribedGymName || 'No Active Gym Membership'}</h3>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '4px 0 0 0' }}>
                        {gymData?.gym?.name || userData?.user?.subscribedGymName
                          ? `${gymData?.membershipType || userData?.user?.gymMembershipType || 'Active Pass'} • Subscribed`
                          : 'Find certified fitness centers, book facility tours, and train with professional trainers.'}
                      </p>
                    </div>
                  </div>
                  {gymData?.gym?.name || userData?.user?.subscribedGymName ? (
                    <button className="btn btn-primary btn-sm" onClick={() => navigate('/your-gym')}>
                      Open Your Gym Portal <ChevronRight size={16} />
                    </button>
                  ) : (
                    <button className="btn btn-primary btn-sm" onClick={() => navigate('/explore')}>
                      <MapPin size={16} /> Explore Gyms
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* WORKOUT HISTORY TAB (from DashboardShell sidebar) */}
            {activeTab === 'history' && (
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ margin: 0 }}>Workout &amp; Program History</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '4px 0 0 0' }}>
                      Completed workouts: {workoutProgress?.completedDays?.length ?? userData?.stats?.totalWorkouts ?? 0} • Streak: {workoutProgress?.streak ?? userData?.stats?.currentStreakDays ?? 0} Days
                    </p>
                  </div>
                  <button className="btn btn-outline btn-sm" onClick={() => navigate('/profile')}>
                    View Full History on Profile <ChevronRight size={15} />
                  </button>
                </div>
                {profileSummary?.exerciseHistory?.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    {profileSummary.exerciseHistory.map((ex, i) => (
                      <span key={ex._id || i} style={{ padding: '8px 12px', borderRadius: '10px', background: 'var(--card-bg)', border: '1px solid var(--card-border)', fontSize: '0.82rem' }}>
                        <strong>{ex.exerciseName}</strong> ({ex.setsCompleted || 0}×{ex.repsPerSet || '—'})
                      </span>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: 'var(--text-secondary)', margin: 0 }}>No exercise logs recorded yet. Start a session in AI Trainer!</p>
                )}
              </div>
            )}

            {/* MY COMPLAINTS TAB */}
            {activeTab === 'complaints' && (
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <div>
                    <h3>My Submitted Reports & Complaints</h3>
                    <p style={{ color: 'var(--text-secondary)' }}>Track review status and moderator replies</p>
                  </div>
                  <button className="btn btn-primary btn-sm" onClick={() => setIsComplaintModalOpen(true)}>
                    <PlusCircle size={16} /> File New Complaint
                  </button>
                </div>

                {userComplaints.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px' }}>
                    <AlertTriangle size={40} color="var(--text-secondary)" style={{ marginBottom: '12px' }} />
                    <p style={{ color: 'var(--text-secondary)' }}>You haven't filed any complaints yet.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="user-table">
                      <thead>
                        <tr>
                          <th>Report ID</th>
                          <th>Target Type</th>
                          <th>Reason</th>
                          <th>Status</th>
                          <th>Moderator Reply</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {userComplaints.map(complaint => (
                          <tr key={complaint._id}>
                            <td><strong>{complaint.complaintId}</strong></td>
                            <td>{complaint.reportedEntityType} ({complaint.reportedEntityTitle})</td>
                            <td style={{ color: 'var(--text-secondary)' }}>{complaint.reason}</td>
                            <td>
                              <span className={`status-pill ${complaint.status?.toLowerCase()}`}>
                                {complaint.status}
                              </span>
                            </td>
                            <td style={{ color: 'var(--text-secondary)' }}>
                              {complaint.adminReply || 'Pending moderator review'}
                            </td>
                            <td>
                              <button className="btn btn-outline btn-sm" onClick={() => setSelectedComplaint(complaint)}>
                                View Chat
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Complaint Submission Modal */}
      <ComplaintModal 
        isOpen={isComplaintModalOpen}
        onClose={() => {
          setIsComplaintModalOpen(false);
          fetchUserData();
        }}
      />

      {/* Complaint Chat Thread Modal */}
      <Modal isOpen={Boolean(selectedComplaint)} onClose={() => setSelectedComplaint(null)} title={`Complaint Thread #${selectedComplaint?.complaintId}`}>
        <div>
          <div style={{ maxHeight: '250px', overflowY: 'auto', background: 'var(--card-bg)', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
            {(selectedComplaint?.chatMessages || []).length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>No messages yet. Start conversation below.</p>
            ) : (
              selectedComplaint?.chatMessages?.map((msg, i) => (
                <div key={i} style={{ marginBottom: '10px', textAlign: msg.senderName === userName ? 'right' : 'left' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{msg.senderName} ({msg.role})</span>
                  <div style={{ background: msg.senderName === userName ? '#3b82f6' : 'var(--card-border)', padding: '8px 12px', borderRadius: '8px', display: 'inline-block', marginTop: '2px' }}>
                    {msg.text}
                  </div>
                </div>
              ))
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input 
              type="text" 
              className="search-input" 
              placeholder="Type message to admin..."
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
            />
            <button className="btn btn-primary" onClick={() => handleSendChatMessage(selectedComplaint?._id)}>
              Send
            </button>
          </div>
        </div>
      </Modal>
    </div>
    </DashboardShell>
  );
};

export default UserDashboard;

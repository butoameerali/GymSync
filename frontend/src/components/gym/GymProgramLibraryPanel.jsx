import React, { useState, useEffect, useCallback } from 'react';
import { Dumbbell, Plus, Copy, Share2, UserPlus, Trash2, Edit3, RefreshCw, CheckCircle2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { getAuthHeaders } from '../../utils/roleUtils';
import useMasterOptions from '../../hooks/useMasterOptions';

const DEFAULT_GOALS = ['Muscle Building', 'Weight Loss', 'Strength', 'Endurance', 'General Fitness'];
const DEFAULT_DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];
const DEFAULT_EQUIPMENT_TRACKS = ['Gym (Equipment Required)', 'Home (No Equipment)'];

const EMPTY_FORM = {
  title: '',
  goal: 'Muscle Building',
  difficulty: 'Intermediate',
  durationWeeks: 4,
  daysPerWeek: 4,
  equipmentTrack: 'Gym (Equipment Required)',
  description: '',
  isShared: true,
  exerciseLines: 'Barbell Squat | 3 | 8-10\nBench Press | 3 | 8-12\nLat Pulldown | 3 | 10-12'
};

const parseExerciseLines = (raw = '') => {
  return String(raw)
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const [rawName, sets, reps] = line.split('|').map(s => s.trim());
      const name = rawName || `Exercise ${idx + 1}`;
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      return {
        exerciseId: `custom_${slug || idx}`,
        exerciseName: name,
        name,
        sets: Number(sets) || 3,
        reps: reps || '10-12',
        restSeconds: 60
      };
    });
};

const serializeWeeksToLines = (weeks = []) => {
  const firstDay = weeks?.[0]?.days?.[0];
  const exs = firstDay?.exercises || [];
  if (exs.length === 0) return EMPTY_FORM.exerciseLines;
  return exs.map(e => `${e.name || e.exerciseName || 'Exercise'} | ${e.sets || 3} | ${e.reps || '10-12'}`).join('\n');
};

const GymProgramLibraryPanel = ({ gymId, gymName, members = [], roleLabel = 'Coach', onAssigned }) => {
  const goals = useMasterOptions('fitnessGoals', DEFAULT_GOALS);
  const difficulties = useMasterOptions('difficulties', DEFAULT_DIFFICULTIES);
  const equipmentTracks = useMasterOptions('equipmentTracks', DEFAULT_EQUIPMENT_TRACKS);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [assignTargetByPlan, setAssignTargetByPlan] = useState({});
  const [assigningPlanId, setAssigningPlanId] = useState('');

  const fetchMyPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/plans/premade?type=Workout&myPlans=true', {
        headers: getAuthHeaders(false)
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (Array.isArray(data?.plans) ? data.plans : []);
        setPlans(list);
      }
    } catch (err) {
      console.error('Failed to load saved programs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMyPlans();
  }, [fetchMyPlans]);

  const handleResetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSaveProgram = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.warning('Please enter a program title');
      return;
    }

    setSaving(true);
    try {
      const parsedExercises = parseExerciseLines(form.exerciseLines);
      const daysPerWeek = Math.max(1, Math.min(7, Number(form.daysPerWeek) || 4));
      const durationWeeks = Math.max(1, Math.min(16, Number(form.durationWeeks) || 4));

      const days = Array.from({ length: daysPerWeek }, (_, idx) => ({
        dayNumber: idx + 1,
        focus: idx % 2 === 0 ? `${form.goal} Primary Session` : `${form.goal} Conditioning & Core`,
        exercises: parsedExercises
      }));

      const payload = {
        title: form.title.trim(),
        type: 'Workout',
        category: form.goal,
        goal: form.goal,
        difficulty: form.difficulty,
        durationWeeks,
        daysPerWeek,
        equipmentTrack: form.equipmentTrack,
        description: form.description.trim() || `${form.goal} program designed by ${roleLabel}.`,
        gymId: gymId || undefined,
        gymName: gymName || '',
        isShared: Boolean(form.isShared),
        sharedScope: form.isShared ? 'public' : 'private',
        status: form.isShared ? 'published' : 'draft',
        weeks: [{ weekNumber: 1, focus: 'Foundation Phase', days }]
      };

      const url = editingId ? `/api/plans/premade/${editingId}` : '/api/plans/premade';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to save program');

      toast.success(editingId ? 'Saved program updated!' : 'Program created and saved to your library!');
      handleResetForm();
      fetchMyPlans();
    } catch (err) {
      toast.error(err.message || 'Failed to save program');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (prog) => {
    setEditingId(prog._id);
    setForm({
      title: prog.title || '',
      goal: prog.goal || prog.category || 'Muscle Building',
      difficulty: prog.difficulty || 'Intermediate',
      durationWeeks: prog.durationWeeks || 4,
      daysPerWeek: prog.daysPerWeek || 4,
      equipmentTrack: prog.equipmentTrack || 'Full Gym',
      description: prog.description || '',
      isShared: prog.isShared !== false && prog.status === 'published',
      exerciseLines: serializeWeeksToLines(prog.weeks)
    });
  };

  const handleClone = async (prog) => {
    try {
      const res = await fetch(`/api/plans/premade/${prog._id}/clone`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ title: `${prog.title} (Variation)` })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Clone failed');
      toast.success('Created editable copy in your saved programs!');
      fetchMyPlans();
    } catch (err) {
      toast.error(err.message || 'Failed to clone program');
    }
  };

  const handleCopyShareLink = async (prog) => {
    const shareUrl = `${window.location.origin}/ai-trainer?tab=programs&program=${prog._id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Share link copied! Anyone can preview & enroll in this program.');
    } catch {
      toast.info(`Share link: /ai-trainer?tab=programs&program=${prog._id}`);
    }
  };

  const handleAssignToMember = async (prog) => {
    const selectedName = (assignTargetByPlan[prog._id] || '').trim();
    if (!selectedName) {
      toast.warning('Please select a member to assign this program to');
      return;
    }

    const memberObj = members.find(m => (m.name || '').toLowerCase() === selectedName.toLowerCase());
    setAssigningPlanId(prog._id);
    try {
      const res = await fetch(`/api/plans/premade/${prog._id}/assign-member`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          memberId: memberObj?._id,
          memberName: memberObj?.name || selectedName,
          gymId: gymId || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Assignment failed');
      toast.success(data.message || `Assigned "${prog.title}" to ${selectedName}`);
      if (onAssigned) onAssigned();
    } catch (err) {
      toast.error(err.message || 'Failed to assign program');
    } finally {
      setAssigningPlanId('');
    }
  };

  const handleDelete = async (prog) => {
    if (!window.confirm(`Delete saved program "${prog.title}"?`)) return;
    try {
      const res = await fetch(`/api/plans/premade/${prog._id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(false)
      });
      if (!res.ok) throw new Error('Delete failed');
      toast.info('Program removed from library');
      fetchMyPlans();
    } catch (err) {
      toast.error(err.message || 'Failed to delete program');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Create / Edit Saved Reusable Program */}
      <div className="glass-panel" style={{ padding: '22px', borderRadius: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Dumbbell size={20} color="var(--primary-accent)" />
              {editingId ? 'Edit Saved Program' : 'Create & Save Reusable Workout Program'}
            </h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Programs stay saved in your library so you can assign them to members, share with others, or clone into new programs.
            </p>
          </div>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={handleResetForm}>
              + New Program
            </button>
          )}
        </div>

        <form onSubmit={handleSaveProgram} style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <input
              type="text"
              className="search-input"
              required
              placeholder="Program Title (e.g. 6-Week Lean Hypertrophy)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <select
              className="search-input"
              value={form.goal}
              onChange={(e) => setForm({ ...form, goal: e.target.value })}
            >
              {goals.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
            <select
              className="search-input"
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
            >
              {difficulties.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              className="search-input"
              value={form.equipmentTrack}
              onChange={(e) => setForm({ ...form, equipmentTrack: e.target.value })}
            >
              {equipmentTracks.map(eq => <option key={eq} value={eq}>{eq}</option>)}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Duration (Weeks)</label>
              <input
                type="number"
                min={1}
                max={16}
                className="search-input"
                value={form.durationWeeks}
                onChange={(e) => setForm({ ...form, durationWeeks: e.target.value })}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Days / Week</label>
              <input
                type="number"
                min={1}
                max={7}
                className="search-input"
                value={form.daysPerWeek}
                onChange={(e) => setForm({ ...form, daysPerWeek: e.target.value })}
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.86rem', paddingTop: '18px' }}>
              <input
                type="checkbox"
                checked={form.isShared}
                onChange={(e) => setForm({ ...form, isShared: e.target.checked })}
              />
              <span>Share in Public / Gym Catalog</span>
            </label>
          </div>

          <textarea
            className="search-input"
            rows={2}
            placeholder="Program overview, progression notes, and target audience..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div>
            <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Template Exercises (one per line: Exercise Name | Sets | Reps)
            </label>
            <textarea
              className="search-input"
              rows={3}
              value={form.exerciseLines}
              onChange={(e) => setForm({ ...form, exerciseLines: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={16} /> {saving ? 'Saving...' : editingId ? 'Update Saved Program' : 'Save Program to Library'}
            </button>
          </div>
        </form>
      </div>

      {/* Saved Programs Library */}
      <div className="glass-panel" style={{ padding: '22px', borderRadius: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h3 style={{ margin: 0 }}>Saved Reusable Programs ({plans.length})</h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={fetchMyPlans}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Loading saved programs...</p>
        ) : plans.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No saved programs yet. Create one above to assign &amp; share!</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '14px' }}>
            {plans.map(prog => (
              <div
                key={prog._id}
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: 'var(--card-bg)',
                  border: '1px solid var(--card-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{prog.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {prog.goal || prog.category} • {prog.difficulty} • {prog.durationWeeks || 4}w × {prog.daysPerWeek || 4}d/wk
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '8px',
                      background: prog.status === 'published' ? 'rgba(16,185,129,0.16)' : 'rgba(148,163,184,0.16)',
                      color: prog.status === 'published' ? '#34d399' : '#94a3b8'
                    }}
                  >
                    {prog.status === 'published' ? 'Shared' : 'Saved Draft'}
                  </span>
                </div>

                {prog.description && (
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{prog.description}</p>
                )}

                {/* Assign to Member Row */}
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '4px' }}>
                  {members.length > 0 ? (
                    <select
                      className="search-input"
                      style={{ flex: 1, padding: '6px 8px', fontSize: '0.82rem' }}
                      value={assignTargetByPlan[prog._id] || ''}
                      onChange={(e) => setAssignTargetByPlan(prev => ({ ...prev, [prog._id]: e.target.value }))}
                    >
                      <option value="">Select member...</option>
                      {members.map(m => (
                        <option key={m._id || m.name} value={m.name}>{m.name}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      className="search-input"
                      style={{ flex: 1, padding: '6px 8px', fontSize: '0.82rem' }}
                      placeholder="Member name..."
                      value={assignTargetByPlan[prog._id] || ''}
                      onChange={(e) => setAssignTargetByPlan(prev => ({ ...prev, [prog._id]: e.target.value }))}
                    />
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={assigningPlanId === prog._id}
                    onClick={() => handleAssignToMember(prog)}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    <UserPlus size={13} /> {assigningPlanId === prog._id ? 'Assigning...' : 'Assign'}
                  </button>
                </div>

                {/* Share / Clone / Edit / Delete Actions */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid var(--card-border)' }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleCopyShareLink(prog)}>
                    <Share2 size={13} /> Share Link
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleClone(prog)}>
                    <Copy size={13} /> Clone New
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleStartEdit(prog)}>
                    <Edit3 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.35)' }}
                    onClick={() => handleDelete(prog)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GymProgramLibraryPanel;

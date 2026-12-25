import React, { useState, useEffect, useCallback } from 'react';
import { Dumbbell, Plus, Search, Edit3, Trash2, RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import { getAuthHeaders } from '../../utils/roleUtils';
import useMasterOptions from '../../hooks/useMasterOptions';

const DEFAULT_MUSCLE_GROUPS = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Full Body'];

const EMPTY_EX = {
  name: '',
  muscleGroup: 'Chest',
  equipment: 'Barbell',
  difficulty: 'Intermediate',
  instructions: '',
  videoUrl: ''
};

const GymExerciseManagerPanel = ({ currentUserName }) => {
  const muscleGroups = useMasterOptions('muscleGroups', DEFAULT_MUSCLE_GROUPS);
  const [exercises, setExercises] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_EX);

  const fetchExercises = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/exercises?limit=100', { headers: getAuthHeaders(false) });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (Array.isArray(data?.exercises) ? data.exercises : (Array.isArray(data?.items) ? data.items : []));
        setExercises(list);
      }
    } catch (err) {
      console.error('Failed to load exercises:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExercises();
  }, [fetchExercises]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.warning('Exercise name is required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.muscleGroup,
        targetMuscles: [form.muscleGroup],
        equipmentRequired: form.equipment.trim() || 'Bodyweight',
        difficulty: form.difficulty,
        instructions: form.instructions.trim() || `Perform ${form.name.trim()} with controlled form.`,
        videoUrl: form.videoUrl.trim() || undefined,
        status: 'active'
      };

      const url = editingId ? `/api/exercises/${editingId}` : '/api/exercises';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to save exercise');

      toast.success(editingId ? 'Exercise updated!' : 'Exercise added to catalog!');
      setEditingId(null);
      setForm(EMPTY_EX);
      fetchExercises();
    } catch (err) {
      toast.error(err.message || 'Could not save exercise');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ex) => {
    if (!window.confirm(`Delete exercise "${ex.name}"?`)) return;
    try {
      const res = await fetch(`/api/exercises/${ex._id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(false)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Delete failed');
      toast.info('Exercise deleted');
      fetchExercises();
    } catch (err) {
      toast.error(err.message || 'Failed to delete exercise');
    }
  };

  const filtered = exercises.filter(ex => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (ex.name || '').toLowerCase().includes(q) ||
      (ex.muscleGroup || ex.targetMuscle || '').toLowerCase().includes(q) ||
      (ex.equipment || '').toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="glass-panel" style={{ padding: '22px', borderRadius: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Dumbbell size={20} color="var(--primary-accent)" />
            {editingId ? 'Edit Exercise' : 'Add Custom Gym Exercise'}
          </h3>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => { setEditingId(null); setForm(EMPTY_EX); }}>
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSave} style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <input
              type="text"
              className="search-input"
              required
              placeholder="Exercise Name (e.g. Incline Dumbbell Press)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <select
              className="search-input"
              value={form.muscleGroup}
              onChange={(e) => setForm({ ...form, muscleGroup: e.target.value })}
            >
              {muscleGroups.map(m => <option key={typeof m === 'string' ? m : m.id} value={typeof m === 'string' ? m : m.id}>{typeof m === 'string' ? m : m.label}</option>)}
            </select>
            <input
              type="text"
              className="search-input"
              placeholder="Equipment (Barbell, Dumbbells, Machine...)"
              value={form.equipment}
              onChange={(e) => setForm({ ...form, equipment: e.target.value })}
            />
            <select
              className="search-input"
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
          <textarea
            className="search-input"
            rows={2}
            placeholder="Coaching cues & execution instructions..."
            value={form.instructions}
            onChange={(e) => setForm({ ...form, instructions: e.target.value })}
          />
          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={16} /> {saving ? 'Saving...' : editingId ? 'Update Exercise' : 'Save Exercise'}
            </button>
          </div>
        </form>
      </div>

      <div className="glass-panel" style={{ padding: '22px', borderRadius: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <h3 style={{ margin: 0 }}>Exercise Library ({filtered.length})</h3>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                className="search-input"
                style={{ paddingLeft: '32px' }}
                placeholder="Filter exercises..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={fetchExercises}>
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Loading exercises...</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
            {filtered.slice(0, 60).map(ex => {
              const canEdit = !ex.createdBy || ex.createdBy === currentUserName;
              return (
                <div
                  key={ex._id}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'var(--card-bg)',
                    border: '1px solid var(--card-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{ex.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {ex.category || ex.muscleGroup || (Array.isArray(ex.targetMuscles) ? ex.targetMuscles[0] : '') || 'Full Body'} • {ex.equipmentRequired || ex.equipment || 'Bodyweight'} • {ex.difficulty || 'Beginner'}
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setEditingId(ex._id);
                          setForm({
                            name: ex.name || '',
                            muscleGroup: ex.category || ex.muscleGroup || (Array.isArray(ex.targetMuscles) ? ex.targetMuscles[0] : '') || 'Chest',
                            equipment: ex.equipmentRequired || ex.equipment || 'Barbell',
                            difficulty: ex.difficulty || 'Intermediate',
                            instructions: ex.instructions || '',
                            videoUrl: ex.videoUrl || ''
                          });
                        }}
                      >
                        <Edit3 size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.35)' }}
                        onClick={() => handleDelete(ex)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default GymExerciseManagerPanel;

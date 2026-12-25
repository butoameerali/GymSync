import React, { useState, useEffect, useMemo } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  Dumbbell,
  Plus,
  Search,
  Edit2,
  Trash2,
  RefreshCw,
  X,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileCode,
  Upload
} from 'lucide-react';
import Modal from '../../components/common/Modal';
import {
  useDynamicFieldTemplate,
  DynamicFieldSection,
  customFieldsArrayToMap,
  mapToCustomFieldsArray
} from '../../components/common/DynamicFieldBuilder';
import { toast } from 'react-toastify';
import useMasterOptions from '../../hooks/useMasterOptions';

const DEFAULT_EXERCISE_FIELDS = [
  { key: 'target_muscle', label: 'Target Muscle', type: 'text' },
  { key: 'equipment', label: 'Equipment', type: 'text' },
  { key: 'instructions', label: 'Instructions / How to Perform', type: 'textarea' },
  { key: 'tip', label: 'Coaching Tip', type: 'text' }
];

const ExerciseLibraryPage = () => {
  const categories = ['All', ...useMasterOptions('muscleGroups', ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Full Body', 'Other'])];
  const { authHeaders, user, role } = useAdminAuth();
  const isAdminStaff = ['admin', 'superadmin'].includes((role || '').toLowerCase().replace(/_/g, ''));

  const template = useDynamicFieldTemplate(
    `gymsync_exercise_fields_${user?._id || user?.id || 'trainer'}`,
    DEFAULT_EXERCISE_FIELDS
  );

  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 24;

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingExercise, setEditingExercise] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Chest');
  const [mediaUrl, setMediaUrl] = useState('');
  const [customValues, setCustomValues] = useState({});

  const handleExportLibrary = async (format) => {
    try {
      const res = await fetch(`/api/exercises/export?format=${format}`, {
        headers: authHeaders()
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Export failed');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gymsync_exercises_library.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err.message || 'Failed to export exercise library');
    }
  };

  const fetchExercises = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/exercises?limit=3000', {
        headers: authHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        const list = data.items || (Array.isArray(data) ? data : []);
        setExercises(list);
      }
    } catch (err) {
      console.error('Fetch exercises error:', err);
      toast.error('Failed to load exercises');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExercises();
  }, []);

  const openCreateModal = () => {
    setEditingExercise(null);
    setName('');
    setCategory(categories.find(c => c !== 'All') || 'Chest');
    setMediaUrl('');
    setCustomValues({});
    setShowModal(true);
  };

  const openEditModal = (ex) => {
    setEditingExercise(ex);
    setName(ex.name || '');
    setCategory(ex.category || 'Chest');
    setMediaUrl(ex.gifUrl || ex.mediaUrl || ex.videoUrl || '');

    // Populate customValues from saved customFields, or fallback to legacy fields if customFields is empty
    const savedMap = customFieldsArrayToMap(ex.customFields);
    if (Object.keys(savedMap).length === 0) {
      if (Array.isArray(ex.targetMuscles) && ex.targetMuscles.length > 0) {
        savedMap['Target Muscle'] = ex.targetMuscles.join(', ');
      }
      if (ex.equipmentRequired) {
        savedMap['Equipment'] = ex.equipmentRequired;
      }
      if (ex.instructions || ex.description) {
        savedMap['Instructions / How to Perform'] = ex.instructions || ex.description;
      }
      if (Array.isArray(ex.coachingCues) && ex.coachingCues.length > 0) {
        savedMap['Coaching Tip'] = ex.coachingCues.join(', ');
      }
    }
    setCustomValues(savedMap);
    setShowModal(true);
  };

  const handleMediaUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingMedia(true);
      const fd = new FormData();
      fd.append('media', file);
      const res = await fetch('/api/exercises/upload-media', {
        method: 'POST',
        headers: authHeaders(),
        body: fd
      });
      if (res.ok) {
        const data = await res.json();
        setMediaUrl(data.mediaUrl || data.url || '');
        toast.success('Media uploaded');
      } else {
        toast.error('Failed to upload media');
      }
    } catch {
      toast.error('Media upload error');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.warning('Exercise name is required');

    try {
      setSubmitting(true);
      const customFieldsArr = mapToCustomFieldsArray(template.fields, customValues);

      // Extract optional compatibility fields from customFields if present
      const findVal = (keywords) => {
        const found = customFieldsArr.find(f =>
          keywords.some(k => f.label.toLowerCase().includes(k))
        );
        return found?.value || '';
      };

      const targetMuscleVal = findVal(['muscle', 'target']);
      const equipmentVal = findVal(['equipment']);
      const instructionsVal = findVal(['instruction', 'how', 'note', 'detail', 'description']);

      const payload = {
        name: name.trim(),
        category: category || 'Chest',
        mediaUrl: mediaUrl.trim(),
        gifUrl: mediaUrl.trim(),
        customFields: customFieldsArr,
        ...(targetMuscleVal ? {
          targetMuscles: targetMuscleVal.split(',').map(s => s.trim()).filter(Boolean),
          primaryMuscle: targetMuscleVal.split(',')[0]?.trim() || ''
        } : {}),
        ...(equipmentVal ? { equipmentRequired: equipmentVal } : {}),
        ...(instructionsVal ? { instructions: instructionsVal, description: instructionsVal } : {})
      };

      const url = editingExercise ? `/api/exercises/${editingExercise._id}` : '/api/exercises';
      const method = editingExercise ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders()
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        toast.success(editingExercise ? 'Exercise updated!' : 'Exercise added to library!');
        setShowModal(false);
        fetchExercises();
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.message || errData.error || 'Failed to save exercise');
      }
    } catch {
      toast.error('Network error saving exercise');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, exName) => {
    if (!window.confirm(`Delete "${exName}" from the Exercise Library?`)) return;
    try {
      const res = await fetch(`/api/exercises/${id}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      if (res.ok) {
        toast.success('Exercise deleted');
        setExercises(prev => prev.filter(e => e._id !== id));
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.message || 'Failed to delete exercise');
      }
    } catch {
      toast.error('Network error deleting exercise');
    }
  };

  const filteredExercises = useMemo(() => {
    const q = appliedSearch.toLowerCase();
    return exercises.filter(ex => {
      if (selectedCategory !== 'All' && (ex.category || '').toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      const inName = (ex.name || '').toLowerCase().includes(q);
      const inCat = (ex.category || '').toLowerCase().includes(q);
      const inCustom = Array.isArray(ex.customFields) && ex.customFields.some(
        f => (f.label || '').toLowerCase().includes(q) || (f.value || '').toLowerCase().includes(q)
      );
      const inMuscles = Array.isArray(ex.targetMuscles) && ex.targetMuscles.some(m => m.toLowerCase().includes(q));
      return inName || inCat || inCustom || inMuscles;
    });
  }, [exercises, appliedSearch, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredExercises.length / ITEMS_PER_PAGE));
  const paginatedExercises = filteredExercises.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const getDisplayFields = (ex) => {
    if (Array.isArray(ex.customFields) && ex.customFields.length > 0) {
      return ex.customFields.filter(f => String(f.value || '').trim() !== '');
    }
    const fallback = [];
    if (Array.isArray(ex.targetMuscles) && ex.targetMuscles.length > 0) {
      fallback.push({ label: 'Target Muscle', value: ex.targetMuscles.join(', ') });
    }
    if (ex.equipmentRequired) {
      fallback.push({ label: 'Equipment', value: ex.equipmentRequired });
    }
    if (ex.instructions || ex.description) {
      fallback.push({ label: 'Instructions', value: ex.instructions || ex.description });
    }
    return fallback;
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Dumbbell size={26} color="#60a5fa" /> Exercise Library
          </h1>
          <p style={{ margin: '6px 0 0 0', color: '#94a3b8', fontSize: '0.9rem' }}>
            Simple, dynamic exercise reference library. Sets, reps, and duration are prescribed inside each Workout Program.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {isAdminStaff && (
            <>
              <button className="btn btn-outline btn-sm" onClick={() => handleExportLibrary('csv')}>
                <FileSpreadsheet size={15} style={{ marginRight: '6px' }} /> CSV
              </button>
              <button className="btn btn-outline btn-sm" onClick={() => handleExportLibrary('json')}>
                <FileCode size={15} style={{ marginRight: '6px' }} /> JSON
              </button>
            </>
          )}
          <button className="btn btn-outline btn-sm" onClick={fetchExercises}>
            <RefreshCw size={15} style={{ marginRight: '6px' }} /> Refresh
          </button>
          <button
            onClick={openCreateModal}
            style={{
              background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
              color: '#fff',
              border: 'none',
              padding: '10px 18px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Plus size={18} /> Add Exercise
          </button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div style={{
        background: '#111827',
        border: '1px solid #1f2937',
        borderRadius: '14px',
        padding: '16px',
        marginBottom: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}>
        <form
          onSubmit={(e) => { e.preventDefault(); setAppliedSearch(searchInput.trim()); setCurrentPage(1); }}
          style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}
        >
          <div style={{ flex: '1 1 280px', position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              type="text"
              placeholder="Search exercises by name, muscle, or custom field..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              style={{
                width: '100%',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '9px 36px 9px 36px',
                color: '#f8fafc',
                fontSize: '0.9rem'
              }}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => { setSearchInput(''); setAppliedSearch(''); setCurrentPage(1); }}
                style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            )}
          </div>
          <button type="submit" className="btn btn-primary btn-sm">Search</button>
          {(appliedSearch || selectedCategory !== 'All') && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => { setSearchInput(''); setAppliedSearch(''); setSelectedCategory('All'); setCurrentPage(1); }}
            >
              <RotateCcw size={14} style={{ marginRight: '5px' }} /> Reset
            </button>
          )}
        </form>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => { setSelectedCategory(cat); setCurrentPage(1); }}
              style={{
                padding: '5px 12px',
                borderRadius: '9999px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: selectedCategory === cat ? '1px solid #3b82f6' : '1px solid #334155',
                background: selectedCategory === cat ? 'rgba(59, 130, 246, 0.2)' : '#1e293b',
                color: selectedCategory === cat ? '#93c5fd' : '#94a3b8'
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <div style={{ marginBottom: '14px', color: '#94a3b8', fontSize: '0.85rem' }}>
        Showing {paginatedExercises.length} of {filteredExercises.length} exercises
      </div>

      {/* Exercise Cards */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#94a3b8' }}>Loading Exercise Library...</div>
      ) : paginatedExercises.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#111827', borderRadius: '14px', border: '1px solid #1f2937' }}>
          <p style={{ color: '#94a3b8', marginBottom: '14px' }}>No exercises found matching your filters.</p>
          <button className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={15} style={{ marginRight: '5px' }} /> Add First Exercise
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '16px' }}>
          {paginatedExercises.map(ex => {
            const fieldsToDisplay = getDisplayFields(ex);
            const thumb = ex.gifUrl || ex.mediaUrl;
            return (
              <div
                key={ex._id}
                style={{
                  background: '#111827',
                  border: '1px solid #1f2937',
                  borderRadius: '14px',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc' }}>{ex.name}</h3>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: '9999px',
                      background: 'rgba(59, 130, 246, 0.15)',
                      color: '#60a5fa',
                      whiteSpace: 'nowrap'
                    }}>
                      {ex.category || 'General'}
                    </span>
                  </div>

                  {thumb && (
                    <div style={{ marginBottom: '10px', borderRadius: '8px', overflow: 'hidden', maxHeight: '140px', background: '#0f172a' }}>
                      <img src={thumb} alt={ex.name} style={{ width: '100%', height: '140px', objectFit: 'cover' }} />
                    </div>
                  )}

                  {fieldsToDisplay.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {fieldsToDisplay.slice(0, 4).map((f, idx) => (
                        <div key={idx} style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.4 }}>
                          <span style={{ color: '#94a3b8', fontWeight: 600 }}>{f.label}: </span>
                          <span>{f.value.length > 110 ? `${f.value.slice(0, 110)}...` : f.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid #1f2937', paddingTop: '12px' }}>
                  <button
                    onClick={() => openEditModal(ex)}
                    className="btn btn-outline btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Edit2 size={14} /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(ex._id, ex.name)}
                    style={{
                      background: 'rgba(239, 68, 68, 0.12)',
                      color: '#f87171',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: '6px',
                      padding: '5px 10px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '24px' }}>
          <button
            className="btn btn-outline btn-sm"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          >
            <ChevronLeft size={16} /> Prev
          </button>
          <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
            Page {currentPage} of {totalPages}
          </span>
          <button
            className="btn btn-outline btn-sm"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Simple Dynamic Exercise Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingExercise ? 'Edit Exercise' : 'Add New Exercise'}
        maxWidth="700px"
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                Exercise Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Incline Dumbbell Press"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  width: '100%',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: '#f8fafc',
                  fontSize: '0.9rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{
                  width: '100%',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: '#f8fafc',
                  fontSize: '0.9rem'
                }}
              >
                {categories.filter(c => c !== 'All').map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Media URL or Upload */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
              Demo Image / GIF / Video URL (optional)
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="https://..."
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                style={{
                  flex: 1,
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: '#f8fafc',
                  fontSize: '0.85rem'
                }}
              />
              <label style={{
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '8px 12px',
                color: '#cbd5e1',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap'
              }}>
                <Upload size={14} /> {uploadingMedia ? 'Uploading...' : 'Upload'}
                <input type="file" accept="image/*,video/*" hidden onChange={handleMediaUpload} />
              </label>
            </div>
          </div>

          {/* Dynamic Customizable Trainer Fields */}
          <DynamicFieldSection
            title="Your Exercise Fields"
            template={template}
            valuesMap={customValues}
            onChangeValue={(label, val) => setCustomValues(prev => ({ ...prev, [label]: val }))}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
            <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : editingExercise ? 'Update Exercise' : 'Save Exercise'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ExerciseLibraryPage;

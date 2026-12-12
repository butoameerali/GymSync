import React, { useState, useEffect, useMemo } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  Dumbbell,
  Plus,
  Search,
  Edit2,
  Trash2,
  Filter,
  Activity,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Layers,
  ExternalLink,
  X,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileCode
} from 'lucide-react';
import Modal from '../../components/common/Modal';
import { toast } from 'react-toastify';
import useMasterOptions from '../../hooks/useMasterOptions';

const CATEGORIES = ['All', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Full Body', 'Other'];
const DIFFICULTIES = ['All', 'Beginner', 'Intermediate', 'Advanced'];
const EQUIPMENTS = ['All', 'Bodyweight', 'Dumbbells', 'Barbell', 'Cables', 'Machine', 'Kettlebell', 'Bands'];

const ExerciseLibraryPage = () => {
  const categories = ['All', ...useMasterOptions('muscleGroups', ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Full Body', 'Other'])];
  const difficulties = ['All', ...useMasterOptions('difficulties', ['Beginner', 'Intermediate', 'Advanced'])];
  const equipments = ['All', ...useMasterOptions('equipmentTypes', ['Bodyweight', 'Dumbbells', 'Barbell', 'Cables', 'Machine', 'Kettlebell', 'Bands'])];
  const { authHeaders } = useAdminAuth();
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [selectedEquipment, setSelectedEquipment] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 24;

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingExercise, setEditingExercise] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State - Complete 21-point specification
  const initialForm = {
    name: '',
    category: 'Chest',
    movementPattern: 'Horizontal Push',
    forceType: 'Push',
    targetMuscles: '',
    secondaryMuscles: '',
    jointsInvolved: '',
    equipmentRequired: 'Bodyweight',
    difficulty: 'Beginner',
    defaultSets: 3,
    defaultReps: 10,
    defaultDuration: 0,
    setup: '',
    instructions: '',
    breathingPattern: '',
    coachingCues: '',
    commonMistakes: '',
    safetyNotes: '',
    easierVariation: '',
    harderVariation: '',
    alternativeExercise: '',
    mediaUrl: '',
    gifUrl: '',
    videoUrl: ''
  };
  const [formData, setFormData] = useState(initialForm);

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
    setFormData(initialForm);
    setShowModal(true);
  };

  const openEditModal = (ex) => {
    setEditingExercise(ex);
    setFormData({
      name: ex.name || '',
      category: ex.category || 'Chest',
      movementPattern: ex.movementPattern || (Array.isArray(ex.movementPatterns) && ex.movementPatterns[0]) || 'Horizontal Push',
      forceType: ex.forceType || 'Push',
      targetMuscles: Array.isArray(ex.targetMuscles) ? ex.targetMuscles.join(', ') : (ex.targetMuscles || ''),
      secondaryMuscles: Array.isArray(ex.secondaryMuscles) ? ex.secondaryMuscles.join(', ') : (ex.secondaryMuscles || ''),
      jointsInvolved: Array.isArray(ex.jointsInvolved) ? ex.jointsInvolved.join(', ') : (ex.jointsInvolved || ''),
      equipmentRequired: ex.equipmentRequired || 'Bodyweight',
      difficulty: ex.difficulty || 'Beginner',
      defaultSets: ex.defaultSets || 3,
      defaultReps: ex.defaultReps || 10,
      defaultDuration: ex.defaultDuration || 0,
      setup: ex.setup || '',
      instructions: ex.instructions || ex.description || '',
      breathingPattern: ex.breathingPattern || ex.breathing || '',
      coachingCues: Array.isArray(ex.coachingCues || ex.formCues) ? (ex.coachingCues || ex.formCues).join(', ') : '',
      commonMistakes: Array.isArray(ex.commonMistakes) ? ex.commonMistakes.join(', ') : (ex.commonMistakes || ''),
      safetyNotes: Array.isArray(ex.safetyNotes || ex.precautions) ? (ex.safetyNotes || ex.precautions).join(', ') : '',
      easierVariation: Array.isArray(ex.easierVariation || ex.regressions) ? (ex.easierVariation || ex.regressions).join(', ') : '',
      harderVariation: Array.isArray(ex.harderVariation || ex.progressions) ? (ex.harderVariation || ex.progressions).join(', ') : '',
      alternativeExercise: Array.isArray(ex.alternativeExercise || ex.alternatives) ? (ex.alternativeExercise || ex.alternatives).join(', ') : '',
      mediaUrl: ex.mediaUrl || '',
      gifUrl: ex.gifUrl || '',
      videoUrl: ex.videoUrl || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      return toast.warning('Exercise name is required');
    }

    try {
      setSubmitting(true);
      const splitArr = (v) => typeof v === 'string' ? v.split(',').map(s => s.trim()).filter(Boolean) : (Array.isArray(v) ? v : []);
      const payload = {
        name: formData.name.trim(),
        category: formData.category,
        movementPattern: formData.movementPattern,
        movementPatterns: [formData.movementPattern],
        forceType: formData.forceType,
        targetMuscles: splitArr(formData.targetMuscles),
        primaryMuscle: splitArr(formData.targetMuscles)[0] || '',
        secondaryMuscles: splitArr(formData.secondaryMuscles),
        jointsInvolved: splitArr(formData.jointsInvolved),
        equipmentRequired: formData.equipmentRequired,
        difficulty: formData.difficulty,
        defaultSets: Number(formData.defaultSets) || 3,
        defaultReps: Number(formData.defaultReps) || 10,
        defaultDuration: Number(formData.defaultDuration) || 0,
        setup: formData.setup,
        instructions: formData.instructions,
        description: formData.instructions,
        executionSteps: formData.instructions ? formData.instructions.split('.').map(s => s.trim()).filter(s => s.length > 5) : [],
        breathing: formData.breathingPattern,
        breathingPattern: formData.breathingPattern,
        coachingCues: splitArr(formData.coachingCues),
        formCues: splitArr(formData.coachingCues),
        commonMistakes: splitArr(formData.commonMistakes),
        safetyNotes: splitArr(formData.safetyNotes),
        precautions: splitArr(formData.safetyNotes),
        easierVariation: splitArr(formData.easierVariation),
        regressions: splitArr(formData.easierVariation),
        harderVariation: splitArr(formData.harderVariation),
        progressions: splitArr(formData.harderVariation),
        alternativeExercise: splitArr(formData.alternativeExercise),
        alternatives: splitArr(formData.alternativeExercise),
        mediaUrl: formData.mediaUrl || formData.gifUrl,
        gifUrl: formData.gifUrl || formData.mediaUrl,
        videoUrl: formData.videoUrl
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
        toast.success(editingExercise ? 'Exercise updated successfully!' : 'New exercise added to database!');
        setShowModal(false);
        fetchExercises();
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.message || errData.error || 'Failed to save exercise');
      }
    } catch (err) {
      toast.error('Network error saving exercise');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}" from the database?`)) return;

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
    } catch (err) {
      toast.error('Network error deleting exercise');
    }
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setAppliedSearch('');
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setSelectedCategory('All');
    setSelectedDifficulty('All');
    setSelectedEquipment('All');
    setCurrentPage(1);
  };

  const handleCategorySelect = (cat) => {
    setSelectedCategory(cat);
    setCurrentPage(1);
  };

  const handleDifficultySelect = (diff) => {
    setSelectedDifficulty(diff);
    setCurrentPage(1);
  };

  const handleEquipmentSelect = (eq) => {
    setSelectedEquipment(eq);
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    appliedSearch ||
    searchInput ||
    selectedCategory !== 'All' ||
    selectedDifficulty !== 'All' ||
    selectedEquipment !== 'All'
  );

  // Memoized filter calculation
  const filteredExercises = useMemo(() => {
    return exercises.filter(ex => {
      if (selectedCategory !== 'All' && (ex.category || '').toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (selectedDifficulty !== 'All' && (ex.difficulty || '').toLowerCase() !== selectedDifficulty.toLowerCase()) {
        return false;
      }
      if (selectedEquipment !== 'All') {
        const eq = (ex.equipmentRequired || '').toLowerCase();
        if (!eq.includes(selectedEquipment.toLowerCase())) return false;
      }
      if (appliedSearch) {
        const q = appliedSearch.toLowerCase();
        const name = (ex.name || '').toLowerCase();
        const muscles = Array.isArray(ex.targetMuscles) ? ex.targetMuscles.join(' ').toLowerCase() : '';
        const desc = (ex.instructions || ex.description || '').toLowerCase();
        if (!name.includes(q) && !muscles.includes(q) && !desc.includes(q)) return false;
      }
      return true;
    });
  }, [exercises, appliedSearch, selectedCategory, selectedDifficulty, selectedEquipment]);

  const totalPages = Math.ceil(filteredExercises.length / ITEMS_PER_PAGE) || 1;
  const paginatedExercises = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredExercises.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredExercises, currentPage]);

  const startCount = filteredExercises.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endCount = Math.min(currentPage * ITEMS_PER_PAGE, filteredExercises.length);

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#f3f4f6', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Activity size={28} color="#3b82f6" />
            Exercise Library
          </h1>
          <p style={{ color: '#9ca3af', fontSize: '0.88rem', marginTop: '4px' }}>
            Author, categorize, and configure exercises for workout programs. All exercises are saved in the database.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <a
            href="/api/exercises/export?format=csv"
            download="gymsync_exercises_library.csv"
            style={{
              background: '#065f46',
              color: '#6ee7b7',
              border: '1px solid #059669',
              padding: '9px 16px',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.88rem',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
            title="Download full library as CSV"
          >
            <FileSpreadsheet size={16} />
            Export CSV
          </a>

          <a
            href="/api/exercises/export?format=json"
            download="gymsync_exercises_library.json"
            style={{
              background: '#1e3a8a',
              color: '#93c5fd',
              border: '1px solid #2563eb',
              padding: '9px 16px',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.88rem',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
            title="Download full library as JSON"
          >
            <FileCode size={16} />
            Export JSON
          </a>

          <button
            onClick={openCreateModal}
            style={{
              background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
              color: '#fff',
              border: 'none',
              padding: '10px 20px',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.92rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(59, 130, 246, 0.4)'
            }}
          >
            <Plus size={18} />
            Add New Exercise
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div style={{
        background: '#111827',
        border: '1px solid #1f2937',
        borderRadius: '12px',
        padding: '16px',
        marginBottom: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}>
        {/* Search & Selectors Form */}
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
          {/* Search Input Box */}
          <div style={{ position: 'relative', flex: '1 1 320px', minWidth: '240px' }}>
            <Search size={16} color="#9ca3af" style={{ position: 'absolute', left: '12px', top: '12px' }} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search exercise name or target muscle... (press Enter or click Search)"
              style={{
                width: '100%',
                padding: searchInput ? '9px 34px 9px 36px' : '9px 12px 9px 36px',
                borderRadius: '8px',
                background: '#1f2937',
                border: '1px solid #374151',
                color: '#fff',
                fontSize: '0.88rem'
              }}
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '9px',
                  background: 'transparent',
                  border: 'none',
                  color: '#9ca3af',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Clear search text"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Search Button */}
          <button
            type="submit"
            style={{
              background: '#2563eb',
              color: '#fff',
              border: 'none',
              padding: '9px 20px',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 8px rgba(37, 99, 235, 0.3)'
            }}
          >
            <Search size={15} /> Search
          </button>

          {/* Difficulty Dropdown */}
          <div style={{ flex: '1 1 160px', minWidth: '150px' }}>
            <select
              value={selectedDifficulty}
              onChange={(e) => handleDifficultySelect(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '8px',
                background: '#1f2937',
                border: '1px solid #374151',
                color: '#fff',
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              {difficulties.map(d => (
                <option key={d} value={d}>Difficulty: {d}</option>
              ))}
            </select>
          </div>

          {/* Equipment Dropdown */}
          <div style={{ flex: '1 1 160px', minWidth: '150px' }}>
            <select
              value={selectedEquipment}
              onChange={(e) => handleEquipmentSelect(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '8px',
                background: '#1f2937',
                border: '1px solid #374151',
                color: '#fff',
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              {equipments.map(eq => (
                <option key={eq} value={eq}>Equipment: {eq}</option>
              ))}
            </select>
          </div>

          {/* Reset Filters Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                color: '#f87171',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                padding: '9px 14px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap'
              }}
              title="Reset search and filters"
            >
              <RotateCcw size={14} /> Reset
            </button>
          )}
        </form>

        {/* Category Pills */}
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => handleCategorySelect(cat)}
              style={{
                padding: '6px 14px',
                borderRadius: '9999px',
                fontSize: '0.82rem',
                fontWeight: 600,
                border: selectedCategory === cat ? '1px solid #3b82f6' : '1px solid #374151',
                background: selectedCategory === cat ? 'rgba(59, 130, 246, 0.2)' : '#1f2937',
                color: selectedCategory === cat ? '#60a5fa' : '#9ca3af',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count & Active Search Indicator */}
      {!loading && (
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
          fontSize: '0.85rem',
          color: '#9ca3af',
          flexWrap: 'wrap',
          gap: '8px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span>
              Showing <span style={{ color: '#f3f4f6', fontWeight: 600 }}>{startCount}–{endCount}</span> of <span style={{ color: '#f3f4f6', fontWeight: 600 }}>{filteredExercises.length}</span> exercises
            </span>
            {appliedSearch && (
              <span style={{
                color: '#60a5fa',
                background: 'rgba(59, 130, 246, 0.12)',
                border: '1px solid rgba(59, 130, 246, 0.25)',
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '0.8rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                Search: "{appliedSearch}"
                <X size={12} style={{ cursor: 'pointer' }} onClick={handleClearSearch} />
              </span>
            )}
          </div>
          {totalPages > 1 && (
            <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>
              Page {currentPage} of {totalPages}
            </div>
          )}
        </div>
      )}

      {/* Grid of Exercises */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#9ca3af' }}>
          <RefreshCw size={24} className="spin" style={{ marginBottom: '10px' }} />
          <p>Loading exercise catalog from database...</p>
        </div>
      ) : filteredExercises.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: '#111827',
          borderRadius: '12px',
          border: '1px dashed #374151'
        }}>
          <Dumbbell size={40} color="#4b5563" style={{ marginBottom: '12px' }} />
          <h3 style={{ fontSize: '1.1rem', color: '#e5e7eb', marginBottom: '6px' }}>No exercises found</h3>
          <p style={{ color: '#9ca3af', fontSize: '0.85rem', marginBottom: '16px' }}>
            {hasActiveFilters
              ? 'No exercises matched your search or filter criteria. Try resetting filters.'
              : 'Add a brand new exercise to get started.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                style={{
                  background: '#1f2937',
                  color: '#e5e7eb',
                  border: '1px solid #374151',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <RotateCcw size={15} /> Clear Filters & Search
              </button>
            )}
            <button
              onClick={openCreateModal}
              className="btn-admin btn-admin-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Plus size={16} /> Add Exercise
            </button>
          </div>
        </div>
      ) : (
        <>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: '18px'
          }}>
            {paginatedExercises.map(ex => (
              <div
                key={ex._id || ex.exerciseId}
                style={{
                  background: '#111827',
                  border: '1px solid #1f2937',
                  borderRadius: '12px',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  transition: 'border-color 0.2s',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
                }}
              >
                <div>
                  {/* Header & Badges */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f9fafb', margin: 0 }}>
                      {ex.name}
                    </h3>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      background: 'rgba(59, 130, 246, 0.15)',
                      color: '#60a5fa',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      {ex.category || 'General'}
                    </span>
                  </div>

                  {/* Tags */}
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                    <span style={{ fontSize: '0.75rem', background: '#1f2937', color: '#d1d5db', padding: '2px 8px', borderRadius: '4px' }}>
                      {ex.difficulty || 'Beginner'}
                    </span>
                    <span style={{ fontSize: '0.75rem', background: '#1f2937', color: '#9ca3af', padding: '2px 8px', borderRadius: '4px' }}>
                      {ex.equipmentRequired || 'Bodyweight'}
                    </span>
                    {ex.defaultSets && (
                      <span style={{ fontSize: '0.75rem', background: 'rgba(16, 185, 129, 0.12)', color: '#34d399', padding: '2px 8px', borderRadius: '4px' }}>
                        {ex.defaultSets} sets × {ex.defaultReps || 10} reps
                      </span>
                    )}
                  </div>

                  {/* Target Muscles */}
                  {Array.isArray(ex.targetMuscles) && ex.targetMuscles.length > 0 && (
                    <p style={{ fontSize: '0.8rem', color: '#93c5fd', marginBottom: '8px' }}>
                      <strong>Targets:</strong> {ex.targetMuscles.join(', ')}
                    </p>
                  )}

                  {/* Instructions */}
                  {(ex.instructions || ex.description) && (
                    <p style={{
                      fontSize: '0.82rem',
                      color: '#9ca3af',
                      lineHeight: 1.45,
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      marginBottom: '14px'
                    }}>
                      {ex.instructions || ex.description}
                    </p>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '12px',
                  borderTop: '1px solid #1f2937',
                  marginTop: '10px'
                }}>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {(ex.gifUrl || ex.mediaUrl || ex.videoUrl) && (
                      <a
                        href={ex.gifUrl || ex.mediaUrl || ex.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: '#60a5fa',
                          fontSize: '0.78rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          textDecoration: 'none'
                        }}
                      >
                        <ExternalLink size={13} /> Media
                      </a>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => openEditModal(ex)}
                      style={{
                        background: '#1f2937',
                        color: '#93c5fd',
                        border: '1px solid #374151',
                        padding: '5px 10px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Edit2 size={13} /> Edit
                    </button>
                    <button
                      onClick={() => handleDelete(ex._id, ex.name)}
                      style={{
                        background: 'rgba(239, 68, 68, 0.1)',
                        color: '#f87171',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        padding: '5px 10px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '12px',
              marginTop: '32px',
              paddingTop: '20px',
              borderTop: '1px solid #1f2937'
            }}>
              <button
                onClick={() => {
                  setCurrentPage(p => Math.max(p - 1, 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                disabled={currentPage === 1}
                style={{
                  background: currentPage === 1 ? '#18202f' : '#1f2937',
                  color: currentPage === 1 ? '#4b5563' : '#d1d5db',
                  border: '1px solid #374151',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <ChevronLeft size={16} /> Previous
              </button>

              <span style={{ color: '#9ca3af', fontSize: '0.85rem', padding: '0 8px' }}>
                Page <strong style={{ color: '#f3f4f6' }}>{currentPage}</strong> of <strong style={{ color: '#f3f4f6' }}>{totalPages}</strong>
              </span>

              <button
                onClick={() => {
                  setCurrentPage(p => Math.min(p + 1, totalPages));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                disabled={currentPage === totalPages}
                style={{
                  background: currentPage === totalPages ? '#18202f' : '#1f2937',
                  color: currentPage === totalPages ? '#4b5563' : '#d1d5db',
                  border: '1px solid #374151',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Exercise Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingExercise ? `Edit Exercise: ${editingExercise.name}` : 'Add New Exercise to Database'}
        maxWidth="750px"
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Exercise Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Incline Dumbbell Bench Press"
                required
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Category *
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              >
                {categories.filter(c => c !== 'All').map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Difficulty
              </label>
              <select
                value={formData.difficulty}
                onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Equipment Required
              </label>
              <input
                type="text"
                value={formData.equipmentRequired}
                onChange={(e) => setFormData({ ...formData, equipmentRequired: e.target.value })}
                placeholder="e.g. Bodyweight, Dumbbells, Barbell"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Movement Pattern
              </label>
              <input
                type="text"
                value={formData.movementPattern}
                onChange={(e) => setFormData({ ...formData, movementPattern: e.target.value })}
                placeholder="e.g. Horizontal Push, Squat, Locomotion"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Force Type
              </label>
              <select
                value={formData.forceType}
                onChange={(e) => setFormData({ ...formData, forceType: e.target.value })}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              >
                <option value="Push">Push</option>
                <option value="Pull">Pull</option>
                <option value="Dynamic">Dynamic</option>
                <option value="Static">Static</option>
                <option value="Isometric">Isometric</option>
                <option value="Compound">Compound</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Joints Involved (comma separated)
              </label>
              <input
                type="text"
                value={formData.jointsInvolved}
                onChange={(e) => setFormData({ ...formData, jointsInvolved: e.target.value })}
                placeholder="e.g. Shoulders, Elbows, Wrists"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Target Muscles (comma separated)
              </label>
              <input
                type="text"
                value={formData.targetMuscles}
                onChange={(e) => setFormData({ ...formData, targetMuscles: e.target.value })}
                placeholder="e.g. Upper Chest, Triceps, Anterior Deltoids"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Secondary Muscles (optional)
              </label>
              <input
                type="text"
                value={formData.secondaryMuscles}
                onChange={(e) => setFormData({ ...formData, secondaryMuscles: e.target.value })}
                placeholder="e.g. Serratus, Core"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Default Sets
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={formData.defaultSets}
                onChange={(e) => setFormData({ ...formData, defaultSets: e.target.value })}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Default Reps
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={formData.defaultReps}
                onChange={(e) => setFormData({ ...formData, defaultReps: e.target.value })}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Duration (sec, optional)
              </label>
              <input
                type="number"
                min="0"
                value={formData.defaultDuration}
                onChange={(e) => setFormData({ ...formData, defaultDuration: e.target.value })}
                placeholder="e.g. 45"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Setup &amp; Stance
              </label>
              <input
                type="text"
                value={formData.setup}
                onChange={(e) => setFormData({ ...formData, setup: e.target.value })}
                placeholder="Initial body position and stance..."
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Breathing Pattern
              </label>
              <input
                type="text"
                value={formData.breathingPattern}
                onChange={(e) => setFormData({ ...formData, breathingPattern: e.target.value })}
                placeholder="Inhale lowering, exhale pushing..."
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
              Execution Instructions (Step-by-step)
            </label>
            <textarea
              rows="3"
              value={formData.instructions}
              onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
              placeholder="Step 1: Set bench to 30-45 degrees. Step 2: Retract scapulae and press weights smoothly..."
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '8px',
                background: '#1f2937',
                border: '1px solid #374151',
                color: '#fff',
                fontSize: '0.88rem',
                fontFamily: 'inherit'
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Coaching Cues (comma separated)
              </label>
              <input
                type="text"
                value={formData.coachingCues}
                onChange={(e) => setFormData({ ...formData, coachingCues: e.target.value })}
                placeholder="Chest up, elbows tucked at 45°, squeeze at peak"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Safety &amp; Injury Prevention Notes (comma separated)
              </label>
              <input
                type="text"
                value={formData.safetyNotes}
                onChange={(e) => setFormData({ ...formData, safetyNotes: e.target.value })}
                placeholder="Do not arch lower back excessively..."
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Easier Variation (Regression)
              </label>
              <input
                type="text"
                value={formData.easierVariation}
                onChange={(e) => setFormData({ ...formData, easierVariation: e.target.value })}
                placeholder="e.g. Knee Push-Ups"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Harder Variation (Progression)
              </label>
              <input
                type="text"
                value={formData.harderVariation}
                onChange={(e) => setFormData({ ...formData, harderVariation: e.target.value })}
                placeholder="e.g. Decline Push-Ups"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                Alternative Exercises
              </label>
              <input
                type="text"
                value={formData.alternativeExercise}
                onChange={(e) => setFormData({ ...formData, alternativeExercise: e.target.value })}
                placeholder="e.g. Dumbbell Chest Press"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>
          </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#9ca3af', marginBottom: '6px' }}>
                GIF / Demonstration URL (optional)
              </label>
              <input
                type="text"
                value={formData.gifUrl}
                onChange={(e) => setFormData({ ...formData, gifUrl: e.target.value })}
                placeholder="https://.../exercise.gif or mp4"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: '#1f2937',
                  border: '1px solid #374151',
                  color: '#fff',
                  fontSize: '0.88rem'
                }}
              />
            </div>

          {/* Modal Action Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="btn-admin btn-admin-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-admin btn-admin-primary"
            >
              {submitting ? 'Saving...' : (editingExercise ? 'Update Exercise' : 'Save Exercise to Database')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ExerciseLibraryPage;

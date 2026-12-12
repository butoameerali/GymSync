import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { Search, Star, Eye, Dumbbell, Loader2, Sparkles, Download, FileSpreadsheet, FileCode } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import useInfiniteScroll from '../../hooks/useInfiniteScroll';
import useMasterOptions from '../../hooks/useMasterOptions';

const DEFAULT_MUSCLE_CATEGORIES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio'];

// Memoized individual exercise card to avoid re-rendering entire grid
const ExerciseCard = memo(({ ex, isFavorite, onToggleFavorite, onSelect }) => {
  const exId = ex._id || ex.id || ex.exerciseId;
  const muscles = ex.primaryMuscle || (Array.isArray(ex.targetMuscles) ? ex.targetMuscles.join(', ') : (ex.category || 'General'));
  const equipment = ex.equipmentRequired || 'Bodyweight';
  const movement = ex.movementPattern || (Array.isArray(ex.movementPatterns) && ex.movementPatterns[0]) || '';
  const force = ex.forceType || '';

  return (
    <div className="exercise-card">
      <div className="ex-card-header">
        <h4>{ex.name}</h4>
        <button
          type="button"
          className="fav-btn"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(exId);
          }}
          aria-label="Toggle favorite"
        >
          <Star
            size={20}
            color={isFavorite ? '#f59e0b' : 'var(--text-secondary)'}
            fill={isFavorite ? '#f59e0b' : 'none'}
          />
        </button>
      </div>

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '4px 0 8px 0' }}>
        <span className="ex-category">{muscles}</span>
        {movement && (
          <span className="category-badge" style={{ background: 'rgba(59,130,246,0.1)', color: '#93c5fd', fontSize: '0.7rem' }}>
            🔄 {movement}
          </span>
        )}
        {force && (
          <span className="category-badge" style={{ background: 'rgba(234,179,8,0.1)', color: '#facc15', fontSize: '0.7rem' }}>
            ⚡ {force}
          </span>
        )}
        {ex.difficulty && (
          <span className="category-badge" style={{ background: 'rgba(255,255,255,0.05)', fontSize: '0.7rem' }}>
            {ex.difficulty}
          </span>
        )}
        {(ex.isHomeWorkout || equipment.toLowerCase().includes('bodyweight') || equipment.toLowerCase().includes('none')) && (
          <span className="category-badge" style={{ background: 'rgba(59,130,246,0.12)', color: '#60a5fa', fontSize: '0.7rem' }}>
            🏠 Home
          </span>
        )}
        {ex.calorieEstimation?.estimatedKcalPerMinute && (
          <span className="category-badge" style={{ background: 'rgba(239,68,68,0.12)', color: '#f87171', fontSize: '0.7rem' }}>
            🔥 ~{ex.calorieEstimation.estimatedKcalPerMinute} kcal/m
          </span>
        )}
        {ex.isAiTrackable && (
          <span className="category-badge" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '3px' }}>
            <Sparkles size={10} /> AI Vision
          </span>
        )}
      </div>

      <p className="ex-instructions">
        {(ex.description || ex.primaryPurpose || ex.instructions || `Equipment: ${equipment}. Focus on controlled tempo.`).substring(0, 75)}...
      </p>

      <button
        type="button"
        className="btn btn-primary btn-sm w-100 mt-10"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
        onClick={() => onSelect(ex)}
      >
        <Eye size={16} /> View Exercise
      </button>
    </div>
  );
});

ExerciseCard.displayName = 'ExerciseCard';

const ExerciseLibrary = ({ onSelectExercise, favorites = [], onToggleFavorite = () => {} }) => {
  const muscleGroups = useMasterOptions('muscleGroups', DEFAULT_MUSCLE_CATEGORIES);
  const categories = ['All', 'Favorites', ...muscleGroups];
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);

  // Filters & Search
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeEquipment, setActiveEquipment] = useState('All');

  const abortControllerRef = useRef(null);

  const fetchExercises = useCallback(async (isLoadMore = false, cursorParam = null) => {
    if (abortControllerRef.current && !isLoadMore) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams({
        paginate: 'true',
        limit: '24'
      });

      if (debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
      if (activeCategory !== 'All' && activeCategory !== 'Favorites') {
        params.append('category', activeCategory);
      }
      if (activeEquipment === 'Home' || activeEquipment === 'No Equipment') {
        params.append('equipment', 'No Equipment');
      } else if (activeEquipment === 'With Equipment') {
        params.append('equipment', 'With Equipment');
      }
      if (cursorParam) {
        params.append('cursor', cursorParam);
      }

      const res = await fetch(`/api/exercises?${params.toString()}`, {
        signal: abortControllerRef.current.signal
      });

      if (res.ok) {
        const data = await res.json();
        const items = data.items || (Array.isArray(data) ? data : []);
        setExercises(prev => (isLoadMore ? [...prev, ...items] : items));
        setNextCursor(data.nextCursor || null);
        setHasMore(Boolean(data.hasMore));
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Fetch Exercises Error:', err);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [debouncedSearch, activeCategory, activeEquipment]);

  useEffect(() => {
    fetchExercises(false, null);
  return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, [fetchExercises]);

  const loadMore = useCallback(() => {
    if (hasMore && !loading && !loadingMore && nextCursor) {
      fetchExercises(true, nextCursor);
    }
  }, [hasMore, loading, loadingMore, nextCursor, fetchExercises]);

  const sentinelRef = useInfiniteScroll({
    onIntersect: loadMore,
    hasMore,
    isLoading: loading || loadingMore
  });

  // Client-side favorite filter if 'Favorites' category selected
  const displayedExercises = activeCategory === 'Favorites'
    ? exercises.filter(ex => favorites.includes(ex._id || ex.id || ex.exerciseId))
    : exercises;

  return (
    <div className="library-view glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Dumbbell size={22} color="var(--primary-accent)" /> Authoritative Exercise Library
          </h3>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Complete 1,360+ Exercise Guide • Calisthenics, Gym, Cardio &amp; School PT
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a
            href="/api/exercises/export?format=csv"
            download="gymsync_exercises_library.csv"
            className="btn btn-outline btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', textDecoration: 'none' }}
            title="Download full exercise library as CSV (Excel/Sheets)"
          >
            <FileSpreadsheet size={15} color="#10b981" /> Download CSV
          </a>
          <a
            href="/api/exercises/export?format=json"
            download="gymsync_exercises_library.json"
            className="btn btn-outline btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', textDecoration: 'none' }}
            title="Download full exercise library as JSON"
          >
            <FileCode size={15} color="#60a5fa" /> Download JSON
          </a>
        </div>
      </div>

      <div className="filter-controls">
        <div className="search-bar">
          <Search size={20} color="var(--text-secondary)" />
          <input
            type="text"
            placeholder="Search exercises (e.g. Push-up, Walking, Running, Arm Circles, PT)..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="category-scroll">
          {categories.map(cat => (
            <button
              key={cat}
              className={`cat-pill ${activeCategory === cat ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat === 'Favorites' ? '★ Favorites' : cat}
            </button>
          ))}
        </div>

        <div className="category-scroll" style={{ marginTop: '10px' }}>
          {[
            { id: 'All', label: 'All Equipment' },
            { id: 'Home', label: '🏠 No Equipment (Home)' },
            { id: 'With Equipment', label: '🏋️ With Equipment' }
          ].map(eq => (
            <button
              key={eq.id}
              className={`cat-pill ${activeEquipment === eq.id ? 'active' : ''}`}
              onClick={() => setActiveEquipment(eq.id)}
            >
              {eq.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          Loading exercises from library...
        </div>
      ) : displayedExercises.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <Dumbbell size={48} style={{ opacity: 0.3, marginBottom: '12px' }} />
          <p>No exercises found matching your search and filter criteria.</p>
        </div>
      ) : (
        <>
          <div className="exercise-grid">
            {displayedExercises.map(ex => {
              const id = ex._id || ex.id || ex.exerciseId;
  return (
                <ExerciseCard
                  key={id}
                  ex={ex}
                  isFavorite={favorites.includes(id)}
                  onToggleFavorite={onToggleFavorite}
                  onSelect={onSelectExercise}
                />
              );
            })}
          </div>

          {/* Infinite Scroll Sentinel */}
          <div
            ref={sentinelRef}
            style={{
              padding: '16px',
              textAlign: 'center',
              color: 'var(--text-secondary)',
              minHeight: '40px'
            }}
          >
            {loadingMore && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
                <Loader2 size={16} className="animate-spin" /> Loading more exercises...
              </div>
            )}
            {!hasMore && displayedExercises.length > 0 && (
              <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>
                All exercises loaded ({displayedExercises.length})
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default ExerciseLibrary;

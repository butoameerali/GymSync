import React, { useState, useEffect, useRef, useCallback, memo, useMemo } from 'react';
import { Search, Star, Eye, Dumbbell, Loader2, Sparkles, X, SlidersHorizontal, RotateCcw } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import useInfiniteScroll from '../../hooks/useInfiniteScroll';

const getMediaPreview = (ex) => {
  const url = ex.gifUrl || ex.mediaUrl || '';
  if (url && !/\.(mp4|webm|mov)(\?|$)/i.test(url)) {
    return url;
  }
  const thumb = ex.thumbnailUrl || '';
  if (thumb && !/\.(mp4|webm|mov)(\?|$)/i.test(thumb)) {
    return thumb;
  }
  return null;
};

const getDifficultyTone = (difficulty = '') => {
  const d = difficulty.toLowerCase();
  if (d === 'beginner') return { bg: 'rgba(16, 185, 129, 0.12)', color: '#059669' };
  if (d === 'intermediate') return { bg: 'rgba(245, 158, 11, 0.14)', color: '#d97706' };
  if (d === 'advanced') return { bg: 'rgba(239, 68, 68, 0.12)', color: '#dc2626' };
  return { bg: 'rgba(100, 116, 139, 0.12)', color: '#64748b' };
};

// Memoized exercise card with clean visual hierarchy
const ExerciseCard = memo(({ ex, isFavorite, onToggleFavorite, onSelect }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const exId = ex._id || ex.id || ex.exerciseId;
  const primaryMuscle = ex.primaryMuscle || (Array.isArray(ex.targetMuscles) && ex.targetMuscles[0]) || ex.category || 'General';
  const equipment = ex.equipmentRequired || 'Bodyweight';
  const difficulty = ex.difficulty || 'Beginner';
  const previewUrl = getMediaPreview(ex);
  const diffTone = getDifficultyTone(difficulty);
  const description = ex.description || ex.primaryPurpose || ex.instructions || '';

  return (
    <article className="ex-lib-card" onClick={() => onSelect(ex)}>
      <div className="ex-lib-thumb">
        {previewUrl && !imgFailed ? (
          <img
            src={previewUrl}
            alt={ex.name}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="ex-lib-thumb-fallback">
            <Dumbbell size={28} strokeWidth={1.6} />
            <span>Demo pending</span>
          </div>
        )}

        <button
          type="button"
          className={`ex-lib-fav-btn ${isFavorite ? 'active' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(exId);
          }}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          title={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
        >
          <Star
            size={16}
            fill={isFavorite ? 'currentColor' : 'none'}
          />
        </button>

        {ex.isAiTrackable && (
          <span className="ex-lib-ai-badge">
            <Sparkles size={11} /> AI Vision
          </span>
        )}
      </div>

      <div className="ex-lib-card-body">
        <span className="ex-lib-muscle">{primaryMuscle}</span>
        <h4 className="ex-lib-title" title={ex.name}>{ex.name}</h4>

        <div className="ex-lib-meta">
          <span className="ex-lib-chip" style={{ background: diffTone.bg, color: diffTone.color }}>
            {difficulty}
          </span>
          <span className="ex-lib-chip ex-lib-chip-muted">
            {equipment}
          </span>
        </div>

        {description && (
          <p className="ex-lib-desc">{description}</p>
        )}

        <button
          type="button"
          className="btn btn-primary btn-sm w-100 ex-lib-action"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(ex);
          }}
        >
          <Eye size={15} /> View Exercise
        </button>
      </div>
    </article>
  );
});

ExerciseCard.displayName = 'ExerciseCard';

const ExerciseLibrary = ({ onSelectExercise, favorites = [], onToggleFavorite = () => {} }) => {
  const [facets, setFacets] = useState({
    total: 0,
    homeCount: 0,
    withEquipmentCount: 0,
    aiTrackableCount: 0,
    categories: [],
    equipment: [],
    difficulties: []
  });
  const [facetsLoading, setFacetsLoading] = useState(true);

  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalMatches, setTotalMatches] = useState(null);

  // Filters & Search
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeEquipment, setActiveEquipment] = useState('All');
  const [activeDifficulty, setActiveDifficulty] = useState('All');
  const [onlyAiTrackable, setOnlyAiTrackable] = useState(false);

  const abortControllerRef = useRef(null);

  // Fetch dynamic filter facets from live DB
  useEffect(() => {
    let active = true;
    const loadFacets = async () => {
      try {
        const res = await fetch('/api/exercises/facets');
        if (res.ok && active) {
          const data = await res.json();
          setFacets({
            total: data.total || 0,
            homeCount: data.homeCount || 0,
            withEquipmentCount: data.withEquipmentCount || 0,
            aiTrackableCount: data.aiTrackableCount || 0,
            categories: Array.isArray(data.categories) ? data.categories : [],
            equipment: Array.isArray(data.equipment) ? data.equipment : [],
            difficulties: Array.isArray(data.difficulties) ? data.difficulties : []
          });
        }
      } catch (err) {
        console.error('Failed to load exercise facets:', err);
      } finally {
        if (active) setFacetsLoading(false);
      }
    };
    loadFacets();
    return () => { active = false; };
  }, []);

  const fetchExercises = useCallback(async (isLoadMore = false, cursorParam = null) => {
    if (abortControllerRef.current && !isLoadMore) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    // Favorites with empty list -> immediate empty state
    if (activeCategory === 'Favorites' && favorites.length === 0) {
      setExercises([]);
      setNextCursor(null);
      setHasMore(false);
      setTotalMatches(0);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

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
      if (activeCategory === 'Favorites') {
        params.append('ids', favorites.join(','));
      } else if (activeCategory !== 'All') {
        params.append('category', activeCategory);
      }

      if (activeEquipment !== 'All') {
        params.append('equipment', activeEquipment);
      }

      if (activeDifficulty !== 'All') {
        params.append('difficulty', activeDifficulty);
      }

      if (onlyAiTrackable) {
        params.append('aiTrackable', 'true');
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
        if (typeof data.total === 'number') {
          setTotalMatches(data.total);
        } else {
          setTotalMatches(null);
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Fetch Exercises Error:', err);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [debouncedSearch, activeCategory, activeEquipment, activeDifficulty, onlyAiTrackable, favorites]);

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

  const hasActiveFilters = useMemo(() => (
    search.trim().length > 0 ||
    activeCategory !== 'All' ||
    activeEquipment !== 'All' ||
    activeDifficulty !== 'All' ||
    onlyAiTrackable
  ), [search, activeCategory, activeEquipment, activeDifficulty, onlyAiTrackable]);

  const resetFilters = () => {
    setSearch('');
    setActiveCategory('All');
    setActiveEquipment('All');
    setActiveDifficulty('All');
    setOnlyAiTrackable(false);
  };

  const categoryOptions = useMemo(() => {
    const items = [
      { value: 'All', label: 'All', count: facets.total },
      { value: 'Favorites', label: 'Favorites', count: favorites.length }
    ];
    for (const c of facets.categories) {
      if (c.value && c.count > 0) {
        items.push({ value: c.value, label: c.value, count: c.count });
      }
    }
    return items;
  }, [facets.categories, facets.total, favorites.length]);

  const resultLabel = useMemo(() => {
    if (loading) return 'Loading...';
    if (totalMatches !== null) {
      return `${totalMatches.toLocaleString()} ${totalMatches === 1 ? 'exercise' : 'exercises'}`;
    }
    return `${exercises.length.toLocaleString()} shown`;
  }, [loading, totalMatches, exercises.length]);

  return (
    <div className="library-view glass-panel ex-lib-shell">
      {/* Clean Header */}
      <div className="ex-lib-header">
        <div>
          <h3 className="ex-lib-heading">
            <Dumbbell size={20} color="var(--primary-accent)" />
            Exercise Library
          </h3>
          <p className="ex-lib-subheading">
            {facets.total > 0
              ? `${facets.total.toLocaleString()} exercises • Browse by muscle group, equipment, or difficulty`
              : 'Browse exercises by muscle group, equipment, or difficulty'}
          </p>
        </div>

        <span className="ex-lib-result-pill">{resultLabel}</span>
      </div>

      {/* Organized Filter Panel */}
      <div className="ex-lib-controls">
        <div className="search-bar ex-lib-search">
          <Search size={18} color="var(--text-secondary)" />
          <input
            type="text"
            placeholder="Search exercises by name, muscle, or equipment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search exercises"
          />
          {search && (
            <button
              type="button"
              className="ex-lib-clear-search"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Dynamic Category Chips from live DB */}
        <div className="category-scroll ex-lib-cats" role="tablist" aria-label="Filter by category">
          {categoryOptions.map((cat) => (
            <button
              key={cat.value}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.value}
              className={`cat-pill ex-lib-pill ${activeCategory === cat.value ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat.value)}
            >
              {cat.value === 'Favorites' ? '★ Favorites' : cat.label}
              {!facetsLoading && (
                <span className="ex-lib-pill-count">{cat.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Dynamic Secondary Filters Row */}
        <div className="ex-lib-subfilters">
          <div className="ex-lib-seg-group">
            <SlidersHorizontal size={14} className="ex-lib-filter-icon" />
            <select
              className="ex-lib-select"
              value={activeEquipment}
              onChange={(e) => setActiveEquipment(e.target.value)}
              aria-label="Filter by equipment"
            >
              <option value="All">All Equipment ({facets.total})</option>
              <option value="No Equipment">No Equipment / Home ({facets.homeCount})</option>
              <option value="With Equipment">With Equipment ({facets.withEquipmentCount})</option>
              {facets.equipment.length > 0 && (
                <optgroup label="Specific Equipment">
                  {facets.equipment.map((eq) => (
                    <option key={eq.value} value={eq.value}>
                      {eq.value} ({eq.count})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <select
              className="ex-lib-select"
              value={activeDifficulty}
              onChange={(e) => setActiveDifficulty(e.target.value)}
              aria-label="Filter by difficulty"
            >
              <option value="All">All Levels</option>
              {facets.difficulties.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.value} ({d.count})
                </option>
              ))}
            </select>

            {facets.aiTrackableCount > 0 && (
              <button
                type="button"
                className={`ex-lib-toggle ${onlyAiTrackable ? 'active' : ''}`}
                onClick={() => setOnlyAiTrackable((v) => !v)}
              >
                <Sparkles size={13} />
                AI Vision ({facets.aiTrackableCount})
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="ex-lib-reset"
              onClick={resetFilters}
            >
              <RotateCcw size={13} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="ex-lib-state">
          <Loader2 size={24} className="animate-spin" />
          <p>Loading exercises...</p>
        </div>
      ) : exercises.length === 0 ? (
        <div className="ex-lib-state">
          <Dumbbell size={40} style={{ opacity: 0.3 }} />
          <p>
            {activeCategory === 'Favorites' && favorites.length === 0
              ? 'No favorite exercises saved yet. Tap the star icon on any exercise to save it here.'
              : 'No exercises match your current search or filters.'}
          </p>
          {hasActiveFilters && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="ex-lib-grid">
            {exercises.map((ex) => {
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

          <div ref={sentinelRef} className="ex-lib-sentinel">
            {loadingMore && (
              <div className="ex-lib-loading-more">
                <Loader2 size={16} className="animate-spin" /> Loading more...
              </div>
            )}
            {!hasMore && exercises.length > 0 && (
              <span className="ex-lib-end">
                Showing all {exercises.length.toLocaleString()} exercises
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default ExerciseLibrary;

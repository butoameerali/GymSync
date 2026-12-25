import React, { useState, useEffect } from 'react';
import { X, SlidersHorizontal, Check, MapPin } from 'lucide-react';
import { countActiveFilters } from './filterUtils';
import useMasterOptions from '../../hooks/useMasterOptions';

const DEFAULT_AREA_SUGGESTIONS = ['Lines Area', 'Clifton', 'Gulshan', 'DHA', 'Saddar', 'Johar'];
const DEFAULT_TRAINING_TAGS = ['Cardio', 'Strength', 'Weight Loss', 'HIIT', 'Yoga', 'CrossFit', '24 Hours'];

const SearchFilterDialog = ({
  onClose,
  filters,
  onApply,
  onReset,
  mode = 'gyms', // 'gyms' | 'search' | 'programs'
  activeTab = 'all',
  extraAreaTags = [],
  programOptions = { goals: [], equipment: [], levels: [] }
}) => {
  const [draft, setDraft] = useState(filters || {});
  const areaSuggestions = useMasterOptions('areaSuggestions', DEFAULT_AREA_SUGGESTIONS);
  const trainingTags = useMasterOptions('trainingTags', DEFAULT_TRAINING_TAGS);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const update = (key, value) => setDraft(prev => ({ ...prev, [key]: value }));

  const toggleArrayItem = (key, value) => {
    setDraft(prev => {
      const current = Array.isArray(prev[key]) ? prev[key] : [];
      const exists = current.some(item => item.toLowerCase() === value.toLowerCase());
      const next = exists
        ? current.filter(item => item.toLowerCase() !== value.toLowerCase())
        : [...current, value];
      return { ...prev, [key]: next };
    });
  };

  const areaOptions = Array.from(new Set([...areaSuggestions, ...extraAreaTags.filter(Boolean)])).slice(0, 8);

  const showGymFilters = mode === 'gyms' || (mode === 'search' && (activeTab === 'all' || activeTab === 'gyms'));
  const showPostFilters = mode === 'search' && (activeTab === 'all' || activeTab === 'posts');
  const showProgramFilters = mode === 'search' && (activeTab === 'all' || activeTab === 'programs');
  const showUserFilters = mode === 'search' && (activeTab === 'all' || activeTab === 'users');
  const isProgramsMode = mode === 'programs';

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  const handleReset = () => {
    onReset();
    onClose();
  };

  return (
    <div className="sfm-backdrop" onClick={onClose}>
      <div className="sfm-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Filter options">
        <div className="sfm-header">
          <div className="sfm-title-wrap">
            <SlidersHorizontal size={18} color="var(--primary-accent, #38bdf8)" />
            <h3 className="sfm-title">
              {mode === 'gyms' ? 'Filter Gyms' : mode === 'programs' ? 'Filter Workout Programs' : 'Search Filters'}
            </h3>
          </div>
          <button type="button" className="sfm-close-btn" onClick={onClose} aria-label="Close filters">
            <X size={18} />
          </button>
        </div>

        <div className="sfm-body">
          {showGymFilters && (
            <>
              {/* Gender / Access Filter */}
              <div className="sfm-section">
                <span className="sfm-label">Gym Access (For Women / Co-Ed)</span>
                <div className="sfm-pill-group">
                  {[
                    { label: 'All Gyms', value: '' },
                    { label: 'For Women / Ladies', value: 'women', extraClass: 'women' },
                    { label: 'Co-Ed / Mixed', value: 'coed' }
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      className={`sfm-pill ${opt.extraClass || ''} ${draft.genderAccess === opt.value ? 'active' : ''}`}
                      onClick={() => update('genderAccess', opt.value)}
                    >
                      {draft.genderAccess === opt.value && <Check size={14} />}
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Trainer Availability */}
              <div className="sfm-section">
                <span className="sfm-label">Trainer Options</span>
                <div className="sfm-pill-group">
                  <button
                    type="button"
                    className={`sfm-pill ${draft.hasTrainer ? 'active' : ''}`}
                    onClick={() => update('hasTrainer', !draft.hasTrainer)}
                  >
                    {draft.hasTrainer && <Check size={14} />}
                    Trainer Included
                  </button>
                  <button
                    type="button"
                    className={`sfm-pill women ${draft.femaleTrainer ? 'active' : ''}`}
                    onClick={() => update('femaleTrainer', !draft.femaleTrainer)}
                  >
                    {draft.femaleTrainer && <Check size={14} />}
                    Female Trainer Available
                  </button>
                </div>
              </div>

              {/* Monthly Fee Min - Max */}
              <div className="sfm-section">
                <span className="sfm-label">Monthly Fee Range (Rs.)</span>
                <div className="sfm-row-2">
                  <div className="sfm-input-wrap">
                    <span className="sfm-sub-label">Min Fee</span>
                    <input
                      type="number"
                      min="0"
                      className="sfm-input"
                      placeholder="e.g. 1500"
                      value={draft.minPrice ?? ''}
                      onChange={(e) => update('minPrice', e.target.value)}
                    />
                  </div>
                  <div className="sfm-input-wrap">
                    <span className="sfm-sub-label">Max Fee</span>
                    <input
                      type="number"
                      min="0"
                      className="sfm-input"
                      placeholder="e.g. 6000"
                      value={draft.maxPrice ?? ''}
                      onChange={(e) => update('maxPrice', e.target.value)}
                    />
                  </div>
                </div>
                <div className="sfm-pill-group">
                  {[
                    { label: 'Under 3,000', min: '', max: '3000' },
                    { label: '3,000 – 6,000', min: '3000', max: '6000' },
                    { label: '6,000+', min: '6000', max: '' }
                  ].map((preset) => {
                    const isActive = String(draft.minPrice ?? '') === preset.min && String(draft.maxPrice ?? '') === preset.max;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        className={`sfm-pill ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setDraft(prev => ({
                            ...prev,
                            minPrice: isActive ? '' : preset.min,
                            maxPrice: isActive ? '' : preset.max
                          }));
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Location / Nearby Area */}
          {!isProgramsMode && (
            <div className="sfm-section">
              <span className="sfm-label">Location / Nearby Area</span>
              <input
                type="text"
                className="sfm-input"
                placeholder="e.g. Lines Area, Clifton, Gulshan, DHA..."
                value={draft.area ?? ''}
                onChange={(e) => update('area', e.target.value)}
              />
              <div className="sfm-pill-group">
                {areaOptions.map((area) => {
                  const isSelected = (draft.area || '').toLowerCase() === area.toLowerCase();
                  return (
                    <button
                      key={area}
                      type="button"
                      className={`sfm-pill ${isSelected ? 'active' : ''}`}
                      onClick={() => update('area', isSelected ? '' : area)}
                    >
                      <MapPin size={12} />
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Distance Radius (on ExploreGyms) */}
          {mode === 'gyms' && (
            <div className="sfm-section">
              <span className="sfm-label">Distance Radius</span>
              <select
                className="sfm-select"
                value={draft.maxDistanceKm ?? ''}
                onChange={(e) => update('maxDistanceKm', e.target.value)}
              >
                <option value="">Any Distance</option>
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="25">Within 25 km</option>
                <option value="50">Within 50 km</option>
              </select>
            </div>
          )}

          {/* Training / Tag Filter */}
          {!isProgramsMode && (
            <div className="sfm-section">
              <span className="sfm-label">Training Type / Tag</span>
              <div className="sfm-pill-group">
                {trainingTags.map((tag) => {
                  const isSelected = (draft.tag || '').toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`sfm-pill ${isSelected ? 'active' : ''}`}
                      onClick={() => update('tag', isSelected ? '' : tag)}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Programs Mode: Dynamic Multi-Select Tags & Genres */}
          {isProgramsMode && (
            <>
              <div className="sfm-section">
                <span className="sfm-label">Personalization</span>
                <div className="sfm-pill-group">
                  <button
                    type="button"
                    className={`sfm-pill ${draft.matchBio ? 'active' : ''}`}
                    onClick={() => update('matchBio', !draft.matchBio)}
                  >
                    {draft.matchBio && <Check size={14} />}
                    Match My Bio
                  </button>
                </div>
              </div>

              {programOptions.goals?.length > 0 && (
                <div className="sfm-section">
                  <span className="sfm-label">Topic / Goal / Genre (Multi-Select)</span>
                  <div className="sfm-pill-group">
                    {programOptions.goals.map((goal) => {
                      const selected = Array.isArray(draft.goals) && draft.goals.some(g => g.toLowerCase() === goal.toLowerCase());
                      return (
                        <button
                          key={goal}
                          type="button"
                          className={`sfm-pill ${selected ? 'active' : ''}`}
                          onClick={() => toggleArrayItem('goals', goal)}
                        >
                          {selected && <Check size={14} />}
                          {goal}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {programOptions.equipment?.length > 0 && (
                <div className="sfm-section">
                  <span className="sfm-label">Equipment / Format (Multi-Select)</span>
                  <div className="sfm-pill-group">
                    {programOptions.equipment.map((eq) => {
                      const selected = Array.isArray(draft.equipment) && draft.equipment.some(e => e.toLowerCase() === eq.toLowerCase());
                      return (
                        <button
                          key={eq}
                          type="button"
                          className={`sfm-pill ${selected ? 'active' : ''}`}
                          onClick={() => toggleArrayItem('equipment', eq)}
                        >
                          {selected && <Check size={14} />}
                          {eq}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {programOptions.levels?.length > 0 && (
                <div className="sfm-section">
                  <span className="sfm-label">Difficulty Level (Multi-Select)</span>
                  <div className="sfm-pill-group">
                    {programOptions.levels.map((lvl) => {
                      const selected = Array.isArray(draft.levels) && draft.levels.some(l => l.toLowerCase() === lvl.toLowerCase());
                      return (
                        <button
                          key={lvl}
                          type="button"
                          className={`sfm-pill ${selected ? 'active' : ''}`}
                          onClick={() => toggleArrayItem('levels', lvl)}
                        >
                          {selected && <Check size={14} />}
                          {lvl}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {showPostFilters && (
            <div className="sfm-section">
              <span className="sfm-label">Post Type</span>
              <select
                className="sfm-select"
                value={draft.postType ?? ''}
                onChange={(e) => update('postType', e.target.value)}
              >
                <option value="">All Post Types</option>
                <option value="cardio">Cardio</option>
                <option value="strength">Strength</option>
                <option value="workout">Workout</option>
                <option value="nutrition">Nutrition</option>
                <option value="transformation">Transformation</option>
                <option value="tip">Fitness Tip</option>
                <option value="offer">Gym Offer</option>
                <option value="announcement">Announcement</option>
              </select>
            </div>
          )}

          {showProgramFilters && (
            <div className="sfm-section">
              <span className="sfm-label">Program Difficulty</span>
              <div className="sfm-pill-group">
                {['', 'Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
                  <button
                    key={lvl || 'all'}
                    type="button"
                    className={`sfm-pill ${(draft.difficulty || '') === lvl ? 'active' : ''}`}
                    onClick={() => update('difficulty', lvl)}
                  >
                    {lvl || 'All Levels'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {showUserFilters && (
            <div className="sfm-section">
              <span className="sfm-label">User Role</span>
              <select
                className="sfm-select"
                value={draft.role ?? ''}
                onChange={(e) => update('role', e.target.value)}
              >
                <option value="">All People</option>
                <option value="User">Members / Trainees</option>
                <option value="GymTrainer">Gym Trainers</option>
                <option value="FitnessInstructor">Fitness Instructors</option>
                <option value="GymOwner">Gym Owners</option>
              </select>
            </div>
          )}
        </div>

        <div className="sfm-footer">
          <button type="button" className="sfm-reset-btn" onClick={handleReset}>
            Reset All
          </button>
          <button type="button" className="sfm-apply-btn" onClick={handleApply}>
            Apply Filters ({countActiveFilters(draft)})
          </button>
        </div>
      </div>
    </div>
  );
};

const SearchFilterModal = ({ isOpen, ...props }) => {
  if (!isOpen) return null;
  return <SearchFilterDialog {...props} />;
};

export default SearchFilterModal;

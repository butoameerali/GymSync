import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  X,
  Users,
  Building2,
  FileText,
  Dumbbell,
  MapPin,
  Tag,
  Loader,
  Star,
  MessageSquare
} from 'lucide-react';
import { getAuthHeaders, normalizeRole } from '../../utils/roleUtils';
import { useAuth } from '../../context/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import { getSafeImageUrl } from '../../utils/imageUtils';
import SearchFilterModal from '../../components/common/SearchFilterModal';
import { countActiveFilters } from '../../components/common/filterUtils';
import './SearchPage.css';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'gyms', label: 'Gyms', icon: Building2 },
  { id: 'posts', label: 'Posts', icon: FileText },
  { id: 'programs', label: 'Programs', icon: Dumbbell }
];

const INITIAL_FILTERS = {
  genderAccess: '',
  femaleTrainer: false,
  hasTrainer: false,
  minPrice: '',
  maxPrice: '',
  area: '',
  tag: '',
  postType: '',
  difficulty: '',
  role: ''
};

const SearchPage = () => {
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [submittedQuery, setSubmittedQuery] = useState(searchParams.get('q') || '');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeTab, setActiveTab] = useState(searchParams.get('type') || 'all');
  const [filters, setFilters] = useState({
    ...INITIAL_FILTERS,
    tag: searchParams.get('tag') || '',
    area: searchParams.get('area') || '',
    genderAccess: searchParams.get('genderAccess') || ''
  });
  const [showFilterModal, setShowFilterModal] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState({
    users: [],
    gyms: [],
    posts: [],
    programs: [],
    suggestedTags: [],
    totalCount: 0
  });

  const debouncedSuggestQuery = useDebounce(query, 180);
  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);

  const FITNESS_KEYWORDS = useMemo(() => [
    'Cardio', 'Weight Loss', 'Muscle Gain', 'Strength Training', 'Home Workout',
    'HIIT', 'Calisthenics', 'Full Body', 'Chest & Triceps', 'Back & Biceps',
    'Leg Day', 'Abs & Core', 'Yoga', 'CrossFit', 'Protein Diet', 'Fat Burn'
  ], []);

  // Fetch Google-style word-matching suggestions as user types
  useEffect(() => {
    const term = debouncedSuggestQuery.trim();
    if (!term) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const lower = term.toLowerCase();
    const keywordMatches = FITNESS_KEYWORDS
      .filter(k => k.toLowerCase().includes(lower))
      .slice(0, 4)
      .map(k => ({ label: k, category: 'Keyword', value: k }));

    (async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}&type=all&limit=4`, {
          headers: getAuthHeaders(false)
        });
        if (!res.ok) {
          if (!cancelled) setSuggestions(keywordMatches);
          return;
        }
        const data = await res.json();
        if (cancelled) return;

        const apiMatches = [];
        (data.users || []).slice(0, 3).forEach(u => {
          if (u.name) apiMatches.push({ label: u.name, category: 'User', value: u.name });
        });
        (data.gyms || []).slice(0, 3).forEach(g => {
          const name = g.name || g.gymName;
          if (name) apiMatches.push({ label: name, category: 'Gym', value: name });
        });
        (data.programs || []).slice(0, 3).forEach(p => {
          const title = p.title || p.name;
          if (title) apiMatches.push({ label: title, category: 'Program', value: title });
        });
        (data.suggestedTags || []).slice(0, 3).forEach(t => {
          if (t.label) apiMatches.push({ label: t.label, category: t.category === 'location' ? 'Area' : 'Tag', value: t.label });
        });

        const seen = new Set();
        const merged = [...apiMatches, ...keywordMatches].filter(item => {
          const key = item.label.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setSuggestions(merged.slice(0, 8));
      } catch {
        if (!cancelled) setSuggestions(keywordMatches);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedSuggestQuery, FITNESS_KEYWORDS]);

  // Keep URL params synced with submittedQuery (only update if changed)
  useEffect(() => {
    const next = new URLSearchParams();
    if (submittedQuery.trim()) next.set('q', submittedQuery.trim());
    if (activeTab && activeTab !== 'all') next.set('type', activeTab);
    if (filters.tag) next.set('tag', filters.tag);
    if (filters.area) next.set('area', filters.area);
    if (filters.genderAccess) next.set('genderAccess', filters.genderAccess);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [submittedQuery, activeTab, filters.tag, filters.area, filters.genderAccess, searchParams, setSearchParams]);

  // Execute unified search ONLY when user submits a query or applies a filter
  useEffect(() => {
    if (!submittedQuery.trim() && activeFilterCount === 0) {
      setLoading(false);
      setError('');
      setResults({
        users: [],
        gyms: [],
        posts: [],
        programs: [],
        suggestedTags: [],
        totalCount: 0
      });
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (submittedQuery.trim()) params.set('q', submittedQuery.trim());
    params.set('type', activeTab);
    params.set('limit', activeTab === 'all' ? '8' : '25');

    if (filters.tag) params.set('tag', filters.tag);
    if (filters.area) params.set('area', filters.area);
    if (filters.genderAccess) params.set('genderAccess', filters.genderAccess);
    if (filters.femaleTrainer) params.set('femaleTrainer', 'true');
    if (filters.hasTrainer) params.set('hasTrainer', 'true');
    if (filters.minPrice !== '' && filters.minPrice != null) params.set('minPrice', String(filters.minPrice));
    if (filters.maxPrice !== '' && filters.maxPrice != null) params.set('maxPrice', String(filters.maxPrice));
    if (filters.postType) params.set('postType', filters.postType);
    if (filters.difficulty) params.set('difficulty', filters.difficulty);
    if (filters.role) params.set('role', filters.role);

    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/search?${params.toString()}`, {
          headers: getAuthHeaders(false)
        });
        if (!res.ok) throw new Error('Search unavailable');
        const data = await res.json();
        if (!cancelled) {
          setResults({
            users: Array.isArray(data.users) ? data.users : [],
            gyms: Array.isArray(data.gyms) ? data.gyms : [],
            posts: Array.isArray(data.posts) ? data.posts : [],
            programs: Array.isArray(data.programs) ? data.programs : [],
            suggestedTags: Array.isArray(data.suggestedTags) ? data.suggestedTags : [],
            totalCount: Number(data.totalCount) || 0
          });
        }
      } catch {
        if (!cancelled) setError('Could not load search results right now.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [submittedQuery, activeTab, filters, activeFilterCount]);

  const normalizeSearchIntent = (raw) => {
    const cleaned = String(raw || '')
      .toLowerCase()
      .replace(/\b(find|me|show|search|best|exercise|exercises|workout|workouts|program|programs|plan|plans|of|for|please|mujhe|batao|do|karne|ka|ki|ke|hai|chahiye)\b/gi, ' ')
      .replace(/\bwazan\b|\bweight\s*kam\b|\bmotapa\b/gi, 'weight loss')
      .replace(/\bghar\b/gi, 'home')
      .replace(/\bdorna\b|\bcardio\b/gi, 'cardio')
      .replace(/\bpet\b/gi, 'abs')
      .replace(/\bseena\b/gi, 'chest')
      .replace(/\btakat\b/gi, 'strength')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned || String(raw || '').trim();
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setShowSuggestions(false);
    setSubmittedQuery(normalizeSearchIntent(query));
  };

  const handleSelectSuggestion = (val) => {
    setQuery(val);
    setSubmittedQuery(normalizeSearchIntent(val));
    setShowSuggestions(false);
  };

  const getProgramRoute = (progId) => {
    const norm = normalizeRole(userRole || localStorage.getItem('gymsync_role'));
    if (norm === 'fitnessinstructor') return '/fitness-instructor';
    if (norm === 'gymtrainer') return '/gym-trainer';
    if (norm === 'gymowner') return '/gym-owner';
    return `/ai-trainer?tab=programs${progId ? `&program=${encodeURIComponent(progId)}` : ''}`;
  };

  const handleTagClick = (tagItem) => {
    if (tagItem.category === 'location') {
      const isSame = filters.area.toLowerCase() === tagItem.label.toLowerCase();
      setFilters(prev => ({ ...prev, area: isSame ? '' : tagItem.label }));
    } else {
      const isSame = filters.tag.toLowerCase() === tagItem.label.toLowerCase();
      setFilters(prev => ({ ...prev, tag: isSame ? '' : tagItem.label }));
    }
  };

  const hasSearchOrFilter = Boolean(submittedQuery.trim() || activeFilterCount > 0);
  const showUsers = activeTab === 'all' || activeTab === 'users';
  const showGyms = activeTab === 'all' || activeTab === 'gyms';
  const showPosts = activeTab === 'all' || activeTab === 'posts';
  const showPrograms = activeTab === 'all' || activeTab === 'programs';

  const hasAnyResults =
    (showUsers && results.users.length > 0) ||
    (showGyms && results.gyms.length > 0) ||
    (showPosts && results.posts.length > 0) ||
    (showPrograms && results.programs.length > 0);

  const renderHighlightedText = (text, highlight) => {
    const q = highlight.trim();
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <strong style={{ color: 'var(--primary-accent, #38bdf8)' }}>
          {text.slice(idx, idx + q.length)}
        </strong>
        {text.slice(idx + q.length)}
      </>
    );
  };

  return (
    <div className="search-page">
      {/* Top Search Header */}
      <div className="search-hero">
        <h1 className="search-hero-title">Search GymSync</h1>

        <form className="search-bar-row" onSubmit={handleSearchSubmit}>
          <div className="search-input-box">
            <Search size={18} className="search-input-icon" />
            <input
              type="text"
              className="search-main-input"
              placeholder="Search users, gyms, posts, programs, or tags (e.g. Cardio, Lines Area)..."
              value={query}
              onFocus={() => {
                if (query.trim()) setShowSuggestions(true);
              }}
              onBlur={() => {
                setTimeout(() => setShowSuggestions(false), 180);
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggestions(true);
              }}
            />
            {query && (
              <button
                type="button"
                className="search-clear-icon-btn"
                onClick={() => {
                  setQuery('');
                  setSubmittedQuery('');
                  setSuggestions([]);
                  setShowSuggestions(false);
                }}
                title="Clear search"
              >
                <X size={16} />
              </button>
            )}

            {showSuggestions && query.trim().length > 0 && suggestions.length > 0 && (
              <div className="search-suggestions-dropdown">
                {suggestions.map((s, idx) => (
                  <button
                    key={`${s.category}-${s.label}-${idx}`}
                    type="button"
                    className="search-suggestion-item"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectSuggestion(s.value);
                    }}
                  >
                    <Search size={14} className="suggestion-icon" />
                    <span className="suggestion-label">
                      {renderHighlightedText(s.label, query)}
                    </span>
                    <span className="suggestion-category">{s.category}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button type="submit" className="search-submit-btn">
            <Search size={16} />
            <span>Search</span>
          </button>

          <button
            type="button"
            className={`search-filter-trigger ${activeFilterCount > 0 ? 'active' : ''}`}
            onClick={() => setShowFilterModal(true)}
          >
            <SlidersHorizontal size={17} />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="search-filter-badge">{activeFilterCount}</span>
            )}
          </button>
        </form>

        {/* Tag-Based Suggestions */}
        {results.suggestedTags.length > 0 && (
          <div className="search-tags-strip">
            <span className="search-tags-label">Tags & Areas:</span>
            {results.suggestedTags.map((t) => {
              const isSelected =
                (t.category === 'location' && filters.area.toLowerCase() === t.label.toLowerCase()) ||
                (t.category !== 'location' && filters.tag.toLowerCase() === t.label.toLowerCase());
              return (
                <button
                  key={`${t.category}-${t.label}`}
                  type="button"
                  className={`search-tag-chip ${isSelected ? 'active' : ''}`}
                  onClick={() => handleTagClick(t)}
                >
                  {t.category === 'location' ? <MapPin size={12} /> : <Tag size={12} />}
                  {t.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Active Filter Pills */}
        {activeFilterCount > 0 && (
          <div className="search-active-filters">
            {filters.genderAccess && (
              <span className="search-active-pill">
                {filters.genderAccess === 'women' ? 'For Women / Ladies' : 'Co-Ed'}
                <button type="button" onClick={() => setFilters(p => ({ ...p, genderAccess: '' }))}><X size={12} /></button>
              </span>
            )}
            {filters.femaleTrainer && (
              <span className="search-active-pill">
                Female Trainer
                <button type="button" onClick={() => setFilters(p => ({ ...p, femaleTrainer: false }))}><X size={12} /></button>
              </span>
            )}
            {filters.hasTrainer && (
              <span className="search-active-pill">
                Trainer Included
                <button type="button" onClick={() => setFilters(p => ({ ...p, hasTrainer: false }))}><X size={12} /></button>
              </span>
            )}
            {(filters.minPrice !== '' || filters.maxPrice !== '') && (
              <span className="search-active-pill">
                Fee: Rs. {filters.minPrice || '0'} – {filters.maxPrice || 'Any'}
                <button type="button" onClick={() => setFilters(p => ({ ...p, minPrice: '', maxPrice: '' }))}><X size={12} /></button>
              </span>
            )}
            {filters.area && (
              <span className="search-active-pill">
                Area: {filters.area}
                <button type="button" onClick={() => setFilters(p => ({ ...p, area: '' }))}><X size={12} /></button>
              </span>
            )}
            {filters.tag && (
              <span className="search-active-pill">
                Tag: #{filters.tag}
                <button type="button" onClick={() => setFilters(p => ({ ...p, tag: '' }))}><X size={12} /></button>
              </span>
            )}
            {filters.postType && (
              <span className="search-active-pill">
                Type: {filters.postType}
                <button type="button" onClick={() => setFilters(p => ({ ...p, postType: '' }))}><X size={12} /></button>
              </span>
            )}
            {filters.difficulty && (
              <span className="search-active-pill">
                Level: {filters.difficulty}
                <button type="button" onClick={() => setFilters(p => ({ ...p, difficulty: '' }))}><X size={12} /></button>
              </span>
            )}
            {filters.role && (
              <span className="search-active-pill">
                Role: {filters.role}
                <button type="button" onClick={() => setFilters(p => ({ ...p, role: '' }))}><X size={12} /></button>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Category Tabs */}
      <div className="search-tabs-bar">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const count =
            tab.id === 'all'
              ? results.totalCount
              : (results[tab.id]?.length || 0);
          return (
            <button
              key={tab.id}
              type="button"
              className={`search-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {Icon && <Icon size={15} />}
              <span>{tab.label}</span>
              {hasSearchOrFilter && <span className="search-tab-count">{count}</span>}
            </button>
          );
        })}
      </div>

      {/* Results Body */}
      {loading && hasSearchOrFilter && (
        <div className="search-empty-state">
          <Loader size={26} className="spin" />
          <p style={{ marginTop: 10 }}>Searching across GymSync...</p>
        </div>
      )}

      {!loading && error && (
        <div className="search-empty-state">{error}</div>
      )}

      {!loading && !error && !hasSearchOrFilter && (
        <div className="search-empty-state">
          <Search size={34} style={{ opacity: 0.55 }} />
          <h3 style={{ margin: '10px 0 6px', color: 'var(--text-primary)' }}>
            Search People, Gyms, Posts & Programs
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>
            Type a keyword above, pick a tag like <strong>#Cardio</strong> or <strong>Lines Area</strong>, or click <strong>Filters</strong> to narrow by Women/Co-Ed, Monthly Fee, and Location.
          </p>
        </div>
      )}

      {!loading && !error && hasSearchOrFilter && !hasAnyResults && (
        <div className="search-empty-state">
          <h3 style={{ margin: '0 0 6px', color: 'var(--text-primary)' }}>No matching results found</h3>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>
            Try adjusting your search keywords or resetting filters.
          </p>
        </div>
      )}

      {!loading && !error && hasSearchOrFilter && hasAnyResults && (
        <>
          {/* Users Section */}
          {showUsers && results.users.length > 0 && (
            <div className="search-section-card">
              <div className="search-section-header">
                <h2 className="search-section-title">
                  <Users size={18} color="#38bdf8" /> People & Trainers ({results.users.length})
                </h2>
                {activeTab === 'all' && (
                  <button type="button" className="search-see-all-btn" onClick={() => setActiveTab('users')}>
                    See all users →
                  </button>
                )}
              </div>
              <div className="search-results-grid">
                {results.users.map((u) => (
                  <div
                    key={u._id}
                    className="search-result-item"
                    onClick={() => navigate(`/profile/${encodeURIComponent(u.name)}`)}
                  >
                    <div className="search-item-top">
                      {u.profilePic ? (
                        <img src={getSafeImageUrl(u.profilePic)} alt={u.name} className="search-item-avatar" />
                      ) : (
                        <div className="search-item-avatar">{(u.name || 'U')[0].toUpperCase()}</div>
                      )}
                      <div>
                        <h3 className="search-item-title">{u.name}</h3>
                        <div className="search-item-sub">
                          {u.role || 'Member'}{u.city ? ` • ${u.city}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="search-item-badges">
                      {u.fitnessGoal && <span className="search-mini-badge">🎯 {u.fitnessGoal}</span>}
                      {u.subscribedGymName && <span className="search-mini-badge">🏋️ {u.subscribedGymName}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Gyms Section */}
          {showGyms && results.gyms.length > 0 && (
            <div className="search-section-card">
              <div className="search-section-header">
                <h2 className="search-section-title">
                  <Building2 size={18} color="#10b981" /> Gyms ({results.gyms.length})
                </h2>
                {activeTab === 'all' && (
                  <button type="button" className="search-see-all-btn" onClick={() => setActiveTab('gyms')}>
                    See all gyms →
                  </button>
                )}
              </div>
              <div className="search-results-grid">
                {results.gyms.map((g) => (
                  <div
                    key={g._id}
                    className="search-result-item"
                    onClick={() => navigate(`/gym/${g._id}`)}
                  >
                    <div className="search-item-top">
                      {g.image ? (
                        <img src={getSafeImageUrl(g.image)} alt={g.name} className="search-item-thumb" />
                      ) : (
                        <div className="search-item-thumb"><Building2 size={22} color="#10b981" /></div>
                      )}
                      <div>
                        <h3 className="search-item-title">{g.name}</h3>
                        <div className="search-item-sub">
                          <MapPin size={12} style={{ verticalAlign: 'middle' }} /> {g.location || g.city || 'Verified Gym'}
                        </div>
                        <div className="search-item-sub" style={{ color: '#10b981', fontWeight: 700 }}>
                          Rs. {(g.monthlyFee || 0).toLocaleString()} / mo
                        </div>
                      </div>
                    </div>
                    <div className="search-item-badges">
                      {(g.femaleFriendly || g.femaleTrainerAvailable || g.ladiesHours) && (
                        <span className="search-mini-badge women">Women-Friendly</span>
                      )}
                      {g.trainerIncluded && <span className="search-mini-badge">Trainer Included</span>}
                      {g.rating > 0 && (
                        <span className="search-mini-badge">
                          <Star size={10} style={{ verticalAlign: 'middle' }} /> {Number(g.rating).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Posts Section */}
          {showPosts && results.posts.length > 0 && (
            <div className="search-section-card">
              <div className="search-section-header">
                <h2 className="search-section-title">
                  <FileText size={18} color="#f59e0b" /> Posts & Updates ({results.posts.length})
                </h2>
                {activeTab === 'all' && (
                  <button type="button" className="search-see-all-btn" onClick={() => setActiveTab('posts')}>
                    See all posts →
                  </button>
                )}
              </div>
              <div className="search-results-grid">
                {results.posts.map((p) => (
                  <div
                    key={p._id}
                    className="search-result-item"
                    onClick={() => navigate(`/post/${p._id}`)}
                  >
                    <div>
                      <h3 className="search-item-title">
                        {p.title || `${p.authorName}'s ${p.postType || 'Post'}`}
                      </h3>
                      <div className="search-item-sub">
                        by {p.authorName}{p.gymName ? ` • ${p.gymName}` : ''}
                      </div>
                    </div>
                    {p.content && (
                      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {p.content.length > 110 ? `${p.content.slice(0, 110)}...` : p.content}
                      </p>
                    )}
                    <div className="search-item-badges">
                      <span className="search-mini-badge">{p.postType}</span>
                      {p.locationTag && <span className="search-mini-badge">📍 {p.locationTag}</span>}
                      {(p.tags || []).slice(0, 3).map((tag) => (
                        <span key={tag} className="search-mini-badge">#{tag}</span>
                      ))}
                      <span className="search-mini-badge">
                        <MessageSquare size={10} style={{ verticalAlign: 'middle' }} /> {p.commentsCount}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Programs Section */}
          {showPrograms && results.programs.length > 0 && (
            <div className="search-section-card">
              <div className="search-section-header">
                <h2 className="search-section-title">
                  <Dumbbell size={18} color="#a855f7" /> Workout Programs ({results.programs.length})
                </h2>
                {activeTab === 'all' && (
                  <button type="button" className="search-see-all-btn" onClick={() => setActiveTab('programs')}>
                    See all programs →
                  </button>
                )}
              </div>
              <div className="search-results-grid">
                {results.programs.map((prog) => (
                  <div
                    key={prog._id}
                    className="search-result-item"
                    onClick={() => navigate(getProgramRoute(prog._id))}
                  >
                    <div>
                      <h3 className="search-item-title">{prog.title}</h3>
                      <div className="search-item-sub">
                        {prog.difficulty} • {prog.durationWeeks} weeks • {prog.daysPerWeek} days/wk
                      </div>
                    </div>
                    <div className="search-item-badges">
                      <span className="search-mini-badge">{prog.goal}</span>
                      <span className="search-mini-badge">{prog.equipmentTrack}</span>
                      {(prog.tags || []).slice(0, 3).map((t) => (
                        <span key={t} className="search-mini-badge">#{t}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Filter Pop-up Modal */}
      <SearchFilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        filters={filters}
        onApply={(nextFilters) => setFilters(nextFilters)}
        onReset={() => setFilters(INITIAL_FILTERS)}
        mode="search"
        activeTab={activeTab}
      />
    </div>
  );
};

export default SearchPage;

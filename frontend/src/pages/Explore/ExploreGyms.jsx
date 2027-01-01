import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  MapPin, 
  Star, 
  Clock, 
  DollarSign, 
  Navigation, 
  Compass, 
  ExternalLink, 
  Sparkles, 
  CheckCircle, 
  Map as MapIcon, 
  ChevronRight,
  ShieldCheck,
  SlidersHorizontal,
  Check,
  X,
  Eye,
  Dumbbell,
  Send
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import { getSafeImageUrl } from '../../utils/imageUtils';
import SearchFilterModal from '../../components/common/SearchFilterModal';
import { countActiveFilters } from '../../components/common/filterUtils';
import NearbyGymsMap from '../../components/explore/NearbyGymsMap';

// Free Math Haversine Formula (Zero API Key needed)
const calculateHaversineDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
};

// Return real coordinates when available, or null when not set
const getCoordinatesForGym = (gym) => {
  if (gym?.coordinates?.lat != null && gym?.coordinates?.lng != null) {
    return { lat: Number(gym.coordinates.lat), lng: Number(gym.coordinates.lng) };
  }
  if (gym?.latitude != null && gym?.longitude != null) {
    return { lat: Number(gym.latitude), lng: Number(gym.longitude) };
  }
  return null;
};

const INITIAL_GYM_FILTERS = {
  genderAccess: '',
  femaleTrainer: false,
  hasTrainer: false,
  guidanceTrainer: false,
  personalTrainer: false,
  hasOffers: false,
  yearlyPlan: false,
  minRating: '',
  minPrice: '',
  maxPrice: '',
  area: '',
  tag: '',
  maxDistanceKm: ''
};

const ExploreGyms = () => {
  const [gyms, setGyms] = useState([]);
  const [allGyms, setAllGyms] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [gymFilters, setGymFilters] = useState(INITIAL_GYM_FILTERS);
  const [sortBy, setSortBy] = useState('nearest'); // 'nearest' | 'cheapest' | 'price_desc' | 'rating'
  const [userLocation, setUserLocation] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const [locationError, setLocationError] = useState(false);
  const [showMapPreview, setShowMapPreview] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const navigate = useNavigate();
  const activeFilterCount = useMemo(() => countActiveFilters(gymFilters), [gymFilters]);

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    setAppliedSearch(searchTerm.trim());
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setAppliedSearch('');
  };

  // Load unfiltered catalog once so dynamic filter options (areas, categories, fees, staff counts) stay accurate
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/gyms');
        const data = await res.json();
        if (!active) return;
        const loaded = Array.isArray(data) ? data : (Array.isArray(data?.gyms) ? data.gyms : []);
        setAllGyms(loaded);
      } catch (err) {
        console.error('Error loading gym catalog for filters', err);
      }
    })();
    return () => { active = false; };
  }, []);

  // Build dynamic, category-wise filter options from real gym data
  const dynamicGymOptions = useMemo(() => {
    const source = allGyms.length > 0 ? allGyms : gyms;
    const areaMap = new Map();
    const categoryMap = new Map();
    const fees = [];
    const counts = {
      guidanceTrainer: 0,
      personalTrainer: 0,
      femaleTrainer: 0,
      womenFriendly: 0,
      hasOffers: 0,
      yearlyPlan: 0
    };

    source.forEach((g) => {
      const fee = Number(g.monthlyFee);
      if (Number.isFinite(fee) && fee > 0) fees.push(fee);

      if (g.trainerPolicy?.guidanceTrainer || (!g.trainerPolicy && g.trainerIncluded)) {
        counts.guidanceTrainer += 1;
      }
      if (g.trainerPolicy?.personalTrainer) {
        counts.personalTrainer += 1;
      }
      if (g.femaleTrainerAvailable) {
        counts.femaleTrainer += 1;
      }
      const isWomen = Boolean(g.femaleFriendly || g.femaleTrainerAvailable || g.ladiesHours) ||
        /ladies|women|female/i.test(`${g.name || ''} ${g.description || ''} ${(g.facilities || []).join(' ')}`);
      if (isWomen) counts.womenFriendly += 1;
      if (Array.isArray(g.activeOffers) && g.activeOffers.length > 0) counts.hasOffers += 1;
      if (g.offersYearlyPlan) counts.yearlyPlan += 1;

      const areaCandidates = [g.city, g.location].filter(Boolean);
      const seenAreasForGym = new Set();
      areaCandidates.forEach((raw) => {
        const cleaned = String(raw).trim();
        if (!cleaned) return;
        const key = cleaned.toLowerCase();
        if (seenAreasForGym.has(key)) return;
        seenAreasForGym.add(key);
        const existing = areaMap.get(key);
        if (existing) existing.count += 1;
        else areaMap.set(key, { label: cleaned, count: 1 });
      });

      const seenCatsForGym = new Set();
      const catCandidates = [
        ...(Array.isArray(g.facilities) ? g.facilities : []),
        ...(Array.isArray(g.equipmentStatus) ? g.equipmentStatus.map(e => e?.category) : [])
      ];
      catCandidates.forEach((raw) => {
        const cleaned = String(raw || '').trim();
        if (!cleaned) return;
        const key = cleaned.toLowerCase();
        if (seenCatsForGym.has(key)) return;
        seenCatsForGym.add(key);
        const existing = categoryMap.get(key);
        if (existing) existing.count += 1;
        else categoryMap.set(key, { label: cleaned, count: 1 });
      });
    });

    const minFee = fees.length > 0 ? Math.min(...fees) : null;
    const maxFee = fees.length > 0 ? Math.max(...fees) : null;
    let feePresets = [];
    if (minFee != null && maxFee != null) {
      if (minFee === maxFee) {
        feePresets = [{ label: `Rs. ${minFee.toLocaleString('en-US')}`, min: minFee, max: maxFee }];
      } else {
        const step = Math.max(500, Math.round((maxFee - minFee) / 3 / 500) * 500);
        const t1 = Math.round((minFee + step) / 500) * 500;
        const t2 = Math.round((minFee + step * 2) / 500) * 500;
        feePresets = [
          { label: `Under Rs. ${t1.toLocaleString('en-US')}`, min: '', max: t1 },
          ...(t2 < maxFee ? [{ label: `Rs. ${t1.toLocaleString('en-US')} – ${t2.toLocaleString('en-US')}`, min: t1, max: t2 }] : []),
          { label: `Rs. ${(t2 < maxFee ? t2 : t1).toLocaleString('en-US')}+`, min: t2 < maxFee ? t2 : t1, max: '' }
        ];
      }
    }

    return {
      areas: Array.from(areaMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, 12),
      categories: Array.from(categoryMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, 16),
      minFee,
      maxFee,
      feePresets,
      counts
    };
  }, [allGyms, gyms]);

  // Load Real Gyms from MongoDB Backend with server-side geo/price/access/area/search filters
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
    if (userLocation) {
      params.set('lat', String(userLocation.lat));
      params.set('lng', String(userLocation.lng));
    }
    if (gymFilters.maxDistanceKm) params.set('maxDistanceKm', String(gymFilters.maxDistanceKm));
    if (gymFilters.minPrice !== '' && gymFilters.minPrice != null) params.set('minPrice', String(gymFilters.minPrice));
    if (gymFilters.maxPrice !== '' && gymFilters.maxPrice != null) params.set('maxPrice', String(gymFilters.maxPrice));
    if (gymFilters.hasTrainer) params.set('hasTrainer', 'true');
    if (gymFilters.guidanceTrainer) params.set('guidanceTrainer', 'true');
    if (gymFilters.personalTrainer) params.set('personalTrainer', 'true');
    if (gymFilters.femaleTrainer) params.set('femaleTrainer', 'true');
    if (gymFilters.hasOffers) params.set('hasOffers', 'true');
    if (gymFilters.yearlyPlan) params.set('yearlyPlan', 'true');
    if (gymFilters.minRating) params.set('minRating', String(gymFilters.minRating));
    if (gymFilters.genderAccess) params.set('genderAccess', gymFilters.genderAccess);
    if (gymFilters.area) params.set('area', gymFilters.area);
    if (gymFilters.tag) params.set('trainingType', gymFilters.tag);
    params.set('sort', sortBy);

    (async () => {
      await Promise.resolve();
      if (!active) return;
      setIsLoading(true);
      try {
        const res = await fetch(`/api/gyms?${params.toString()}`);
        const data = await res.json();
        if (!active) return;
        const loaded = Array.isArray(data) ? data : (Array.isArray(data?.gyms) ? data.gyms : []);
        setGyms(loaded);
      } catch (err) {
        console.error('Error loading gyms', err);
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => { active = false; };
  }, [appliedSearch, userLocation, gymFilters, sortBy]);

  // Free Native Browser Geolocation (Zero Cost / No Google Maps Key required)
  const detectUserLocation = (openMap = true) => {
    if (!navigator.geolocation) {
      setLocationError(true);
      setLocationStatus('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    setLocationError(false);
    setLocationStatus('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        setUserLocation(coords);
        setSortBy('nearest');
        setIsLocating(false);
        setLocationError(false);
        setLocationStatus('');
        if (openMap) setShowMapPreview(true);
      },
      (err) => {
        setIsLocating(false);
        setUserLocation(null);
        setLocationError(true);
        setLocationStatus(
          err?.code === 1
            ? 'Location permission denied. Allow location access to see nearby gyms on the map.'
            : 'Unable to detect your location right now. Please try again.'
        );
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const clearUserLocation = () => {
    setUserLocation(null);
    setLocationStatus('');
    setLocationError(false);
  };

  // Compute gym distances and apply active sort mode
  const processedGyms = useMemo(() => {
    const list = (Array.isArray(gyms) ? gyms : []).map((gym) => {
      const coords = getCoordinatesForGym(gym);
      let distance = gym.distanceKm != null ? Number(gym.distanceKm) : null;
      if (distance == null && userLocation && coords) {
        distance = calculateHaversineDistance(
          userLocation.lat,
          userLocation.lng,
          coords.lat,
          coords.lng
        );
      }
      return { ...gym, distance, coords };
    });

    if (sortBy === 'cheapest') {
      list.sort((a, b) => (a.monthlyFee ?? Number.MAX_SAFE_INTEGER) - (b.monthlyFee ?? Number.MAX_SAFE_INTEGER));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (b.monthlyFee ?? 0) - (a.monthlyFee ?? 0));
    } else if (sortBy === 'rating') {
      list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    } else {
      list.sort((a, b) => (a.distance ?? Number.MAX_SAFE_INTEGER) - (b.distance ?? Number.MAX_SAFE_INTEGER));
    }
    return list;
  }, [gyms, userLocation, sortBy]);

  // Filtered Gyms based on search and popup filters
  const filteredGyms = useMemo(() => {
    return processedGyms.filter(gym => {
      const name = (gym.name || '').toLowerCase();
      const loc = (gym.location || gym.city || gym.address || '').toLowerCase();
      const desc = (gym.description || '').toLowerCase();
      const q = appliedSearch.toLowerCase();
      const matchesSearch = !q || name.includes(q) || loc.includes(q) || desc.includes(q);
      if (!matchesSearch) return false;

      if (gymFilters.maxDistanceKm && gym.distance != null && Number(gym.distance) > Number(gymFilters.maxDistanceKm)) {
        return false;
      }

      const fee = Number(gym.monthlyFee) || 0;
      if (gymFilters.minPrice !== '' && gymFilters.minPrice != null && fee < Number(gymFilters.minPrice)) {
        return false;
      }
      if (gymFilters.maxPrice !== '' && gymFilters.maxPrice != null && fee > Number(gymFilters.maxPrice)) {
        return false;
      }

      if (gymFilters.hasTrainer && !(gym.trainerIncluded || gym.trainerPolicy?.guidanceTrainer || gym.trainerPolicy?.personalTrainer)) {
        return false;
      }

      if (gymFilters.guidanceTrainer && !(gym.trainerPolicy?.guidanceTrainer || (!gym.trainerPolicy && gym.trainerIncluded))) {
        return false;
      }

      if (gymFilters.personalTrainer && !gym.trainerPolicy?.personalTrainer) {
        return false;
      }

      if (gymFilters.femaleTrainer && !gym.femaleTrainerAvailable) {
        return false;
      }

      if (gymFilters.hasOffers && !(Array.isArray(gym.activeOffers) && gym.activeOffers.length > 0)) {
        return false;
      }

      if (gymFilters.yearlyPlan && !gym.offersYearlyPlan) {
        return false;
      }

      if (gymFilters.minRating && Number(gym.rating || 0) < Number(gymFilters.minRating)) {
        return false;
      }

      if (gymFilters.genderAccess === 'women') {
        const isWomen = Boolean(gym.femaleFriendly || gym.femaleTrainerAvailable || gym.ladiesHours) ||
          /ladies|women|female/i.test(`${gym.name || ''} ${gym.description || ''} ${(gym.facilities || []).join(' ')}`);
        if (!isWomen) return false;
      } else if (gymFilters.genderAccess === 'coed') {
        const isLadiesOnly = /ladies\s*only|women\s*only|female\s*only/i.test(`${gym.name || ''} ${gym.description || ''}`);
        if (isLadiesOnly) return false;
      }

      if (gymFilters.area && gymFilters.area.trim()) {
        const areaQ = gymFilters.area.trim().toLowerCase();
        const areaMatch = loc.includes(areaQ) || (gym.branchName || '').toLowerCase().includes(areaQ);
        if (!areaMatch) return false;
      }

      if (gymFilters.tag && gymFilters.tag.trim()) {
        const tagQ = gymFilters.tag.trim().toLowerCase();
        const tagMatch =
          (gym.facilities || []).some(f => String(f).toLowerCase().includes(tagQ)) ||
          (gym.equipmentStatus || []).some(e => String(e.category || '').toLowerCase().includes(tagQ) || String(e.name || '').toLowerCase().includes(tagQ)) ||
          desc.includes(tagQ);
        if (!tagMatch) return false;
      }

      return true;
    });
  }, [processedGyms, appliedSearch, gymFilters]);

  // Open Direct Google Maps Directions (100% Free, Native Deep Link)
  const openDirectionsInMaps = (gym) => {
    const query = gym.mapLink || `${gym.name} ${gym.location || ''}`;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="explore-page">
      {/* ── EXPLORE HERO & CLEAN CONTROLS ───────────────────────────── */}
      <div className="explore-hero">
        <div className="explore-title-row">
          <div>
            <h1 className="explore-title">Explore Partner Facilities</h1>
            <p className="explore-subtitle">
              Discover certified facilities sorted by closest distance to you.
            </p>
          </div>
        </div>

        {locationError && locationStatus && (
          <div style={{ fontSize: '0.8rem', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span>{locationStatus}</span>
            <button
              type="button"
              onClick={() => { setLocationStatus(''); setLocationError(false); }}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.78rem', padding: 0 }}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Search Input, Filter Button & Map View Toggle */}
        <div className="explore-controls">
          <div className="explore-search-row">
            <form className="explore-search-wrapper" onSubmit={handleSearchSubmit}>
              <Search size={18} className="explore-search-icon" />
              <input 
                type="text"
                className="explore-search-input"
                placeholder="Search facilities by name, type, city, or neighborhood..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <div className="explore-search-actions">
                {(searchTerm || appliedSearch) && (
                  <button 
                    type="button" 
                    className="search-clear-btn" 
                    onClick={handleClearSearch}
                    title="Clear Search"
                    aria-label="Clear Search"
                  >
                    <X size={15} />
                  </button>
                )}
                <button
                  type="submit"
                  className="search-send-btn"
                  title="Search"
                  aria-label="Search"
                >
                  <Send size={15} />
                </button>
              </div>
            </form>

            {/* Filter Pop-up Trigger Button (includes Sort + dynamic filters) */}
            <button
              type="button"
              className={`explore-filter-btn ${activeFilterCount > 0 || sortBy !== 'nearest' ? 'active' : ''}`}
              onClick={() => setShowFilterModal(true)}
              title="Open Filters & Sort"
            >
              <SlidersHorizontal size={17} />
              <span className="filter-btn-text">
                {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
              </span>
              {activeFilterCount > 0 && (
                <span 
                  className="filter-reset-badge" 
                  onClick={(e) => {
                    e.stopPropagation();
                    setGymFilters(INITIAL_GYM_FILTERS);
                  }}
                  title="Reset Filters"
                >
                  <X size={13} />
                </span>
              )}
            </button>

            {/* Location Icon Button right next to Filters (detects GPS + opens nearby map) */}
            <button
              type="button"
              className={`explore-loc-icon-btn ${userLocation ? 'active' : ''}`}
              onClick={() => {
                if (userLocation && showMapPreview) {
                  clearUserLocation();
                } else {
                  detectUserLocation(true);
                }
              }}
              disabled={isLocating}
              title={userLocation ? 'Your location is active (click to center / clear)' : 'Find gyms near my location'}
              aria-label="Find gyms near me"
            >
              <Navigation size={17} />
            </button>

            {/* Map View Toggle Button */}
            <button
              type="button"
              className={`explore-map-btn ${showMapPreview ? 'active' : ''}`}
              onClick={() => setShowMapPreview(prev => !prev)}
              title={showMapPreview ? 'Hide Map' : 'Show Map View'}
            >
              <MapIcon size={17} />
              <span className="map-btn-text">{showMapPreview ? 'Hide Map' : 'Map View'}</span>
            </button>
          </div>

          {/* Compact Active Filter & Sort Summary */}
          {(activeFilterCount > 0 || sortBy !== 'nearest') && (
            <div className="active-filter-indicator">
              <span>
                Active:{' '}
                <strong>
                  {[
                    sortBy === 'cheapest' ? 'Cheapest First' : sortBy === 'price_desc' ? 'Price: High to Low' : sortBy === 'rating' ? 'Highest Rated' : '',
                    gymFilters.genderAccess === 'women' ? 'For Women' : gymFilters.genderAccess === 'coed' ? 'Co-Ed' : '',
                    gymFilters.guidanceTrainer ? 'Guide Trainer' : '',
                    gymFilters.personalTrainer ? 'Personal Trainer' : '',
                    gymFilters.femaleTrainer ? 'Female Trainer' : '',
                    gymFilters.hasTrainer ? 'Trainer Included' : '',
                    gymFilters.hasOffers ? 'Active Offers' : '',
                    gymFilters.yearlyPlan ? 'Yearly Plan' : '',
                    gymFilters.minRating ? `${gymFilters.minRating}+ Stars` : '',
                    (gymFilters.minPrice || gymFilters.maxPrice) ? `Rs. ${gymFilters.minPrice || 0}–${gymFilters.maxPrice || 'Any'}` : '',
                    gymFilters.area ? gymFilters.area : '',
                    gymFilters.tag ? gymFilters.tag : '',
                    gymFilters.maxDistanceKm ? `Within ${gymFilters.maxDistanceKm} km` : ''
                  ].filter(Boolean).join(' • ')}
                </strong>
              </span>
              <button 
                type="button" 
                className="clear-filter-pill"
                onClick={() => {
                  setGymFilters(INITIAL_GYM_FILTERS);
                  setSortBy('nearest');
                }}
              >
                <X size={13} /> Clear
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── INTERACTIVE LEAFLET MAP (ZERO API KEY, CLICKABLE PINS) ──── */}
      {showMapPreview && (
        <NearbyGymsMap
          gyms={filteredGyms}
          userLocation={userLocation}
          onSelectGym={(gymId) => navigate(`/gym/${gymId}`)}
          onDetectLocation={() => detectUserLocation(true)}
          onUserLocationChange={(coords) => {
            setUserLocation(coords);
            setSortBy('nearest');
          }}
          isLocating={isLocating}
        />
      )}

      {/* ── COMPACT GYM CONTAINERS ("chota containers") ──────────────── */}
      {isLoading ? (
        <div className="compact-gyms-grid">
          {[1, 2, 3, 4].map(n => (
            <div key={n} className="compact-gym-card" style={{ padding: '16px' }}>
              <SkeletonLoader height="130px" borderRadius="10px" />
              <div style={{ marginTop: '12px' }}>
                <SkeletonLoader height="18px" width="60%" />
                <SkeletonLoader height="14px" width="40%" style={{ marginTop: '8px' }} />
              </div>
            </div>
          ))}
        </div>
      ) : filteredGyms.length === 0 ? (
        <div className="gym-section-card text-center" style={{ padding: '40px 20px', textAlign: 'center' }}>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: '8px' }}>No partner gyms found</h3>
          <p style={{ color: 'var(--text-secondary)' }}>Try clearing your search filters to see all available gyms.</p>
        </div>
      ) : (
        <div className="compact-gyms-grid">
          {filteredGyms.map((gym, idx) => {
            const gymId = gym._id || gym.id;
            return (
              <div 
                key={gymId || idx} 
                className="compact-gym-card"
                onClick={() => navigate(`/gym/${gymId}`)}
                style={{ cursor: 'pointer' }}
                title={`Click to view ${gym.name} facility profile`}
              >
                {/* Gym Thumbnail */}
                <div className="compact-gym-image-wrap">
                  <img 
                    src={getSafeImageUrl(gym.equipmentImages?.[0])} 
                    alt={gym.name}
                    className="compact-gym-image"
                    onError={(e) => {
                      e.target.src = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';
                    }}
                  />
                  <div className="compact-gym-badge">
                    <Star size={12} fill="#f59e0b" color="#f59e0b" />
                    <span>{gym.rating > 0 ? Number(gym.rating).toFixed(1) : 'New'}</span>
                  </div>
                  {(() => {
                    const hasGuide = Boolean(gym.trainerPolicy?.guidanceTrainer || (!gym.trainerPolicy && gym.trainerIncluded));
                    const hasPersonal = Boolean(gym.trainerPolicy?.personalTrainer);

                    if (!hasGuide && !hasPersonal) return null;

                    return (
                      <div className="compact-gym-badges-left">
                        {hasGuide && (
                          <div className="compact-gym-badge-trainer" title="Floor guide trainer included">
                            Guide Trainer
                          </div>
                        )}
                        {hasPersonal && (
                          <div className="compact-gym-badge-trainer compact-gym-badge-personal" title="Personal trainer available">
                            Personal Trainer
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Facility Body Info (Compact Layout) */}
                <div className="compact-gym-body" style={{ padding: '12px 14px', gap: '6px' }}>
                  {/* Full Facility Name (never squeezed by price) */}
                  <h3
                    className="compact-gym-name"
                    title={gym.name}
                    style={{
                      whiteSpace: 'normal',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      lineHeight: 1.25,
                      fontSize: '0.96rem',
                      margin: 0
                    }}
                  >
                    {gym.name}
                  </h3>

                  {/* Facility Type + Price on one clean row */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        color: 'var(--primary-accent, #2563eb)',
                        background: 'rgba(37, 99, 235, 0.1)',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                      title={gym.facilityType || gym.gymType || 'Fitness Facility'}
                    >
                      {gym.facilityType || gym.gymType || 'Fitness Facility'}
                    </span>
                    <div className="compact-gym-price" style={{ flexShrink: 0, fontSize: '0.9rem' }}>
                      {gym.bookingMode === 'SlotLocked' && Number(gym.hourlyRate) > 0 ? (
                        <>Rs. {Number(gym.hourlyRate).toLocaleString('en-US')}<span>/hr</span></>
                      ) : (
                        <>Rs. {Number(gym.monthlyFee || 0).toLocaleString('en-US')}<span>/mo</span></>
                      )}
                    </div>
                  </div>

                  {/* Location & Distance */}
                  <div className="compact-gym-location-row" style={{ marginTop: 0 }}>
                    <MapPin size={13} color="var(--primary-accent)" />
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                      {gym.location || 'Central City'}
                    </span>
                    {gym.distance != null && (
                      <span className="compact-gym-distance-pill">
                        {gym.distance} km
                      </span>
                    )}
                  </div>

                  {/* Owner Short Detail (1 crisp line) */}
                  {gym.description && gym.description.trim() && (
                    <p
                      title={gym.description}
                      style={{
                        margin: 0,
                        fontSize: '0.76rem',
                        lineHeight: 1.35,
                        color: 'var(--text-secondary, #64748b)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {gym.description.trim()}
                    </p>
                  )}

                  {/* Action Buttons: Directions + View Profile (Book Tour is inside Profile) */}
                  <div className="compact-gym-actions" style={{ marginTop: 'auto', paddingTop: '6px' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="compact-gym-directions-btn"
                      title="Open Directions in Google Maps"
                      onClick={() => openDirectionsInMaps(gym)}
                    >
                      <Navigation size={15} />
                    </button>

                    <button
                      type="button"
                      className="btn btn-primary compact-gym-btn"
                      style={{ flex: 1 }}
                      onClick={() => navigate(`/gym/${gymId}`)}
                      title="View full facility profile"
                    >
                      <Eye size={14} style={{ marginRight: '5px', verticalAlign: 'middle' }} /> View Profile
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SearchFilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        filters={gymFilters}
        onApply={(next) => setGymFilters(next)}
        onReset={() => setGymFilters(INITIAL_GYM_FILTERS)}
        mode="gyms"
        extraAreaTags={Array.from(new Set((allGyms.length > 0 ? allGyms : gyms).map(g => g.city || g.location).filter(Boolean)))}
        dynamicGymOptions={dynamicGymOptions}
        sortBy={sortBy}
        onSortChange={setSortBy}
      />
    </div>
  );
};

export default ExploreGyms;

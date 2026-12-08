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
  Map, 
  ChevronRight,
  ShieldCheck,
  SlidersHorizontal,
  Check,
  X,
  Eye,
  Dumbbell
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDebounce } from '../../hooks/useDebounce';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import { getSafeImageUrl } from '../../utils/imageUtils';
import SearchFilterModal from '../../components/common/SearchFilterModal';
import { countActiveFilters } from '../../components/common/filterUtils';
import './ExploreGyms.css';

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

// Deterministic fallback coordinates generator for locations without lat/lng
const getCoordinatesForGym = (gym, index) => {
  if (gym?.coordinates?.lat != null && gym?.coordinates?.lng != null) {
    return { lat: Number(gym.coordinates.lat), lng: Number(gym.coordinates.lng) };
  }
  if (gym?.latitude != null && gym?.longitude != null) {
    return { lat: Number(gym.latitude), lng: Number(gym.longitude) };
  }
  // Base metropolitan center coordinates
  const baseLat = 31.5204;
  const baseLng = 74.3587;
  const latOffset = (((index * 37) % 100) - 50) * 0.0015;
  const lngOffset = (((index * 43) % 100) - 50) * 0.0018;
  return { lat: baseLat + latOffset, lng: baseLng + lngOffset };
};

const INITIAL_GYM_FILTERS = {
  genderAccess: '',
  femaleTrainer: false,
  hasTrainer: false,
  minPrice: '',
  maxPrice: '',
  area: '',
  tag: '',
  maxDistanceKm: ''
};

const ExploreGyms = () => {
  const [gyms, setGyms] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [gymFilters, setGymFilters] = useState(INITIAL_GYM_FILTERS);
  const [sortBy, setSortBy] = useState('nearest'); // 'nearest' | 'cheapest' | 'price_desc' | 'rating'
  const [userLocation, setUserLocation] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const [showMapPreview, setShowMapPreview] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const debouncedSearch = useDebounce(searchTerm, 300);
  const navigate = useNavigate();
  const activeFilterCount = useMemo(() => countActiveFilters(gymFilters), [gymFilters]);

  // Load Real Gyms from MongoDB Backend with server-side geo/price/access/area/search filters
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
    if (userLocation) {
      params.set('lat', String(userLocation.lat));
      params.set('lng', String(userLocation.lng));
    }
    if (gymFilters.maxDistanceKm) params.set('maxDistanceKm', String(gymFilters.maxDistanceKm));
    if (gymFilters.minPrice !== '' && gymFilters.minPrice != null) params.set('minPrice', String(gymFilters.minPrice));
    if (gymFilters.maxPrice !== '' && gymFilters.maxPrice != null) params.set('maxPrice', String(gymFilters.maxPrice));
    if (gymFilters.hasTrainer) params.set('hasTrainer', 'true');
    if (gymFilters.femaleTrainer) params.set('femaleTrainer', 'true');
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
  }, [debouncedSearch, userLocation, gymFilters, sortBy]);

  // Free Native Browser Geolocation (Zero Cost / No Google Maps Key required)
  const detectUserLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('Geolocation is not supported by your browser');
      return;
    }

    setIsLocating(true);
    setLocationStatus('Locating your live GPS position...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        setUserLocation(coords);
        setIsLocating(false);
        setLocationStatus(`Live GPS active (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`);
      },
      () => {
        setIsLocating(false);
        setUserLocation({ lat: 31.5204, lng: 74.3587 });
        setLocationStatus('Permission declined — using city center fallback');
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  // Compute gym distances and apply active sort mode
  const processedGyms = useMemo(() => {
    const list = (Array.isArray(gyms) ? gyms : []).map((gym, idx) => {
      const coords = getCoordinatesForGym(gym, idx);
      let distance = gym.distanceKm != null ? Number(gym.distanceKm) : null;
      if (distance == null) {
        if (userLocation) {
          distance = calculateHaversineDistance(
            userLocation.lat,
            userLocation.lng,
            coords.lat,
            coords.lng
          );
        } else {
          distance = parseFloat((0.8 + (idx * 0.7) % 6.5).toFixed(1));
        }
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
      list.sort((a, b) => (a.distance ?? 999) - (b.distance ?? 999));
    }
    return list;
  }, [gyms, userLocation, sortBy]);

  // Filtered Gyms based on search and popup filters
  const filteredGyms = useMemo(() => {
    return processedGyms.filter(gym => {
      const name = (gym.name || '').toLowerCase();
      const loc = (gym.location || gym.city || gym.address || '').toLowerCase();
      const desc = (gym.description || '').toLowerCase();
      const q = debouncedSearch.toLowerCase();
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

      if (gymFilters.femaleTrainer && !gym.femaleTrainerAvailable) {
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
  }, [processedGyms, debouncedSearch, gymFilters]);

  // Open Direct Google Maps Directions (100% Free, Native Deep Link)
  const openDirectionsInMaps = (gym) => {
    const query = gym.mapLink || `${gym.name} ${gym.location || ''}`;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="explore-page">
      {/* ── EXPLORE HERO & LOCATION DETECTOR ────────────────────────── */}
      <div className="explore-hero">
        <div className="explore-title-row">
          <div>
            <h1 className="explore-title">Explore Partner Gyms</h1>
            <p className="explore-subtitle">
              Discover certified facilities sorted by closest distance to you.
            </p>
          </div>

          {/* Free Location Detection Button */}
          <button 
            type="button" 
            className={`detect-location-btn ${userLocation ? 'active' : ''}`}
            onClick={detectUserLocation}
            disabled={isLocating}
          >
            <Navigation size={16} />
            {isLocating ? 'Detecting...' : userLocation ? '📍 Location Active (Closest First)' : '📍 Find Gyms Near Me'}
          </button>
        </div>

        {locationStatus && (
          <div style={{ fontSize: '0.8rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle size={14} /> {locationStatus}
          </div>
        )}

        {/* Search Input, Filter Button & Map View Toggle */}
        <div className="explore-controls">
          <div className="explore-search-row">
            <div className="explore-search-wrapper">
              <Search size={18} className="explore-search-icon" />
              <input 
                type="text"
                className="explore-search-input"
                placeholder="Search gyms by name, city, or neighborhood..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button 
                  type="button" 
                  className="search-clear-btn" 
                  onClick={() => setSearchTerm('')}
                  title="Clear Search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Filter Pop-up Trigger Button */}
            <button
              type="button"
              className={`explore-filter-btn ${activeFilterCount > 0 ? 'active' : ''}`}
              onClick={() => setShowFilterModal(true)}
              title="Open Filter Pop-up"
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

            {/* Sort By Selector (Nearest / Cheapest / Rating) */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort gyms"
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'var(--card-bg)',
                border: '1px solid var(--card-border)',
                color: 'var(--text-primary)',
                fontSize: '0.86rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <option value="nearest">📍 Nearest to Me</option>
              <option value="cheapest">💰 Cheapest First</option>
              <option value="price_desc">💎 Price: High to Low</option>
              <option value="rating">⭐ Highest Rated</option>
            </select>

            {/* Map View Toggle Button */}
            <button
              type="button"
              className={`explore-map-btn ${showMapPreview ? 'active' : ''}`}
              onClick={() => setShowMapPreview(prev => !prev)}
              title={showMapPreview ? 'Hide Map' : 'Show Map View'}
            >
              <Map size={17} />
              <span className="map-btn-text">{showMapPreview ? 'Hide Map' : 'Map View'}</span>
            </button>
          </div>

          {/* Compact Active Filter Summary if filtered */}
          {activeFilterCount > 0 && (
            <div className="active-filter-indicator">
              <span>
                Active:{' '}
                <strong>
                  {[
                    gymFilters.genderAccess === 'women' ? 'For Women' : gymFilters.genderAccess === 'coed' ? 'Co-Ed' : '',
                    gymFilters.femaleTrainer ? 'Female Trainer' : '',
                    gymFilters.hasTrainer ? 'Trainer Included' : '',
                    (gymFilters.minPrice || gymFilters.maxPrice) ? `Rs. ${gymFilters.minPrice || 0}–${gymFilters.maxPrice || 'Any'}` : '',
                    gymFilters.area ? gymFilters.area : '',
                    gymFilters.tag ? `#${gymFilters.tag}` : '',
                    gymFilters.maxDistanceKm ? `Within ${gymFilters.maxDistanceKm} km` : ''
                  ].filter(Boolean).join(' • ')}
                </strong>
              </span>
              <button 
                type="button" 
                className="clear-filter-pill"
                onClick={() => setGymFilters(INITIAL_GYM_FILTERS)}
              >
                <X size={13} /> Clear filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── FREE OPENSTREETMAP EMBED (ZERO API KEY) ─────────────────── */}
      {showMapPreview && (
        <div className="free-map-container">
          <div className="free-map-header">
            <span>🗺️ Free Interactive Area Map (OpenStreetMap)</span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Showing {filteredGyms.length} partner locations
            </span>
          </div>
          <iframe 
            title="Area Gym Locations Map"
            className="free-map-iframe"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=74.25%2C31.45%2C74.45%2C31.60&layer=mapnik&marker=${userLocation?.lat || 31.5204}%2C${userLocation?.lng || 74.3587}`}
          />
        </div>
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
                    <span>{gym.rating || 4.8}</span>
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

                {/* Gym Body Info */}
                <div className="compact-gym-body">
                  <div className="compact-gym-title-row">
                    <h3 className="compact-gym-name" title={gym.name}>{gym.name}</h3>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="compact-gym-price">
                        Rs. {Number(gym.monthlyFee || 0).toLocaleString('en-US')}<span>/mo</span>
                      </div>
                      {Number(gym.securityDeposit) > 0 && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '2px', fontWeight: 500 }}>
                          Deposit: Rs. {Number(gym.securityDeposit).toLocaleString('en-US')}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Location & Distance Badge */}
                  <div className="compact-gym-location-row">
                    <MapPin size={14} color="var(--primary-accent)" />
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                      {gym.location || 'Central City'}
                    </span>
                    {gym.distance != null && (
                      <span className="compact-gym-distance-pill">
                        {gym.distance} km away
                      </span>
                    )}
                  </div>

                  {/* Live Activity & Equipment Snapshot */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }}></span>
                      Active Facility
                    </span>
                    {Array.isArray(gym.equipmentList) && gym.equipmentList.length > 0 && (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Dumbbell size={12} color="var(--primary-accent)" /> {gym.equipmentList.length} Equipment
                      </span>
                    )}
                    {(gym.femaleFriendly || gym.femaleTrainerAvailable) && (
                      <span
                        style={{ fontSize: '0.74rem', color: '#ec4899', background: 'rgba(236, 72, 153, 0.12)', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}
                        title={gym.ladiesHours ? `Ladies Hours: ${gym.ladiesHours}` : 'Female-friendly facility'}
                      >
                        {gym.femaleTrainerAvailable ? 'Female Trainer' : 'Female-Friendly'}
                      </span>
                    )}
                  </div>

                  {/* Action Buttons: Details, Subscribe, Directions */}
                  <div className="compact-gym-actions" onClick={(e) => e.stopPropagation()}>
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
                      className="btn btn-outline compact-gym-btn"
                      onClick={() => navigate(`/gym/${gymId}`)}
                      title="View full facility profile"
                    >
                      <Eye size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} /> View Profile
                    </button>

                    <button
                      type="button"
                      className="btn btn-primary compact-gym-btn"
                      onClick={() => navigate(`/gym/${gymId}?tour=true`)}
                    >
                      Book Tour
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
        extraAreaTags={Array.from(new Set(gyms.map(g => g.city || g.location).filter(Boolean)))}
      />
    </div>
  );
};

export default ExploreGyms;

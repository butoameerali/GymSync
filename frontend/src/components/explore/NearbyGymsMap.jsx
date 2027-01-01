import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Navigation, Route, X } from 'lucide-react';

const createUserIcon = () =>
  L.divIcon({
    className: 'gs-user-pin-wrap',
    html: `<div class="gs-user-pin"><span class="gs-user-pin-pulse"></span><span class="gs-user-pin-dot"></span></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18]
  });

const createGymIcon = (name, isDestination = false) => {
  const rawName = String(name || 'Gym').trim();
  const label = rawName.length > 22 ? `${rawName.slice(0, 20)}…` : rawName;
  return L.divIcon({
    className: 'gs-gym-pin-wrap',
    html: `<div class="gs-gym-pin ${isDestination ? 'is-destination' : ''}">${escapeHtml(label)}</div>`,
    iconSize: null,
    iconAnchor: [0, 0],
    popupAnchor: [0, -34]
  });
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const formatDuration = (seconds) => {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
};

const NearbyGymsMap = ({ gyms = [], userLocation = null, onSelectGym, onDetectLocation, onUserLocationChange, isLocating = false }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const onSelectGymRef = useRef(onSelectGym);
  const onUserLocationChangeRef = useRef(onUserLocationChange);
  const userLocationRef = useRef(userLocation);
  const gymsRef = useRef(gyms);
  const autoRoutedKeyRef = useRef('');

  useEffect(() => {
    onSelectGymRef.current = onSelectGym;
  }, [onSelectGym]);

  useEffect(() => {
    onUserLocationChangeRef.current = onUserLocationChange;
  }, [onUserLocationChange]);

  const [activeRouteGymId, setActiveRouteGymId] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null); // { gymId, gymName, distanceKm, durationText, isFallback }
  const [isRouting, setIsRouting] = useState(false);

  useEffect(() => {
    onSelectGymRef.current = onSelectGym;
  }, [onSelectGym]);

  useEffect(() => {
    userLocationRef.current = userLocation;
  }, [userLocation]);

  useEffect(() => {
    gymsRef.current = gyms;
  }, [gyms]);

  const clearRoute = () => {
    if (routeLayerRef.current) routeLayerRef.current.clearLayers();
    setActiveRouteGymId(null);
    setRouteInfo(null);
    setIsRouting(false);
  };

  // Draw road route from userLocation to selected gym using free OSRM API
  const showRouteToGym = async (gym) => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    const origin = userLocationRef.current;
    if (!map || !routeLayer || !origin || !gym) return;

    const coords = gym.coords || (
      gym.coordinates?.lat != null && gym.coordinates?.lng != null
        ? { lat: Number(gym.coordinates.lat), lng: Number(gym.coordinates.lng) }
        : null
    );
    if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return;

    const gymId = gym._id || gym.id;
    setActiveRouteGymId(gymId);
    setIsRouting(true);
    routeLayer.clearLayers();

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${coords.lng},${coords.lat}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('OSRM route unavailable');
      const data = await res.json();
      const route = data?.routes?.[0];
      if (!route?.geometry?.coordinates?.length) throw new Error('No route found');

      // OSRM returns [lng, lat] -> convert to [lat, lng] for Leaflet
      const latLngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);

      // Outer white casing for crisp visibility over map roads
      L.polyline(latLngs, {
        color: '#ffffff',
        weight: 8,
        opacity: 0.9,
        lineJoin: 'round',
        lineCap: 'round'
      }).addTo(routeLayer);

      // Inner vibrant blue-to-red gradient-feel route line
      const line = L.polyline(latLngs, {
        color: '#2563eb',
        weight: 4.5,
        opacity: 0.95,
        lineJoin: 'round',
        lineCap: 'round'
      }).addTo(routeLayer);

      const distKm = Number((route.distance / 1000).toFixed(2));
      const durationText = formatDuration(route.duration);

      setRouteInfo({
        gymId,
        gymName: gym.name || 'Partner Gym',
        distanceKm: distKm,
        durationText,
        isFallback: false
      });

      map.fitBounds(line.getBounds(), { padding: [55, 55], maxZoom: 16, animate: true });
    } catch {
      // Fallback: dashed straight line so path is still visible if OSRM is blocked/offline
      const fallbackPoints = [
        [origin.lat, origin.lng],
        [coords.lat, coords.lng]
      ];
      const line = L.polyline(fallbackPoints, {
        color: '#ef4444',
        weight: 3.5,
        dashArray: '8, 8',
        opacity: 0.9
      }).addTo(routeLayer);

      setRouteInfo({
        gymId,
        gymName: gym.name || 'Partner Gym',
        distanceKm: gym.distance != null ? Number(gym.distance) : null,
        durationText: '',
        isFallback: true
      });

      map.fitBounds(line.getBounds(), { padding: [55, 55], maxZoom: 16, animate: true });
    } finally {
      setIsRouting(false);
    }
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = userLocation
      ? [userLocation.lat, userLocation.lng]
      : [24.8607, 67.0011];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: userLocation ? 14 : 12,
      zoomControl: true,
      scrollWheelZoom: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handlePopupClick = (e) => {
      const routeBtn = e.target.closest('[data-route-gym-id]');
      if (routeBtn) {
        const gId = routeBtn.getAttribute('data-route-gym-id');
        const target = gymsRef.current.find((g) => String(g._id || g.id) === String(gId));
        if (target) showRouteToGym(target);
        return;
      }

      const profileBtn = e.target.closest('[data-gym-id]');
      if (profileBtn) {
        const gymId = profileBtn.getAttribute('data-gym-id');
        if (gymId && onSelectGymRef.current) {
          onSelectGymRef.current(gymId);
        }
      }
    };

    const el = containerRef.current;
    el.addEventListener('click', handlePopupClick);

    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      el.removeEventListener('click', handlePopupClick);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  // Update markers whenever userLocation, gyms, or activeRouteGymId change
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPoints = [];

    if (userLocation && Number.isFinite(userLocation.lat) && Number.isFinite(userLocation.lng)) {
      const userMarker = L.marker([userLocation.lat, userLocation.lng], {
        icon: createUserIcon(),
        draggable: Boolean(onUserLocationChangeRef.current),
        zIndexOffset: 1000
      });
      userMarker.bindPopup(
        `<div class="gs-map-popup"><div class="gs-map-popup-title" style="color:#2563eb;">You are here</div><div class="gs-map-popup-sub">Drag this blue pin if your location is slightly off</div></div>`
      );
      if (onUserLocationChangeRef.current) {
        userMarker.on('dragend', () => {
          const pos = userMarker.getLatLng();
          onUserLocationChangeRef.current({ lat: pos.lat, lng: pos.lng });
        });
      }
      userMarker.addTo(layer);
      boundsPoints.push([userLocation.lat, userLocation.lng]);
    }

    gyms.forEach((gym) => {
      const coords = gym.coords || (
        gym.coordinates?.lat != null && gym.coordinates?.lng != null
          ? { lat: Number(gym.coordinates.lat), lng: Number(gym.coordinates.lng) }
          : null
      );
      if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return;

      const gymId = gym._id || gym.id;
      const isDest = String(activeRouteGymId) === String(gymId);
      const safeName = escapeHtml(gym.name || 'Partner Gym');
      const safeLoc = escapeHtml(gym.location || gym.city || 'Partner Facility');
      const feeText = Number(gym.monthlyFee) > 0 ? `Rs. ${Number(gym.monthlyFee).toLocaleString('en-US')}/mo` : '';
      const distText = gym.distance != null ? `${gym.distance} km away` : '';
      const ratingText = gym.rating ? `★ ${gym.rating}` : '';
      const hasOrigin = Boolean(userLocationRef.current);

      const marker = L.marker([coords.lat, coords.lng], {
        icon: createGymIcon(gym.name, isDest),
        zIndexOffset: isDest ? 900 : 100
      });

      marker.on('click', () => {
        if (userLocationRef.current) {
          showRouteToGym(gym);
        }
      });

      marker.bindPopup(`
        <div class="gs-map-popup">
          <div class="gs-map-popup-title">${safeName}</div>
          <div class="gs-map-popup-sub">${safeLoc}</div>
          <div class="gs-map-popup-meta">
            ${feeText ? `<span class="gs-map-popup-fee">${feeText}</span>` : ''}
            ${ratingText ? `<span class="gs-map-popup-rating">${ratingText}</span>` : ''}
            ${distText ? `<span class="gs-map-popup-dist">${distText}</span>` : ''}
          </div>
          <div class="gs-map-popup-actions">
            ${hasOrigin ? `<button type="button" class="gs-map-popup-route-btn" data-route-gym-id="${escapeHtml(gymId)}">Show Route</button>` : ''}
            <button type="button" class="gs-map-popup-btn" data-gym-id="${escapeHtml(gymId)}">
              View Profile →
            </button>
          </div>
        </div>
      `);

      marker.addTo(layer);
      boundsPoints.push([coords.lat, coords.lng]);
    });

    // Only auto-fit all markers when there is no active route drawing
    if (!activeRouteGymId) {
      if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 14, { animate: true });
      } else if (boundsPoints.length > 1) {
        const bounds = L.latLngBounds(boundsPoints);
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true });
      }
    }
  }, [gyms, userLocation, activeRouteGymId]);

  // Auto-draw route path to the nearest gym whenever userLocation is available
  useEffect(() => {
    if (!userLocation || !gyms.length) return;
    const nearestGym = gyms.find((g) => {
      const c = g.coords || g.coordinates;
      return c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng));
    });
    if (!nearestGym) return;

    const targetId = activeRouteGymId
      ? (gyms.some((g) => String(g._id || g.id) === String(activeRouteGymId)) ? activeRouteGymId : (nearestGym._id || nearestGym.id))
      : (nearestGym._id || nearestGym.id);
    const targetGym = gyms.find((g) => String(g._id || g.id) === String(targetId)) || nearestGym;

    const key = `${userLocation.lat.toFixed(4)},${userLocation.lng.toFixed(4)}->${targetGym._id || targetGym.id}`;
    if (autoRoutedKeyRef.current === key) return;
    autoRoutedKeyRef.current = key;
    showRouteToGym(targetGym);
  }, [gyms, userLocation]);

  const gymsWithCoordsCount = gyms.filter((g) => {
    const c = g.coords || g.coordinates;
    return c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng));
  }).length;

  return (
    <div className="free-map-container">
      <div className="free-map-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span>Nearby Gyms Map</span>
          {userLocation && (
            <span className="gs-map-legend-item">
              <span className="gs-legend-dot blue" /> You
            </span>
          )}
          <span className="gs-map-legend-item">
            <span className="gs-legend-dot red" /> Gym ({gymsWithCoordsCount})
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {routeInfo && (
            <span className="gs-route-badge">
              <Route size={13} />
              <span>
                {routeInfo.distanceKm != null ? `${routeInfo.distanceKm} km` : 'Path'}
                {routeInfo.durationText ? ` • ${routeInfo.durationText}` : ''}
                {routeInfo.isFallback ? ' (approx)' : ''}
              </span>
              <button
                type="button"
                onClick={clearRoute}
                className="gs-route-clear-btn"
                title="Clear route"
                aria-label="Clear route"
              >
                <X size={12} />
              </button>
            </span>
          )}
          {isRouting && !routeInfo && (
            <span style={{ fontSize: '0.76rem', color: 'var(--primary-accent)' }}>Calculating route...</span>
          )}

          {onDetectLocation && (
            <button
              type="button"
              className="gs-map-recenter-btn"
              onClick={onDetectLocation}
              disabled={isLocating}
              title="Center map on my location"
            >
              <Navigation size={13} />
              {isLocating ? 'Locating...' : 'My Location'}
            </button>
          )}
        </div>
      </div>

      <div ref={containerRef} className="gs-leaflet-map" />
    </div>
  );
};

export default NearbyGymsMap;

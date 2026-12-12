import React, { useMemo, useState } from 'react';
import { AlertTriangle, Compass, Layers, MapPin, RefreshCw } from 'lucide-react';

// Web Mercator projection helpers for real OpenStreetMap / CartoDB tiles
const TILE_SIZE = 256;
const DEFAULT_ZOOM = 17;

const latLonToWorldPixel = (lat, lon, zoom) => {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clampedSin = Math.max(-0.9999, Math.min(0.9999, sinLat));
  const x = ((lon + 180) / 360) * scale;
  const y =
    (0.5 - Math.log((1 + clampedSin) / (1 - clampedSin)) / (4 * Math.PI)) * scale;
  return { x, y };
};

const NeatRouteMap = ({
  routePoints = [],
  currentLocation = null,
  isTracking = false,
  statusText = '',
  accuracy = null,
  gpsError = null,
  onRetryGps = null,
}) => {
  const [mapStyle, setMapStyle] = useState('street'); // 'street' | 'dark'

  const centerGeo = useMemo(() => {
    if (routePoints.length > 0) return routePoints[routePoints.length - 1];
    if (currentLocation) return currentLocation;
    return null;
  }, [routePoints, currentLocation]);

  const mapData = useMemo(() => {
    if (!centerGeo) return null;

    const viewW = 360;
    const viewH = 210;

    // Auto-fit zoom and center to show both Start and End points clearly
    let zoom = DEFAULT_ZOOM;
    let focusLat = centerGeo.lat;
    let focusLon = centerGeo.lon;

    if (routePoints.length > 1) {
      let minLat = Infinity;
      let maxLat = -Infinity;
      let minLon = Infinity;
      let maxLon = -Infinity;
      for (const p of routePoints) {
        if (p.lat < minLat) minLat = p.lat;
        if (p.lat > maxLat) maxLat = p.lat;
        if (p.lon < minLon) minLon = p.lon;
        if (p.lon > maxLon) maxLon = p.lon;
      }
      focusLat = (minLat + maxLat) / 2;
      focusLon = (minLon + maxLon) / 2;

      for (let z = 18; z >= 13; z--) {
        const tl = latLonToWorldPixel(maxLat, minLon, z);
        const br = latLonToWorldPixel(minLat, maxLon, z);
        if (br.x - tl.x <= viewW * 0.72 && br.y - tl.y <= viewH * 0.72) {
          zoom = z;
          break;
        }
        zoom = z;
      }
    }

    const centerPx = latLonToWorldPixel(focusLat, focusLon, zoom);
    const topLeftX = centerPx.x - viewW / 2;
    const topLeftY = centerPx.y - viewH / 2;

    const startTileX = Math.floor(topLeftX / TILE_SIZE);
    const endTileX = Math.floor((topLeftX + viewW) / TILE_SIZE);
    const startTileY = Math.floor(topLeftY / TILE_SIZE);
    const endTileY = Math.floor((topLeftY + viewH) / TILE_SIZE);
    const maxTile = Math.pow(2, zoom);

    const tiles = [];
    for (let tx = startTileX; tx <= endTileX; tx++) {
      for (let ty = startTileY; ty <= endTileY; ty++) {
        if (ty < 0 || ty >= maxTile) continue;
        const wrappedX = ((tx % maxTile) + maxTile) % maxTile;
        const url =
          mapStyle === 'dark'
            ? `https://a.basemaps.cartocdn.com/dark_all/${zoom}/${wrappedX}/${ty}.png`
            : `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`;
        tiles.push({
          key: `${zoom}-${tx}-${ty}-${mapStyle}`,
          url,
          left: tx * TILE_SIZE - topLeftX,
          top: ty * TILE_SIZE - topLeftY,
        });
      }
    }

    const projectedPoints = routePoints.map((p) => {
      const px = latLonToWorldPixel(p.lat, p.lon, zoom);
      return {
        x: px.x - topLeftX,
        y: px.y - topLeftY,
      };
    });

    const pathD =
      projectedPoints.length > 1
        ? projectedPoints
            .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
            .join(' ')
        : '';

    return {
      viewW,
      viewH,
      tiles,
      projectedPoints,
      pathD,
      startPt: projectedPoints[0] || null,
      endPt: projectedPoints[projectedPoints.length - 1] || { x: viewW / 2, y: viewH / 2 },
    };
  }, [centerGeo, routePoints, mapStyle]);

  return (
    <div
      style={{
        background: '#0b101b',
        border: '1px solid rgba(56, 189, 248, 0.28)',
        borderRadius: '14px',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Top Map Status Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px',
          background: 'rgba(11, 16, 27, 0.95)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          fontSize: '0.75rem',
          color: '#94a3b8',
          gap: '8px',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: '#e2e8f0' }}>
          <MapPin size={13} color={isTracking ? '#10b981' : '#38bdf8'} />
          {statusText || (isTracking ? 'Live GPS Map' : 'Route Map')}
          {accuracy ? ` (±${Math.round(accuracy)}m)` : ''}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {centerGeo && (
            <span style={{ fontSize: '0.72rem' }}>
              {centerGeo.lat.toFixed(4)}, {centerGeo.lon.toFixed(4)}
            </span>
          )}
          <button
            type="button"
            onClick={() => setMapStyle((prev) => (prev === 'street' ? 'dark' : 'street'))}
            title="Switch Map Style"
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.12)',
              color: '#e2e8f0',
              borderRadius: '6px',
              padding: '3px 7px',
              fontSize: '0.7rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Layers size={11} />
            {mapStyle === 'street' ? 'Street' : 'Dark'}
          </button>
        </div>
      </div>

      {/* Real Tile Map + SVG Route Overlay */}
      {mapData ? (
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '210px',
            overflow: 'hidden',
            background: mapStyle === 'dark' ? '#0b101b' : '#e5e7eb',
          }}
        >
          {/* Real Street Tiles */}
          <div
            style={{
              position: 'relative',
              width: `${mapData.viewW}px`,
              height: `${mapData.viewH}px`,
              margin: '0 auto',
              overflow: 'hidden',
            }}
          >
            {mapData.tiles.map((tile) => (
              <img
                key={tile.key}
                src={tile.url}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  left: `${tile.left}px`,
                  top: `${tile.top}px`,
                  width: `${TILE_SIZE}px`,
                  height: `${TILE_SIZE}px`,
                  userSelect: 'none',
                  pointerEvents: 'none',
                }}
              />
            ))}

            {/* Route Polyline + Live Position Pin */}
            <svg
              viewBox={`0 0 ${mapData.viewW} ${mapData.viewH}`}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
              }}
            >
              {mapData.pathD && (
                <>
                  <path
                    d={mapData.pathD}
                    fill="none"
                    stroke="rgba(37, 99, 235, 0.35)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={mapData.pathD}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}

              {mapData.startPt && (
                <circle
                  cx={mapData.startPt.x}
                  cy={mapData.startPt.y}
                  r="6"
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              )}

              {mapData.endPt && (
                <>
                  <circle
                    cx={mapData.endPt.x}
                    cy={mapData.endPt.y}
                    r={isTracking ? '13' : '10'}
                    fill="rgba(37, 99, 235, 0.28)"
                  />
                  <circle
                    cx={mapData.endPt.x}
                    cy={mapData.endPt.y}
                    r="6.5"
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                </>
              )}
            </svg>
          </div>
        </div>
      ) : gpsError ? (
        <div
          style={{
            minHeight: '180px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: '10px',
            color: '#e2e8f0',
            fontSize: '0.84rem',
            background: '#070b12',
          }}
        >
          <AlertTriangle size={26} color="#f59e0b" />
          <div style={{ fontWeight: 700, color: '#fbbf24' }}>{gpsError.title}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8', maxWidth: '290px', lineHeight: 1.45 }}>
            {gpsError.message}
          </div>
          {typeof onRetryGps === 'function' && (
            <button
              type="button"
              onClick={onRetryGps}
              style={{
                background: '#2563eb',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                padding: '7px 14px',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                marginTop: '2px',
              }}
            >
              <RefreshCw size={13} />
              Retry GPS
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            height: '180px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            color: '#64748b',
            fontSize: '0.84rem',
            background: '#070b12',
          }}
        >
          <Compass size={26} color="#38bdf8" />
          <span>{isTracking ? 'Locating your GPS coordinates...' : 'Press Start to locate your live street map'}</span>
        </div>
      )}
    </div>
  );
};

export default NeatRouteMap;

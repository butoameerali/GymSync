import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '../../hooks/use-theme';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
}

export function WebMapView({
  markers = [],
  routeCoords = [],
  userCoords,
  height = 240,
  onMarkerPress,
}: {
  markers?: MapMarker[];
  routeCoords?: Array<{ lat: number; lng: number }>;
  userCoords?: { lat: number; lng: number } | null;
  height?: number;
  onMarkerPress?: (id: string) => void;
}) {
  const colors = useTheme();

  const html = useMemo(() => {
    const safeMarkers = JSON.stringify(markers);
    const safeRoute = JSON.stringify(routeCoords.map((p) => [p.lat, p.lng]));
    const safeUser = JSON.stringify(userCoords || null);
    const defaultCenter = userCoords
      ? [userCoords.lat, userCoords.lng]
      : markers.length > 0
      ? [markers[0].lat, markers[0].lng]
      : routeCoords.length > 0
      ? [routeCoords[0].lat, routeCoords[0].lng]
      : [31.5204, 74.3587];

    return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #0f172a; }
  .leaflet-popup-content { font-family: -apple-system, sans-serif; font-size: 12px; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  var map = L.map('map', { zoomControl: true }).setView(${JSON.stringify(defaultCenter)}, 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  var bounds = [];
  var markers = ${safeMarkers};
  markers.forEach(function(m) {
    if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return;
    bounds.push([m.lat, m.lng]);
    var marker = L.marker([m.lat, m.lng]).addTo(map);
    var label = '<b>' + String(m.title || '').replace(/</g, '&lt;') + '</b>' +
      (m.subtitle ? '<br/>' + String(m.subtitle).replace(/</g, '&lt;') : '');
    marker.bindPopup(label);
    marker.on('click', function() {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'marker', id: m.id }));
      }
    });
  });

  var user = ${safeUser};
  if (user && typeof user.lat === 'number' && typeof user.lng === 'number') {
    bounds.push([user.lat, user.lng]);
    L.circleMarker([user.lat, user.lng], {
      radius: 8, color: '#ffffff', weight: 2, fillColor: '#2563eb', fillOpacity: 1
    }).addTo(map).bindPopup('You are here');
  }

  var route = ${safeRoute};
  if (route && route.length > 1) {
    L.polyline(route, { color: '#10b981', weight: 4 }).addTo(map);
    route.forEach(function(pt) { bounds.push(pt); });
  }

  if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
  } else if (bounds.length === 1) {
    map.setView(bounds[0], 14);
  }
</script>
</body>
</html>`;
  }, [markers, routeCoords, userCoords]);

  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.fallback,
          { height, backgroundColor: colors.backgroundElement, borderColor: colors.border },
        ]}
      >
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
          Interactive Map Preview
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
          {markers.length > 0
            ? `${markers.length} gym pin(s) plotted`
            : routeCoords.length > 0
            ? `${routeCoords.length} GPS route points recorded`
            : 'Map preview available on mobile devices'}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, { height, borderColor: colors.border }]}>
      <WebView
        source={{ html }}
        style={{ flex: 1 }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(evt) => {
          try {
            const payload = JSON.parse(evt.nativeEvent.data);
            if (payload.type === 'marker' && payload.id && onMarkerPress) {
              onMarkerPress(String(payload.id));
            }
          } catch {
            // ignore
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  fallback: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 4,
  },
});

import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Flame,
  Footprints,
  Gauge,
  MapPin,
  Play,
  Settings,
  Square,
  Timer,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import NeatRouteMap from './NeatRouteMap';
import {
  formatDistance,
  formatDuration,
  getTodayNeatRecord,
  isNeatEnabled,
  saveNeatSession,
} from '../../utils/neatStorage';

const calculateDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const getUserBiometrics = () => {
  try {
    const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
    const bio = userInfo?.bioData || {};
    const weightKg = Number(bio.weight) > 25 ? Number(bio.weight) : 70;
    const heightCm = Number(bio.height) > 100 ? Number(bio.height) : 170;
    const age = Number(bio.age) > 10 ? Number(bio.age) : 25;
    return { weightKg, heightCm, age };
  } catch {
    return { weightKg: 70, heightCm: 170, age: 25 };
  }
};

const NeatWalkTrackerCard = () => {
  const navigate = useNavigate();
  const [enabled, setEnabled] = useState(() => isNeatEnabled());
  const [detectedActivity, setDetectedActivity] = useState('Stationary'); // 'Stationary' | 'Walking' | 'Running'
  const [speedKmh, setSpeedKmh] = useState(0);
  const [isTracking, setIsTracking] = useState(false);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [steps, setSteps] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [calories, setCalories] = useState(0);
  const [routePoints, setRoutePoints] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('Ready');
  const [completedRecord, setCompletedRecord] = useState(null);
  const [todaySummary, setTodaySummary] = useState(() => getTodayNeatRecord());

  const watchIdRef = useRef(null);
  const timerRef = useRef(null);
  const lastPosRef = useRef(null);
  const startedAtRef = useRef(null);
  const lastAccelStepRef = useRef(0);
  const recentStepTimestampsRef = useRef([]);

  const stepsRef = useRef(0);
  const distanceRef = useRef(0);
  const caloriesRef = useRef(0);
  const elapsedRef = useRef(0);
  const routeRef = useRef([]);
  const activityRef = useRef('Stationary');

  useEffect(() => {
    const syncState = () => {
      setEnabled(isNeatEnabled());
      setTodaySummary(getTodayNeatRecord());
    };
    window.addEventListener('gymsync-neat-updated', syncState);
    return () => window.removeEventListener('gymsync-neat-updated', syncState);
  }, []);

  // Automatic step & cadence detection via device accelerometer
  useEffect(() => {
    if (!isTracking || typeof window === 'undefined' || !window.DeviceMotionEvent) {
      return undefined;
    }

    const handleMotion = (event) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;
      const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
      const now = Date.now();
      if (mag > 12.2 && now - lastAccelStepRef.current > 320) {
        lastAccelStepRef.current = now;
        recentStepTimestampsRef.current = [
          ...recentStepTimestampsRef.current.filter((t) => now - t < 4000),
          now,
        ];

        const stepsPerSec = recentStepTimestampsRef.current.length / 4;
        const isRunningCadence = stepsPerSec >= 2.3;
        const nextActivity = isRunningCadence ? 'Running' : 'Walking';
        activityRef.current = nextActivity;
        setDetectedActivity(nextActivity);

        const { weightKg, heightCm } = getUserBiometrics();
        const strideMeters = (heightCm / 100) * (isRunningCadence ? 0.62 : 0.415);
        stepsRef.current += 1;
        setSteps(stepsRef.current);

        // Estimate kcal per step scaled by user weight & intensity
        const met = isRunningCadence ? 8.5 : 3.5;
        const stepDurationHrs = (isRunningCadence ? 0.4 : 0.58) / 3600;
        caloriesRef.current += met * weightKg * stepDurationHrs;
        setCalories(caloriesRef.current);

        // If GPS hasn't moved (indoor treadmill/walk), accumulate stride distance
        if (gpsStatus !== 'Live GPS Connected') {
          distanceRef.current += strideMeters;
          setDistanceMeters(distanceRef.current);
        }
      }
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [isTracking, gpsStatus]);

  const handleGpsCoordinates = (lat, lon, accuracy = 0, rawSpeed = null) => {
    setGpsAccuracy(accuracy);
    const point = {
      lat,
      lon,
      ts: Date.now(),
    };
    setCurrentLocation(point);
    setGpsStatus('Live GPS Connected');

    if (accuracy > 60 && lastPosRef.current) {
      return;
    }

    if (lastPosRef.current) {
      const delta = calculateDistanceMeters(
        lastPosRef.current.lat,
        lastPosRef.current.lon,
        point.lat,
        point.lon
      );
      const dtSeconds = Math.max(1, (point.ts - lastPosRef.current.ts) / 1000);

      if (delta >= 3 && delta <= 100) {
        const speedMs =
          typeof rawSpeed === 'number' && rawSpeed >= 0 ? rawSpeed : delta / dtSeconds;
        const currentKmh = Number((speedMs * 3.6).toFixed(1));
        setSpeedKmh(currentKmh);

        // Auto-detect Walk vs Run from real speed
        const isRun = speedMs >= 2.1; // >= 7.5 km/h
        const autoType = isRun ? 'Running' : 'Walking';
        activityRef.current = autoType;
        setDetectedActivity(autoType);

        const { weightKg, heightCm } = getUserBiometrics();
        const strideMeters = (heightCm / 100) * (isRun ? 0.62 : 0.415);

        distanceRef.current += delta;
        setDistanceMeters(distanceRef.current);

        const addedSteps = Math.max(1, Math.round(delta / strideMeters));
        stepsRef.current += addedSteps;
        setSteps(stepsRef.current);

        const met = isRun ? 8.8 : speedMs >= 1.4 ? 4.3 : 3.5;
        const addedCalories = met * weightKg * (dtSeconds / 3600);
        caloriesRef.current += addedCalories;
        setCalories(caloriesRef.current);

        routeRef.current = [...routeRef.current, point];
        setRoutePoints(routeRef.current);
        lastPosRef.current = point;
      }
    } else {
      lastPosRef.current = point;
      routeRef.current = [point];
      setRoutePoints([point]);
    }
  };

  useEffect(() => {
    if (!isTracking) return undefined;
    const onNativeGps = (e) => {
      const d = e?.detail;
      if (!d) return;
      if (d.error) {
        setGpsStatus(d.error);
        return;
      }
      if (typeof d.lat === 'number' && typeof d.lon === 'number') {
        handleGpsCoordinates(d.lat, d.lon, d.accuracy || 0, d.speed);
      }
    };
    window.addEventListener('gymsync-native-gps', onNativeGps);
    return () => window.removeEventListener('gymsync-native-gps', onNativeGps);
  });

  useEffect(() => {
    return () => {
      if (watchIdRef.current && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (timerRef.current) clearInterval(timerRef.current);
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'STOP_NATIVE_GPS' }));
      }
    };
  }, []);

  const startTracking = () => {
    stepsRef.current = 0;
    distanceRef.current = 0;
    caloriesRef.current = 0;
    elapsedRef.current = 0;
    routeRef.current = [];
    recentStepTimestampsRef.current = [];
    activityRef.current = 'Stationary';

    setDetectedActivity('Stationary');
    setSpeedKmh(0);
    setDistanceMeters(0);
    setSteps(0);
    setElapsedSeconds(0);
    setCalories(0);
    setRoutePoints([]);
    lastPosRef.current = null;
    startedAtRef.current = new Date().toISOString();
    setIsTracking(true);
    setGpsStatus('Locating GPS...');

    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
    }, 1000);

    // If running inside GymSync Mobile App (ReactNativeWebView), request native Expo Location GPS
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'START_NATIVE_GPS' }));
    }

    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          handleGpsCoordinates(
            pos.coords.latitude,
            pos.coords.longitude,
            pos.coords.accuracy || 0,
            pos.coords.speed
          );
        },
        () => {
          if (!window.ReactNativeWebView) {
            setGpsStatus('GPS Unavailable');
          }
        },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 8000 }
      );
    } else if (!window.ReactNativeWebView) {
      setGpsStatus('GPS Not Supported');
    }
  };

  const stopTracking = () => {
    if (watchIdRef.current && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'STOP_NATIVE_GPS' }));
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsTracking(false);

    const finalSteps = Math.round(stepsRef.current);
    const finalDistance = Math.round(distanceRef.current);
    const finalCalories = Math.round(caloriesRef.current);
    const finalDuration = elapsedRef.current;

    if (finalSteps === 0 && finalDistance === 0) {
      setGpsStatus('No movement detected');
      toast.info('No movement detected (0 steps, 0 m). Walk or move with GPS ON to record a session.');
      return;
    }

    setGpsStatus('Session Saved');
    const result = saveNeatSession({
      mode: activityRef.current === 'Running' ? 'run' : 'walk',
      distanceMeters: finalDistance,
      steps: finalSteps,
      durationSeconds: finalDuration,
      caloriesBurned: finalCalories,
      routePoints: routeRef.current,
      startedAt: startedAtRef.current,
      endedAt: new Date().toISOString(),
    });

    setCompletedRecord(result.session);
    setTodaySummary(result.todayRecord);
  };

  if (!enabled) {
    return (
      <div
        style={{
          background: 'var(--card-bg)',
          border: '1px solid var(--card-border)',
          borderRadius: '16px',
          padding: '14px 16px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
          <Footprints size={20} color="var(--primary-accent, #2563eb)" />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              NEAT Auto Activity Tracker is OFF
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Turn ON Walk &amp; NEAT Tracking in Settings to auto-detect walking/running, steps &amp; calories.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/settings')}
          style={{
            background: 'var(--card-bg-light)',
            border: '1px solid var(--card-border)',
            color: 'var(--text-primary)',
            borderRadius: '10px',
            padding: '8px 12px',
            fontSize: '0.82rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Settings size={14} />
          Enable in Settings
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        style={{
          background: 'var(--card-bg)',
          border: '1px solid rgba(37, 99, 235, 0.35)',
          borderRadius: '18px',
          padding: '16px',
          marginBottom: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '11px',
                background: 'rgba(37, 99, 235, 0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Activity size={20} color="#38bdf8" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  NEAT Activity Tracker
                </span>
                {isTracking && (
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background:
                        detectedActivity === 'Running'
                          ? 'rgba(245, 158, 11, 0.2)'
                          : detectedActivity === 'Walking'
                          ? 'rgba(16, 185, 129, 0.2)'
                          : 'rgba(148, 163, 184, 0.18)',
                      color:
                        detectedActivity === 'Running'
                          ? '#fbbf24'
                          : detectedActivity === 'Walking'
                          ? '#34d399'
                          : '#94a3b8',
                    }}
                  >
                    Auto: {detectedActivity}
                    {speedKmh > 0 ? ` (${speedKmh} km/h)` : ''}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Today: {todaySummary.steps.toLocaleString()} steps • {formatDistance(todaySummary.distanceMeters)} • {todaySummary.caloriesBurned} kcal
              </div>
            </div>
          </div>

          {!isTracking ? (
            <button
              type="button"
              onClick={startTracking}
              style={{
                background: '#10b981',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '9px 18px',
                fontSize: '0.88rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Play size={14} fill="#fff" />
              Start
            </button>
          ) : (
            <button
              type="button"
              onClick={stopTracking}
              style={{
                background: '#ef4444',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '9px 18px',
                fontSize: '0.88rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Square size={14} fill="#fff" />
              Stop
            </button>
          )}
        </div>

        {(isTracking || routePoints.length > 0) && (
          <>
            <NeatRouteMap
              routePoints={routePoints}
              currentLocation={currentLocation}
              isTracking={isTracking}
              statusText={gpsStatus}
              accuracy={gpsAccuracy}
            />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '8px',
              }}
            >
              <div style={{ background: 'var(--card-bg-light)', padding: '10px', borderRadius: '10px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
                  <Footprints size={12} /> Steps
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                  {steps}
                </div>
              </div>
              <div style={{ background: 'var(--card-bg-light)', padding: '10px', borderRadius: '10px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={12} /> Distance
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                  {formatDistance(distanceMeters)}
                </div>
              </div>
              <div style={{ background: 'var(--card-bg-light)', padding: '10px', borderRadius: '10px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
                  <Timer size={12} /> Time
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>
              <div style={{ background: 'var(--card-bg-light)', padding: '10px', borderRadius: '10px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
                  <Flame size={12} /> Burned
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#10b981', marginTop: '2px' }}>
                  {Math.round(calories)} kcal
                </div>
              </div>
            </div>

            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Gauge size={13} color="#38bdf8" />
              <span>
                Auto-detects Walk vs Run from GPS speed &amp; motion sensors. Enter accurate height, weight &amp; age in Health Bio for best accuracy.
              </span>
            </div>
          </>
        )}
      </div>

      {/* Stop Completion Popup ("View Record") */}
      {completedRecord && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.72)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              background: 'var(--panel-bg, #0f131a)',
              border: '1px solid var(--card-border)',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '420px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                NEAT Session Saved!
              </h3>
              <button
                type="button"
                onClick={() => setCompletedRecord(null)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <NeatRouteMap
              routePoints={completedRecord.routePoints}
              isTracking={false}
              statusText={`Detected: ${completedRecord.mode === 'run' ? 'Running' : 'Walking'} Route`}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ background: 'var(--card-bg-light)', padding: '12px', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Steps</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {completedRecord.steps.toLocaleString()}
                </div>
              </div>
              <div style={{ background: 'var(--card-bg-light)', padding: '12px', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Distance</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {formatDistance(completedRecord.distanceMeters)}
                </div>
              </div>
              <div style={{ background: 'var(--card-bg-light)', padding: '12px', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Time Taken</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {formatDuration(completedRecord.durationSeconds)}
                </div>
              </div>
              <div style={{ background: 'var(--card-bg-light)', padding: '12px', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Calories Burned</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#10b981' }}>
                  {completedRecord.caloriesBurned} kcal
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => {
                  setCompletedRecord(null);
                  navigate('/profile');
                }}
                style={{
                  flex: 1,
                  background: 'var(--primary-accent, #2563eb)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '11px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                }}
              >
                View Record in Profile
              </button>
              <button
                type="button"
                onClick={() => setCompletedRecord(null)}
                style={{
                  background: 'var(--card-bg-light)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--card-border)',
                  borderRadius: '10px',
                  padding: '11px 16px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default NeatWalkTrackerCard;

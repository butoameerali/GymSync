import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Clock,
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
import createStepDetector from '../../ai-detectors/steps-v1';
import {
  formatDistance,
  formatDuration,
  getCheckpointThreshold,
  getNeatCheckpointConfig,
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
  const [gpsError, setGpsError] = useState(null);
  const [completedRecord, setCompletedRecord] = useState(null);
  const [todaySummary, setTodaySummary] = useState(() => getTodayNeatRecord());
  const [cpConfig, setCpConfig] = useState(() => getNeatCheckpointConfig());
  const [checkpoints, setCheckpoints] = useState([]);

  const watchIdRef = useRef(null);
  const timerRef = useRef(null);
  const lastPosRef = useRef(null);
  const startedAtRef = useRef(null);
  const stepDetectorRef = useRef(null);
  const lastStepAtRef = useRef(0);
  const hasMotionSensorRef = useRef(false);
  const gpsStatusRef = useRef('Ready');

  const stepsRef = useRef(0);
  const distanceRef = useRef(0);
  const caloriesRef = useRef(0);
  const elapsedRef = useRef(0);
  const routeRef = useRef([]);
  const activityRef = useRef('Stationary');
  const checkpointsRef = useRef([]);
  const lastCheckpointDistRef = useRef(0);
  const lastCheckpointTimeRef = useRef(0);
  const cpConfigRef = useRef(getNeatCheckpointConfig());
  const speedEmaRef = useRef(null);

  useEffect(() => {
    const syncState = () => {
      setEnabled(isNeatEnabled());
      setTodaySummary(getTodayNeatRecord());
      const nextCfg = getNeatCheckpointConfig();
      setCpConfig(nextCfg);
      cpConfigRef.current = nextCfg;
    };
    window.addEventListener('gymsync-neat-updated', syncState);
    return () => window.removeEventListener('gymsync-neat-updated', syncState);
  }, []);

  const recordCheckpointIfDue = useCallback((forceMode = null) => {
    const cfg = cpConfigRef.current || getNeatCheckpointConfig();
    if (!cfg.enabled) return;
    const threshold = getCheckpointThreshold(cfg);
    if (!threshold || threshold <= 0) return;

    if (cfg.mode === 'distance' && forceMode !== 'time') {
      const distDelta = distanceRef.current - lastCheckpointDistRef.current;
      if (distDelta >= threshold) {
        const splitSecs = elapsedRef.current - lastCheckpointTimeRef.current;
        const idx = checkpointsRef.current.length + 1;
        const cp = {
          index: idx,
          label: `${formatDistance(distanceRef.current)}`,
          distanceMeters: Math.round(distanceRef.current),
          elapsedSeconds: elapsedRef.current,
          splitSeconds: splitSecs,
          caloriesBurned: Math.round(caloriesRef.current),
          timestamp: new Date().toISOString(),
        };
        lastCheckpointDistRef.current = distanceRef.current;
        lastCheckpointTimeRef.current = elapsedRef.current;
        checkpointsRef.current = [...checkpointsRef.current, cp];
        setCheckpoints(checkpointsRef.current);
      }
    } else if (cfg.mode === 'time' && forceMode !== 'distance') {
      const timeDelta = elapsedRef.current - lastCheckpointTimeRef.current;
      if (timeDelta >= threshold) {
        const idx = checkpointsRef.current.length + 1;
        const cp = {
          index: idx,
          label: `${formatDuration(elapsedRef.current)}`,
          distanceMeters: Math.round(distanceRef.current),
          elapsedSeconds: elapsedRef.current,
          splitSeconds: timeDelta,
          caloriesBurned: Math.round(caloriesRef.current),
          timestamp: new Date().toISOString(),
        };
        lastCheckpointDistRef.current = distanceRef.current;
        lastCheckpointTimeRef.current = elapsedRef.current;
        checkpointsRef.current = [...checkpointsRef.current, cp];
        setCheckpoints(checkpointsRef.current);
      }
    }
  }, []);

  const updateGpsStatus = useCallback((status) => {
    gpsStatusRef.current = status;
    setGpsStatus(status);
  }, []);

  const reportGpsError = useCallback(
    (codeOrMessage) => {
      const msg = typeof codeOrMessage === 'string' ? codeOrMessage : codeOrMessage?.message || '';
      const code = typeof codeOrMessage === 'object' ? codeOrMessage?.code : null;
      const isDenied =
        code === 1 || /denied|permission/i.test(msg);

      if (isDenied) {
        updateGpsStatus('Location permission denied');
        setGpsError({
          title: 'Location Permission Denied',
          message:
            'Please turn ON your phone Location (GPS) and allow Location permission in browser/app settings, then tap Retry GPS.',
        });
        toast.warning('Please turn ON Location (GPS) and allow permission to track your route.');
      } else {
        updateGpsStatus('Location (GPS) unavailable');
        setGpsError({
          title: 'Turn ON Location (GPS)',
          message:
            'Could not get GPS signal. Make sure your phone Location / GPS is turned ON and try outdoors or near a window, then tap Retry GPS.',
        });
      }
    },
    [updateGpsStatus]
  );

  // Automatic rhythmic step & cadence detection via steps-v1 detector (rejects hand-shaking)
  useEffect(() => {
    if (!isTracking || typeof window === 'undefined' || !window.DeviceMotionEvent) {
      return undefined;
    }

    hasMotionSensorRef.current = false;
    let latestCadenceHz = 1.7;

    const detector = createStepDetector({
      onCadence: (hz) => {
        latestCadenceHz = hz;
      },
      onStepCount: (_total, deltaSteps) => {
        lastStepAtRef.current = Date.now();
        const isRunningCadence = latestCadenceHz >= 2.3;
        const nextActivity = isRunningCadence ? 'Running' : 'Walking';
        activityRef.current = nextActivity;
        setDetectedActivity(nextActivity);

        const { weightKg, heightCm } = getUserBiometrics();
        const strideMeters = (heightCm / 100) * (isRunningCadence ? 0.62 : 0.415);

        stepsRef.current += deltaSteps;
        setSteps(stepsRef.current);

        // When GPS is not connected (indoor/treadmill), estimate distance & calories from strides
        if (gpsStatusRef.current !== 'Live GPS Connected') {
          distanceRef.current += strideMeters * deltaSteps;
          setDistanceMeters(distanceRef.current);

          const met = isRunningCadence ? 8.5 : 3.5;
          const stepDurationHrs = ((isRunningCadence ? 0.4 : 0.58) * deltaSteps) / 3600;
          caloriesRef.current += met * weightKg * stepDurationHrs;
          setCalories(caloriesRef.current);
          recordCheckpointIfDue('distance');
        }
      },
    });
    stepDetectorRef.current = detector;

    const onMotionProbe = () => {
      hasMotionSensorRef.current = true;
    };
    window.addEventListener('devicemotion', onMotionProbe, { once: true });

    detector.start().catch(() => {
      // Motion permission denied or unsupported; GPS will still track distance
    });

    return () => {
      window.removeEventListener('devicemotion', onMotionProbe);
      detector.stop();
      stepDetectorRef.current = null;
    };
  }, [isTracking]);

  const handleGpsCoordinates = useCallback(
    (lat, lon, accuracy = 0, rawSpeed = null) => {
      setGpsAccuracy(accuracy);
      setGpsError(null);

      // Reject coarse cell-tower/Wi-Fi fixes (>30m) so initial or noisy fixes never cause jumps
      if (accuracy > 30) {
        updateGpsStatus(`Waiting for accurate GPS (±${Math.round(accuracy)}m)...`);
        return;
      }

      const point = {
        lat,
        lon,
        ts: Date.now(),
      };
      setCurrentLocation(point);
      updateGpsStatus('Live GPS Connected');

      if (lastPosRef.current) {
        const dtSeconds = (point.ts - lastPosRef.current.ts) / 1000;
        if (dtSeconds < 0.8) {
          return;
        }

        // If GPS hardware reports stationary speed (< 0.35 m/s ≈ 1.26 km/h), ignore coordinate drift
        if (typeof rawSpeed === 'number' && rawSpeed >= 0 && rawSpeed < 0.35) {
          return;
        }

        const delta = calculateDistanceMeters(
          lastPosRef.current.lat,
          lastPosRef.current.lon,
          point.lat,
          point.lon
        );
        const impliedSpeedMs = delta / dtSeconds;

        // Ignore GPS drift smaller than accuracy noise floor, and reject impossible teleport jumps (>6.5 m/s or >45m)
        const minMoveMeters = Math.max(6, Math.min((accuracy || 10) * 0.85, 22));
        if (delta < minMoveMeters || delta > 45 || impliedSpeedMs > 6.5) {
          return;
        }

        // If device has a working motion sensor and user hasn't stepped recently, reject GPS drift (<25m)
        const recentlyStepped = Date.now() - lastStepAtRef.current <= 6000;
        if (hasMotionSensorRef.current && !recentlyStepped && delta < 25) {
          return;
        }

        // Without motion sensor, require slightly stronger movement signal to avoid stationary GPS drift
        if (!hasMotionSensorRef.current && impliedSpeedMs < 0.4) {
          return;
        }

        const speedMs =
          typeof rawSpeed === 'number' && rawSpeed >= 0 && rawSpeed <= 7
            ? rawSpeed
            : impliedSpeedMs;
        const smoothedSpeedMs =
          speedEmaRef.current === null
            ? speedMs
            : speedEmaRef.current * 0.6 + speedMs * 0.4;
        speedEmaRef.current = smoothedSpeedMs;

        const currentKmh = Number((smoothedSpeedMs * 3.6).toFixed(1));
        setSpeedKmh(currentKmh);

        // Auto-detect Walk vs Run from smoothed speed (~7.9 km/h threshold)
        const isRun = smoothedSpeedMs >= 2.2;
        const autoType = isRun ? 'Running' : 'Walking';
        activityRef.current = autoType;
        setDetectedActivity(autoType);

        const { weightKg } = getUserBiometrics();

        distanceRef.current += delta;
        setDistanceMeters(distanceRef.current);
        recordCheckpointIfDue('distance');

        // Never invent steps from GPS jumps when motion sensor is active
        if (!hasMotionSensorRef.current) {
          const { heightCm } = getUserBiometrics();
          const strideMeters = (heightCm / 100) * (isRun ? 0.62 : 0.415);
          const addedSteps = Math.max(1, Math.round(delta / strideMeters));
          stepsRef.current += addedSteps;
          setSteps(stepsRef.current);
        }

        const met = isRun ? 8.8 : smoothedSpeedMs >= 1.4 ? 4.3 : 3.5;
        const cappedDt = Math.min(dtSeconds, 10);
        const addedCalories = met * weightKg * (cappedDt / 3600);
        caloriesRef.current += addedCalories;
        setCalories(caloriesRef.current);

        routeRef.current = [...routeRef.current, point];
        setRoutePoints(routeRef.current);
        lastPosRef.current = point;
      } else {
        lastPosRef.current = point;
        routeRef.current = [point];
        setRoutePoints([point]);
      }
    },
    [updateGpsStatus]
  );

  useEffect(() => {
    if (!isTracking) return undefined;
    const onNativeGps = (e) => {
      const d = e?.detail;
      if (!d) return;
      if (d.error) {
        reportGpsError(d.error);
        return;
      }
      if (typeof d.lat === 'number' && typeof d.lon === 'number') {
        handleGpsCoordinates(d.lat, d.lon, d.accuracy || 0, d.speed);
      }
    };
    window.addEventListener('gymsync-native-gps', onNativeGps);
    return () => window.removeEventListener('gymsync-native-gps', onNativeGps);
  }, [isTracking, handleGpsCoordinates, reportGpsError]);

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

  const startGpsWatch = useCallback(() => {
    setGpsError(null);
    updateGpsStatus('Locating GPS...');

    if (watchIdRef.current && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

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
        (err) => {
          if (!window.ReactNativeWebView) {
            reportGpsError(err);
          }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
      );
    } else if (!window.ReactNativeWebView) {
      updateGpsStatus('GPS Not Supported');
      setGpsError({
        title: 'GPS Not Supported',
        message: 'Your browser does not support GPS location tracking.',
      });
    }
  }, [handleGpsCoordinates, reportGpsError, updateGpsStatus]);

  const startTracking = () => {
    stepsRef.current = 0;
    distanceRef.current = 0;
    caloriesRef.current = 0;
    elapsedRef.current = 0;
    routeRef.current = [];
    lastStepAtRef.current = 0;
    activityRef.current = 'Stationary';
    checkpointsRef.current = [];
    lastCheckpointDistRef.current = 0;
    lastCheckpointTimeRef.current = 0;
    speedEmaRef.current = null;
    cpConfigRef.current = getNeatCheckpointConfig();
    setCpConfig(cpConfigRef.current);
    setCheckpoints([]);

    setDetectedActivity('Stationary');
    setSpeedKmh(0);
    setDistanceMeters(0);
    setSteps(0);
    setElapsedSeconds(0);
    setCalories(0);
    setRoutePoints([]);
    setCurrentLocation(null);
    setGpsAccuracy(null);
    setGpsError(null);
    lastPosRef.current = null;
    startedAtRef.current = new Date().toISOString();
    setIsTracking(true);

    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
      recordCheckpointIfDue('time');
    }, 1000);

    startGpsWatch();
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
    setGpsError(null);

    const finalSteps = Math.round(stepsRef.current);
    // If user took a few steps with GPS ON but moved less than the GPS noise floor, estimate distance from stride
    if (finalSteps > 0 && distanceRef.current < 1) {
      const { weightKg, heightCm } = getUserBiometrics();
      const isRun = activityRef.current === 'Running';
      const strideMeters = (heightCm / 100) * (isRun ? 0.62 : 0.415);
      distanceRef.current = finalSteps * strideMeters;
      if (caloriesRef.current < 1) {
        const met = isRun ? 8.5 : 3.5;
        caloriesRef.current = met * weightKg * (Math.max(1, elapsedRef.current) / 3600);
      }
    }
    const finalDistance = Math.round(distanceRef.current);
    const finalCalories = Math.round(caloriesRef.current);
    const finalDuration = elapsedRef.current;

    if (finalSteps === 0 && finalDistance === 0) {
      updateGpsStatus('No movement detected');
      toast.info('No movement detected (0 steps, 0 m). Walk or move with GPS ON to record a session.');
      return;
    }

    updateGpsStatus('Session Saved');
    const result = saveNeatSession({
      mode: activityRef.current === 'Running' ? 'run' : 'walk',
      distanceMeters: finalDistance,
      steps: finalSteps,
      durationSeconds: finalDuration,
      caloriesBurned: finalCalories,
      routePoints: routeRef.current,
      checkpoints: checkpointsRef.current,
      checkpointConfig: cpConfigRef.current,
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
              gpsError={gpsError}
              onRetryGps={startGpsWatch}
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

        {!isTracking && Array.isArray(todaySummary?.sessions) && todaySummary.sessions.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid var(--card-border)', paddingTop: '10px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Clock size={12} /> Today&apos;s Recorded Sessions ({todaySummary.sessions.length})
            </div>
            {todaySummary.sessions.slice(0, 5).map((s) => {
              const startTimeLabel = s.startedAt
                ? new Date(s.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : '';
              const avgKmh =
                s.durationSeconds > 0
                  ? ((s.distanceMeters / s.durationSeconds) * 3.6).toFixed(1)
                  : '0.0';
              return (
                <div
                  key={s.id}
                  style={{
                    background: 'var(--card-bg-light)',
                    borderRadius: '10px',
                    padding: '8px 11px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                    fontSize: '0.78rem',
                  }}
                >
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    {s.mode === 'run' ? 'Run' : 'Walk'} {startTimeLabel ? `• ${startTimeLabel}` : ''}
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {formatDuration(s.durationSeconds)} • {formatDistance(s.distanceMeters)} • {s.steps} steps ({avgKmh} km/h)
                  </span>
                </div>
              );
            })}
          </div>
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

            {Array.isArray(completedRecord.checkpoints) && completedRecord.checkpoints.length > 0 && (
              <div style={{ background: 'var(--card-bg-light)', padding: '10px 12px', borderRadius: '12px', maxHeight: '130px', overflowY: 'auto' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#10b981', marginBottom: '6px' }}>
                  Checkpoints ({completedRecord.checkpoints.length})
                </div>
                {completedRecord.checkpoints.map((cp) => (
                  <div key={cp.index} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-secondary)', padding: '2px 0' }}>
                    <span>#{cp.index} • {cp.label}</span>
                    <span>{formatDistance(cp.distanceMeters)} in {formatDuration(cp.elapsedSeconds)} ({cp.caloriesBurned} kcal)</span>
                  </div>
                ))}
              </div>
            )}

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

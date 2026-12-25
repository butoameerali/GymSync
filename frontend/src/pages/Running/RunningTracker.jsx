import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Play, Square, Flame, Activity } from 'lucide-react';
import { saveExerciseProgress } from '../../utils/offlineStorage';

const RunningTracker = () => {
  const [isTracking, setIsTracking] = useState(false);
  const [distance, setDistance] = useState(0); // in meters
  const [time, setTime] = useState(0); // in seconds
  const [calories, setCalories] = useState(0);
  const [status, setStatus] = useState('Ready to run');
  
  const watchIdRef = useRef(null);
  const lastPosRef = useRef(null);
  const timerRef = useRef(null);

  // Helper to calculate distance between two lat/lon coordinates in meters (Haversine formula)
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3; // metres
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; 
  };

  const getUserWeightKg = () => {
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
      const w = Number(userInfo?.bioData?.weight);
      return w > 25 ? w : 70;
    } catch {
      return 70;
    }
  };

  const startTracking = () => {
    if (!navigator.geolocation) {
      setStatus('Geolocation is not supported by your browser');
      return;
    }

    setStatus('Locating GPS...');
    setDistance(0);
    setTime(0);
    setCalories(0);
    lastPosRef.current = null;
    
    // Start Time
    timerRef.current = setInterval(() => {
      setTime(prev => prev + 1);
    }, 1000);

    // Watch Position
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const acc = position.coords.accuracy;
        if (typeof acc === 'number' && acc > 30) {
          setStatus(`Waiting for accurate GPS (±${Math.round(acc)}m)...`);
          return;
        }

        const rawSpeed = position.coords.speed;
        if (typeof rawSpeed === 'number' && rawSpeed >= 0 && rawSpeed < 0.4) {
          setStatus('GPS Connected (Stationary)');
          return;
        }

        setStatus('Tracking Location (Offline Ready)');
        const currentPos = {
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          ts: Date.now()
        };

        if (lastPosRef.current) {
          const dtSeconds = (currentPos.ts - lastPosRef.current.ts) / 1000;
          if (dtSeconds < 0.8) return;

          const dist = calculateDistance(
            lastPosRef.current.lat, lastPosRef.current.lon,
            currentPos.lat, currentPos.lon
          );
          const minMoveMeters = Math.max(6, Math.min((acc || 10) * 0.85, 22));
          const impliedSpeedMs = dist / dtSeconds;

          // Only add distance & calories if user actually moved beyond GPS noise floor and within realistic speed
          if (dist >= minMoveMeters && dist < 60 && impliedSpeedMs <= 6.5) {
            const weightKg = getUserWeightKg();
            const addedKcal = weightKg * (dist / 1000) * 1.036;
            setDistance(prev => prev + dist);
            setCalories(prev => prev + addedKcal);
            lastPosRef.current = currentPos;
          }
        } else {
          lastPosRef.current = currentPos;
        }
      },
      (error) => {
        setStatus(`GPS Error: ${error.message}`);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 }
    );

    setIsTracking(true);
  };

  const stopTracking = () => {
    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    setStatus('Workout Finished and Saved!');
    setIsTracking(false);
    
    // Save to local storage offline cache
    const distanceKm = Number((distance / 1000).toFixed(2));
    const durationMinutes = Math.floor(time / 60);
    const caloriesBurned = Math.floor(calories);
    saveExerciseProgress(`Running (${distanceKm} km)`, durationMinutes, caloriesBurned);

    // Sync authoritative run metrics to backend ActivityLog
    const token = localStorage.getItem('gymsync_token');
    if (token && (distanceKm > 0 || durationMinutes > 0)) {
      const todayStr = new Date().toISOString().split('T')[0];
      fetch('/api/activity/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          date: todayStr,
          stepsDelta: Math.round(distanceKm * 1250),
          distanceKmDelta: distanceKm,
          activeMinutesDelta: durationMinutes || 1
        })
      }).catch(err => console.warn('Activity sync error:', err));
    }
  };

  const formatTime = (totalSeconds) => {
    const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const s = (totalSeconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="running-page">
      <div className="container running-container">
        <div className="running-header">
          <h2>Outdoor Run Tracker</h2>
          <p>Track your location, distance, and calories (Works Offline)</p>
        </div>

        <div className="running-card glass-panel">
          <div className="status-indicator">
            <span className={`status-dot ${isTracking ? 'green pulse' : 'red'}`}></span>
            {status}
          </div>

          <div className="metrics-grid">
            <div className="metric">
              <MapPin size={32} color="#3b82f6" />
              <h3>{(distance / 1000).toFixed(2)}</h3>
              <span>Kilometers</span>
            </div>
            
            <div className="metric">
              <Activity size={32} color="#8b5cf6" />
              <h3>{formatTime(time)}</h3>
              <span>Time (MM:SS)</span>
            </div>
            
            <div className="metric">
              <Flame size={32} color="#f59e0b" />
              <h3>{Math.floor(calories)}</h3>
              <span>Calories</span>
            </div>
          </div>

          <div className="controls">
            {!isTracking ? (
              <button className="btn btn-primary btn-lg w-100" onClick={startTracking}>
                <Play size={24} /> Start Run
              </button>
            ) : (
              <button className="btn btn-danger btn-lg w-100" onClick={stopTracking}>
                <Square size={24} /> Stop & Save
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RunningTracker;

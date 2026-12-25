// Rhythmic peak-and-valley step counter using gravity-filtered accelerometer magnitude.
// Tuned for real walking/running (~0.18G–1.05G smooth rhythmic peaks at 0.85–3.2 Hz)
// while rejecting stationary hand shaking (erratic intervals, high-G spikes, or <4 strides).

export function createStepDetector({ onStepCount, onCadence } = {}) {
  let stepCount = 0;
  let lastStepTime = 0;
  let lastIntervalMs = 0;
  let active = false;

  // Exponential moving averages for gravity baseline and noise smoothing
  let gravityAvg = 1.0;
  let gravityInitialized = false;
  let smoothed = 0;
  let armed = true; // true after signal dips below valley threshold
  let consecutiveCadenceHits = 0;

  const GRAVITY_ALPHA = 0.08;
  const SMOOTH_ALPHA = 0.35;
  const PEAK_THRESHOLD = 0.14;     // G above gravity baseline (gentle walking ~0.14-0.45G)
  const VALLEY_THRESHOLD = -0.05;  // G below baseline to re-arm next step
  const SHAKE_REJECT_G = 1.25;     // Reject violent hand-shake spikes
  const MIN_STEP_INTERVAL_MS = 300;
  const MAX_CADENCE_GAP_MS = 1300;
  const MIN_CONFIRM_STRIDES = 2;   // Require 2 steady strides so short walks count while rejecting single pickups

  function processSample(x, y, z, now = Date.now()) {
    if (x == null || y == null || z == null) return stepCount;

    const rawMag = Math.sqrt(x * x + y * y + z * z);
    const magnitude = rawMag > 5 ? rawMag / 9.80665 : rawMag;

    // Seed gravity baseline on first sample to avoid startup false peaks
    if (!gravityInitialized) {
      gravityAvg = magnitude;
      gravityInitialized = true;
      return stepCount;
    }

    // Track slow gravity baseline (~1G) and high-pass linear acceleration
    gravityAvg = gravityAvg * (1 - GRAVITY_ALPHA) + magnitude * GRAVITY_ALPHA;
    const linearAcc = magnitude - gravityAvg;
    smoothed = smoothed * (1 - SMOOTH_ALPHA) + linearAcc * SMOOTH_ALPHA;

    // Reject violent shaking spikes
    if (Math.abs(linearAcc) > SHAKE_REJECT_G) {
      armed = false;
      consecutiveCadenceHits = 0;
      lastIntervalMs = 0;
      return stepCount;
    }

    // Re-arm on negative valley between strides
    if (!armed && smoothed < VALLEY_THRESHOLD) {
      armed = true;
    }

    // Detect rhythmic walking peak
    if (armed && smoothed > PEAK_THRESHOLD && now - lastStepTime > MIN_STEP_INTERVAL_MS) {
      const intervalMs = lastStepTime > 0 ? now - lastStepTime : 0;
      const withinCadence = intervalMs > 0 && intervalMs <= MAX_CADENCE_GAP_MS;

      // Check rhythm consistency: real walking has steady step intervals (erratic shaking varies wildly)
      const isConsistentRhythm =
        !lastIntervalMs ||
        Math.abs(intervalMs - lastIntervalMs) <= Math.max(220, lastIntervalMs * 0.45);

      if (withinCadence && isConsistentRhythm) {
        consecutiveCadenceHits += 1;
        lastIntervalMs = intervalMs;
      } else {
        consecutiveCadenceHits = 1;
        lastIntervalMs = 0;
      }

      lastStepTime = now;
      armed = false;

      // Require MIN_CONFIRM_STRIDES rhythmic strides to filter out shaking / pickups
      if (consecutiveCadenceHits >= MIN_CONFIRM_STRIDES) {
        const deltaSteps = consecutiveCadenceHits === MIN_CONFIRM_STRIDES ? MIN_CONFIRM_STRIDES : 1;
        stepCount += deltaSteps;
        if (typeof onCadence === 'function' && intervalMs > 0) {
          onCadence(1000 / intervalMs);
        }
        if (typeof onStepCount === 'function') {
          onStepCount(stepCount, deltaSteps);
        }
      }
    }

    return stepCount;
  }

  function handleMotion(event) {
    if (!active) return;
    const { x, y, z } = event.accelerationIncludingGravity || {};
    processSample(x, y, z, Date.now());
  }

  async function start() {
    active = true;
    // iOS 13+ requires an explicit permission prompt triggered by a user gesture
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const state = await DeviceMotionEvent.requestPermission();
        if (state !== 'granted') {
          active = false;
          throw new Error('Motion permission denied');
        }
      } catch (e) {
        active = false;
        throw e;
      }
    }
    window.addEventListener('devicemotion', handleMotion);
  }

  function stop() {
    active = false;
    window.removeEventListener('devicemotion', handleMotion);
  }

  function getCount() {
    return stepCount;
  }

  return { start, stop, getCount, processSample };
}

export default createStepDetector;

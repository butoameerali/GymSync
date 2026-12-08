// Rhythmic peak-and-valley step counter using gravity-filtered accelerometer magnitude.
// Tuned for pocket walking (~0.16G–0.65G smooth peaks at 1.2–2.8 Hz) while rejecting
// high-frequency hand shaking (>1.35G spikes or non-rhythmic bursts).

export function createStepDetector({ onStepCount }) {
  let stepCount = 0;
  let lastStepTime = 0;
  let active = false;

  // Exponential moving averages for gravity baseline and noise smoothing
  let gravityAvg = 1.0;
  let smoothed = 0;
  let armed = true; // true after signal dips below valley threshold
  let consecutiveCadenceHits = 0;

  const GRAVITY_ALPHA = 0.08;
  const SMOOTH_ALPHA = 0.35;
  const PEAK_THRESHOLD = 0.16;     // G above gravity baseline (pocket walking ~0.18-0.45G)
  const VALLEY_THRESHOLD = -0.05;  // G below baseline to re-arm next step
  const SHAKE_REJECT_G = 1.35;     // Reject violent hand-shake spikes
  const MIN_STEP_INTERVAL_MS = 280;
  const MAX_CADENCE_GAP_MS = 1400;

  function processSample(x, y, z, now = Date.now()) {
    if (x == null || y == null || z == null) return stepCount;

    const rawMag = Math.sqrt(x * x + y * y + z * z);
    const magnitude = rawMag > 5 ? rawMag / 9.80665 : rawMag;

    // Track slow gravity baseline (~1G) and high-pass linear acceleration
    gravityAvg = gravityAvg * (1 - GRAVITY_ALPHA) + magnitude * GRAVITY_ALPHA;
    const linearAcc = magnitude - gravityAvg;
    smoothed = smoothed * (1 - SMOOTH_ALPHA) + linearAcc * SMOOTH_ALPHA;

    // Reject violent shaking spikes
    if (Math.abs(linearAcc) > SHAKE_REJECT_G) {
      armed = false;
      consecutiveCadenceHits = 0;
      return stepCount;
    }

    // Re-arm on negative valley between strides
    if (!armed && smoothed < VALLEY_THRESHOLD) {
      armed = true;
    }

    // Detect rhythmic walking peak
    if (armed && smoothed > PEAK_THRESHOLD && now - lastStepTime > MIN_STEP_INTERVAL_MS) {
      const withinCadence = lastStepTime > 0 && now - lastStepTime <= MAX_CADENCE_GAP_MS;
      consecutiveCadenceHits = withinCadence ? consecutiveCadenceHits + 1 : 1;
      lastStepTime = now;
      armed = false;

      // Require 2 rhythmic strides to filter out isolated bumps/pickups
      if (consecutiveCadenceHits >= 2) {
        stepCount += consecutiveCadenceHits === 2 ? 2 : 1;
        if (typeof onStepCount === 'function') {
          onStepCount(stepCount);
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

// Local-first NEAT (Non-Exercise Activity Thermogenesis) storage & daily aggregation helper

const NEAT_ENABLED_KEY = 'gymsync_neat_enabled';
const CLOUD_BACKUP_KEY = 'gymsync_cloud_backup';
const NEAT_CHECKPOINT_KEY = 'gymsync_neat_checkpoint_config';

const DEFAULT_CHECKPOINT_CONFIG = {
  enabled: false,   // OFF by default; user can turn ON to configure custom interval
  mode: 'distance', // 'distance' | 'time'
  value: 500,       // default: 500 meters
  unit: 'm',        // 'm' | 'km' | 'sec' | 'min'
};

export const getNeatCheckpointConfig = () => {
  try {
    const raw = localStorage.getItem(NEAT_CHECKPOINT_KEY);
    if (!raw) return { ...DEFAULT_CHECKPOINT_CONFIG };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_CHECKPOINT_CONFIG };
    const enabled = parsed.enabled === true;
    const mode = parsed.mode === 'time' ? 'time' : 'distance';
    const unit = mode === 'time'
      ? (parsed.unit === 'min' ? 'min' : 'sec')
      : (parsed.unit === 'km' ? 'km' : 'm');
    const value = Math.max(1, Number(parsed.value) || (mode === 'time' ? 60 : 500));
    return { enabled, mode, value, unit };
  } catch {
    return { ...DEFAULT_CHECKPOINT_CONFIG };
  }
};

export const setNeatCheckpointConfig = (config) => {
  const enabled = config?.enabled === true;
  const mode = config?.mode === 'time' ? 'time' : 'distance';
  const unit = mode === 'time'
    ? (config?.unit === 'min' ? 'min' : 'sec')
    : (config?.unit === 'km' ? 'km' : 'm');
  const value = Math.max(1, Number(config?.value) || (mode === 'time' ? 60 : 500));
  const next = { enabled, mode, value, unit };
  localStorage.setItem(NEAT_CHECKPOINT_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event('gymsync-neat-updated'));
  return next;
};

export const getCheckpointThreshold = (config = getNeatCheckpointConfig()) => {
  if (!config?.enabled) return 0;
  if (config.mode === 'time') {
    return config.unit === 'min' ? config.value * 60 : config.value;
  }
  return config.unit === 'km' ? config.value * 1000 : config.value;
};

const getUserKey = () => {
  const name = localStorage.getItem('gymsync_user_name') || 'Guest_User';
  return name.replace(/\s+/g, '_');
};

const getRecordsStorageKey = () => `gymsync_neat_records_${getUserKey()}`;

export const getTodayDateKey = () => new Date().toLocaleDateString('en-CA');

export const isNeatEnabled = () => {
  return localStorage.getItem(NEAT_ENABLED_KEY) === 'true';
};

export const setNeatEnabled = (enabled) => {
  localStorage.setItem(NEAT_ENABLED_KEY, enabled ? 'true' : 'false');
  window.dispatchEvent(new Event('gymsync-neat-updated'));
};

export const isCloudBackupEnabled = () => {
  const role = (localStorage.getItem('gymsync_role') || '').toLowerCase();
  const token = localStorage.getItem('gymsync_token');
  if (!token || role === 'guest') return false;
  const saved = localStorage.getItem(CLOUD_BACKUP_KEY);
  return saved === 'true';
};

export const setCloudBackupEnabled = (enabled) => {
  localStorage.setItem(CLOUD_BACKUP_KEY, enabled ? 'true' : 'false');
};

export const getAllNeatRecordsMap = () => {
  try {
    const raw = localStorage.getItem(getRecordsStorageKey());
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const getTodayNeatRecord = () => {
  const today = getTodayDateKey();
  const map = getAllNeatRecordsMap();
  return (
    map[today] || {
      date: today,
      steps: 0,
      distanceMeters: 0,
      durationSeconds: 0,
      caloriesBurned: 0,
      sessions: [],
    }
  );
};

export const getAllNeatHistory = () => {
  const map = getAllNeatRecordsMap();
  return Object.values(map).sort((a, b) => String(b.date).localeCompare(String(a.date)));
};

export const saveNeatSession = ({
  mode = 'walk',
  distanceMeters = 0,
  steps = 0,
  durationSeconds = 0,
  caloriesBurned = 0,
  routePoints = [],
  checkpoints = [],
  checkpointConfig = null,
  startedAt,
  endedAt,
}) => {
  const today = getTodayDateKey();
  const map = getAllNeatRecordsMap();
  const existing = map[today] || {
    date: today,
    steps: 0,
    distanceMeters: 0,
    durationSeconds: 0,
    caloriesBurned: 0,
    sessions: [],
  };

  const session = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    mode,
    distanceMeters: Math.round(distanceMeters),
    steps: Math.round(steps),
    durationSeconds: Math.round(durationSeconds),
    caloriesBurned: Math.round(caloriesBurned),
    routePoints: Array.isArray(routePoints) ? routePoints.slice(-150) : [],
    checkpoints: Array.isArray(checkpoints) ? checkpoints.slice(-100) : [],
    checkpointConfig: checkpointConfig || getNeatCheckpointConfig(),
    startedAt: startedAt || new Date().toISOString(),
    endedAt: endedAt || new Date().toISOString(),
  };

  const updatedToday = {
    date: today,
    steps: (existing.steps || 0) + session.steps,
    distanceMeters: (existing.distanceMeters || 0) + session.distanceMeters,
    durationSeconds: (existing.durationSeconds || 0) + session.durationSeconds,
    caloriesBurned: (existing.caloriesBurned || 0) + session.caloriesBurned,
    sessions: [session, ...(existing.sessions || [])],
  };

  map[today] = updatedToday;
  localStorage.setItem(getRecordsStorageKey(), JSON.stringify(map));
  window.dispatchEvent(new Event('gymsync-neat-updated'));

  // Optional cloud backup only when logged in and backup is enabled (never for guests)
  if (isCloudBackupEnabled()) {
    const token = localStorage.getItem('gymsync_token');
    const distanceKm = Number((session.distanceMeters / 1000).toFixed(2));
    const activeMinutes = Math.max(1, Math.round(session.durationSeconds / 60));
    fetch('/api/activity/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        date: today,
        stepsDelta: session.steps,
        distanceKmDelta: distanceKm,
        activeMinutesDelta: activeMinutes,
      }),
    }).catch((err) => console.warn('NEAT cloud backup warning:', err));
  }

  return { session, todayRecord: updatedToday };
};

export const formatDuration = (totalSeconds = 0) => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  if (hrs > 0) {
    return `${hrs}h ${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export const formatDistance = (meters = 0) => {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
};

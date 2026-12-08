/**
 * Offline Storage Utility for GymSync
 * Caches up to 100 exercises in LocalStorage for offline access.
 */

const EXERCISE_KEY = 'gymsync_offline_exercises';
const MAX_EXERCISES = 100;

export const saveExerciseProgress = (exerciseName, reps, calories) => {
  try {
    let history = JSON.parse(localStorage.getItem(EXERCISE_KEY)) || [];
    
    const newEntry = {
      id: Date.now(),
      date: new Date().toISOString(),
      exercise: exerciseName,
      reps,
      calories,
      synced: false // Flag to check if we need to send to backend later
    };

    history.unshift(newEntry); // Add to beginning

    // Keep only the latest 100
    if (history.length > MAX_EXERCISES) {
      history = history.slice(0, MAX_EXERCISES);
    }

    localStorage.setItem(EXERCISE_KEY, JSON.stringify(history));
    return true;
  } catch (error) {
    console.error("Failed to save offline data", error);
    return false;
  }
};

export const getOfflineExercises = () => {
  try {
    return JSON.parse(localStorage.getItem(EXERCISE_KEY)) || [];
  } catch (error) {
    console.error("Failed to retrieve offline data", error);
    return [];
  }
};

export const syncWithBackend = async () => {
  const rawHistory = getOfflineExercises();
  const history = Array.isArray(rawHistory) ? rawHistory : [];
  const unsynced = history.filter(item => item && !item.synced);
  
  if (unsynced.length === 0) return;

  const token = localStorage.getItem('gymsync_token');
  if (token) {
    const todayStr = new Date().toISOString().split('T')[0];
    for (const item of unsynced) {
      try {
        await fetch('/api/activity/log-workout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            date: todayStr,
            exerciseName: item.exercise,
            sets: 1,
            reps: item.reps || 1,
            caloriesBurned: item.calories || 20,
            mode: 'manual'
          })
        });
      } catch (err) {
        console.warn('Failed to sync workout item:', err);
      }
    }
  }

  const updatedHistory = history.map(item => ({ ...item, synced: true }));
  localStorage.setItem(EXERCISE_KEY, JSON.stringify(updatedHistory));
};

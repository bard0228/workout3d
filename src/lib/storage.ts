import type { ActiveWorkoutV2, ExerciseV2, HistoryEntryV2 } from '../types';

const KEYS = {
  EXERCISES: 'workout3d_v2_exercises',
  HISTORY: 'workout3d_v2_history',
  ACTIVE_WORKOUT: 'workout3d_v2_active_workout',
} as const;

export function loadExercises(fallback: ExerciseV2[]): ExerciseV2[] {
  try {
    const raw = localStorage.getItem(KEYS.EXERCISES);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveExercises(list: ExerciseV2[]): void {
  try {
    localStorage.setItem(KEYS.EXERCISES, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadHistory(fallback: HistoryEntryV2[]): HistoryEntryV2[] {
  try {
    const raw = localStorage.getItem(KEYS.HISTORY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveHistory(list: HistoryEntryV2[]): void {
  try {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveWorkout(): ActiveWorkoutV2 | null {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_WORKOUT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveWorkoutV2;
    if (!parsed || !parsed.entries || !Array.isArray(parsed.order) || parsed.order.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveWorkout(workout: ActiveWorkoutV2 | null): void {
  try {
    if (!workout) {
      localStorage.removeItem(KEYS.ACTIVE_WORKOUT);
      return;
    }
    localStorage.setItem(KEYS.ACTIVE_WORKOUT, JSON.stringify(workout));
  } catch {
    // Ignore storage quota errors
  }
}

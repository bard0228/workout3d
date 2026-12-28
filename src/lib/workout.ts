import type { SetDataV2, WeightUnit } from '../types';
import { ymdTaipei } from './date';

export const KG_TO_LB = 2.20462262;
export const LB_TO_KG = 0.45359237;

export const calculateSetVolume = (s: SetDataV2, targetUnit: WeightUnit, isDuration: boolean): number => {
  if (s.isWarmup === true) return 0;

  const setUnit = s.weightUnit || 'kg';
  let weight = Number(s.weight) || 0;
  let dWeight = Number(s.dropWeight) || 0;

  if (setUnit !== targetUnit) {
    if (targetUnit === 'kg') {
      weight *= LB_TO_KG;
      dWeight *= LB_TO_KG;
    } else {
      weight *= KG_TO_LB;
      dWeight *= KG_TO_LB;
    }
  }

  let reps = Number(s.reps) || 0;
  let dReps = Number(s.dropReps) || 0;
  if (isDuration && s.repsUnit === 'min') {
    reps *= 60;
    dReps *= 60;
  }

  let vol = weight * reps;
  if (s.isDropSet && s.dropWeight && s.dropReps) {
    vol += dWeight * dReps;
  }
  return vol;
};

export const calculateTotalVolume = (sets: SetDataV2[], targetUnit: WeightUnit, isDuration: boolean): number => {
  const total = sets.reduce((acc, s) => acc + calculateSetVolume(s, targetUnit, isDuration), 0);
  return Math.round(total * 10) / 10;
};

export const getRecommendedCategory = (
  history: { date: string; exerciseName: string }[],
  exercises: { name: string; category: string }[],
  now: Date = new Date()
): string => {
  const targetCategories = ['胸部', '背部', '腿部'];
  const exerciseToCategory = new Map<string, string>();
  exercises.forEach(ex => exerciseToCategory.set(ex.name.trim(), ex.category));

  const today = ymdTaipei(now);
  const uniqueDates = Array.from(new Set(history.map(h => h.date)))
    .filter(date => date !== today)
    .sort((a, b) => b.localeCompare(a));

  const lastTwoTargetSessions: string[][] = [];
  for (const date of uniqueDates) {
    const entries = history.filter(h => h.date === date);
    const sessionTargets = Array.from(
      new Set(
        entries
          .map(e => exerciseToCategory.get(e.exerciseName.trim()))
          .filter((cat): cat is string => !!cat && targetCategories.includes(cat))
      )
    );
    if (sessionTargets.length > 0) {
      lastTwoTargetSessions.push(sessionTargets);
      if (lastTwoTargetSessions.length === 2) break;
    }
  }

  if (lastTwoTargetSessions.length === 2) {
    const combined = new Set([...lastTwoTargetSessions[0], ...lastTwoTargetSessions[1]]);
    if (combined.size >= 2) {
      const remaining = targetCategories.filter(c => !combined.has(c));
      return remaining[0] || targetCategories[0];
    }
    const trained = Array.from(combined)[0];
    return targetCategories.find(c => c !== trained) || targetCategories[0];
  }

  if (lastTwoTargetSessions.length === 1) {
    const trained = lastTwoTargetSessions[0];
    return targetCategories.find(c => !trained.includes(c)) || targetCategories[0];
  }

  return targetCategories[0];
};

/**
 * Reorder exercises by applying new relative ordering of `orderedVisibleIds`
 * while keeping non-visible exercises in their existing slots and normalizing sortOrder.
 */
export const reorderExercisesByIds = <T extends { id: string; sortOrder?: number; updatedAt?: number }>(
  exercises: T[],
  orderedVisibleIds: string[]
): T[] => {
  if (orderedVisibleIds.length <= 1) return exercises;
  const visibleSet = new Set(orderedVisibleIds);
  const byId = new Map(exercises.map(e => [e.id, e]));
  let cursor = 0;
  const now = Date.now();
  return exercises
    .map(item => {
      if (!visibleSet.has(item.id)) return item;
      const nextId = orderedVisibleIds[cursor++];
      return byId.get(nextId) || item;
    })
    .map((item, idx) => ({
      ...item,
      sortOrder: idx,
      updatedAt: visibleSet.has(item.id) ? now : item.updatedAt,
    }));
};


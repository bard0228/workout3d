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

export interface LastExerciseDefaults {
  weightInput: string;
  repsInput: string;
  dropWeightInput: string;
  dropRepsInput: string;
  isDropSet: boolean;
  weightUnit: WeightUnit;
  rir: number;
}

/**
 * Returns the weight, reps, and drop-set defaults from the most recent non-deleted
 * history entry for `exercise`. Falls back to all `'0'` when no prior record exists.
 */
export function getLastExerciseDefaults(
  exercise: { id: string; name: string },
  history: {
    exerciseId: string;
    exerciseName: string;
    date: string;
    updatedAt?: number;
    deletedAt?: number | null;
    detailedSets: SetDataV2[];
  }[]
): LastExerciseDefaults {
  const nameKey = exercise.name.trim();
  const matched = history
    .filter(
      h =>
        !h.deletedAt &&
        h.detailedSets.length > 0 &&
        (h.exerciseId === exercise.id || h.exerciseName.trim() === nameKey)
    )
    .sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0));

  if (matched.length === 0) {
    return {
      weightInput: '0',
      repsInput: '0',
      dropWeightInput: '0',
      dropRepsInput: '0',
      isDropSet: false,
      weightUnit: 'kg',
      rir: 2,
    };
  }

  const latestSets = matched[0].detailedSets;
  const workingSets = latestSets.filter(s => !s.isWarmup);
  const refSet = (workingSets.length > 0 ? workingSets : latestSets)[
    (workingSets.length > 0 ? workingSets : latestSets).length - 1
  ];
  const dropSets = latestSets.filter(s => s.isDropSet);
  const lastDrop = dropSets.length > 0 ? dropSets[dropSets.length - 1] : null;

  return {
    weightInput: String(refSet.weight ?? 0),
    repsInput: String(refSet.reps ?? 0),
    dropWeightInput: String(lastDrop?.dropWeight ?? 0),
    dropRepsInput: String(lastDrop?.dropReps ?? 0),
    isDropSet: Boolean(refSet.isDropSet),
    weightUnit: refSet.weightUnit || 'kg',
    rir: typeof refSet.rir === 'number' ? refSet.rir : 2,
  };
}

export interface PreviousExerciseSummary {
  bestText: string | null;
  lastVolumeText: string | null;
}

export function getPreviousExerciseSummary(
  exercise: { id: string; name: string },
  history: {
    exerciseId: string;
    exerciseName: string;
    date: string;
    updatedAt?: number;
    deletedAt?: number | null;
    detailedSets: SetDataV2[];
  }[],
  targetUnit: WeightUnit,
  isDuration: boolean
): PreviousExerciseSummary {
  const nameKey = exercise.name.trim();
  const matched = history
    .filter(
      h =>
        !h.deletedAt &&
        h.detailedSets.length > 0 &&
        (h.exerciseId === exercise.id || h.exerciseName.trim() === nameKey)
    )
    .sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0));

  if (matched.length === 0) {
    return { bestText: null, lastVolumeText: null };
  }

  let best: { weight: number; reps: number; rir?: number | null; unit: string } | null = null;
  for (const h of matched) {
    for (const s of h.detailedSets) {
      if (s.isWarmup) continue;
      if (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps)) {
        best = { weight: s.weight, reps: s.reps, rir: s.rir, unit: s.weightUnit || 'kg' };
      }
    }
  }

  const bestText = best
    ? `${best.weight} ${best.unit} × ${best.reps}${best.rir != null ? ` RIR${best.rir >= 5 ? '5+' : best.rir}` : ''}`
    : null;

  const lastVol = calculateTotalVolume(matched[0].detailedSets, targetUnit, isDuration);
  const lastVolumeText = `${lastVol.toLocaleString()} ${targetUnit}`;

  return { bestText, lastVolumeText };
}

export function sortExercisesByFrequency<T extends { id: string; name: string; sortOrder?: number }>(
  exercises: T[],
  history: {
    exerciseId: string;
    exerciseName: string;
    deletedAt?: number | null;
  }[]
): T[] {
  const countById = new Map<string, number>();
  const countByName = new Map<string, number>();

  for (const h of history) {
    if (h.deletedAt) continue;
    if (h.exerciseId) {
      countById.set(h.exerciseId, (countById.get(h.exerciseId) || 0) + 1);
    }
    const nameKey = h.exerciseName.trim();
    if (nameKey) {
      countByName.set(nameKey, (countByName.get(nameKey) || 0) + 1);
    }
  }

  const getCount = (ex: T) => {
    const byId = countById.get(ex.id) || 0;
    const byName = countByName.get(ex.name.trim()) || 0;
    return Math.max(byId, byName);
  };

  return [...exercises].sort((a, b) => {
    const diff = getCount(b) - getCount(a);
    if (diff !== 0) return diff;
    return (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999);
  });
}

import type { ExerciseV2, HistoryEntryV2, SetDataV2 } from '../types';
import { LB_TO_KG } from './workout';
import { weekRangeTaipei } from './date';
import { BAR_COLORS, getMusclePose } from './muscles';

/** e1RM (Epley): effective reps = reps + rir (excludes warmup, normalizes lb -> kg) */
export const setE1RMkg = (s: SetDataV2): number | null => {
  if (s.isWarmup) return null;
  const w = (Number(s.weight) || 0) * ((s.weightUnit || 'kg') === 'lb' ? LB_TO_KG : 1);
  const reps = (Number(s.reps) || 0) + (typeof s.rir === 'number' ? s.rir : 0);
  if (w <= 0 || reps <= 0) return null;
  return reps === 1 ? w : w * (1 + reps / 30);
};

export const e1rmSeries = (history: HistoryEntryV2[], exName: string) => {
  const byDate: Record<string, number> = {};
  history.forEach(h => {
    if (h.deletedAt || h.exerciseName !== exName) return;
    h.detailedSets.forEach(s => {
      const v = setE1RMkg(s);
      if (v !== null && (!(h.date in byDate) || v > byDate[h.date])) byDate[h.date] = v;
    });
  });
  return Object.entries(byDate)
    .map(([date, weight]) => ({ date, weight: Math.round(weight * 10) / 10 }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

export const isStagnant = (history: HistoryEntryV2[], ex: ExerciseV2): boolean => {
  if (ex.mode === 'DURATION') return false;
  const s = e1rmSeries(history, ex.name);
  if (s.length < 4) return false;
  const prevBest = Math.max(...s.slice(0, -3).map(x => x.weight));
  return s.slice(-3).every(x => x.weight <= prevBest + 0.05);
};

export interface WeeklyMuscleRow {
  id: string;
  label: string;
  sets: number;
  color: string;
  pose: ReturnType<typeof getMusclePose>;
}

/** ADR-02: Weekly effective sets using continuous share (0.2 - 1.0) in Asia/Taipei Mon-Sun */
export const weeklyMuscleSetsV2 = (
  history: HistoryEntryV2[],
  exercises: ExerciseV2[],
  weekOffset = 0,
  now: Date = new Date()
) => {
  const { from, toInclusive, toExclusive } = weekRangeTaipei(weekOffset, now);
  const exById = new Map(exercises.map(e => [e.id, e]));
  const exByName = new Map(exercises.map(e => [e.name, e]));
  const totals = new Map<string, { id: string; label: string; sets: number }>();
  const trainedDays = new Set<string>();

  history.forEach(h => {
    if (h.deletedAt || h.date < from || h.date >= toExclusive) return;
    const nonWarmup = h.detailedSets.filter(s => !s.isWarmup).length;
    if (!nonWarmup) return;
    trainedDays.add(h.date);

    const ex = exById.get(h.exerciseId) || exByName.get(h.exerciseName);
    if (!ex) return;
    ex.muscles.forEach(m => {
      const prev = totals.get(m.id) || { id: m.id, label: m.label, sets: 0 };
      prev.sets = Math.round((prev.sets + nonWarmup * m.share) * 10) / 10;
      totals.set(m.id, prev);
    });
  });

  const rows: WeeklyMuscleRow[] = Array.from(totals.values())
    .filter(r => r.sets > 0)
    .sort((a, b) => b.sets - a.sets)
    .map((r, idx) => ({
      ...r,
      color: BAR_COLORS[idx % BAR_COLORS.length],
      pose: getMusclePose(r.label),
    }));

  return {
    from,
    to: toInclusive,
    daysCount: trainedDays.size,
    rows,
  };
};

import type { ExerciseV2, HistoryEntryV2, MuscleCategory, MuscleWeight, RecordMode, SetDataV2 } from '../types';
import { buildMapped101Exercises, clipToMuscleWeights, getCatalogClip } from '../data/catalog';
import { getMuscleLabelZh } from './muscles';
import { ymdTaipei } from './date';

const VALID_CATS = new Set<MuscleCategory>(['胸部', '背部', '腿部', '肩膀', '手臂', '其他']);

const LEGACY_MUSCLE_TO_22: Record<string, string> = {
  chest: 'Chest',
  upper_chest: 'Chest',
  lats: 'Lats',
  upper_back: 'Upper Back',
  back: 'Lats',
  traps: 'Traps',
  lower_back: 'Lower Back',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  adductors: 'Adductors',
  abductors: 'Abductors',
  hip_flexors: 'Hip Flexors',
  front_delts: 'Front Delts',
  side_delts: 'Side Delts',
  rear_delts: 'Rear Delts',
  shoulders: 'Side Delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  core: 'Core',
};

function normalizeCategory(raw: unknown): MuscleCategory {
  if (typeof raw === 'string' && VALID_CATS.has(raw as MuscleCategory)) {
    return raw as MuscleCategory;
  }
  return '其他';
}

function normalizeTimestamp(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function fallbackMusclesFromLegacy(primary?: unknown, secondary?: unknown): MuscleWeight[] {
  const out: MuscleWeight[] = [];
  const seen = new Set<string>();
  const addList = (arr: unknown, share: number) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (typeof item !== 'string') continue;
      const mapped = LEGACY_MUSCLE_TO_22[item.toLowerCase()] || item;
      if (seen.has(mapped)) continue;
      seen.add(mapped);
      out.push({ id: mapped, label: getMuscleLabelZh(mapped), share });
    }
  };
  addList(primary, 1.0);
  addList(secondary, 0.5);
  return out.length > 0 ? out : [{ id: 'Core', label: '核心肌群', share: 1.0 }];
}

export interface MigrationResult {
  exercises: ExerciseV2[];
  history: HistoryEntryV2[];
  matched3DCount: number;
  sourceVersion: 'v2' | 'legacy';
}

/**
 * Parse either a workout3d v2 backup JSON or a legacy pro_fit_backup_*.json,
 * automatically applying the 101-exercise 3D mapping table + 22-muscle share weights
 * while preserving user equipment photos and full per-set workout history.
 */
export function parseAndMigrateBackupJson(rawText: string): MigrationResult {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('備份檔案格式錯誤（非有效 JSON 物件）');
  }

  const rawExercises = Array.isArray(parsed.exercises) ? parsed.exercises : [];
  const rawHistory = Array.isArray(parsed.history) ? parsed.history : [];
  if (rawExercises.length === 0 && rawHistory.length === 0) {
    throw new Error('備份檔案中找不到 exercises 或 history 資料');
  }

  const isV2 = parsed.schemaVersion === 2 || parsed.version === 'workout3d-v2';
  const mapped101 = buildMapped101Exercises();
  const mappedByName = new Map<string, ExerciseV2>();
  for (const ex of mapped101) {
    mappedByName.set(ex.name.trim(), ex);
  }

  let matched3DCount = 0;
  const exercises: ExerciseV2[] = [];
  const exerciseByName = new Map<string, ExerciseV2>();

  rawExercises.forEach((rawItem, idx) => {
    if (!rawItem || typeof rawItem !== 'object') return;
    const item = rawItem as Record<string, unknown>;
    const name = String(item.name || '').trim();
    if (!name) return;

    const mapped = mappedByName.get(name);
    if (mapped) matched3DCount += 1;

    const existingClipId = typeof item.clipId === 'string' && item.clipId ? item.clipId : undefined;
    const clipId = existingClipId || mapped?.clipId || 'bodyweight-squat';
    const clipMeta = getCatalogClip(clipId);

    let muscles: MuscleWeight[];
    if (Array.isArray(item.muscles) && item.muscles.length > 0) {
      muscles = (item.muscles as MuscleWeight[]).map(m => ({
        id: m.id,
        label: m.label || getMuscleLabelZh(m.id),
        share: typeof m.share === 'number' ? m.share : 1.0,
      }));
    } else if (mapped) {
      muscles = mapped.muscles;
    } else if (existingClipId && clipMeta) {
      muscles = clipToMuscleWeights(existingClipId);
    } else {
      muscles = fallbackMusclesFromLegacy(item.primaryMuscles, item.secondaryMuscles);
    }

    const mode: RecordMode = item.mode === 'DURATION' ? 'DURATION' : 'REPS';
    const photo =
      typeof item.photo === 'string' && item.photo
        ? item.photo
        : typeof item.image === 'string' && item.image
          ? item.image
          : undefined;

    const exV2: ExerciseV2 = {
      id: typeof item.id === 'string' && item.id ? item.id : `ex_mig_${idx}`,
      name,
      category: normalizeCategory(item.category ?? mapped?.category),
      mode,
      defaultRestSec:
        typeof item.defaultRestSec === 'number' && item.defaultRestSec >= 15
          ? item.defaultRestSec
          : 90,
      clipId,
      mistakeLabel:
        typeof item.mistakeLabel === 'string'
          ? item.mistakeLabel
          : mapped?.mistakeLabel || clipMeta?.mistakes?.[0]?.label,
      muscles,
      photo,
      sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : idx,
      updatedAt: normalizeTimestamp(item.updatedAt),
      deletedAt: typeof item.deletedAt === 'number' ? item.deletedAt : undefined,
    };

    exercises.push(exV2);
    exerciseByName.set(name, exV2);
  });

  const history: HistoryEntryV2[] = [];
  rawHistory.forEach((rawItem, idx) => {
    if (!rawItem || typeof rawItem !== 'object') return;
    const item = rawItem as Record<string, unknown>;
    const date = typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.date)
      ? item.date.slice(0, 10)
      : ymdTaipei();
    const exerciseName = String(item.exerciseName || '').trim();
    if (!exerciseName) return;

    const linkedEx = exerciseByName.get(exerciseName) || mappedByName.get(exerciseName);
    const rawSets = Array.isArray(item.detailedSets) ? item.detailedSets : [];
    const detailedSets: SetDataV2[] = rawSets
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .map((s, sIdx) => ({
        id: typeof s.id === 'string' && s.id ? s.id : `s_${idx}_${sIdx}`,
        weight: Number(s.weight) || 0,
        reps: Number(s.reps) || 0,
        rir: typeof s.rir === 'number' ? s.rir : s.rir === null ? null : 2,
        isWarmup: Boolean(s.isWarmup),
        isDropSet: Boolean(s.isDropSet),
        dropWeight: typeof s.dropWeight === 'number' ? s.dropWeight : undefined,
        dropReps: typeof s.dropReps === 'number' ? s.dropReps : undefined,
        weightUnit: s.weightUnit === 'lb' ? 'lb' : 'kg',
        repsUnit: s.repsUnit === 'min' ? 'min' : s.repsUnit === 'sec' ? 'sec' : undefined,
        restTime: typeof s.restTime === 'number' ? s.restTime : undefined,
      }));

    if (detailedSets.length === 0) return;

    const lastRaw = rawSets[rawSets.length - 1] as Record<string, unknown> | undefined;
    history.push({
      id: typeof item.id === 'string' && item.id ? item.id : `h_mig_${idx}`,
      date,
      exerciseId:
        typeof item.exerciseId === 'string' && item.exerciseId
          ? item.exerciseId
          : linkedEx?.id || `ex_ref_${idx}`,
      exerciseName,
      category: normalizeCategory(item.category ?? linkedEx?.category),
      detailedSets,
      updatedAt: normalizeTimestamp(item.updatedAt ?? lastRaw?.timestamp),
      deletedAt: typeof item.deletedAt === 'number' ? item.deletedAt : undefined,
    });
  });

  // Sort history newest first
  history.sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);

  return {
    exercises,
    history,
    matched3DCount,
    sourceVersion: isV2 ? 'v2' : 'legacy',
  };
}

export function buildV2BackupJson(exercises: ExerciseV2[], history: HistoryEntryV2[]): string {
  return JSON.stringify(
    {
      schemaVersion: 2,
      version: 'workout3d-v2',
      exportedAt: new Date().toISOString(),
      exercises,
      history,
    },
    null,
    2
  );
}

export function buildHistoryCsv(history: HistoryEntryV2[]): string {
  const header = ['日期', '部位', '動作名稱', '組別', '熱身組', '重量', '單位', '次數/時長', 'RIR', '遞減組'];
  const rows: string[] = [header.join(',')];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  for (const h of history) {
    if (h.deletedAt) continue;
    h.detailedSets.forEach((s, idx) => {
      rows.push(
        [
          esc(h.date),
          esc(h.category),
          esc(h.exerciseName),
          idx + 1,
          s.isWarmup ? '是' : '否',
          s.weight,
          s.weightUnit || 'kg',
          s.reps,
          s.rir ?? '',
          s.isDropSet ? `${s.dropWeight || 0}x${s.dropReps || 0}` : '',
        ].join(',')
      );
    });
  }
  // UTF-8 BOM for clean Chinese display in Excel / Numbers
  return '\uFEFF' + rows.join('\n');
}

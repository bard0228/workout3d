import catalogRaw from './catalogIndex.json';
import mappingRaw from './exercise_3d_mapping.json';
import type { ExerciseV2, MuscleCategory, MuscleWeight } from '../types';
import { getMuscleLabelZh } from '../lib/muscles';

export interface CatalogMistake {
  id: string;
  label: string;
  region: string;
}

export interface CatalogEntry {
  id: string;
  name: string;
  muscles: { name: string; share: number }[];
  mistakes: CatalogMistake[];
}

interface MappingEntry {
  id: string;
  name: string;
  category: string;
  mode?: string;
  clipId: string;
  clipName?: string;
  muscleShares?: Record<string, number | undefined>;
}

export const CATALOG_680: CatalogEntry[] = catalogRaw as CatalogEntry[];
const CATALOG_MAP = new Map<string, CatalogEntry>(CATALOG_680.map(c => [c.id, c]));

const env = (import.meta as unknown as { env?: Record<string, string | boolean> }).env || {};
export const DATA_3D_BASE_URL: string =
  (typeof env.VITE_3D_DATA_URL === 'string' && env.VITE_3D_DATA_URL) ||
  (env.DEV ? '/3d-data' : 'https://workout3d-assets-bard.web.app');

export function getCatalogClip(clipId: string | undefined): CatalogEntry | undefined {
  if (!clipId) return undefined;
  return CATALOG_MAP.get(clipId);
}

/** Converts a 3D catalog entry's native muscles into MuscleWeight[] */
export function clipToMuscleWeights(clipId: string): MuscleWeight[] {
  const clip = CATALOG_MAP.get(clipId);
  if (!clip) return [];
  return clip.muscles.map(m => ({
    id: m.name,
    label: getMuscleLabelZh(m.name),
    share: m.share,
  }));
}

/** Returns true if muscleId exists in the 3D clip's native vertex highlight groups */
export function has3DMuscleHotspot(clipId: string, muscleId: string): boolean {
  const clip = CATALOG_MAP.get(clipId);
  if (!clip) return false;
  return clip.muscles.some(m => m.name === muscleId);
}

const VALID_CATEGORIES = new Set<MuscleCategory>(['胸部', '背部', '腿部', '肩膀', '手臂', '其他']);

/** Loads all 101 mapped exercises from exercise_3d_mapping.json with 22-muscle continuous shares */
export function buildMapped101Exercises(): ExerciseV2[] {
  const now = Date.now();
  const rows = mappingRaw as unknown as MappingEntry[];
  return rows.map((row, idx) => {
    // Fix known legacy miscategorization noted in handoff.md T5
    let cat: MuscleCategory = VALID_CATEGORIES.has(row.category as MuscleCategory)
      ? (row.category as MuscleCategory)
      : '其他';
    if (row.name.includes('輔助引體向上')) cat = '背部';

    const shares = row.muscleShares || {};
    const muscles: MuscleWeight[] = Object.entries(shares).map(([mId, share]) => ({
      id: mId,
      label: getMuscleLabelZh(mId),
      share: Number(share) || 0.5,
    }));

    const clip = CATALOG_MAP.get(row.clipId);
    const finalMuscles = muscles.length > 0 ? muscles : clipToMuscleWeights(row.clipId);

    return {
      id: row.id || `ex_${idx + 1}`,
      name: row.name,
      category: cat,
      mode: row.mode === 'DURATION' ? 'DURATION' : 'REPS',
      defaultRestSec: 90,
      clipId: row.clipId,
      mistakeLabel: clip?.mistakes?.[0]?.label,
      muscles: finalMuscles.length > 0 ? finalMuscles : [{ id: 'Core', label: '核心肌群', share: 1.0 }],
      sortOrder: idx,
      updatedAt: now,
    };
  });
}

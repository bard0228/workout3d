export type CategoryId = '全部' | '胸部' | '背部' | '腿部' | '肩膀' | '手臂' | '其他';
export type MuscleCategory = Exclude<CategoryId, '全部'>;
export type RecordMode = 'REPS' | 'DURATION';
export type WeightUnit = 'kg' | 'lb';
export type MonsterPose = 'idle' | 'back' | 'chest' | 'arms' | 'shoulders' | 'legs' | 'other' | 'pull';

export interface MuscleWeight {
  id: string;
  label: string;
  share: number; // Continuous weight 0.2 - 1.0 (ADR-02)
}

export interface ExerciseV2 {
  id: string;
  name: string;
  category: MuscleCategory;
  mode: RecordMode;
  defaultRestSec: number;
  clipId: string;
  mistakeLabel?: string;
  muscles: MuscleWeight[];
  photo?: string;
  sortOrder?: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface SetDataV2 {
  id: string;
  weight: number;
  reps: number;
  rir?: number | null;
  isWarmup?: boolean;
  isDropSet: boolean;
  dropWeight?: number;
  dropReps?: number;
  weightUnit?: WeightUnit;
  repsUnit?: 'sec' | 'min';
}

export interface HistoryEntryV2 {
  id: string;
  date: string; // YYYY-MM-DD in Asia/Taipei (ADR-02)
  exerciseId: string;
  exerciseName: string;
  category: MuscleCategory;
  detailedSets: SetDataV2[];
  updatedAt: number;
  deletedAt?: number | null;
}

export interface ActiveExerciseEntryV2 {
  exerciseId: string;
  rir: number;
  isWarmup: boolean;
  isDropSet: boolean;
  weightUnit: WeightUnit;
  isDuration: boolean;
  weightInput: string;
  repsInput: string;
  dropWeightInput: string;
  dropRepsInput: string;
  logs: SetDataV2[];
  // Per-exercise independent timestamp-based rest countdown
  restEndAt: number;
  restTotal: number;
  restDrawerOpen: boolean;
}

export interface ActiveWorkoutV2 {
  startedDate: string; // YYYY-MM-DD in Asia/Taipei (cross-midnight records to start date)
  activeExerciseId: string;
  entries: Record<string, ActiveExerciseEntryV2>;
  order: string[];
  inSessionView: boolean;
}

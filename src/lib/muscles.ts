import type { MonsterPose } from '../types';

export interface StandardMuscle {
  id: string;
  label: string;
  pose: Exclude<MonsterPose, 'idle'>;
}

/** 22 standard muscles aligned with 3D dataset (ADR-02) */
export const STANDARD_MUSCLES_22: StandardMuscle[] = [
  { id: 'chest', label: '胸大肌', pose: 'chest' },
  { id: 'lats', label: '闊背肌', pose: 'back' },
  { id: 'upper_back', label: '上背肌群', pose: 'back' },
  { id: 'traps', label: '斜方肌', pose: 'back' },
  { id: 'lower_back', label: '下背豎脊肌', pose: 'back' },
  { id: 'front_delts', label: '前三角肌', pose: 'shoulders' },
  { id: 'side_delts', label: '中三角肌', pose: 'shoulders' },
  { id: 'rear_delts', label: '後三角肌', pose: 'shoulders' },
  { id: 'biceps', label: '肱二頭肌', pose: 'arms' },
  { id: 'triceps', label: '肱三頭肌', pose: 'arms' },
  { id: 'forearms', label: '前臂肌群', pose: 'arms' },
  { id: 'quads', label: '股四頭肌', pose: 'legs' },
  { id: 'hamstrings', label: '腿後腱', pose: 'legs' },
  { id: 'glutes', label: '臀大肌', pose: 'legs' },
  { id: 'glute_med', label: '臀中肌', pose: 'legs' },
  { id: 'adductors', label: '大腿內收', pose: 'legs' },
  { id: 'abductors', label: '大腿外展', pose: 'legs' },
  { id: 'calves', label: '小腿肌群', pose: 'legs' },
  { id: 'hip_flexors', label: '髖屈肌', pose: 'legs' },
  { id: 'abs', label: '腹直肌', pose: 'other' },
  { id: 'obliques', label: '腹斜肌', pose: 'other' },
  { id: 'core', label: '核心肌群', pose: 'other' },
];

export const BAR_COLORS = ['#67c5aa', '#ffe074', '#ff9c87', '#dcd0ff', '#b9dbf5', '#ffd099', '#e7dfd0'];

export function getMusclePose(labelOrId: string | null | undefined): MonsterPose {
  if (!labelOrId) return 'idle';
  const hit = STANDARD_MUSCLES_22.find(m => m.id === labelOrId || m.label === labelOrId);
  if (hit) return hit.pose;
  if (/闊背|上背|下背|豎脊|背部|背肌|斜方|菱形/.test(labelOrId)) return 'back';
  if (/胸大|胸部|上胸|下胸|胸肌/.test(labelOrId)) return 'chest';
  if (/二頭|三頭|前臂|手臂|肱/.test(labelOrId)) return 'arms';
  if (/三角|肩膀|肩部/.test(labelOrId)) return 'shoulders';
  if (/股四|臀|腿|膕|內收|外展|小腿|腓腸|比目|髖/.test(labelOrId)) return 'legs';
  return 'other';
}

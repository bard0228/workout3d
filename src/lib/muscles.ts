import type { MonsterPose } from '../types';

export interface StandardMuscle {
  id: string; // Matches exact 3D catalog muscle name
  label: string;
  pose: Exclude<MonsterPose, 'idle'>;
}

/** Exact 22 standard muscles from 3D catalog.json (ADR-02) */
export const STANDARD_MUSCLES_22: StandardMuscle[] = [
  { id: 'Chest', label: '胸大肌', pose: 'chest' },
  { id: 'Lats', label: '闊背肌', pose: 'back' },
  { id: 'Upper Back', label: '上背肌群', pose: 'back' },
  { id: 'Traps', label: '斜方肌', pose: 'back' },
  { id: 'Lower Back', label: '下背豎脊肌', pose: 'back' },
  { id: 'Front Delts', label: '前三角肌', pose: 'shoulders' },
  { id: 'Side Delts', label: '中三角肌', pose: 'shoulders' },
  { id: 'Rear Delts', label: '後三角肌', pose: 'shoulders' },
  { id: 'Biceps', label: '肱二頭肌', pose: 'arms' },
  { id: 'Triceps', label: '肱三頭肌', pose: 'arms' },
  { id: 'Forearms', label: '前臂肌群', pose: 'arms' },
  { id: 'Quads', label: '股四頭肌', pose: 'legs' },
  { id: 'Hamstrings', label: '腿後腱', pose: 'legs' },
  { id: 'Glutes', label: '臀大肌', pose: 'legs' },
  { id: 'Adductors', label: '大腿內收', pose: 'legs' },
  { id: 'Abductors', label: '大腿外展', pose: 'legs' },
  { id: 'Calves', label: '小腿肌群', pose: 'legs' },
  { id: 'Hip Flexors', label: '髖屈肌', pose: 'legs' },
  { id: 'Tibialis', label: '脛前肌', pose: 'legs' },
  { id: 'Core', label: '核心肌群', pose: 'other' },
  { id: 'Obliques', label: '腹斜肌', pose: 'other' },
  { id: 'Neck', label: '頸部肌群', pose: 'other' },
];

export const BAR_COLORS = ['#67c5aa', '#ffe074', '#ff9c87', '#dcd0ff', '#b9dbf5', '#ffd099', '#e7dfd0'];

const MUSCLE_BY_ID = new Map(STANDARD_MUSCLES_22.map(m => [m.id, m]));
const MUSCLE_BY_LOWER = new Map(STANDARD_MUSCLES_22.map(m => [m.id.toLowerCase(), m]));

export function getMuscleLabelZh(idOrLabel: string): string {
  const hit = MUSCLE_BY_ID.get(idOrLabel) || MUSCLE_BY_LOWER.get(idOrLabel.toLowerCase());
  return hit ? hit.label : idOrLabel;
}

export function getMusclePose(labelOrId: string | null | undefined): MonsterPose {
  if (!labelOrId) return 'idle';
  const hit =
    MUSCLE_BY_ID.get(labelOrId) ||
    MUSCLE_BY_LOWER.get(labelOrId.toLowerCase()) ||
    STANDARD_MUSCLES_22.find(m => m.label === labelOrId);
  if (hit) return hit.pose;
  if (/闊背|上背|下背|豎脊|背部|背肌|斜方|菱形/.test(labelOrId)) return 'back';
  if (/胸大|胸部|上胸|下胸|胸肌/.test(labelOrId)) return 'chest';
  if (/二頭|三頭|前臂|手臂|肱/.test(labelOrId)) return 'arms';
  if (/三角|肩膀|肩部/.test(labelOrId)) return 'shoulders';
  if (/股四|臀|腿|膕|內收|外展|小腿|腓腸|比目|髖|脛/.test(labelOrId)) return 'legs';
  return 'other';
}

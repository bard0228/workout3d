import type { CategoryId, ExerciseV2, HistoryEntryV2 } from '../types';
import { ymdTaipei } from '../lib/date';

export const FOLDERS: { id: CategoryId; short: string; color: string }[] = [
  { id: '全部', short: '全', color: '#ffe074' },
  { id: '胸部', short: '胸', color: '#ff9c87' },
  { id: '背部', short: '背', color: '#67c5aa' },
  { id: '腿部', short: '腿', color: '#dcd0ff' },
  { id: '肩膀', short: '肩', color: '#b9dbf5' },
  { id: '手臂', short: '手', color: '#ffd099' },
  { id: '其他', short: '他', color: '#e7dfd0' },
];

export const CLIP_OPTIONS = [
  { id: 'smith-machine-bench-press', label: '史密斯臥推 (smith-machine-bench-press)' },
  { id: 'incline-machine-chest-press', label: '器械上斜胸推 (incline-machine-chest-press)' },
  { id: 'machine-pec-fly', label: '蝴蝶機夾胸 (machine-pec-fly)' },
  { id: 'machine-pulldown', label: '器械高位下拉 (machine-pulldown)' },
  { id: 'hammer-strength-high-row', label: '器械寬握划船 (hammer-strength-high-row)' },
  { id: 'machine-leg-press', label: '腿推機 (machine-leg-press)' },
  { id: 'dumbbell-bulgarian-split-squat', label: '保加利亞分腿蹲 (dumbbell-bulgarian-split-squat)' },
  { id: 'cable-low-single-arm-lateral-raise', label: '繩索側平舉 (cable-low-single-arm-lateral-raise)' },
  { id: 'cable-bar-pushdown', label: '繩索三頭下壓 (cable-bar-pushdown)' },
  { id: 'machine-45-degree-back-extension', label: '羅馬椅挺身 (machine-45-degree-back-extension)' },
];

const nowTs = Date.now();

export const DEFAULT_EXERCISES: ExerciseV2[] = [
  {
    id: 'e1',
    name: '史密斯臥推',
    category: '胸部',
    mode: 'REPS',
    defaultRestSec: 90,
    clipId: 'smith-machine-bench-press',
    mistakeLabel: '手肘過度外展',
    muscles: [
      { id: 'chest', label: '胸大肌', share: 1.0 },
      { id: 'front_delts', label: '前三角肌', share: 0.6 },
      { id: 'triceps', label: '肱三頭肌', share: 0.6 },
    ],
    updatedAt: nowTs,
  },
  {
    id: 'e2',
    name: '器械上斜胸推',
    category: '胸部',
    mode: 'REPS',
    defaultRestSec: 90,
    clipId: 'incline-machine-chest-press',
    mistakeLabel: '肩胛未收緊導致前肩代償',
    muscles: [
      { id: 'chest', label: '胸大肌', share: 0.9 },
      { id: 'front_delts', label: '前三角肌', share: 0.8 },
      { id: 'triceps', label: '肱三頭肌', share: 0.6 },
    ],
    updatedAt: nowTs,
  },
  {
    id: 'e3',
    name: '器械夾胸',
    category: '胸部',
    mode: 'REPS',
    defaultRestSec: 75,
    clipId: 'machine-pec-fly',
    mistakeLabel: '聳肩借力',
    muscles: [
      { id: 'chest', label: '胸大肌', share: 1.0 },
      { id: 'front_delts', label: '前三角肌', share: 0.5 },
    ],
    updatedAt: nowTs,
  },
  {
    id: 'e4',
    name: '器械高位下拉',
    category: '背部',
    mode: 'REPS',
    defaultRestSec: 90,
    clipId: 'machine-pulldown',
    mistakeLabel: '身體過度後仰',
    muscles: [
      { id: 'lats', label: '闊背肌', share: 1.0 },
      { id: 'upper_back', label: '上背肌群', share: 0.6 },
      { id: 'biceps', label: '肱二頭肌', share: 0.6 },
    ],
    updatedAt: nowTs,
  },
  {
    id: 'e5',
    name: '器械寬握划船',
    category: '背部',
    mode: 'REPS',
    defaultRestSec: 90,
    clipId: 'hammer-strength-high-row',
    mistakeLabel: '手肘過低變二頭代償',
    muscles: [
      { id: 'upper_back', label: '上背肌群', share: 1.0 },
      { id: 'lats', label: '闊背肌', share: 0.8 },
      { id: 'rear_delts', label: '後三角肌', share: 0.6 },
    ],
    updatedAt: nowTs,
  },
  {
    id: 'e6',
    name: '大腿推蹬訓練機',
    category: '腿部',
    mode: 'REPS',
    defaultRestSec: 120,
    clipId: 'machine-leg-press',
    mistakeLabel: '下背離開靠墊捲起',
    muscles: [
      { id: 'quads', label: '股四頭肌', share: 1.0 },
      { id: 'glutes', label: '臀大肌', share: 0.7 },
      { id: 'adductors', label: '大腿內收', share: 0.4 },
    ],
    updatedAt: nowTs,
  },
  {
    id: 'e7',
    name: '保加利亞分腿蹲',
    category: '腿部',
    mode: 'REPS',
    defaultRestSec: 90,
    clipId: 'dumbbell-bulgarian-split-squat',
    mistakeLabel: '前膝過度內扣',
    muscles: [
      { id: 'quads', label: '股四頭肌', share: 1.0 },
      { id: 'glutes', label: '臀大肌', share: 0.85 },
    ],
    updatedAt: nowTs,
  },
  {
    id: 'e8',
    name: '繩索側平舉（龍門架）',
    category: '肩膀',
    mode: 'REPS',
    defaultRestSec: 60,
    clipId: 'cable-low-single-arm-lateral-raise',
    mistakeLabel: '聳肩用斜方肌抬起',
    muscles: [
      { id: 'side_delts', label: '中三角肌', share: 1.0 },
      { id: 'front_delts', label: '前三角肌', share: 0.4 },
    ],
    updatedAt: nowTs,
  },
  {
    id: 'e9',
    name: '三頭下壓（龍門架）',
    category: '手臂',
    mode: 'REPS',
    defaultRestSec: 60,
    clipId: 'cable-bar-pushdown',
    mistakeLabel: '手肘前後晃動',
    muscles: [{ id: 'triceps', label: '肱三頭肌', share: 1.0 }],
    updatedAt: nowTs,
  },
  {
    id: 'e10',
    name: '棒式核心支撐',
    category: '其他',
    mode: 'DURATION',
    defaultRestSec: 60,
    clipId: 'machine-45-degree-back-extension',
    mistakeLabel: '腰椎塌陷',
    muscles: [{ id: 'core', label: '核心肌群', share: 1.0 }],
    updatedAt: nowTs,
  },
];

function daysAgoTaipei(days: number): string {
  const dt = new Date(Date.now() - days * 86400000);
  return ymdTaipei(dt);
}

export function buildDefaultHistory(): HistoryEntryV2[] {
  const d1 = daysAgoTaipei(1);
  const d2 = daysAgoTaipei(2);
  const d3 = daysAgoTaipei(3);
  return [
    {
      id: 'h1',
      date: d1,
      exerciseId: 'e4',
      exerciseName: '器械高位下拉',
      category: '背部',
      detailedSets: [
        { id: 's1', weight: 50, reps: 12, rir: 2, isDropSet: false, weightUnit: 'kg' },
        { id: 's2', weight: 55, reps: 10, rir: 1, isDropSet: false, weightUnit: 'kg' },
        { id: 's3', weight: 55, reps: 10, rir: 1, isDropSet: false, weightUnit: 'kg' },
        { id: 's4', weight: 52.5, reps: 10, rir: 1, isDropSet: false, weightUnit: 'kg' },
      ],
      updatedAt: nowTs,
    },
    {
      id: 'h2',
      date: d2,
      exerciseId: 'e6',
      exerciseName: '大腿推蹬訓練機',
      category: '腿部',
      detailedSets: [
        { id: 's5', weight: 120, reps: 12, rir: 3, isDropSet: false, weightUnit: 'kg' },
        { id: 's6', weight: 140, reps: 10, rir: 1, isDropSet: false, weightUnit: 'kg' },
        { id: 's7', weight: 140, reps: 10, rir: 1, isDropSet: false, weightUnit: 'kg' },
      ],
      updatedAt: nowTs,
    },
    {
      id: 'h3',
      date: d3,
      exerciseId: 'e1',
      exerciseName: '史密斯臥推',
      category: '胸部',
      detailedSets: [
        { id: 's8', weight: 60, reps: 10, rir: 3, isDropSet: false, weightUnit: 'kg' },
        { id: 's9', weight: 65, reps: 8, rir: 2, isDropSet: false, weightUnit: 'kg' },
        { id: 's10', weight: 65, reps: 8, rir: 2, isDropSet: false, weightUnit: 'kg' },
      ],
      updatedAt: nowTs,
    },
    {
      id: 'h4',
      date: d3,
      exerciseId: 'e10',
      exerciseName: '棒式核心支撐',
      category: '其他',
      detailedSets: [
        { id: 's11', weight: 0, reps: 60, rir: 2, isDropSet: false, weightUnit: 'kg', repsUnit: 'sec' },
        { id: 's12', weight: 0, reps: 60, rir: 1, isDropSet: false, weightUnit: 'kg', repsUnit: 'sec' },
      ],
      updatedAt: nowTs,
    },
  ];
}

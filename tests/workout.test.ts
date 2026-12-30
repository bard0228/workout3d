import { describe, expect, it } from 'vitest';
import { calculateSetVolume, calculateTotalVolume, getRecommendedCategory, LB_TO_KG, reorderExercisesByIds } from '../src/lib/workout';
import { e1rmSeries, isStagnant, setE1RMkg, weeklyMuscleSetsV2 } from '../src/lib/stats';
import { rirLabel, rirSuffix } from '../src/lib/rir';
import { getMuscleLabelZh, getMusclePose, STANDARD_MUSCLES_22 } from '../src/lib/muscles';
import { formatTaipeiHeaderDate, weekRangeTaipei, ymdTaipei } from '../src/lib/date';
import { translateMistakeZh } from '../src/lib/mistakeZh';
import { buildHistoryCsv, buildV2BackupJson, parseAndMigrateBackupJson } from '../src/lib/migration';
import { buildMapped101Exercises, CATALOG_680, has3DMuscleHotspot } from '../src/data/catalog';
import { DEFAULT_EXERCISES } from '../src/data/defaultData';
import type { HistoryEntryV2, SetDataV2 } from '../src/types';

describe('workout3d core pure logic (T1 + T2)', () => {
  it('calculates set and total volume excluding warmups and supporting lb/kg + drop sets', () => {
    const sets: SetDataV2[] = [
      { id: 'w1', weight: 40, reps: 10, isWarmup: true, isDropSet: false, weightUnit: 'kg' },
      { id: 's1', weight: 60, reps: 10, isDropSet: true, dropWeight: 40, dropReps: 8, weightUnit: 'kg' },
      { id: 's2', weight: 100, reps: 5, isDropSet: false, weightUnit: 'lb' },
    ];
    expect(calculateSetVolume(sets[0], 'kg', false)).toBe(0);
    expect(calculateSetVolume(sets[1], 'kg', false)).toBe(60 * 10 + 40 * 8);
    expect(calculateSetVolume(sets[2], 'kg', false)).toBeCloseTo(100 * LB_TO_KG * 5, 4);
    expect(calculateTotalVolume(sets, 'kg', false)).toBeCloseTo(920 + 100 * LB_TO_KG * 5, 0);
  });

  it('formats RIR without @ prefix (RIRX)', () => {
    expect(rirLabel(2)).toBe('2');
    expect(rirLabel(5)).toBe('5+');
    expect(rirSuffix(2)).toBe(' RIR2');
    expect(rirSuffix(5)).toBe(' RIR5+');
    expect(rirSuffix(null)).toBe('');
  });

  it('computes e1RM and detects 3-session stagnation', () => {
    const ex = DEFAULT_EXERCISES[0];
    const hist: HistoryEntryV2[] = [
      { id: '1', date: '2026-12-01', exerciseId: ex.id, exerciseName: ex.name, category: ex.category, updatedAt: 1, detailedSets: [{ id: 'a', weight: 70, reps: 8, rir: 2, isDropSet: false }] },
      { id: '2', date: '2026-12-08', exerciseId: ex.id, exerciseName: ex.name, category: ex.category, updatedAt: 2, detailedSets: [{ id: 'b', weight: 70, reps: 8, rir: 1, isDropSet: false }] },
      { id: '3', date: '2026-12-15', exerciseId: ex.id, exerciseName: ex.name, category: ex.category, updatedAt: 3, detailedSets: [{ id: 'c', weight: 70, reps: 8, rir: 1, isDropSet: false }] },
      { id: '4', date: '2026-12-22', exerciseId: ex.id, exerciseName: ex.name, category: ex.category, updatedAt: 4, detailedSets: [{ id: 'd', weight: 70, reps: 8, rir: 1, isDropSet: false }] },
    ];
    expect(setE1RMkg(hist[0].detailedSets[0])).toBeCloseTo(70 * (1 + 10 / 30), 2);
    expect(e1rmSeries(hist, ex.name)).toHaveLength(4);
    expect(isStagnant(hist, ex)).toBe(true);
  });

  it('computes ADR-02 weekly effective sets using continuous share (0.2-1.0) in Asia/Taipei', () => {
    const now = new Date('2026-12-27T12:00:00+08:00');
    const range = weekRangeTaipei(0, now);
    expect(range.from).toBe('2026-12-21');
    expect(range.toInclusive).toBe('2026-12-27');

    const mapped = buildMapped101Exercises();
    const smithPress = mapped.find(e => e.name.includes('史密斯') && e.category === '胸部') || mapped[0];
    const hist: HistoryEntryV2[] = [
      {
        id: 'h1',
        date: '2026-12-26',
        exerciseId: smithPress.id,
        exerciseName: smithPress.name,
        category: smithPress.category,
        updatedAt: 1,
        detailedSets: [
          { id: 'w', weight: 40, reps: 10, isWarmup: true, isDropSet: false },
          { id: 's1', weight: 65, reps: 8, rir: 2, isDropSet: false },
          { id: 's2', weight: 65, reps: 8, rir: 2, isDropSet: false },
          { id: 's3', weight: 65, reps: 8, rir: 1, isDropSet: false },
        ],
      },
    ];
    const weekly = weeklyMuscleSetsV2(hist, mapped, 0, now);
    expect(weekly.daysCount).toBe(1);
    const primary = smithPress.muscles[0];
    expect(weekly.rows.find(r => r.id === primary.id)?.sets).toBeCloseTo(3 * primary.share, 1);
  });

  it('loads 680 3D clips, 101 mapped exercises, and detects non-native 3D muscle hotspots', () => {
    expect(STANDARD_MUSCLES_22).toHaveLength(22);
    expect(CATALOG_680).toHaveLength(680);
    const mapped = buildMapped101Exercises();
    expect(mapped).toHaveLength(101);
    const pullup = mapped.find(e => e.name.includes('輔助引體向上'));
    if (pullup) expect(pullup.category).toBe('背部');
    expect(has3DMuscleHotspot('bodyweight-squat', 'Quads')).toBe(true);
    expect(has3DMuscleHotspot('bodyweight-squat', 'Biceps')).toBe(false);
    expect(getMuscleLabelZh('Front Delts')).toBe('前三角肌');
  });

  it('recommends remaining core category and maps 22 muscles to 6 monster poses', () => {
    const now = new Date('2026-12-27T12:00:00+08:00');
    const hist = [
      { date: '2026-12-25', exerciseName: '器械高位下拉' },
      { date: '2026-12-23', exerciseName: '大腿推蹬訓練機' },
    ];
    expect(getRecommendedCategory(hist, DEFAULT_EXERCISES, now)).toBe('胸部');
    expect(getMusclePose('Lats')).toBe('back');
    expect(getMusclePose('Chest')).toBe('chest');
    expect(getMusclePose('Triceps')).toBe('arms');
    expect(getMusclePose('Side Delts')).toBe('shoulders');
    expect(getMusclePose('Glutes')).toBe('legs');
    expect(getMusclePose('Core')).toBe('other');
    expect(ymdTaipei(now)).toBe('2026-12-27');
    expect(formatTaipeiHeaderDate(now)).toBe('2026年12月27日週日');
  });

  it('translates 100% of all 3D mistake labels across 680 clips into Traditional Chinese', () => {
    const labels = Array.from(new Set(CATALOG_680.flatMap(c => c.mistakes.map(m => m.label))));
    expect(labels.length).toBeGreaterThanOrEqual(140);
    for (const label of labels) {
      const zh = translateMistakeZh(label);
      expect(zh).not.toBe(label);
      expect(/[\u4e00-\u9fff]/.test(zh)).toBe(true);
    }
  });

  it('reorders visible exercises while preserving other categories and updating sortOrder', () => {
    const items = [
      { id: 'c1', cat: 'chest', sortOrder: 0 },
      { id: 'b1', cat: 'back', sortOrder: 1 },
      { id: 'c2', cat: 'chest', sortOrder: 2 },
      { id: 'c3', cat: 'chest', sortOrder: 3 },
    ];
    const next = reorderExercisesByIds(items, ['c3', 'c1', 'c2']);
    expect(next.map(x => x.id)).toEqual(['c3', 'b1', 'c1', 'c2']);
    expect(next.map(x => x.sortOrder)).toEqual([0, 1, 2, 3]);
  });

  it('migrates legacy pro_fit backup JSON with 3D weights & photos and round-trips v2 JSON + CSV', () => {
    const legacy = JSON.stringify({
      exercises: [
        {
          id: 'leg-1',
          name: '坐姿腿彎舉',
          category: '腿部',
          mode: 'REPS',
          image: 'data:image/jpeg;base64,abc',
          primaryMuscles: ['hamstrings'],
          secondaryMuscles: ['calves'],
          updatedAt: '2026-12-25T10:00:00Z',
        },
      ],
      history: [
        {
          id: 'h-leg-1',
          date: '2026-12-25',
          exerciseName: '坐姿腿彎舉',
          detailedSets: [
            { id: 's1', weight: 65.8, reps: 12, rir: 1, isWarmup: false, isDropSet: false, weightUnit: 'kg' },
          ],
        },
      ],
    });
    const migrated = parseAndMigrateBackupJson(legacy);
    expect(migrated.sourceVersion).toBe('legacy');
    expect(migrated.exercises).toHaveLength(1);
    expect(migrated.exercises[0].photo).toBe('data:image/jpeg;base64,abc');
    expect(migrated.exercises[0].muscles.length).toBeGreaterThan(0);
    expect(migrated.history).toHaveLength(1);
    expect(migrated.history[0].category).toBe('腿部');

    const v2Json = buildV2BackupJson(migrated.exercises, migrated.history);
    const roundTrip = parseAndMigrateBackupJson(v2Json);
    expect(roundTrip.sourceVersion).toBe('v2');
    expect(roundTrip.history).toHaveLength(1);

    const csv = buildHistoryCsv(migrated.history);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('坐姿腿彎舉');
    expect(csv).toContain('65.8');
  });

  it('handles Android gesture back with 1:1 depth-tracked history (never pushes inside popstate)', async () => {
    const { BackNavManager } = await import('../src/lib/backNav');
    const hist: unknown[] = [null];
    let idx = 0;
    let pushCalls = 0;
    const mgr = new BackNavManager({
      getState: () => hist[idx],
      pushState: (st) => {
        pushCalls++;
        hist.splice(idx + 1);
        hist.push(st);
        idx = hist.length - 1;
      },
      replaceState: (st) => {
        hist[idx] = st;
      },
      go: (delta) => {
        idx = Math.max(0, Math.min(hist.length - 1, idx + delta));
        mgr.handlePopState();
      },
    });

    const events: string[] = [];
    const unregSheet = mgr.register(() => events.push('close-sheet'));
    const unregModal = mgr.register(() => events.push('close-modal'));
    expect(mgr.size()).toBe(2);
    expect(pushCalls).toBe(2); // 1 real history entry per layer
    expect(idx).toBe(2);

    // 1st back closes modal only (NO pushState during popstate!)
    const pushesBeforeBack = pushCalls;
    idx--;
    expect(mgr.handlePopState()).toBe(true);
    expect(pushCalls).toBe(pushesBeforeBack);
    expect(events).toEqual(['close-modal']);
    expect(mgr.size()).toBe(1);
    expect(idx).toBe(1);

    // 2nd back closes sheet only, landing cleanly at base depth 0 (NO app exit!)
    idx--;
    expect(mgr.handlePopState()).toBe(true);
    expect(pushCalls).toBe(pushesBeforeBack);
    expect(events).toEqual(['close-modal', 'close-sheet']);
    expect(mgr.size()).toBe(0);
    expect(idx).toBe(0);

    unregModal();
    unregSheet();
    expect(mgr.size()).toBe(0);
  });

  it('gives default seed exercises updatedAt=0 so a brand-new device never overwrites newer cloud records', () => {
    const mapped = buildMapped101Exercises();
    expect(mapped.every(e => e.updatedAt === 0)).toBe(true);
    expect(DEFAULT_EXERCISES.every(e => e.updatedAt === 0)).toBe(true);
  });

  it('sanitizes numeric inputs without leading zeros while allowing 0 and 0.x decimals', async () => {
    const { sanitizeNumericInput } = await import('../src/components/SmartNumberInput');
    expect(sanitizeNumericInput('045', false)).toBe('45');
    expect(sanitizeNumericInput('0007', false)).toBe('7');
    expect(sanitizeNumericInput('00', false)).toBe('0');
    expect(sanitizeNumericInput('0', true)).toBe('0');
    expect(sanitizeNumericInput('0.5', true)).toBe('0.5');
    expect(sanitizeNumericInput('.5', true)).toBe('0.5');
    expect(sanitizeNumericInput('00.25', true)).toBe('0.25');
    expect(sanitizeNumericInput('045.5', true)).toBe('45.5');
    expect(sanitizeNumericInput('', true)).toBe('');
  });

  it('remembers last exercise weight/reps/drop-set from history and defaults to 0 when no record exists', async () => {
    const { getLastExerciseDefaults } = await import('../src/lib/workout');
    const ex = DEFAULT_EXERCISES[0];
    expect(getLastExerciseDefaults(ex, [])).toEqual({
      weightInput: '0',
      repsInput: '0',
      dropWeightInput: '0',
      dropRepsInput: '0',
      isDropSet: false,
      weightUnit: 'kg',
      rir: 2,
    });

    const hist: HistoryEntryV2[] = [
      {
        id: 'old',
        date: '2026-12-20',
        exerciseId: ex.id,
        exerciseName: ex.name,
        category: ex.category,
        updatedAt: 100,
        detailedSets: [{ id: 's1', weight: 50, reps: 10, rir: 3, isDropSet: false, weightUnit: 'kg' }],
      },
      {
        id: 'latest',
        date: '2026-12-26',
        exerciseId: ex.id,
        exerciseName: ex.name,
        category: ex.category,
        updatedAt: 200,
        detailedSets: [
          { id: 's2', weight: 40, reps: 12, rir: 4, isWarmup: true, isDropSet: false, weightUnit: 'kg' },
          { id: 's3', weight: 72.5, reps: 8, rir: 1, isDropSet: true, dropWeight: 50, dropReps: 10, weightUnit: 'kg' },
        ],
      },
    ];
    expect(getLastExerciseDefaults(ex, hist)).toEqual({
      weightInput: '72.5',
      repsInput: '8',
      dropWeightInput: '50',
      dropRepsInput: '10',
      isDropSet: true,
      weightUnit: 'kg',
      rir: 1,
    });
  });

  it('computes previous best set and last session total volume (including drop sets, excluding warmups)', async () => {
    const { getPreviousExerciseSummary } = await import('../src/lib/workout');
    const ex = DEFAULT_EXERCISES[0];
    expect(getPreviousExerciseSummary(ex, [], 'kg', false)).toEqual({
      bestText: null,
      lastVolumeText: null,
    });

    const hist: HistoryEntryV2[] = [
      {
        id: 'older-pr',
        date: '2026-12-20',
        exerciseId: ex.id,
        exerciseName: ex.name,
        category: ex.category,
        updatedAt: 100,
        detailedSets: [
          { id: 's1', weight: 80, reps: 6, rir: 1, isDropSet: false, weightUnit: 'kg' },
        ],
      },
      {
        id: 'latest-session',
        date: '2026-12-26',
        exerciseId: ex.id,
        exerciseName: ex.name,
        category: ex.category,
        updatedAt: 200,
        detailedSets: [
          { id: 'w1', weight: 40, reps: 10, isWarmup: true, isDropSet: false, weightUnit: 'kg' },
          { id: 's2', weight: 70, reps: 10, rir: 2, isDropSet: true, dropWeight: 50, dropReps: 8, weightUnit: 'kg' },
          { id: 's3', weight: 70, reps: 8, rir: 1, isDropSet: false, weightUnit: 'kg' },
        ],
      },
    ];
    // Latest session volume = (70*10 + 50*8) + (70*8) = 1100 + 560 = 1660 kg
    const summary = getPreviousExerciseSummary(ex, hist, 'kg', false);
    expect(summary.bestText).toBe('80 kg × 6 RIR1');
    expect(summary.lastVolumeText).toBe('1,660 kg');
  });

  it('sorts exercises in All tab by training frequency descending with sortOrder tie-breaker', async () => {
    const { sortExercisesByFrequency } = await import('../src/lib/workout');
    const exA = { id: 'a', name: '動作A', sortOrder: 0 };
    const exB = { id: 'b', name: '動作B', sortOrder: 1 };
    const exC = { id: 'c', name: '動作C', sortOrder: 2 };
    const hist: HistoryEntryV2[] = [
      { id: 'h1', date: '2026-12-20', exerciseId: 'c', exerciseName: '動作C', category: '胸部', updatedAt: 1, detailedSets: [{ id: '1', weight: 50, reps: 8, isDropSet: false }] },
      { id: 'h2', date: '2026-12-22', exerciseId: 'c', exerciseName: '動作C', category: '胸部', updatedAt: 2, detailedSets: [{ id: '2', weight: 50, reps: 8, isDropSet: false }] },
      { id: 'h3', date: '2026-12-24', exerciseId: 'c', exerciseName: '動作C', category: '胸部', updatedAt: 3, detailedSets: [{ id: '3', weight: 50, reps: 8, isDropSet: false }] },
      { id: 'h4', date: '2026-12-25', exerciseId: 'b', exerciseName: '動作B', category: '胸部', updatedAt: 4, detailedSets: [{ id: '4', weight: 50, reps: 8, isDropSet: false }] },
      { id: 'h5', date: '2026-12-26', exerciseId: 'b', exerciseName: '動作B', category: '胸部', updatedAt: 5, deletedAt: 999, detailedSets: [{ id: '5', weight: 50, reps: 8, isDropSet: false }] },
    ];
    const sorted = sortExercisesByFrequency([exA, exB, exC], hist);
    expect(sorted.map(x => x.id)).toEqual(['c', 'b', 'a']);
  });
});


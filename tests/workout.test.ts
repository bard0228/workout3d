import { describe, expect, it } from 'vitest';
import { calculateSetVolume, calculateTotalVolume, getRecommendedCategory, LB_TO_KG } from '../src/lib/workout';
import { e1rmSeries, isStagnant, setE1RMkg, weeklyMuscleSetsV2 } from '../src/lib/stats';
import { rirLabel, rirSuffix } from '../src/lib/rir';
import { getMusclePose } from '../src/lib/muscles';
import { formatTaipeiHeaderDate, weekRangeTaipei, ymdTaipei } from '../src/lib/date';
import { DEFAULT_EXERCISES } from '../src/data/defaultData';
import type { HistoryEntryV2, SetDataV2 } from '../src/types';

describe('workout3d core pure logic (T1)', () => {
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
    const ex = DEFAULT_EXERCISES[0]; // 史密斯臥推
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
    const now = new Date('2026-12-27T12:00:00+08:00'); // Sunday
    const range = weekRangeTaipei(0, now);
    expect(range.from).toBe('2026-12-21');
    expect(range.toInclusive).toBe('2026-12-27');

    const ex = DEFAULT_EXERCISES[0]; // 史密斯臥推: chest 1.0, front_delts 0.6, triceps 0.6
    const hist: HistoryEntryV2[] = [
      {
        id: 'h1',
        date: '2026-12-26',
        exerciseId: ex.id,
        exerciseName: ex.name,
        category: ex.category,
        updatedAt: 1,
        detailedSets: [
          { id: 'w', weight: 40, reps: 10, isWarmup: true, isDropSet: false },
          { id: 's1', weight: 65, reps: 8, rir: 2, isDropSet: false },
          { id: 's2', weight: 65, reps: 8, rir: 2, isDropSet: false },
          { id: 's3', weight: 65, reps: 8, rir: 1, isDropSet: false },
        ],
      },
    ];
    const weekly = weeklyMuscleSetsV2(hist, DEFAULT_EXERCISES, 0, now);
    expect(weekly.daysCount).toBe(1);
    expect(weekly.rows.find(r => r.id === 'chest')?.sets).toBe(3);
    expect(weekly.rows.find(r => r.id === 'front_delts')?.sets).toBe(1.8);
    expect(weekly.rows.find(r => r.id === 'triceps')?.sets).toBe(1.8);
  });

  it('recommends remaining core category among chest/back/legs', () => {
    const now = new Date('2026-12-27T12:00:00+08:00');
    const hist = [
      { date: '2026-12-25', exerciseName: '器械高位下拉' }, // 背部
      { date: '2026-12-23', exerciseName: '大腿推蹬訓練機' }, // 腿部
    ];
    expect(getRecommendedCategory(hist, DEFAULT_EXERCISES, now)).toBe('胸部');
  });

  it('maps 22 muscles to the 6 monster body-part poses and formats Taipei date', () => {
    expect(getMusclePose('闊背肌')).toBe('back');
    expect(getMusclePose('胸大肌')).toBe('chest');
    expect(getMusclePose('肱三頭肌')).toBe('arms');
    expect(getMusclePose('中三角肌')).toBe('shoulders');
    expect(getMusclePose('臀大肌')).toBe('legs');
    expect(getMusclePose('核心肌群')).toBe('other');
    const dt = new Date('2026-12-27T12:00:00+08:00');
    expect(ymdTaipei(dt)).toBe('2026-12-27');
    expect(formatTaipeiHeaderDate(dt)).toBe('2026年12月27日週日');
  });
});

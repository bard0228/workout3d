import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ExerciseV2, HistoryEntryV2, MonsterPose, SetDataV2 } from '../types';
import { formatShortDateZh, formatTaipeiHeaderDate } from '../lib/date';
import { weeklyMuscleSetsV2 } from '../lib/stats';
import { getRecommendedCategory } from '../lib/workout';
import { MonsterStage } from './MonsterStage';

interface HomeViewProps {
  exercises: ExerciseV2[];
  history: HistoryEntryV2[];
  isPullingPicker?: boolean;
  onEnterPicker: () => void;
  onOpenStats: (tab: 'trend' | 'calendar') => void;
  onOpenSettings: () => void;
  onEditHistory: (entry: HistoryEntryV2) => void;
}

function conciseSummary(sets: SetDataV2[]): string {
  if (!sets.length) return '0組';
  let best = sets[0];
  for (const s of sets) {
    if (s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps)) best = s;
  }
  return `${best.weight}kg × ${best.reps} · ${sets.length}組`;
}

export const HomeView: React.FC<HomeViewProps> = ({
  exercises,
  history,
  isPullingPicker = false,
  onEnterPicker,
  onOpenStats,
  onOpenSettings,
  onEditHistory,
}) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedMuscleId, setSelectedMuscleId] = useState<string | null>(null);
  const [monsterPose, setMonsterPose] = useState<MonsterPose>('idle');
  const autoEndRef = useRef<number | null>(null);

  const headerDate = useMemo(() => formatTaipeiHeaderDate(), []);
  const weekly = useMemo(() => weeklyMuscleSetsV2(history, exercises, weekOffset), [history, exercises, weekOffset]);
  const recommendedCat = useMemo(() => getRecommendedCategory(history, exercises), [history, exercises]);

  useEffect(() => () => { if (autoEndRef.current) clearTimeout(autoEndRef.current); }, []);

  const triggerPose = (pose: MonsterPose) => {
    if (autoEndRef.current) clearTimeout(autoEndRef.current);
    setMonsterPose(pose);
    if (pose !== 'idle') {
      autoEndRef.current = window.setTimeout(() => setMonsterPose('idle'), 2500);
    }
  };

  const handleMuscleClick = (id: string, pose: MonsterPose) => {
    const next = selectedMuscleId === id ? null : id;
    setSelectedMuscleId(next);
    triggerPose(next ? pose : 'idle');
  };

  const pickedRow = selectedMuscleId ? weekly.rows.find(r => r.id === selectedMuscleId) : null;
  const focusRow = pickedRow || weekly.rows[0];
  const maxSets = Math.max(...weekly.rows.map(r => r.sets), 12);

  // Group recent history by date
  const groupedHistory = useMemo(() => {
    const map = new Map<string, HistoryEntryV2[]>();
    history
      .filter(h => !h.deletedAt && h.detailedSets.length > 0)
      .slice(0, 20)
      .forEach(h => {
        const list = map.get(h.date) || [];
        list.push(h);
        map.set(h.date, list);
      });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [history]);

  return (
    <div id="view-home">
      <header className="top-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-icon-badge" aria-label="健身首頁">
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
              <rect x="2.5" y="10.5" width="4.5" height="11" rx="2.2" fill="#ffe074" stroke="#1d2430" strokeWidth="2.4" />
              <rect x="6.5" y="7.5" width="5" height="17" rx="2.4" fill="#ffffff" stroke="#1d2430" strokeWidth="2.4" />
              <rect x="11.5" y="13.5" width="9" height="5" rx="1.5" fill="#1d2430" />
              <rect x="20.5" y="7.5" width="5" height="17" rx="2.4" fill="#ffffff" stroke="#1d2430" strokeWidth="2.4" />
              <rect x="25" y="10.5" width="4.5" height="11" rx="2.2" fill="#ffe074" stroke="#1d2430" strokeWidth="2.4" />
            </svg>
          </div>
          <span className="tnum" style={{ fontSize: 14, fontWeight: 800 }}>{headerDate}</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn-flat icon-only" id="btn-home-stats" aria-label="統計" onClick={() => onOpenStats('trend')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 20V10M12 20V4M6 20v-6" /></svg>
          </button>
          <button type="button" className="btn-flat icon-only" id="btn-home-settings" aria-label="設定與備份" onClick={onOpenSettings}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" /></svg>
          </button>
        </div>
      </header>

      <main className="home-scroll">
        <section className="comic-card">
          <div className="card-head">
            <h1 className="card-title">{weekOffset === 0 ? '本週有效組數' : '該週有效組數'}</h1>
            <div className="wk-controls">
              {weekOffset > 0 && (
                <button
                  type="button"
                  className="wk-reset-btn"
                  aria-label="回到本週"
                  onClick={() => { setWeekOffset(0); setSelectedMuscleId(null); triggerPose('idle'); }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
                </button>
              )}
              <div className="week-switcher">
                <button type="button" className="wk-btn" aria-label="上一週" onClick={() => { setWeekOffset(w => w + 1); setSelectedMuscleId(null); triggerPose('idle'); }}>‹</button>
                <span className="wk-label tnum">{weekOffset === 0 ? '本週' : weekOffset === 1 ? '上週' : `${weekOffset} 週前`}</span>
                <button type="button" className="wk-btn" aria-label="下一週" disabled={weekOffset === 0} onClick={() => { setWeekOffset(w => Math.max(0, w - 1)); setSelectedMuscleId(null); triggerPose('idle'); }}>›</button>
              </div>
            </div>
          </div>

          <div className="kpi-grid">
            <div className="kpi-box" style={{ background: 'var(--mint-light)' }}>
              <div className="kpi-num tnum">{weekly.daysCount} 天</div>
              <div className="kpi-lbl">已練天數</div>
            </div>
            <div className="kpi-box" style={{ background: 'var(--butter-light)' }}>
              <div className="kpi-num tnum">{focusRow ? `${focusRow.sets.toFixed(1)} 組` : '0.0 組'}</div>
              <div className="kpi-lbl">有效組</div>
            </div>
            <div className="kpi-box" style={{ background: 'var(--lav-light)' }}>
              <div className="kpi-num">{focusRow ? focusRow.label : '尚無'}</div>
              <div className="kpi-lbl">{pickedRow ? '指定部位' : '最高部位'}</div>
            </div>
          </div>

          <div className="muscle-list">
            {weekly.rows.length > 0 ? weekly.rows.map(row => (
              <button
                type="button"
                key={row.id}
                className={`m-row-btn ${selectedMuscleId === row.id ? 'is-selected' : ''}`}
                data-pose={row.pose}
                onClick={() => handleMuscleClick(row.id, row.pose)}
              >
                <div className="m-meta">
                  <span>{row.label}</span>
                  <span className="tnum">{row.sets.toFixed(1)} 組</span>
                </div>
                <div className="m-track">
                  <div className="m-fill" style={{ width: `${Math.min(100, (row.sets / maxSets) * 100)}%`, background: row.color }} />
                </div>
              </button>
            )) : (
              <div style={{ textAlign: 'center', fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)', padding: '12px 0' }}>
                該週尚無訓練紀錄，點擊下方怪獸立即開練
              </div>
            )}
          </div>
        </section>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="card-title">歷史訓練紀錄</h2>
          <button type="button" className="btn-flat icon-only" id="btn-home-calendar" aria-label="訓練日曆" onClick={() => onOpenStats('calendar')}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="3" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {groupedHistory.map(([date, entries]) => (
            <article key={date} className="history-card">
              <div className="h-top">
                <span className="tnum" style={{ fontSize: 15, fontWeight: 800 }}>{formatShortDateZh(date)}</span>
                <span className="h-part">{Array.from(new Set(entries.map(e => e.category))).join('＋')}</span>
              </div>
              {entries.map(it => (
                <button key={it.id} type="button" className="h-item-btn" onClick={() => onEditHistory(it)}>
                  <span style={{ fontWeight: 800 }}>{it.exerciseName}</span>
                  <span className="tnum" style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)' }}>{conciseSummary(it.detailedSets)}</span>
                </button>
              ))}
            </article>
          ))}
        </div>
      </main>

      <MonsterStage pose={isPullingPicker ? 'pull' : monsterPose} recommendedCategory={recommendedCat} onEnterPicker={onEnterPicker} />
    </div>
  );
};

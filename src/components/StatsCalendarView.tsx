import React, { useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import type { ExerciseV2, HistoryEntryV2, SetDataV2 } from '../types';
import { formatShortDateZh, ymdTaipei } from '../lib/date';
import { rirSuffix } from '../lib/rir';
import { BottomSheet } from './BottomSheet';

export type StatsTab = 'trend' | 'calendar';

interface StatsCalendarViewProps {
  initialTab: StatsTab;
  exercises: ExerciseV2[];
  history: HistoryEntryV2[];
  onBackHome: () => void;
  onEditHistory: (entry: HistoryEntryV2) => void;
  onAddHistory: (entry: HistoryEntryV2) => void;
  onNotify: (msg: string) => void;
}

const DOW_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function buildMonthGrid(year: number, month0: number): (string | null)[] {
  const firstDow = new Date(year, month0, 1).getDay();
  const daysInMonth = new Date(year, month0 + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month0 + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push(`${year}-${mm}-${dd}`);
  }
  return cells;
}

export const StatsCalendarView: React.FC<StatsCalendarViewProps> = ({
  initialTab,
  exercises,
  history,
  onBackHome,
  onEditHistory,
  onAddHistory,
  onNotify,
}) => {
  const today = useMemo(() => ymdTaipei(), []);
  const [tab, setTab] = useState<StatsTab>(initialTab);
  const [year, setYear] = useState(() => Number(today.slice(0, 4)));
  const [month0, setMonth0] = useState(() => Number(today.slice(5, 7)) - 1);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [sharing, setSharing] = useState(false);

  // Backfill drawer state
  const [backfillOpen, setBackfillOpen] = useState(false);
  const [bfSearch, setBfSearch] = useState('');
  const [bfExerciseId, setBfExerciseId] = useState<string>(() => exercises.find(e => !e.deletedAt)?.id || '');
  const [bfSets, setBfSets] = useState<SetDataV2[]>([
    { id: 'bf_1', weight: 60, reps: 8, rir: 2, isWarmup: false, isDropSet: false, weightUnit: 'kg' },
    { id: 'bf_2', weight: 60, reps: 8, rir: 2, isWarmup: false, isDropSet: false, weightUnit: 'kg' },
    { id: 'bf_3', weight: 60, reps: 8, rir: 2, isWarmup: false, isDropSet: false, weightUnit: 'kg' },
  ]);

  const captureRef = useRef<HTMLDivElement | null>(null);

  const activeHistory = useMemo(
    () => history.filter(h => !h.deletedAt && h.detailedSets.length > 0),
    [history]
  );

  const trainedDateSet = useMemo(() => {
    const set = new Set<string>();
    activeHistory.forEach(h => set.add(h.date));
    return set;
  }, [activeHistory]);

  const selectedDayEntries = useMemo(
    () => activeHistory.filter(h => h.date === selectedDate),
    [activeHistory, selectedDate]
  );

  const monthCells = useMemo(() => buildMonthGrid(year, month0), [year, month0]);

  const activeExercises = useMemo(
    () => exercises.filter(e => !e.deletedAt).sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999)),
    [exercises]
  );

  const filteredBfExercises = useMemo(() => {
    const q = bfSearch.trim().toLowerCase();
    const list = q
      ? activeExercises.filter(e => e.name.toLowerCase().includes(q) || e.category.includes(q))
      : activeExercises;
    return list.slice(0, 30);
  }, [activeExercises, bfSearch]);

  // Basic per-exercise best summary for the trend tab (T4 will add Recharts interactive charts)
  const exerciseBestRows = useMemo(() => {
    const map = new Map<string, { name: string; category: string; maxWeight: number; sessions: number; lastDate: string }>();
    for (const h of activeHistory) {
      const cur = map.get(h.exerciseName) || {
        name: h.exerciseName,
        category: h.category,
        maxWeight: 0,
        sessions: 0,
        lastDate: h.date,
      };
      cur.sessions += 1;
      if (h.date > cur.lastDate) cur.lastDate = h.date;
      for (const s of h.detailedSets) {
        if (!s.isWarmup && s.weight > cur.maxWeight) cur.maxWeight = s.weight;
      }
      map.set(h.exerciseName, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.lastDate.localeCompare(a.lastDate));
  }, [activeHistory]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month0 + delta, 1);
    setYear(d.getFullYear());
    setMonth0(d.getMonth());
  };

  const handleShareScreenshot = async () => {
    const target = captureRef.current;
    if (!target || sharing) return;
    setSharing(true);
    try {
      const canvas = await html2canvas(target, {
        backgroundColor: '#faf5ea',
        scale: Math.min(2, window.devicePixelRatio || 2),
        useCORS: true,
      });
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('截圖生成失敗');

      const filename = `workout3d-${selectedDate}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: `訓練紀錄 ${selectedDate}`, files: [file] });
        onNotify('已開啟分享選單');
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        onNotify('已下載訓練截圖 PNG');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      onNotify('截圖產生失敗，請稍後再試');
    } finally {
      setSharing(false);
    }
  };

  const handleSaveBackfill = (requestClose: () => void) => {
    const ex = activeExercises.find(e => e.id === bfExerciseId);
    if (!ex) {
      onNotify('請先選擇要補登的動作');
      return;
    }
    if (bfSets.length === 0) {
      onNotify('請至少保留 1 組數據');
      return;
    }
    const newEntry: HistoryEntryV2 = {
      id: `h_${Date.now()}`,
      date: selectedDate,
      exerciseId: ex.id,
      exerciseName: ex.name,
      category: ex.category,
      detailedSets: bfSets.map((s, idx) => ({
        ...s,
        id: `bf_${Date.now()}_${idx}`,
        repsUnit: ex.mode === 'DURATION' ? 'sec' : undefined,
      })),
      updatedAt: Date.now(),
    };
    onAddHistory(newEntry);
    onNotify(`已補登「${ex.name}」至 ${formatShortDateZh(selectedDate)}`);
    requestClose();
  };

  const totalSelectedSets = selectedDayEntries.reduce((acc, e) => acc + e.detailedSets.length, 0);

  return (
    <div id="view-stats">
      <header className="top-bar" style={{ ['--hdr-bg' as string]: 'var(--lav)' }}>
        <button type="button" className="btn-flat icon-only" aria-label="返回首頁" onClick={onBackHome}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div className="page-title">統計</div>
        <button
          type="button"
          className="btn-flat is-butter"
          id="btn-share-summary"
          disabled={sharing}
          onClick={handleShareScreenshot}
        >
          {sharing ? '生成中...' : '分享'}
        </button>
      </header>

      <main className="stats-scroll">
        <div className="seg-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'trend'}
            className={`seg-tab ${tab === 'trend' ? 'is-active' : ''}`}
            onClick={() => setTab('trend')}
          >
            強度趨勢圖
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'calendar'}
            className={`seg-tab ${tab === 'calendar' ? 'is-active' : ''}`}
            onClick={() => setTab('calendar')}
          >
            訓練日曆
          </button>
        </div>

        {tab === 'calendar' ? (
          <>
            <section className="comic-card">
              <div className="card-head" style={{ marginBottom: 8 }}>
                <button type="button" className="btn-flat icon-only" style={{ width: 36, height: 36, minWidth: 36, minHeight: 36 }} aria-label="上個月" onClick={() => shiftMonth(-1)}>‹</button>
                <div className="tnum" style={{ fontSize: 16, fontWeight: 900 }}>{year} 年 {month0 + 1} 月</div>
                <button type="button" className="btn-flat icon-only" style={{ width: 36, height: 36, minWidth: 36, minHeight: 36 }} aria-label="下個月" onClick={() => shiftMonth(1)}>›</button>
              </div>
              <div className="cal-grid">
                {DOW_LABELS.map(d => <div key={d} className="cal-dow">{d}</div>)}
                {monthCells.map((dateStr, i) => {
                  if (!dateStr) return <div key={`empty-${i}`} />;
                  const dayNum = Number(dateStr.slice(8, 10));
                  const isTrained = trainedDateSet.has(dateStr);
                  const isSel = dateStr === selectedDate;
                  const isToday = dateStr === today;
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      className={`cal-cell tnum ${isTrained ? 'is-trained' : ''} ${isSel ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                      onClick={() => setSelectedDate(dateStr)}
                    >
                      <span>{dayNum}</span>
                      {isTrained && <span className="cal-dot" />}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Shareable Day Summary Card */}
            <section className="comic-card" ref={captureRef} id="calendar-day-summary">
              <div className="card-head" style={{ marginBottom: 10 }}>
                <div>
                  <div className="tnum" style={{ fontSize: 16, fontWeight: 900 }}>{formatShortDateZh(selectedDate)}</div>
                  <div className="tnum" style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)' }}>
                    {selectedDayEntries.length > 0
                      ? `${selectedDayEntries.length} 個動作 · 共 ${totalSelectedSets} 組`
                      : '當日無訓練紀錄'}
                  </div>
                </div>
                <button
                  type="button"
                  id="btn-open-backfill"
                  className="btn-flat is-mint"
                  style={{ minHeight: 38, padding: '0 12px' }}
                  onClick={() => setBackfillOpen(true)}
                >
                  + 補登
                </button>
              </div>

              {selectedDayEntries.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {selectedDayEntries.map(entry => (
                    <div
                      key={entry.id}
                      style={{ border: 'var(--b2)', borderRadius: 16, background: 'var(--bg)', padding: '10px 12px' }}
                    >
                      <button
                        type="button"
                        className="h-item-btn"
                        style={{ padding: '0 0 6px', margin: 0, borderBottom: '2px dashed rgba(29,36,48,0.18)', borderRadius: 0 }}
                        onClick={() => onEditHistory(entry)}
                      >
                        <span style={{ fontWeight: 900, fontSize: 15 }}>{entry.exerciseName}</span>
                        <span className="h-part" style={{ fontSize: 11 }}>{entry.category} · 編輯</span>
                      </button>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                        {entry.detailedSets.map((s, idx) => (
                          <div key={idx} className="tnum" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}>
                            <span>
                              {s.isWarmup ? '熱身' : `第 ${idx + 1} 組`}：{s.weight}kg × {s.reps}{s.repsUnit === 'min' ? '分' : s.repsUnit === 'sec' ? '秒' : '下'}
                            </span>
                            <span style={{ color: 'var(--ink-soft)' }}>{rirSuffix(s.rir).trim()}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)', padding: '18px 0' }}>
                  這一天尚未記錄訓練，點擊右上角「+ 補登」補記組數。
                </div>
              )}
            </section>
          </>
        ) : (
          <section className="comic-card" ref={captureRef}>
            <div className="card-head">
              <h2 className="card-title">動作最佳重量總覽</h2>
              <span className="h-part">T4 互動折線圖預備中</span>
            </div>
            {exerciseBestRows.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {exerciseBestRows.map(row => (
                  <div
                    key={row.name}
                    style={{
                      border: 'var(--b2)',
                      borderRadius: 14,
                      background: 'var(--bg)',
                      padding: '10px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {row.name}
                      </div>
                      <div className="tnum" style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)' }}>
                        {row.category} · {row.sessions} 次紀錄 · 最近 {formatShortDateZh(row.lastDate)}
                      </div>
                    </div>
                    <div className="tnum" style={{ fontSize: 16, fontWeight: 900, color: 'var(--mint-dark)', flexShrink: 0 }}>
                      {row.maxWeight} kg
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)', padding: '20px 0' }}>
                尚無歷史紀錄，完成訓練後即可查看強度趨勢。
              </div>
            )}
          </section>
        )}
      </main>

      {/* Backfill Drawer */}
      {backfillOpen && (
        <BottomSheet id="sheet-backfill" onClose={() => setBackfillOpen(false)}>
          {(requestClose) => (
            <>
              <div className="sheet-handle-zone"><div className="sheet-handle-bar" /></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>補登訓練紀錄</div>
                  <div className="tnum" style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)' }}>日期：{formatShortDateZh(selectedDate)}</div>
                </div>
                <button
                  type="button"
                  className="btn-flat icon-only"
                  style={{ width: 38, height: 38, minWidth: 38, minHeight: 38 }}
                  aria-label="關閉"
                  onClick={requestClose}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              </div>

              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>搜尋並選擇動作</div>
              <input
                type="search"
                className="field-input"
                style={{ minHeight: 40, fontSize: 13, marginBottom: 6 }}
                value={bfSearch}
                onChange={e => setBfSearch(e.target.value)}
                placeholder="輸入動作名稱或部位快速篩選..."
              />
              <div style={{ maxHeight: 138, overflowY: 'auto', border: 'var(--b2)', borderRadius: 14, background: 'var(--card)', padding: 6, display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 }}>
                {filteredBfExercises.map(ex => (
                  <button
                    key={ex.id}
                    type="button"
                    className={`btn-flat ${ex.id === bfExerciseId ? 'is-butter' : ''}`}
                    style={{ width: '100%', minHeight: 36, justifyContent: 'space-between', fontSize: 13 }}
                    onClick={() => setBfExerciseId(ex.id)}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex.name}</span>
                    <span style={{ fontSize: 11, color: 'var(--ink-soft)', flexShrink: 0 }}>{ex.category}</span>
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '44px 1fr 1fr 66px 38px', gap: 6, padding: '0 8px 6px', fontSize: 11, fontWeight: 800, color: 'var(--ink-soft)', textAlign: 'center' }}>
                <span>組數</span>
                <span>重量(kg)</span>
                <span>次數/秒</span>
                <span>RIR</span>
                <span>刪除</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                {bfSets.map((s, idx) => (
                  <div key={idx} className="he-set-row">
                    <span className="tnum" style={{ textAlign: 'center', fontSize: 12, fontWeight: 900 }}>#{idx + 1}</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      className="he-mini-inp tnum"
                      value={s.weight}
                      onChange={e => setBfSets(prev => prev.map((it, i) => i === idx ? { ...it, weight: Number(e.target.value) || 0 } : it))}
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      className="he-mini-inp tnum"
                      value={s.reps}
                      onChange={e => setBfSets(prev => prev.map((it, i) => i === idx ? { ...it, reps: Math.max(0, Number(e.target.value) || 0) } : it))}
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="5"
                      className="he-mini-inp tnum"
                      value={s.rir ?? 2}
                      onChange={e => setBfSets(prev => prev.map((it, i) => i === idx ? { ...it, rir: Math.max(0, Math.min(5, Number(e.target.value) || 0)) } : it))}
                    />
                    <button
                      type="button"
                      className="btn-flat is-coral icon-only"
                      style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, borderRadius: 10 }}
                      aria-label="刪除此組"
                      onClick={() => setBfSets(prev => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-flat is-butter"
                  style={{ minHeight: 46 }}
                  onClick={() => {
                    const last = bfSets[bfSets.length - 1] || {
                      id: 'bf_new',
                      weight: 60,
                      reps: 8,
                      rir: 2,
                      isWarmup: false,
                      isDropSet: false,
                      weightUnit: 'kg' as const,
                    };
                    setBfSets(prev => [...prev, { ...last, id: `bf_${Date.now()}_${prev.length}` }]);
                  }}
                >
                  + 加一組
                </button>
                <button
                  type="button"
                  className="btn-flat is-mint"
                  style={{ flex: 1, minHeight: 46, fontSize: 15 }}
                  onClick={() => handleSaveBackfill(requestClose)}
                >
                  確認補登
                </button>
              </div>
            </>
          )}
        </BottomSheet>
      )}
    </div>
  );
};

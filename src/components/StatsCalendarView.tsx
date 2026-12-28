import React, { useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import type { ExerciseV2, HistoryEntryV2 } from '../types';
import { ymdTaipei } from '../lib/date';
import { rirSuffix } from '../lib/rir';
import { isStagnant, setE1RMkg } from '../lib/stats';
import { calculateTotalVolume } from '../lib/workout';
import { BottomSheet } from './BottomSheet';
import { MonsterDropdown } from './MonsterDropdown';

export type StatsTab = 'trend' | 'calendar';
type TrendMetric = 'e1RM' | 'max' | 'vol';

interface StatsCalendarViewProps {
  initialTab: StatsTab;
  exercises: ExerciseV2[];
  history: HistoryEntryV2[];
  onBackHome: () => void;
  onEditHistory: (entry: HistoryEntryV2) => void;
  onAddHistory: (entry: HistoryEntryV2) => void;
  onNotify: (msg: string) => void;
}

// 1:1 prototype_monster_full.html: Monday-first calendar headers
const DOW_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

function buildMonthGridMondayFirst(year: number, month0: number): (string | null)[] {
  const jsDow = new Date(year, month0, 1).getDay(); // 0=Sun..6=Sat
  const offset = (jsDow + 6) % 7; // 0=Mon..6=Sun
  const daysInMonth = new Date(year, month0 + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month0 + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push(`${year}-${mm}-${dd}`);
  }
  return cells;
}

function formatYmdZh(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${y}年${m}月${d}日`;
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

  // T4 Trend chart state
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('e1RM');
  const activeExercises = useMemo(
    () => exercises.filter(e => !e.deletedAt).sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999)),
    [exercises]
  );

  const activeHistory = useMemo(
    () => history.filter(h => !h.deletedAt && h.detailedSets.length > 0),
    [history]
  );

  // Default selected exercise in Trend tab: first exercise that has history, or first active exercise
  const [trendExId, setTrendExId] = useState<string>(() => {
    const loggedNames = new Set(activeHistory.map(h => h.exerciseName));
    const hit = activeExercises.find(e => loggedNames.has(e.name));
    return hit?.id || activeExercises[0]?.id || '';
  });

  // Backfill drawer state (1:1 prototype: 3-column weight / reps / sets)
  const [backfillOpen, setBackfillOpen] = useState(false);
  const [bfExerciseId, setBfExerciseId] = useState<string>(() => activeExercises[0]?.id || '');
  const [bfWeight, setBfWeight] = useState('60');
  const [bfReps, setBfReps] = useState('10');
  const [bfSetsCount, setBfSetsCount] = useState('3');

  const captureRef = useRef<HTMLDivElement | null>(null);
  const trendScrollRef = useRef<HTMLDivElement | null>(null);

  const exerciseOptions = useMemo(
    () => activeExercises.map(e => ({ value: e.id, label: e.name, meta: e.category })),
    [activeExercises]
  );

  const selectedTrendEx = useMemo(
    () => activeExercises.find(e => e.id === trendExId) || activeExercises[0],
    [activeExercises, trendExId]
  );

  // Build chronological trend points for selected exercise (e1RM, max weight, total volume)
  const trendPoints = useMemo(() => {
    if (!selectedTrendEx) return [];
    const byDate = new Map<string, { d: string; fullDate: string; e1RM: number; max: number; vol: number }>();
    const matching = activeHistory.filter(
      h => h.exerciseId === selectedTrendEx.id || h.exerciseName.trim() === selectedTrendEx.name.trim()
    );
    for (const h of matching) {
      const workSets = h.detailedSets.filter(s => !s.isWarmup);
      if (!workSets.length) continue;
      let dayE1rm = 0;
      let dayMax = 0;
      for (const s of workSets) {
        const est = setE1RMkg(s);
        if (est !== null && est > dayE1rm) dayE1rm = est;
        const wKg = s.weightUnit === 'lb' ? s.weight * 0.45359237 : s.weight;
        if (wKg > dayMax) dayMax = wKg;
      }
      const dayVol = calculateTotalVolume(workSets, 'kg', selectedTrendEx.mode === 'DURATION');
      const prev = byDate.get(h.date);
      const shortD = `${Number(h.date.slice(5, 7))}/${Number(h.date.slice(8, 10))}`;
      if (!prev) {
        byDate.set(h.date, {
          d: shortD,
          fullDate: h.date,
          e1RM: Math.round(dayE1rm * 10) / 10,
          max: Math.round(dayMax * 10) / 10,
          vol: Math.round(dayVol),
        });
      } else {
        byDate.set(h.date, {
          d: shortD,
          fullDate: h.date,
          e1RM: Math.max(prev.e1RM, Math.round(dayE1rm * 10) / 10),
          max: Math.max(prev.max, Math.round(dayMax * 10) / 10),
          vol: Math.round(prev.vol + dayVol),
        });
      }
    }
    return Array.from(byDate.values()).sort((a, b) => a.fullDate.localeCompare(b.fullDate));
  }, [activeHistory, selectedTrendEx]);

  const stagnantFlag = useMemo(() => {
    if (!selectedTrendEx) return false;
    return isStagnant(activeHistory, selectedTrendEx);
  }, [activeHistory, selectedTrendEx]);

  // Auto-scroll trend chart to rightmost (latest) point
  useEffect(() => {
    if (tab === 'trend' && trendScrollRef.current) {
      trendScrollRef.current.scrollLeft = trendScrollRef.current.scrollWidth;
    }
  }, [tab, trendExId, trendMetric, trendPoints.length]);

  // Calendar derived data
  const monthPrefix = `${year}-${String(month0 + 1).padStart(2, '0')}-`;
  const trainedDateSet = useMemo(() => {
    const set = new Set<string>();
    activeHistory.forEach(h => set.add(h.date));
    return set;
  }, [activeHistory]);

  const trainedCountThisMonth = useMemo(() => {
    let count = 0;
    trainedDateSet.forEach(d => { if (d.startsWith(monthPrefix)) count += 1; });
    return count;
  }, [trainedDateSet, monthPrefix]);

  const selectedDayEntries = useMemo(
    () => activeHistory.filter(h => h.date === selectedDate),
    [activeHistory, selectedDate]
  );

  const monthCells = useMemo(() => buildMonthGridMondayFirst(year, month0), [year, month0]);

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
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const canvas = await html2canvas(target, {
        backgroundColor: '#faf5ea',
        scale: Math.min(2, window.devicePixelRatio || 2),
        useCORS: true,
        onclone: (clonedDoc) => {
          // Only adjust the cloned offscreen DOM for html2canvas baseline rendering; live UI stays untouched
          const fixStyle = clonedDoc.createElement('style');
          fixStyle.textContent = `
            img, svg { display: inline-block !important; }
            #trend-card, #calendar-day-summary {
              padding: 18px !important;
            }
            #trend-card .m-dd-trigger {
              padding-top: 2px !important;
              padding-bottom: 10px !important;
              overflow: visible !important;
            }
            #trend-card .m-dd-trigger > span {
              overflow: visible !important;
              display: inline-block !important;
              line-height: 1.3 !important;
            }
            #trend-card .toggle-chip,
            #calendar-day-summary .btn-flat {
              line-height: 1 !important;
              overflow: visible !important;
              padding-top: 2px !important;
              padding-bottom: 10px !important;
            }
            #trend-card #trend-status {
              padding-top: 4px !important;
              padding-bottom: 14px !important;
              line-height: 1.35 !important;
            }
          `;
          clonedDoc.head.appendChild(fixStyle);
        },
      });
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('截圖生成失敗');

      const filename = `workout3d-${tab === 'calendar' ? selectedDate : 'trend'}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: `訓練摘要 ${selectedDate}`, files: [file] });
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
        onNotify('已產生訓練摘要截圖');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      onNotify('截圖產生失敗，請稍後再試');
    } finally {
      setSharing(false);
    }
  };

  const handleSaveBackfill = (requestClose: () => void) => {
    const ex = activeExercises.find(e => e.id === bfExerciseId) || activeExercises[0];
    if (!ex) {
      onNotify('請先選擇要補登的動作');
      return;
    }
    const w = parseFloat(bfWeight) || 0;
    const r = Math.max(1, parseInt(bfReps, 10) || 1);
    const n = Math.max(1, Math.min(20, parseInt(bfSetsCount, 10) || 3));
    const ts = Date.now();
    const newEntry: HistoryEntryV2 = {
      id: `h_${ts}`,
      date: selectedDate,
      exerciseId: ex.id,
      exerciseName: ex.name,
      category: ex.category,
      detailedSets: Array.from({ length: n }, (_, idx) => ({
        id: `bf_${ts}_${idx}`,
        weight: w,
        reps: r,
        rir: 2,
        isWarmup: false,
        isDropSet: false,
        weightUnit: 'kg',
        repsUnit: ex.mode === 'DURATION' ? 'sec' : undefined,
      })),
      updatedAt: ts,
    };
    onAddHistory(newEntry);
    onNotify(`已補登 ${Number(selectedDate.slice(5, 7))}/${Number(selectedDate.slice(8, 10))}「${ex.name}」`);
    requestClose();
  };

  // Compute SVG Trend Chart geometry (1:1 prototype_monster_full.html)
  const chartData = useMemo(() => {
    if (!trendPoints.length) return null;
    const vals = trendPoints.map(p => p[trendMetric]);
    const rawMax = Math.max(...vals);
    const rawMin = Math.min(...vals);
    const pad = Math.max(2, (rawMax - rawMin) * 0.25);
    const yMax = Math.ceil(rawMax + pad);
    const yMin = Math.max(0, Math.floor(rawMin - pad));
    const yRange = Math.max(1, yMax - yMin);
    const ticks = [
      yMax,
      Math.round(yMin + yRange * 0.66),
      Math.round(yMin + yRange * 0.33),
      yMin,
    ];
    const stepX = 66;
    const padX = 28;
    const topY = 18;
    const botY = 114;
    const svgW = Math.max(300, padX * 2 + Math.max(0, trendPoints.length - 1) * stepX);
    const coords = trendPoints.map((p, idx) => {
      const x = trendPoints.length === 1 ? svgW / 2 : padX + idx * stepX;
      const y = botY - ((p[trendMetric] - yMin) / yRange) * (botY - topY);
      return { x, y, d: p.d, v: p[trendMetric] };
    });
    const latest = vals[vals.length - 1];
    const pr = rawMax;
    return { ticks, svgW, topY, botY, coords, latest, pr };
  }, [trendPoints, trendMetric]);

  return (
    <div id="view-stats">
      <header className="top-bar" style={{ ['--hdr-bg' as string]: 'var(--lav)' }}>
        <button type="button" className="btn-flat icon-only" id="btn-stats-back" aria-label="返回首頁" onClick={onBackHome}>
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

      {/* 1:1 prototype .seg-bar (two standalone bold-outline buttons) */}
      <div className="seg-bar" role="tablist">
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

      {tab === 'trend' ? (
        <main className="sub-panel" key="panel-trend">
          <div className="comic-card" ref={captureRef} id="trend-card">
            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--ink-soft)', marginBottom: 6 }}>選擇檢視動作</div>
            <MonsterDropdown
              id="stats-ex-dd"
              value={selectedTrendEx?.id || ''}
              options={exerciseOptions}
              onChange={val => setTrendExId(val)}
              searchable
              searchPlaceholder="快速搜尋動作..."
              emptyText="找不到符合的動作"
            />

            <div className="card-head" style={{ marginTop: 16 }}>
              <h2 className="card-title">強度變化曲線</h2>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`toggle-chip ${trendMetric === 'e1RM' ? 'is-on' : ''}`}
                  style={{ minHeight: 34, padding: '0 9px' }}
                  onClick={() => setTrendMetric('e1RM')}
                >
                  e1RM
                </button>
                <button
                  type="button"
                  className={`toggle-chip ${trendMetric === 'max' ? 'is-on' : ''}`}
                  style={{ minHeight: 34, padding: '0 9px' }}
                  onClick={() => setTrendMetric('max')}
                >
                  最大
                </button>
                <button
                  type="button"
                  className={`toggle-chip ${trendMetric === 'vol' ? 'is-on' : ''}`}
                  style={{ minHeight: 34, padding: '0 9px' }}
                  onClick={() => setTrendMetric('vol')}
                >
                  容量
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10, gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <span style={{ fontSize: 15, fontWeight: 900 }}>{selectedTrendEx?.name || '尚無動作'}</span>
                {chartData && (
                  <span className="tnum" style={{ marginLeft: 8, fontSize: 12, fontWeight: 800, color: 'var(--ink-soft)' }}>
                    PR {trendMetric === 'vol' ? `${chartData.pr.toLocaleString()} kg` : `${chartData.pr.toFixed(1)} kg`}
                  </span>
                )}
              </div>
              <span className="tnum" style={{ fontSize: 20, fontWeight: 900, color: 'var(--mint-dark)', flexShrink: 0 }}>
                {chartData
                  ? trendMetric === 'vol'
                    ? `${chartData.latest.toLocaleString()} kg`
                    : `${chartData.latest.toFixed(1)} kg`
                  : '--'}
              </span>
            </div>

            {chartData ? (
              <div className="trend-frame">
                <div className="trend-yaxis tnum" id="trend-yaxis">
                  {chartData.ticks.map((v, idx) => (
                    <span key={idx}>{v}</span>
                  ))}
                </div>
                <div className="trend-scroll" ref={trendScrollRef}>
                  <svg id="trend-svg" width={chartData.svgW} height={146} viewBox={`0 0 ${chartData.svgW} 146`}>
                    {[0, 0.33, 0.66, 1].map((r, i) => {
                      const gy = chartData.topY + r * (chartData.botY - chartData.topY);
                      return (
                        <line
                          key={i}
                          x1={0}
                          y1={gy}
                          x2={chartData.svgW}
                          y2={gy}
                          stroke="rgba(29,36,48,0.12)"
                          strokeDasharray="4 4"
                          strokeWidth={1.2}
                        />
                      );
                    })}
                    {chartData.coords.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#1d2430"
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={chartData.coords.map(c => `${c.x},${c.y.toFixed(1)}`).join(' ')}
                      />
                    )}
                    {chartData.coords.map((c, idx) => {
                      const isLast = idx === chartData.coords.length - 1;
                      return (
                        <g key={idx}>
                          <circle
                            cx={c.x}
                            cy={Number(c.y.toFixed(1))}
                            r={isLast ? 6 : 5}
                            fill={isLast ? '#67c5aa' : '#ffe074'}
                            stroke="#1d2430"
                            strokeWidth={2.5}
                          />
                          <text
                            x={c.x}
                            y={Number((c.y - 9).toFixed(1))}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight={800}
                            fill="#1d2430"
                          >
                            {c.v}
                          </text>
                          <text
                            x={c.x}
                            y={138}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight={700}
                            fill="#525d6e"
                          >
                            {c.d}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            ) : (
              <div style={{ border: 'var(--b2)', borderRadius: 16, background: 'var(--bg)', padding: '28px 14px', textAlign: 'center', fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)' }}>
                「{selectedTrendEx?.name}」尚無歷史訓練紀錄，完成至少 1 次訓練即可繪製趨勢曲線。
              </div>
            )}

            <div
              id="trend-status"
              style={{
                marginTop: 10,
                padding: '10px 12px',
                borderRadius: 14,
                border: 'var(--b2)',
                background: stagnantFlag ? 'var(--coral-light)' : 'var(--mint-light)',
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              {stagnantFlag
                ? '狀態：已連續 3 次未突破最佳（觸發停滯警示）'
                : '狀態：持續進步中（未觸發 3 次停滯警示）'}
            </div>
          </div>
        </main>
      ) : (
        <main className="sub-panel" key="panel-cal">
          <div className="comic-card">
            <div className="card-head" style={{ marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="btn-flat icon-only"
                  style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, borderRadius: 10 }}
                  aria-label="上個月"
                  onClick={() => shiftMonth(-1)}
                >
                  ‹
                </button>
                <h2 className="card-title tnum">{year} 年 {month0 + 1} 月</h2>
                <button
                  type="button"
                  className="btn-flat icon-only"
                  style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, borderRadius: 10 }}
                  aria-label="下個月"
                  onClick={() => shiftMonth(1)}
                >
                  ›
                </button>
                {(year !== Number(today.slice(0, 4)) || month0 !== Number(today.slice(5, 7)) - 1 || selectedDate !== today) && (
                  <button
                    type="button"
                    id="btn-cal-reset-today"
                    className="wk-reset-btn"
                    style={{ width: 34, height: 34, borderRadius: 10 }}
                    aria-label="回到今日"
                    title="回到今日"
                    onClick={() => {
                      setYear(Number(today.slice(0, 4)));
                      setMonth0(Number(today.slice(5, 7)) - 1);
                      setSelectedDate(today);
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                  </button>
                )}
              </div>
              <span className="tnum" style={{ fontSize: 13, fontWeight: 800, color: 'var(--mint-dark)' }}>
                已練 {trainedCountThisMonth} 天
              </span>
            </div>

            <div className="cal-grid">
              {DOW_LABELS.map(d => (
                <div key={d} className="cal-head">{d}</div>
              ))}
              {monthCells.map((dateStr, i) => {
                if (!dateStr) return <div key={`empty-${i}`} />;
                const dayNum = Number(dateStr.slice(8, 10));
                const hasLog = trainedDateSet.has(dateStr);
                const isSel = dateStr === selectedDate;
                const isToday = dateStr === today;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    className={`cal-day tnum ${hasLog ? 'has-log' : ''} ${isSel ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                    onClick={() => setSelectedDate(dateStr)}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="comic-card" ref={captureRef} id="calendar-day-summary">
            <div className="card-head" style={{ marginBottom: 10 }}>
              <div className="tnum" style={{ fontSize: 15, fontWeight: 900 }}>
                {formatYmdZh(selectedDate)} {selectedDayEntries.length ? '· 已完成訓練' : '· 休息日'}
              </div>
              <button
                type="button"
                id="btn-open-backfill"
                className="btn-flat is-butter"
                style={{ minHeight: 36, padding: '0 12px' }}
                onClick={() => setBackfillOpen(true)}
              >
                + 補登
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {selectedDayEntries.length > 0 ? (
                selectedDayEntries.map(entry => (
                  <button
                    key={entry.id}
                    type="button"
                    className="cal-item-btn"
                    onClick={() => onEditHistory(entry)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontSize: 14, fontWeight: 900 }}>{entry.exerciseName}</span>
                      <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--ink-soft)' }}>編輯</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {entry.detailedSets.map((s, idx) => (
                        <div key={idx} className="tnum" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}>
                          <span>{s.isWarmup ? '熱身組' : `第 ${idx + 1} 組`}</span>
                          <span>{s.weight}kg × {s.reps}{s.repsUnit === 'min' ? '分' : s.repsUnit === 'sec' ? '秒' : '次'}</span>
                          <span style={{ color: 'var(--mint-dark)' }}>{rirSuffix(s.rir).trim() || 'RIR2'}</span>
                        </div>
                      ))}
                    </div>
                  </button>
                ))
              ) : (
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)' }}>
                  當日無訓練紀錄，點右上「+ 補登」可立即補記。
                </div>
              )}
            </div>
          </div>
        </main>
      )}

      {/* 1:1 prototype Backfill Sheet */}
      {backfillOpen && (
        <BottomSheet id="sheet-backfill" onClose={() => setBackfillOpen(false)}>
          {(requestClose) => (
            <>
              <div className="sheet-handle-zone"><div className="sheet-handle-bar" /></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>補登訓練紀錄</div>
                  <div className="tnum" style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)' }}>{formatYmdZh(selectedDate)}</div>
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

              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>選擇動作</div>
              <MonsterDropdown
                id="bf-ex-dd"
                value={bfExerciseId}
                options={exerciseOptions}
                onChange={val => setBfExerciseId(val)}
                searchable
                searchPlaceholder="快速搜尋動作..."
                emptyText="找不到符合的動作"
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}>重量 (kg)</div>
                  <input type="number" inputMode="decimal" className="field-input tnum" value={bfWeight} onChange={e => setBfWeight(e.target.value)} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}>次數</div>
                  <input type="number" inputMode="numeric" className="field-input tnum" value={bfReps} onChange={e => setBfReps(e.target.value)} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}>組數</div>
                  <input type="number" inputMode="numeric" className="field-input tnum" value={bfSetsCount} onChange={e => setBfSetsCount(e.target.value)} />
                </div>
              </div>

              <button
                type="button"
                className="btn-flat is-mint"
                style={{ width: '100%', minHeight: 50, marginTop: 16, fontSize: 15 }}
                onClick={() => handleSaveBackfill(requestClose)}
              >
                儲存補登紀錄
              </button>
            </>
          )}
        </BottomSheet>
      )}
    </div>
  );
};

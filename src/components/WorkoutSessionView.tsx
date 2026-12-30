import React, { useEffect, useState } from 'react';
import type { ActiveExerciseEntryV2, ExerciseV2, SetDataV2 } from '../types';
import { calculateTotalVolume } from '../lib/workout';
import { RIR_OPTIONS, rirLabel } from '../lib/rir';
import { useBackHandler } from '../lib/backNav';
import { BottomSheet } from './BottomSheet';
import { SmartNumberInput } from './SmartNumberInput';

interface WorkoutSessionViewProps {
  exercise: ExerciseV2;
  entry: ActiveExerciseEntryV2;
  previousBest?: string | null;
  previousVolume?: string | null;
  switchableExercises: { exercise: ExerciseV2; setsCount: number }[];
  onUpdateEntry: (updater: (prev: ActiveExerciseEntryV2) => ActiveExerciseEntryV2) => void;
  onBackToPicker: () => void;
  onSwitchExercise: (targetId: string) => void;
  onFinishExercise: () => void;
  onOpen3D: () => void;
}

export const WorkoutSessionView: React.FC<WorkoutSessionViewProps> = ({
  exercise,
  entry,
  previousBest,
  previousVolume,
  switchableExercises,
  onUpdateEntry,
  onBackToPicker,
  onSwitchExercise,
  onFinishExercise,
  onOpen3D,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [switchModalOpen, setSwitchModalOpen] = useState(false);
  const [confirmDelIdx, setConfirmDelIdx] = useState<number | null>(null);
  const [confirmDelDropIdx, setConfirmDelDropIdx] = useState<number | null>(null);

  useBackHandler(switchModalOpen, () => setSwitchModalOpen(false));
  useBackHandler(confirmDelIdx !== null, () => setConfirmDelIdx(null));
  useBackHandler(confirmDelDropIdx !== null, () => setConfirmDelDropIdx(null));

  const restRemaining = entry.restEndAt > now ? Math.max(0, Math.ceil((entry.restEndAt - now) / 1000)) : 0;
  const isResting = restRemaining > 0;

  useEffect(() => {
    const sync = () => setNow(Date.now());
    const id = window.setInterval(sync, 250);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  const totalVol = calculateTotalVolume(entry.logs, entry.weightUnit, entry.isDuration);
  const restText = `${String(Math.floor(restRemaining / 60)).padStart(2, '0')}:${String(restRemaining % 60).padStart(2, '0')}`;
  const restPct = Math.max(0, Math.min(100, (restRemaining / Math.max(1, entry.restTotal)) * 100));

  const handleLogSet = () => {
    const w = parseFloat(entry.weightInput) || 0;
    const r = parseInt(entry.repsInput, 10) || 0;
    const newSet: SetDataV2 = {
      id: `set_${Date.now()}`,
      weight: w,
      reps: r,
      rir: entry.rir,
      isWarmup: entry.isWarmup,
      isDropSet: entry.isDropSet,
      dropWeight: entry.isDropSet ? parseFloat(entry.dropWeightInput) || 0 : undefined,
      dropReps: entry.isDropSet ? parseInt(entry.dropRepsInput, 10) || 0 : undefined,
      weightUnit: entry.weightUnit,
      repsUnit: entry.isDuration ? 'sec' : undefined,
    };
    const dur = Math.max(1, exercise.defaultRestSec || 90);
    onUpdateEntry(prev => ({
      ...prev,
      logs: [...prev.logs, newSet],
      restTotal: dur,
      restEndAt: Date.now() + dur * 1000,
      restDrawerOpen: true,
    }));
  };

  const adjustRest = (deltaSec: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    onUpdateEntry(prev => {
      const nextEnd = Math.max(Date.now(), prev.restEndAt + deltaSec * 1000);
      const rem = Math.ceil((nextEnd - Date.now()) / 1000);
      return {
        ...prev,
        restEndAt: rem > 0 ? nextEnd : 0,
        restTotal: Math.max(prev.restTotal, rem),
        restDrawerOpen: rem > 0 ? prev.restDrawerOpen : false,
      };
    });
  };

  const stopRest = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    onUpdateEntry(prev => ({ ...prev, restEndAt: 0, restDrawerOpen: false }));
  };

  const handleSwitchClick = () => {
    if (switchableExercises.length < 2) return;
    if (switchableExercises.length === 2) {
      const other = switchableExercises.find(x => x.exercise.id !== exercise.id);
      if (other) onSwitchExercise(other.exercise.id);
      return;
    }
    setSwitchModalOpen(true);
  };

  const handleRemoveDropSet = (idx: number, setItem: SetDataV2) => {
    if ((setItem.dropWeight || 0) > 0 || (setItem.dropReps || 0) > 0) {
      setConfirmDelDropIdx(idx);
      return;
    }
    onUpdateEntry(p => ({
      ...p,
      logs: p.logs.map((item, i) => (i === idx ? { ...item, isDropSet: false, dropWeight: undefined, dropReps: undefined } : item)),
    }));
  };

  return (
    <div id="view-session">
      <header className="top-bar" style={{ ['--hdr-bg' as string]: 'var(--butter)' }}>
        <button type="button" className="btn-flat icon-only" id="btn-session-back" aria-label="返回動作庫" onClick={onBackToPicker}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div className="page-title">{exercise.name}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {switchableExercises.length >= 2 && (
            <button type="button" className="btn-flat is-lav" id="btn-switch-ex" style={{ padding: '0 10px' }} onClick={handleSwitchClick}>
              切換動作
            </button>
          )}
          <button type="button" className="btn-flat is-mint" onClick={onOpen3D}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M12 12v9M12 12l8-4.5M12 12L4 7.5" /></svg>
            3D
          </button>
        </div>
      </header>

      <main className="session-body">
        <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--ink-soft)', padding: '0 2px' }}>
          {exercise.muscles.map(m => `${m.label} ${m.share}`).join(' · ')}
        </div>

        <div className="mode-bar">
          <button type="button" className="toggle-chip is-mint tnum" onClick={() => onUpdateEntry(p => ({ ...p, weightUnit: p.weightUnit === 'kg' ? 'lb' : 'kg' }))}>
            {entry.weightUnit}
          </button>
          <button type="button" className={`toggle-chip ${entry.isWarmup ? 'is-on' : ''}`} onClick={() => onUpdateEntry(p => ({ ...p, isWarmup: !p.isWarmup }))}>
            熱身組
          </button>
          <button type="button" className={`toggle-chip ${entry.isDropSet ? 'is-coral' : ''}`} onClick={() => onUpdateEntry(p => ({ ...p, isDropSet: !p.isDropSet }))}>
            遞減組
          </button>
          <button type="button" className="toggle-chip" onClick={() => onUpdateEntry(p => ({ ...p, isDuration: !p.isDuration }))}>
            {entry.isDuration ? '模式：計時' : '模式：次數'}
          </button>
        </div>

        <div className="session-set-indicator">
          <span className="session-set-badge tnum" id="session-current-set">第 {entry.logs.length + 1} 組</span>
        </div>

        <div className="dial-grid">
          <label className="dial-card">
            <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--ink-soft)' }}>重量 ({entry.weightUnit})</span>
            <SmartNumberInput
              allowDecimal
              min={0}
              className="num-input-big tnum"
              value={entry.weightInput}
              onValueChange={val => onUpdateEntry(p => ({ ...p, weightInput: val }))}
            />
          </label>
          <label className="dial-card">
            <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--ink-soft)' }}>{entry.isDuration ? '秒數' : '次數'}</span>
            <SmartNumberInput
              min={0}
              className="num-input-big tnum"
              value={entry.repsInput}
              onValueChange={val => onUpdateEntry(p => ({ ...p, repsInput: val }))}
            />
          </label>
        </div>

        <div className={`drop-accordion ${entry.isDropSet ? 'is-open' : ''}`}>
          <div className="drop-inner">
            <div className="comic-card" style={{ background: 'var(--coral-light)', padding: '12px 14px' }}>
              <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 8 }}>遞減接續重量與次數</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <SmartNumberInput allowDecimal min={0} className="field-input tnum" value={entry.dropWeightInput} onValueChange={val => onUpdateEntry(p => ({ ...p, dropWeightInput: val }))} placeholder="遞減重量" />
                <SmartNumberInput min={0} className="field-input tnum" value={entry.dropRepsInput} onValueChange={val => onUpdateEntry(p => ({ ...p, dropRepsInput: val }))} placeholder="遞減次數" />
              </div>
            </div>
          </div>
        </div>

        <div className="comic-card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 800 }}>
            <span>RIR 保留次數</span>
            <span className="tnum" style={{ color: 'var(--mint-dark)' }}>保留 {rirLabel(entry.rir)} 下</span>
          </div>
          <div className="rir-grid">
            {RIR_OPTIONS.map(v => (
              <button
                key={v}
                type="button"
                className={`rir-btn tnum ${entry.rir === v ? 'is-active' : ''}`}
                onClick={() => onUpdateEntry(p => ({ ...p, rir: v }))}
              >
                {rirLabel(v)}
              </button>
            ))}
          </div>
        </div>

        <div className="comic-card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 900, marginBottom: 10 }}>
            <span>本次已記組數</span>
            <span className="tnum">容量 {totalVol.toLocaleString()} {entry.weightUnit}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {entry.logs.length > 0 ? (
              <>
                <div className="he-set-header">
                  <span>組別</span>
                  <span>重量</span>
                  <span>{entry.isDuration ? '秒數' : '次數'}</span>
                  <span>RIR</span>
                  <span aria-hidden="true" />
                  <span aria-hidden="true" />
                </div>
                {entry.logs.map((l, idx) => (
                  <div
                    key={l.id}
                    className="he-set-card"
                    style={{ background: l.isWarmup ? 'var(--butter-light)' : 'var(--mint-light)' }}
                  >
                    <div className="he-set-main">
                      <button
                        type="button"
                        className={`toggle-chip tnum he-set-num ${l.isWarmup ? 'is-on' : ''}`}
                        title="點擊切換熱身組"
                        aria-label={`第 ${idx + 1} 組，點擊切換熱身組`}
                        onClick={() =>
                          onUpdateEntry(p => ({
                            ...p,
                            logs: p.logs.map((item, i) => (i === idx ? { ...item, isWarmup: !item.isWarmup } : item)),
                          }))
                        }
                      >
                        {l.isWarmup ? '熱身' : `#${idx + 1}`}
                      </button>
                      <SmartNumberInput
                        allowDecimal
                        min={0}
                        className="he-mini-inp tnum"
                        aria-label={`第 ${idx + 1} 組重量`}
                        value={l.weight}
                        onValueChange={raw => {
                          const val = parseFloat(raw) || 0;
                          onUpdateEntry(p => ({ ...p, logs: p.logs.map((item, i) => (i === idx ? { ...item, weight: val } : item)) }));
                        }}
                      />
                      <SmartNumberInput
                        min={0}
                        className="he-mini-inp tnum"
                        aria-label={`第 ${idx + 1} 組${entry.isDuration ? '秒數' : '次數'}`}
                        value={l.reps}
                        onValueChange={raw => {
                          const val = parseInt(raw, 10) || 0;
                          onUpdateEntry(p => ({ ...p, logs: p.logs.map((item, i) => (i === idx ? { ...item, reps: val } : item)) }));
                        }}
                      />
                      <SmartNumberInput
                        min={0}
                        max={5}
                        className="he-mini-inp tnum"
                        aria-label={`第 ${idx + 1} 組 RIR`}
                        value={l.rir ?? 2}
                        onValueChange={raw => {
                          const val = Math.max(0, Math.min(5, parseInt(raw, 10) || 0));
                          onUpdateEntry(p => ({ ...p, logs: p.logs.map((item, i) => (i === idx ? { ...item, rir: val } : item)) }));
                        }}
                      />
                      <button
                        type="button"
                        className={`btn-flat icon-only he-act-btn ${l.isDropSet ? 'is-butter' : ''}`}
                        aria-label={l.isDropSet ? `第 ${idx + 1} 組已開啟遞減組` : `幫第 ${idx + 1} 組補記遞減組`}
                        title={l.isDropSet ? '已開啟遞減組' : '補記遞減組'}
                        onClick={() => {
                          if (!l.isDropSet) {
                            onUpdateEntry(p => ({
                              ...p,
                              logs: p.logs.map((item, i) =>
                                i === idx ? { ...item, isDropSet: true, dropWeight: item.dropWeight ?? 0, dropReps: item.dropReps ?? 0 } : item
                              ),
                            }));
                          }
                        }}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="btn-flat is-coral icon-only he-act-btn"
                        aria-label="刪除此組"
                        onClick={() => setConfirmDelIdx(idx)}
                      >
                        ×
                      </button>
                    </div>

                    {l.isDropSet && (
                      <div className="he-set-drop" data-drop-row={idx}>
                        <span aria-hidden="true" />
                        <SmartNumberInput
                          allowDecimal
                          min={0}
                          className="he-drop-inp tnum"
                          aria-label={`第 ${idx + 1} 組遞減重量`}
                          value={l.dropWeight ?? 0}
                          onValueChange={raw => {
                            const val = parseFloat(raw) || 0;
                            onUpdateEntry(p => ({ ...p, logs: p.logs.map((item, i) => (i === idx ? { ...item, dropWeight: val } : item)) }));
                          }}
                        />
                        <SmartNumberInput
                          min={0}
                          className="he-drop-inp tnum"
                          aria-label={`第 ${idx + 1} 組遞減${entry.isDuration ? '秒數' : '次數'}`}
                          value={l.dropReps ?? 0}
                          onValueChange={raw => {
                            const val = parseInt(raw, 10) || 0;
                            onUpdateEntry(p => ({ ...p, logs: p.logs.map((item, i) => (i === idx ? { ...item, dropReps: val } : item)) }));
                          }}
                        />
                        <span className="he-drop-hint">遞減組</span>
                        <button
                          type="button"
                          className="btn-flat icon-only he-drop-del"
                          aria-label={`移除第 ${idx + 1} 組遞減紀錄`}
                          title="移除遞減組"
                          onClick={() => handleRemoveDropSet(idx, l)}
                        >
                          ×
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <div style={{ textAlign: 'center', fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)', padding: '10px 0' }}>
                點上方數字輸入後，按「完成第 1 組」
              </div>
            )}
          </div>
        </div>

        <div className="comic-card prev-summary-card" id="ses-prev-card">
          <div className="prev-summary-row">
            <span style={{ fontSize: 13, fontWeight: 900 }}>上次最佳紀錄</span>
            <span className="tnum" id="ses-prev-best" style={{ fontSize: 14, fontWeight: 900 }}>{previousBest || '尚無歷史紀錄'}</span>
          </div>
          <div className="prev-summary-row">
            <span style={{ fontSize: 13, fontWeight: 900 }}>上次容量</span>
            <span className="tnum" id="ses-prev-vol" style={{ fontSize: 14, fontWeight: 900 }}>{previousVolume || '尚無歷史紀錄'}</span>
          </div>
        </div>
      </main>

      {/* Bottom Dock */}
      <div className="session-dock">
        {!isResting ? (
          <div className="dock-normal">
            <button type="button" className="btn-flat is-mint" id="btn-log-set" style={{ flex: 1, minHeight: 50, fontSize: 15 }} onClick={handleLogSet}>
              完成第 {entry.logs.length + 1} 組並倒數
            </button>
            <button type="button" className="btn-flat is-butter" id="btn-finish-ex" style={{ minHeight: 50, padding: '0 18px' }} onClick={onFinishExercise}>
              結束
            </button>
          </div>
        ) : (
          <div className="dock-rest" onClick={() => onUpdateEntry(p => ({ ...p, restDrawerOpen: true }))}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 800 }}>組間休息倒數</div>
              <div style={{ fontSize: 24, fontWeight: 900 }} className="tnum">{restText}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn-flat tnum" style={{ minHeight: 40, padding: '0 10px' }} onClick={e => adjustRest(-15, e)}>-15s</button>
              <button type="button" className="btn-flat tnum" style={{ minHeight: 40, padding: '0 10px' }} onClick={e => adjustRest(15, e)}>+15s</button>
              <button type="button" className="btn-flat is-mint" style={{ minHeight: 40, padding: '0 12px' }} onClick={stopRest}>下一組</button>
            </div>
          </div>
        )}
      </div>

      {/* 80% Rest Countdown Drawer */}
      {isResting && entry.restDrawerOpen && (
        <BottomSheet isRest onClose={() => onUpdateEntry(p => ({ ...p, restDrawerOpen: false }))}>
          {(requestClose) => (
            <>
              <div>
                <div className="sheet-handle-zone"><div className="sheet-handle-bar" /></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <span style={{ fontSize: 15, fontWeight: 900 }}>{exercise.name}</span>
                  <button type="button" className="btn-flat" style={{ minHeight: 38 }} onClick={requestClose}>
                    縮小
                  </button>
                </div>
              </div>
              <div style={{ textAlign: 'center', padding: '12px 0' }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: 'var(--ink-soft)' }}>第 {entry.logs.length} 組完成 · 往下滑可縮小為底部倒數</div>
                <div className="rest-big-clock tnum">{restText}</div>
                <div className="rest-prog-track"><div className="rest-prog-fill" style={{ width: `${restPct}%` }} /></div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button type="button" className="btn-flat tnum" style={{ minHeight: 54, fontSize: 17 }} onClick={() => adjustRest(-15)}>-15 秒</button>
                  <button type="button" className="btn-flat tnum" style={{ minHeight: 54, fontSize: 17 }} onClick={() => adjustRest(15)}>+15 秒</button>
                </div>
                <button type="button" className="btn-flat is-mint" style={{ width: '100%', minHeight: 56, fontSize: 17 }} onClick={() => stopRest()}>
                  結束休息・開始下一組
                </button>
              </div>
            </>
          )}
        </BottomSheet>
      )}

      {/* Multi-exercise Switch Modal (>2 exercises, dimmed backdrop, no helper subtitle) */}
      {switchModalOpen && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setSwitchModalOpen(false)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 12 }}>切換訓練中動作</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto', marginBottom: 12 }}>
              {switchableExercises.map(({ exercise: ex, setsCount }) => {
                const isCur = ex.id === exercise.id;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    className={`btn-flat ${isCur ? 'is-butter' : ''}`}
                    style={{ width: '100%', minHeight: 52, justifyContent: 'space-between', padding: '0 14px' }}
                    onClick={() => { setSwitchModalOpen(false); onSwitchExercise(ex.id); }}
                  >
                    <span style={{ textAlign: 'left' }}>
                      <span style={{ display: 'block', fontSize: 15, fontWeight: 900 }}>{ex.name}</span>
                      <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)' }}>{ex.category} · 已記 {setsCount} 組</span>
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 900, color: 'var(--mint-dark)' }}>{isCur ? '目前' : '切換'}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" className="btn-flat" style={{ width: '100%', minHeight: 44 }} onClick={() => setSwitchModalOpen(false)}>取消</button>
          </div>
        </div>
      )}

      {/* Confirm Delete Logged Set Modal */}
      {confirmDelIdx !== null && entry.logs[confirmDelIdx] && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setConfirmDelIdx(null)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>刪除這一組？</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)', lineHeight: 1.5, marginBottom: 18 }}>
              確定要刪除第 {confirmDelIdx + 1} 組（{entry.logs[confirmDelIdx].weight}{entry.logs[confirmDelIdx].weightUnit || entry.weightUnit} × {entry.logs[confirmDelIdx].reps}）嗎？
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1, minHeight: 46 }} onClick={() => setConfirmDelIdx(null)}>取消</button>
              <button
                type="button"
                className="btn-flat is-coral"
                style={{ flex: 1, minHeight: 46 }}
                onClick={() => {
                  const target = confirmDelIdx;
                  setConfirmDelIdx(null);
                  onUpdateEntry(p => ({ ...p, logs: p.logs.filter((_, i) => i !== target) }));
                }}
              >
                確定刪除
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Confirm Remove Drop-Set Modal */}
      {confirmDelDropIdx !== null && entry.logs[confirmDelDropIdx] && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setConfirmDelDropIdx(null)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>移除第 {confirmDelDropIdx + 1} 組遞減紀錄？</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)', lineHeight: 1.5, marginBottom: 18 }}>
              確定要移除第 {confirmDelDropIdx + 1} 組的遞減接續重量與次數嗎？
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1, minHeight: 46 }} onClick={() => setConfirmDelDropIdx(null)}>取消</button>
              <button
                type="button"
                className="btn-flat is-coral"
                style={{ flex: 1, minHeight: 46 }}
                onClick={() => {
                  const target = confirmDelDropIdx;
                  setConfirmDelDropIdx(null);
                  onUpdateEntry(p => ({
                    ...p,
                    logs: p.logs.map((item, i) => (i === target ? { ...item, isDropSet: false, dropWeight: undefined, dropReps: undefined } : item)),
                  }));
                }}
              >
                確定移除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

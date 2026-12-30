import React, { useState } from 'react';
import type { HistoryEntryV2, SetDataV2 } from '../types';
import { formatShortDateZh } from '../lib/date';
import { useBackHandler } from '../lib/backNav';
import { BottomSheet } from './BottomSheet';
import { SmartNumberInput } from './SmartNumberInput';

interface HistoryEditSheetProps {
  entry: HistoryEntryV2;
  onSave: (updated: HistoryEntryV2) => void;
  onDelete: (historyId: string) => void;
  onClose: () => void;
}

export const HistoryEditSheet: React.FC<HistoryEditSheetProps> = ({ entry, onSave, onDelete, onClose }) => {
  const [sets, setSets] = useState<SetDataV2[]>(() => entry.detailedSets.map(s => ({ ...s })));
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(false);
  const [confirmDeleteSetIdx, setConfirmDeleteSetIdx] = useState<number | null>(null);
  const [confirmDeleteDropIdx, setConfirmDeleteDropIdx] = useState<number | null>(null);

  useBackHandler(confirmDeleteDropIdx !== null, () => setConfirmDeleteDropIdx(null));
  useBackHandler(confirmDeleteSetIdx !== null, () => setConfirmDeleteSetIdx(null));
  useBackHandler(confirmDeleteEntry, () => setConfirmDeleteEntry(false));

  const updateSet = (idx: number, patch: Partial<SetDataV2>) => {
    setSets(prev => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleRemoveDropSet = (idx: number, s: SetDataV2) => {
    if ((s.dropWeight || 0) > 0 || (s.dropReps || 0) > 0) {
      setConfirmDeleteDropIdx(idx);
      return;
    }
    updateSet(idx, { isDropSet: false, dropWeight: undefined, dropReps: undefined });
  };

  const addSet = () => {
    const last = sets[sets.length - 1];
    const nextId = `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setSets(prev => [
      ...prev,
      last
        ? { ...last, id: nextId, isWarmup: false }
        : { id: nextId, weight: 60, reps: 8, rir: 2, isWarmup: false, isDropSet: false, weightUnit: 'kg' },
    ]);
  };

  const handleSave = (requestClose: () => void) => {
    if (sets.length === 0) {
      setConfirmDeleteEntry(true);
      return;
    }
    onSave({
      ...entry,
      detailedSets: sets,
      updatedAt: Date.now(),
    });
    requestClose();
  };

  return (
    <>
      <BottomSheet id="sheet-history-edit" onClose={onClose}>
        {(requestClose) => (
          <>
            <div className="sheet-handle-zone"><div className="sheet-handle-bar" /></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ minWidth: 0, flex: 1, paddingRight: 8 }}>
                <div style={{ fontSize: 18, fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {entry.exerciseName}
                </div>
                <div className="tnum" style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)' }}>
                  {formatShortDateZh(entry.date)} · {entry.category} · 共 {sets.length} 組
                </div>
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

            <div className="he-set-header">
              <span>組別</span>
              <span>重量(kg)</span>
              <span>次數</span>
              <span>RIR</span>
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
              {sets.map((s, idx) => (
                <div
                  key={s.id || idx}
                  className="he-set-card"
                  style={{ background: s.isWarmup ? 'var(--butter-light)' : 'var(--card)' }}
                >
                  <div className="he-set-main">
                    <button
                      type="button"
                      className={`toggle-chip tnum he-set-num ${s.isWarmup ? 'is-on' : ''}`}
                      title="點擊切換熱身組"
                      onClick={() => updateSet(idx, { isWarmup: !s.isWarmup })}
                    >
                      {s.isWarmup ? '熱身' : `#${idx + 1}`}
                    </button>
                    <SmartNumberInput
                      allowDecimal
                      className="he-mini-inp tnum"
                      aria-label={`第 ${idx + 1} 組重量`}
                      value={s.weight}
                      onValueChange={val => updateSet(idx, { weight: parseFloat(val) || 0 })}
                    />
                    <SmartNumberInput
                      className="he-mini-inp tnum"
                      aria-label={`第 ${idx + 1} 組次數`}
                      value={s.reps}
                      onValueChange={val => updateSet(idx, { reps: Math.max(0, parseInt(val, 10) || 0) })}
                    />
                    <SmartNumberInput
                      min={0}
                      max={5}
                      className="he-mini-inp tnum"
                      aria-label={`第 ${idx + 1} 組 RIR`}
                      value={s.rir ?? 2}
                      onValueChange={val => updateSet(idx, { rir: Math.max(0, Math.min(5, parseInt(val, 10) || 0)) })}
                    />
                    <button
                      type="button"
                      className={`btn-flat icon-only he-act-btn ${s.isDropSet ? 'is-butter' : ''}`}
                      aria-label={s.isDropSet ? `第 ${idx + 1} 組已開啟遞減組` : `幫第 ${idx + 1} 組補記遞減組`}
                      title={s.isDropSet ? '已開啟遞減組' : '補記遞減組'}
                      onClick={() => {
                        if (!s.isDropSet) {
                          updateSet(idx, { isDropSet: true, dropWeight: s.dropWeight ?? 0, dropReps: s.dropReps ?? 0 });
                        }
                      }}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="btn-flat is-coral icon-only he-act-btn"
                      aria-label={`刪除第 ${idx + 1} 組`}
                      onClick={() => setConfirmDeleteSetIdx(idx)}
                    >
                      ×
                    </button>
                  </div>

                  {s.isDropSet && (
                    <div className="he-set-drop" data-drop-row={idx}>
                      <span aria-hidden="true" />
                      <SmartNumberInput
                        allowDecimal
                        min={0}
                        className="he-drop-inp tnum"
                        aria-label={`第 ${idx + 1} 組遞減重量`}
                        value={s.dropWeight ?? 0}
                        onValueChange={val => updateSet(idx, { dropWeight: parseFloat(val) || 0 })}
                      />
                      <SmartNumberInput
                        min={0}
                        className="he-drop-inp tnum"
                        aria-label={`第 ${idx + 1} 組遞減次數`}
                        value={s.dropReps ?? 0}
                        onValueChange={val => updateSet(idx, { dropReps: Math.max(0, parseInt(val, 10) || 0) })}
                      />
                      <span className="he-drop-hint">遞減組</span>
                      <button
                        type="button"
                        className="btn-flat icon-only he-drop-del"
                        aria-label={`移除第 ${idx + 1} 組遞減紀錄`}
                        title="移除遞減組"
                        onClick={() => handleRemoveDropSet(idx, s)}
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              className="btn-flat"
              style={{ width: '100%', minHeight: 42, marginBottom: 14 }}
              onClick={addSet}
            >
              + 新增一組
            </button>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-flat is-coral"
                style={{ minHeight: 50 }}
                onClick={() => setConfirmDeleteEntry(true)}
              >
                刪除整筆
              </button>
              <button
                type="button"
                className="btn-flat is-mint"
                style={{ flex: 1, minHeight: 50, fontSize: 15 }}
                onClick={() => handleSave(requestClose)}
              >
                儲存修改
              </button>
            </div>
          </>
        )}
      </BottomSheet>

      {confirmDeleteDropIdx !== null && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setConfirmDeleteDropIdx(null)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>移除第 {confirmDeleteDropIdx + 1} 組遞減紀錄？</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)', marginBottom: 16 }}>
              確認移除這組的遞減接續重量與次數嗎？
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1 }} onClick={() => setConfirmDeleteDropIdx(null)}>取消</button>
              <button
                type="button"
                className="btn-flat is-coral"
                style={{ flex: 1 }}
                onClick={() => {
                  const target = confirmDeleteDropIdx;
                  setConfirmDeleteDropIdx(null);
                  updateSet(target, { isDropSet: false, dropWeight: undefined, dropReps: undefined });
                }}
              >
                確定移除
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteSetIdx !== null && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setConfirmDeleteSetIdx(null)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>刪除第 {confirmDeleteSetIdx + 1} 組？</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)', marginBottom: 16 }}>
              確認移除這組訓練數據嗎？
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1 }} onClick={() => setConfirmDeleteSetIdx(null)}>取消</button>
              <button
                type="button"
                className="btn-flat is-coral"
                style={{ flex: 1 }}
                onClick={() => {
                  const target = confirmDeleteSetIdx;
                  setConfirmDeleteSetIdx(null);
                  setSets(prev => prev.filter((_, i) => i !== target));
                }}
              >
                確定刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteEntry && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setConfirmDeleteEntry(false)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>刪除整筆訓練紀錄？</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)', marginBottom: 16 }}>
              將移除 {formatShortDateZh(entry.date)} 的「{entry.exerciseName}」紀錄，刪除後無法復原。
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1 }} onClick={() => setConfirmDeleteEntry(false)}>取消</button>
              <button
                type="button"
                className="btn-flat is-coral"
                style={{ flex: 1 }}
                onClick={() => {
                  setConfirmDeleteEntry(false);
                  onDelete(entry.id);
                }}
              >
                確定刪除
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

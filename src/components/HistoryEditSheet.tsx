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

  useBackHandler(confirmDeleteSetIdx !== null, () => setConfirmDeleteSetIdx(null));
  useBackHandler(confirmDeleteEntry, () => setConfirmDeleteEntry(false));

  const updateSet = (idx: number, patch: Partial<SetDataV2>) => {
    setSets(prev => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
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

            <div style={{ display: 'grid', gridTemplateColumns: '44px 1fr 1fr 66px 38px', gap: 6, padding: '0 8px 6px', fontSize: 12, fontWeight: 800, color: 'var(--ink-soft)', textAlign: 'center' }}>
              <span>組別</span>
              <span>重量(kg)</span>
              <span>次數</span>
              <span>RIR</span>
              <span aria-hidden="true" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
              {sets.map((s, idx) => (
                <div key={idx} className="he-set-row">
                  <button
                    type="button"
                    className={`toggle-chip tnum ${s.isWarmup ? 'is-on' : ''}`}
                    style={{ minHeight: 38, padding: 0, fontSize: 12 }}
                    title="點擊切換熱身組"
                    onClick={() => updateSet(idx, { isWarmup: !s.isWarmup })}
                  >
                    {s.isWarmup ? '熱' : `#${idx + 1}`}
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
                    className="btn-flat is-coral icon-only"
                    style={{ width: 36, height: 36, minWidth: 36, minHeight: 36, borderRadius: 10 }}
                    aria-label={`刪除第 ${idx + 1} 組`}
                    onClick={() => setConfirmDeleteSetIdx(idx)}
                  >
                    ×
                  </button>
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

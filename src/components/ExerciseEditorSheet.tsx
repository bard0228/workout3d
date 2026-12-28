import React, { useMemo, useState } from 'react';
import type { CategoryId, ExerciseV2, MuscleCategory, MuscleWeight, RecordMode } from '../types';
import { CATALOG_680, clipToMuscleWeights, getCatalogClip, has3DMuscleHotspot } from '../data/catalog';
import { STANDARD_MUSCLES_22 } from '../lib/muscles';
import { compressImage } from '../lib/imageUtils';
import { useBackHandler } from '../lib/backNav';
import { BottomSheet } from './BottomSheet';
import { MonsterDropdown } from './MonsterDropdown';
import { SmartNumberInput } from './SmartNumberInput';

interface ExerciseEditorSheetProps {
  initialExercise?: ExerciseV2 | null;
  defaultCategory: CategoryId;
  onSave: (exercise: ExerciseV2) => void;
  onDelete?: (exerciseId: string) => void;
  onClose: () => void;
}

const CATS: MuscleCategory[] = ['胸部', '背部', '腿部', '肩膀', '手臂', '其他'];

export const ExerciseEditorSheet: React.FC<ExerciseEditorSheetProps> = ({
  initialExercise,
  defaultCategory,
  onSave,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState(initialExercise?.name || '');
  const [category, setCategory] = useState<MuscleCategory>(
    initialExercise?.category || (defaultCategory === '全部' ? '胸部' : defaultCategory)
  );
  const [mode, setMode] = useState<RecordMode>(initialExercise?.mode || 'REPS');
  const [defaultRestSec, setDefaultRestSec] = useState<number>(initialExercise?.defaultRestSec || 90);
  const [clipId, setClipId] = useState<string>(initialExercise?.clipId || 'smith-machine-bench-press');
  const [muscles, setMuscles] = useState<MuscleWeight[]>(
    initialExercise?.muscles?.length ? initialExercise.muscles : clipToMuscleWeights('smith-machine-bench-press')
  );
  const [photo, setPhoto] = useState<string>(initialExercise?.photo || '');

  const [musclePickerOpen, setMusclePickerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRemoveMuscleIdx, setConfirmRemoveMuscleIdx] = useState<number | null>(null);

  useBackHandler(confirmDelete, () => setConfirmDelete(false));
  useBackHandler(confirmRemoveMuscleIdx !== null, () => setConfirmRemoveMuscleIdx(null));

  const selectedClip = useMemo(() => getCatalogClip(clipId), [clipId]);

  const catOptions = useMemo(() => CATS.map(c => ({ value: c, label: c })), []);
  const clipOptions = useMemo(
    () => CATALOG_680.map(c => ({ value: c.id, label: `${c.name} (${c.id})`, meta: `${c.muscles.length} 肌群` })),
    []
  );

  const availableMusclesToAdd = useMemo(() => {
    const existing = new Set(muscles.map(m => m.id));
    return STANDARD_MUSCLES_22.filter(m => !existing.has(m.id));
  }, [muscles]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 360, 360, 0.65);
      setPhoto(compressed);
    } catch {
      // ignore invalid image
    }
  };

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const saved: ExerciseV2 = {
      id: initialExercise?.id || `ex_${Date.now()}`,
      name: trimmed,
      category,
      mode,
      defaultRestSec: Math.max(15, Number(defaultRestSec) || 90),
      clipId,
      mistakeLabel: selectedClip?.mistakes?.[0]?.label,
      muscles: muscles.length > 0 ? muscles : [{ id: 'Core', label: '核心肌群', share: 1.0 }],
      photo: photo || undefined,
      sortOrder: initialExercise?.sortOrder,
      updatedAt: Date.now(),
    };
    onSave(saved);
  };

  return (
    <>
      <BottomSheet id="sheet-edit" onClose={onClose}>
        {(requestClose) => (
          <>
            <div className="sheet-handle-zone"><div className="sheet-handle-bar" /></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontSize: 18, fontWeight: 900 }}>{initialExercise ? '編輯訓練動作' : '新增訓練動作'}</div>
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

        <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>動作名稱</div>
        <input type="text" className="field-input" value={name} onChange={e => setName(e.target.value)} placeholder="例如：史密斯上斜胸推" />

        <div style={{ fontSize: 13, fontWeight: 800, margin: '12px 0 6px' }}>預設記錄模式</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" className={`btn-flat ${mode === 'REPS' ? 'is-butter' : ''}`} onClick={() => setMode('REPS')}>次數模式 (次)</button>
          <button type="button" className={`btn-flat ${mode === 'DURATION' ? 'is-butter' : ''}`} onClick={() => setMode('DURATION')}>時長模式 (秒/分)</button>
        </div>

        <div style={{ fontSize: 13, fontWeight: 800, margin: '12px 0 6px' }}>預設組間休息時長（秒）</div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <SmartNumberInput
            min={15}
            emptyFallback="90"
            className="field-input tnum"
            value={defaultRestSec}
            onValueChange={val => setDefaultRestSec(parseInt(val, 10) || 0)}
            style={{ width: 88, textAlign: 'center' }}
          />
          {[60, 90, 120, 180].map(sec => (
            <button key={sec} type="button" className={`toggle-chip tnum ${defaultRestSec === sec ? 'is-on' : ''}`} onClick={() => setDefaultRestSec(sec)}>
              {sec}s
            </button>
          ))}
        </div>

        {/* Custom Monster Accordion Dropdown (1:1 prototype .m-dd) */}
        <div style={{ fontSize: 13, fontWeight: 800, margin: '12px 0 6px' }}>部位資料夾</div>
        <MonsterDropdown
          id="ed-cat-dd"
          value={category}
          options={catOptions}
          onChange={val => setCategory(val as MuscleCategory)}
        />

        {/* 680 3D Clip Searchable Monster Dropdown */}
        <div style={{ fontSize: 13, fontWeight: 800, margin: '12px 0 6px' }}>綁定 3D 演示模型（680 動作庫）</div>
        <MonsterDropdown
          id="ed-clip-dd"
          value={clipId}
          options={clipOptions}
          onChange={val => setClipId(val)}
          searchable
          searchPlaceholder="搜尋 680 個 3D 模型（英文或 ID）..."
          emptyText="找不到符合的 3D 模型"
        />

        {/* 22-Muscle Continuous Share Editor (ADR-02) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 6px' }}>
          <span style={{ fontSize: 13, fontWeight: 800 }}>22 肌群有效權重 (0.2–1.0)</span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" className="toggle-chip" style={{ minHeight: 30, fontSize: 11 }} onClick={() => setMuscles(clipToMuscleWeights(clipId))}>
              套用 3D 原生
            </button>
            <button type="button" className="toggle-chip is-mint" style={{ minHeight: 30, fontSize: 11 }} onClick={() => setMusclePickerOpen(o => !o)}>
              + 新增肌群
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {muscles.map((m, idx) => {
            const has3D = has3DMuscleHotspot(clipId, m.id);
            return (
              <div key={m.id} style={{ border: 'var(--b2)', borderRadius: 12, background: 'var(--card)', padding: '8px 10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, fontWeight: 900 }}>{m.label}</span>
                    {!has3D && (
                      <span style={{ fontSize: 11, fontWeight: 800, background: 'var(--butter-light)', border: '1.5px solid var(--ink)', borderRadius: 6, padding: '1px 5px' }}>
                        僅計入統計、無 3D 熱區
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="tnum" style={{ fontSize: 13, fontWeight: 900, color: 'var(--mint-dark)' }}>{m.share.toFixed(1)}</span>
                    <button
                      type="button"
                      className="btn-flat is-coral icon-only"
                      style={{ width: 28, height: 28, minWidth: 28, minHeight: 28, borderRadius: 8 }}
                      aria-label={`移除 ${m.label}`}
                      onClick={() => setConfirmRemoveMuscleIdx(idx)}
                    >
                      ×
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1.0}
                  step={0.1}
                  value={m.share}
                  style={{ width: '100%', accentColor: 'var(--ink)' }}
                  onChange={e => {
                    const val = Number(e.target.value);
                    setMuscles(prev => prev.map((item, i) => (i === idx ? { ...item, share: val } : item)));
                  }}
                />
              </div>
            );
          })}
        </div>

        {musclePickerOpen && availableMusclesToAdd.length > 0 && (
          <div style={{ marginTop: 8, border: 'var(--b2)', borderRadius: 14, background: 'var(--card)', padding: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {availableMusclesToAdd.map(m => (
              <button
                key={m.id}
                type="button"
                className="toggle-chip"
                style={{ minHeight: 32, fontSize: 12 }}
                onClick={() => {
                  setMuscles(prev => [...prev, { id: m.id, label: m.label, share: 0.5 }]);
                  setMusclePickerOpen(false);
                }}
              >
                + {m.label}
              </button>
            ))}
          </div>
        )}

        {/* Photo Upload */}
        <div style={{ fontSize: 13, fontWeight: 800, margin: '12px 0 6px' }}>器材實拍照（自動壓縮 ≤ 100KB）</div>
        <label style={{ width: '100%', height: 100, borderRadius: 16, border: '2.5px dashed var(--ink)', background: 'var(--card)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', overflow: 'hidden', fontSize: 13, fontWeight: 800 }}>
          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoUpload} />
          {photo ? <img src={photo} alt="器材照" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span>點擊上傳器材照片</span>}
        </label>

        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          {initialExercise && onDelete && (
            <button type="button" className="btn-flat is-coral" style={{ minHeight: 50 }} onClick={() => setConfirmDelete(true)}>
              刪除此動作
            </button>
          )}
          <button type="button" className="btn-flat is-mint" style={{ flex: 1, minHeight: 50, fontSize: 15 }} onClick={handleSave}>
            儲存動作
          </button>
        </div>
          </>
        )}
      </BottomSheet>

      {confirmDelete && initialExercise && onDelete && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setConfirmDelete(false)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>刪除此訓練動作？</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)', marginBottom: 16 }}>
              即將從動作庫移除「{initialExercise.name}」，刪除後無法復原。
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1 }} onClick={() => setConfirmDelete(false)}>取消</button>
              <button type="button" className="btn-flat is-coral" style={{ flex: 1 }} onClick={() => onDelete(initialExercise.id)}>確定刪除</button>
            </div>
          </div>
        </div>
      )}

      {confirmRemoveMuscleIdx !== null && muscles[confirmRemoveMuscleIdx] && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setConfirmRemoveMuscleIdx(null)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>移除此發力肌群？</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)', marginBottom: 16 }}>
              確定要移除「{muscles[confirmRemoveMuscleIdx].label}」的權重設定嗎？
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1 }} onClick={() => setConfirmRemoveMuscleIdx(null)}>取消</button>
              <button
                type="button"
                className="btn-flat is-coral"
                style={{ flex: 1 }}
                onClick={() => {
                  const target = confirmRemoveMuscleIdx;
                  setConfirmRemoveMuscleIdx(null);
                  setMuscles(prev => prev.filter((_, i) => i !== target));
                }}
              >
                確定移除
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

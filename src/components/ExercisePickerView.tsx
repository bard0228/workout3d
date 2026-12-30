import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Sortable from 'sortablejs';
import type { CategoryId, ExerciseV2, HistoryEntryV2 } from '../types';
import { FOLDERS } from '../data/defaultData';
import { compressImage } from '../lib/imageUtils';
import { useBackHandler } from '../lib/backNav';
import { sortExercisesByFrequency } from '../lib/workout';

interface ExercisePickerViewProps {
  exercises: ExerciseV2[];
  history: HistoryEntryV2[];
  initialCategory: CategoryId;
  hasActiveLoggedSets: boolean;
  isTransitionPreview?: boolean;
  onBackHome: () => void;
  onStartExercise: (exerciseId: string) => void;
  onResumeTraining: () => void;
  onAddExercise: (cat: CategoryId) => void;
  onEditExercise: (exercise: ExerciseV2) => void;
  onUpdateExercisePhoto: (exerciseId: string, photoDataUrl: string) => void;
  onReorderExercises: (orderedVisibleIds: string[]) => void;
}

export const ExercisePickerView: React.FC<ExercisePickerViewProps> = ({
  exercises,
  history,
  initialCategory,
  hasActiveLoggedSets,
  isTransitionPreview = false,
  onBackHome,
  onStartExercise,
  onResumeTraining,
  onAddExercise,
  onEditExercise,
  onUpdateExercisePhoto,
  onReorderExercises,
}) => {
  const initialFolder = FOLDERS.find(f => f.id === initialCategory) || FOLDERS[1];
  const [activeCat, setActiveCat] = useState<CategoryId>(initialFolder.id);
  const [search, setSearch] = useState('');
  const [confirmEx, setConfirmEx] = useState<ExerciseV2 | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [bannerBg, setBannerBg] = useState(initialFolder.color);
  const [dyeKey, setDyeKey] = useState(0);
  const [dyeColor, setDyeColor] = useState(initialFolder.color);
  const [dyeX, setDyeX] = useState('24%');

  useBackHandler(!isTransitionPreview && Boolean(confirmEx), () => setConfirmEx(null));
  const rootRef = useRef<HTMLDivElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const dyeTimerRef = useRef<number | null>(null);

  // Always start at the very top when entering ExercisePickerView
  useLayoutEffect(() => {
    if (isTransitionPreview) return;
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (rootRef.current) rootRef.current.scrollTop = 0;
  }, [isTransitionPreview]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = exercises.filter(
      e => !e.deletedAt && (activeCat === '全部' || e.category === activeCat) && (!q || e.name.toLowerCase().includes(q))
    );
    if (activeCat === '全部') {
      return sortExercisesByFrequency(list, history);
    }
    return list.sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
  }, [exercises, history, activeCat, search]);

  const canDrag = activeCat !== '全部' && search.trim().length === 0 && filtered.length > 1;
  const filteredIdsRef = useRef<string[]>([]);
  filteredIdsRef.current = filtered.map(e => e.id);
  const onReorderRef = useRef(onReorderExercises);
  onReorderRef.current = onReorderExercises;

  useEffect(() => {
    const el = listRef.current;
    if (!el || !canDrag) return;

    const sortable = Sortable.create(el, {
      animation: 180,
      handle: '.ex-drag-handle',
      ghostClass: 'ex-row-ghost',
      chosenClass: 'ex-row-chosen',
      dragClass: 'ex-row-drag',
      fallbackClass: 'ex-row-fallback',
      forceFallback: true,
      fallbackOnBody: true,
      fallbackTolerance: 3,
      delay: 420,
      delayOnTouchOnly: false,
      touchStartThreshold: 8,
      onChoose: () => {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(20);
          } catch {
            // ignore
          }
        }
      },
      onEnd: (evt) => {
        const { oldIndex, newIndex, item, from } = evt;
        if (oldIndex == null || newIndex == null || oldIndex === newIndex) return;
        // Revert DOM move so React reconciles cleanly without duplicate/mismatched nodes
        from.removeChild(item);
        const refNode = from.children[oldIndex] || null;
        from.insertBefore(item, refNode);

        const nextIds = [...filteredIdsRef.current];
        const [moved] = nextIds.splice(oldIndex, 1);
        nextIds.splice(newIndex, 0, moved);
        onReorderRef.current(nextIds);
      },
    });

    return () => {
      sortable.destroy();
    };
  }, [canDrag, activeCat]);

  const handlePickCat = (cat: CategoryId) => {
    if (cat === activeCat) return;
    const folder = FOLDERS.find(f => f.id === cat) || FOLDERS[0];
    setActiveCat(cat);

    const tabEl = tabsRef.current?.querySelector(`[data-cat="${cat}"]`) as HTMLElement | null;
    const banEl = bannerRef.current;
    if (tabEl && banEl) {
      const tr = tabEl.getBoundingClientRect();
      const br = banEl.getBoundingClientRect();
      if (br.width > 0) {
        const cx = Math.max(0, Math.min(br.width, tr.left + tr.width / 2 - br.left));
        setDyeX(`${((cx / br.width) * 100).toFixed(1)}%`);
      }
    }
    setDyeColor(folder.color);
    setDyeKey(k => k + 1);
    if (dyeTimerRef.current) clearTimeout(dyeTimerRef.current);
    dyeTimerRef.current = window.setTimeout(() => setBannerBg(folder.color), 540);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !confirmEx) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressImage(file);
      onUpdateExercisePhoto(confirmEx.id, compressed);
      setConfirmEx(prev => (prev ? { ...prev, photo: compressed } : null));
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <div id="view-picker" ref={rootRef}>
      <header className="top-bar" style={{ ['--hdr-bg' as string]: 'var(--mint)' }}>
        <button type="button" className="btn-flat icon-only" aria-label="返回首頁" onClick={onBackHome}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div className="page-title">選擇動作</div>
        <button type="button" className="btn-flat is-butter" id="btn-add-ex" onClick={() => onAddExercise(activeCat)}>+ 新增</button>
      </header>

      <div style={{ padding: '12px 16px' }}>
        <input
          type="search"
          className="field-input"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={`搜尋 ${exercises.filter(e => !e.deletedAt).length} 個動作或器材名稱...`}
        />
      </div>

      <div className="folder-shell">
        <div className="folder-tabs" role="tablist" ref={tabsRef}>
          {FOLDERS.map(f => {
            const active = f.id === activeCat;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-cat={f.id}
                className={`folder-tab ${active ? 'is-active' : ''}`}
                style={{ ['--tab-bg' as string]: f.color }}
                onClick={() => handlePickCat(f.id)}
              >
                <span className="tab-short">{f.short}</span>
                <span className="tab-full">{f.id}</span>
              </button>
            );
          })}
        </div>

        <div className="folder-body">
          <div className="folder-banner" ref={bannerRef} style={{ background: bannerBg }}>
            {dyeKey > 0 && (
              <div
                key={dyeKey}
                className="folder-dye-wave is-dyeing"
                style={{ background: dyeColor, ['--dye-x' as string]: dyeX }}
              />
            )}
            <span style={{ fontSize: 16, fontWeight: 900 }}>{activeCat}資料夾</span>
            <span className="tnum" style={{ fontSize: 13, fontWeight: 800 }}>
              {filtered.length} 個動作{activeCat === '全部' ? ' · 依訓練次數排序' : canDrag ? ' · 長按排序' : ''}
            </span>
          </div>

          <div className="ex-grid" ref={listRef}>
            {filtered.map(ex => (
              <div key={ex.id} className="ex-row-card" data-id={ex.id}>
                {canDrag && (
                  <div className="ex-drag-handle" aria-label={`長按拖曳調整 ${ex.name} 順序`} title="長按拖曳排序">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <circle cx="9" cy="6" r="2" />
                      <circle cx="15" cy="6" r="2" />
                      <circle cx="9" cy="12" r="2" />
                      <circle cx="15" cy="12" r="2" />
                      <circle cx="9" cy="18" r="2" />
                      <circle cx="15" cy="18" r="2" />
                    </svg>
                  </div>
                )}
                <button type="button" className="ex-main-tap" onClick={() => setConfirmEx(ex)}>
                  <div className="ex-thumb">
                    {ex.photo ? (
                      <img src={ex.photo} alt={ex.name} />
                    ) : (
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1d2430" strokeWidth="2.2"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M12 12v9M12 12l8-4.5M12 12L4 7.5" /></svg>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 900 }}>{ex.name}</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)', marginTop: 2 }}>
                      {ex.muscles.map(m => `${m.label} ${m.share}`).join(' · ')}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className="btn-flat icon-only"
                  style={{ minWidth: 38, minHeight: 38, width: 38, height: 38 }}
                  aria-label={`編輯 ${ex.name}`}
                  onClick={() => onEditExercise(ex)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {hasActiveLoggedSets && (
        <div className="picker-resume-dock" id="picker-resume-dock">
          <button type="button" className="picker-resume-btn" onClick={onResumeTraining}>
            <span className="resume-pulse-dot" />
            <span>訓練中...(點擊後返回訓練)</span>
          </button>
        </div>
      )}

      {confirmEx && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => setConfirmEx(null)} />
          <div className="modal-box">
            <div style={{ fontSize: 17, fontWeight: 900, marginBottom: 10 }}>{confirmEx.name}</div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handlePhotoUpload}
            />
            {confirmEx.photo ? (
              <div className="ex-photo-preview">
                <img src={confirmEx.photo} alt={`${confirmEx.name} 器材照片`} />
              </div>
            ) : (
              <button
                type="button"
                className="ex-photo-preview ex-photo-upload-btn"
                id="btn-confirm-upload-photo"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
              >
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#1d2430" strokeWidth="2.2"><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="12" cy="12" r="3" /></svg>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--ink-soft)' }}>
                  {uploadingPhoto ? '照片處理中...' : '尚未上傳器材照片 · 點此上傳'}
                </span>
              </button>
            )}
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)', marginBottom: 14 }}>
              {confirmEx.muscles.map(m => `${m.label} ${m.share}`).join(' · ')} · 預設{confirmEx.mode === 'DURATION' ? '時長' : '次數'}模式
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1, minHeight: 46 }} onClick={() => setConfirmEx(null)}>重選</button>
              <button
                type="button"
                className="btn-flat is-mint"
                style={{ flex: 1.4, minHeight: 46, fontSize: 15 }}
                onClick={() => { const id = confirmEx.id; setConfirmEx(null); onStartExercise(id); }}
              >
                確認開練
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

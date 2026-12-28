import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ExerciseV2 } from '../types';
import { ExercisePlayer, type Sex } from '../player';
import { DATA_3D_BASE_URL, getCatalogClip, type CatalogMistake } from '../data/catalog';
import { getMuscleLabelZh } from '../lib/muscles';
import { translateMistakeZh } from '../lib/mistakeZh';
import { BottomSheet } from './BottomSheet';

interface Demo3DSheetProps {
  exercise: ExerciseV2;
  onClose: () => void;
}

export const Demo3DSheet: React.FC<Demo3DSheetProps> = ({ exercise, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef<ExercisePlayer | null>(null);

  const clipMeta = useMemo(() => getCatalogClip(exercise.clipId), [exercise.clipId]);
  const [sex, setSex] = useState<Sex>('male');
  const [speed, setSpeed] = useState<number>(1.0);
  const [playing, setPlaying] = useState<boolean>(true);
  const [selectedMuscleIdx, setSelectedMuscleIdx] = useState<number>(0); // 1-based from player, 0 = all
  const [activeMistake, setActiveMistake] = useState<CatalogMistake | null>(null);
  const [showWrongForm, setShowWrongForm] = useState<boolean>(true);
  const [hasOrbited, setHasOrbited] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [contextVersion, setContextVersion] = useState<number>(0);

  // Mount & dispose ExercisePlayer strictly with canvas lifecycle + webglcontextlost recovery
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let player: ExercisePlayer | null = null;

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setErrorMsg('WebGL 畫布暫時中斷，正在自動重建...');
    };
    const handleContextRestored = () => {
      setErrorMsg(null);
      setContextVersion(v => v + 1);
    };

    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    try {
      player = new ExercisePlayer(canvas, {
        data: DATA_3D_BASE_URL,
        accent: 0xff6b57,
        background: 0xffffff,
        onMuscle: (muscleIdx) => {
          if (!disposed) {
            setSelectedMuscleIdx(prev => (prev === muscleIdx ? 0 : muscleIdx));
          }
        },
        onUserOrbit: () => {
          if (!disposed) {
            setHasOrbited(true);
          }
        },
      });
      playerRef.current = player;
    } catch (err) {
      setLoading(false);
      setErrorMsg(err instanceof Error ? err.message : '無法初始化 3D 渲染器');
    }

    return () => {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      player?.dispose();
      playerRef.current = null;
    };
  }, [contextVersion]);

  // Load clip whenever clipId, sex, or WebGL context rebuilds
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !exercise.clipId) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setActiveMistake(null);
    setSelectedMuscleIdx(0);
    setHasOrbited(false);

    const opacity = clipMeta ? clipMeta.muscles.map(m => m.share) : [];
    player
      .load(exercise.clipId, sex, opacity)
      .then((ok) => {
        if (cancelled) return;
        if (ok) {
          player.speed = speed;
          if (!playing) player.pause();
        }
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoading(false);
        setErrorMsg(err instanceof Error ? err.message : '3D 模型載入失敗');
      });

    return () => {
      cancelled = true;
    };
  }, [exercise.clipId, sex, contextVersion, clipMeta]);

  useEffect(() => {
    if (playerRef.current) playerRef.current.speed = speed;
  }, [speed]);

  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    if (playing) p.play();
    else p.pause();
  }, [playing]);

  useEffect(() => {
    playerRef.current?.select(selectedMuscleIdx);
  }, [selectedMuscleIdx]);

  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    if (activeMistake) {
      p.compare({ id: activeMistake.id, region: activeMistake.region }, showWrongForm);
    } else {
      p.compare(null, false);
    }
  }, [activeMistake, showWrongForm]);

  const handleResetView = () => {
    playerRef.current?.resetView();
    setHasOrbited(false);
  };

  const pickedMuscle =
    selectedMuscleIdx > 0 && clipMeta?.muscles[selectedMuscleIdx - 1]
      ? clipMeta.muscles[selectedMuscleIdx - 1]
      : null;

  return (
    <BottomSheet id="sheet-3d" onClose={onClose}>
      {(requestClose) => (
        <>
          <div className="sheet-handle-zone"><div className="sheet-handle-bar" /></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ minWidth: 0, flex: 1, paddingRight: 8 }}>
              <div style={{ fontSize: 18, fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {exercise.name}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)' }}>
                {clipMeta ? `${clipMeta.name} (${exercise.clipId})` : exercise.clipId}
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

          {/* 3D WebGL Canvas Stage */}
          <div
            style={{
              height: 260,
              borderRadius: 20,
              border: 'var(--b3)',
              background: activeMistake ? (showWrongForm ? 'var(--coral-light)' : 'var(--mint-light)') : '#ffffff',
              position: 'relative',
              overflow: 'hidden',
              marginBottom: 10,
            }}
          >
            <canvas
              key={contextVersion}
              ref={canvasRef}
              style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
            />

            {/* Top-left status badge */}
            <div
              style={{
                position: 'absolute',
                top: 10,
                left: 10,
                maxWidth: hasOrbited ? 'calc(100% - 62px)' : 'calc(100% - 20px)',
                padding: '4px 10px',
                borderRadius: 10,
                border: '2px solid var(--ink)',
                background: activeMistake ? (showWrongForm ? 'var(--coral)' : 'var(--mint)') : 'var(--butter)',
                fontSize: 12,
                fontWeight: 900,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {activeMistake
                ? `${showWrongForm ? '錯誤姿勢' : '標準對比'}：${translateMistakeZh(activeMistake.label)}`
                : pickedMuscle
                  ? `點選肌群：${getMuscleLabelZh(pickedMuscle.name)} (${pickedMuscle.share})`
                  : '360° 拖曳旋轉 · 點擊肌肉看名稱'}
            </div>

            {/* Top-right Reset View button (appears after user rotates 3D model) */}
            {hasOrbited && (
              <button
                type="button"
                id="btn-reset-3d-view"
                className="btn-flat is-butter icon-only"
                aria-label="恢復預設視角"
                title="恢復預設視角"
                onClick={handleResetView}
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  width: 38,
                  height: 38,
                  minWidth: 38,
                  minHeight: 38,
                  borderRadius: 999,
                  zIndex: 5,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            )}

            {loading && (
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,0.78)', fontWeight: 900, fontSize: 14 }}>
                載入 3D 骨架模型中...
              </div>
            )}
            {errorMsg && (
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 16, textAlign: 'center', background: 'rgba(255,229,223,0.92)', fontWeight: 800, fontSize: 13 }}>
                {errorMsg}
              </div>
            )}
          </div>

          {/* Playback Controls */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 }}>
            <button type="button" className="btn-flat" onClick={() => setSex(s => (s === 'male' ? 'female' : 'male'))}>
              體型：{sex === 'male' ? '男' : '女'}
            </button>
            <button type="button" className="btn-flat tnum" onClick={() => setSpeed(s => (s === 1 ? 0.5 : 1))}>
              倍速：{speed.toFixed(1)}x
            </button>
            <button type="button" className={`btn-flat ${playing ? 'is-mint' : 'is-butter'}`} onClick={() => setPlaying(p => !p)}>
              {playing ? '暫停' : '播放'}
            </button>
          </div>

          {/* Clickable Muscle Chips */}
          {clipMeta && clipMeta.muscles.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--ink-soft)', marginBottom: 6 }}>發力肌群熱區（點擊單獨檢視）</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {clipMeta.muscles.map((m, idx) => {
                  const active = selectedMuscleIdx === idx + 1;
                  return (
                    <button
                      key={m.name}
                      type="button"
                      className={`toggle-chip tnum ${active ? 'is-coral' : ''}`}
                      style={{ minHeight: 34, fontSize: 12 }}
                      onClick={() => setSelectedMuscleIdx(active ? 0 : idx + 1)}
                    >
                      {getMuscleLabelZh(m.name)} {m.share}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Common Mistakes Red/Green Comparison (Traditional Chinese) */}
          {clipMeta && clipMeta.mistakes.length > 0 && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--ink-soft)' }}>常見錯誤姿勢對比</span>
                {activeMistake && (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" className={`toggle-chip ${showWrongForm ? 'is-coral' : ''}`} style={{ minHeight: 30, fontSize: 12 }} onClick={() => setShowWrongForm(true)}>錯誤(紅)</button>
                    <button type="button" className={`toggle-chip ${!showWrongForm ? 'is-mint' : ''}`} style={{ minHeight: 30, fontSize: 12 }} onClick={() => setShowWrongForm(false)}>標準(綠)</button>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {clipMeta.mistakes.map(mk => {
                  const isSel = activeMistake?.id === mk.id;
                  return (
                    <button
                      key={mk.id}
                      type="button"
                      className={`toggle-chip ${isSel ? 'is-coral' : ''}`}
                      style={{ minHeight: 34, fontSize: 12 }}
                      onClick={() => {
                        if (isSel) setActiveMistake(null);
                        else { setActiveMistake(mk); setShowWrongForm(true); setHasOrbited(false); }
                      }}
                    >
                      {translateMistakeZh(mk.label)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </BottomSheet>
  );
};

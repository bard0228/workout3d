import React, { useEffect, useMemo, useState } from 'react';
import type { ActiveExerciseEntryV2, ActiveWorkoutV2, CategoryId, ExerciseV2, HistoryEntryV2 } from './types';
import { buildDefaultHistory, DEFAULT_EXERCISES } from './data/defaultData';
import { loadActiveWorkout, loadExercises, loadHistory, saveActiveWorkout, saveExercises, saveHistory } from './lib/storage';
import { ymdTaipei } from './lib/date';
import { HomeView } from './components/HomeView';
import { ExercisePickerView } from './components/ExercisePickerView';
import { WorkoutSessionView } from './components/WorkoutSessionView';

type ViewName = 'home' | 'picker' | 'session';

function createEntry(ex: ExerciseV2): ActiveExerciseEntryV2 {
  return {
    exerciseId: ex.id,
    rir: 2,
    isWarmup: false,
    isDropSet: false,
    weightUnit: 'kg',
    isDuration: ex.mode === 'DURATION',
    weightInput: ex.mode === 'DURATION' ? '0' : '65',
    repsInput: ex.mode === 'DURATION' ? '45' : '8',
    dropWeightInput: '45',
    dropRepsInput: '10',
    logs: [],
    restEndAt: 0,
    restTotal: ex.defaultRestSec || 90,
    restDrawerOpen: false,
  };
}

export const App: React.FC = () => {
  const [exercises, setExercises] = useState<ExerciseV2[]>(() => loadExercises(DEFAULT_EXERCISES));
  const [history, setHistory] = useState<HistoryEntryV2[]>(() => loadHistory(buildDefaultHistory()));
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkoutV2 | null>(() => loadActiveWorkout());
  const [view, setView] = useState<ViewName>(() => {
    const saved = loadActiveWorkout();
    if (saved && (saved.inSessionView || saved.order.some(id => (saved.entries[id]?.logs.length || 0) > 0))) {
      return 'session';
    }
    return 'home';
  });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => saveExercises(exercises), [exercises]);
  useEffect(() => saveHistory(history), [history]);
  useEffect(() => saveActiveWorkout(activeWorkout), [activeWorkout]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 2000);
  };

  const hasActiveLoggedSets = useMemo(() => {
    if (!activeWorkout) return false;
    return activeWorkout.order.some(id => (activeWorkout.entries[id]?.logs.length || 0) > 0);
  }, [activeWorkout]);

  const handleStartExercise = (exerciseId: string) => {
    const ex = exercises.find(e => e.id === exerciseId);
    if (!ex) return;
    setActiveWorkout(prev => {
      const keepPrev = prev && prev.order.some(id => (prev.entries[id]?.logs.length || 0) > 0);
      const base: ActiveWorkoutV2 = keepPrev
        ? { ...prev, inSessionView: true }
        : { startedDate: ymdTaipei(), activeExerciseId: ex.id, entries: {}, order: [], inSessionView: true };
      const entries = { ...base.entries };
      if (!entries[ex.id]) entries[ex.id] = createEntry(ex);
      const order = base.order.includes(ex.id) ? base.order : [...base.order, ex.id];
      return { ...base, activeExerciseId: ex.id, entries, order, inSessionView: true };
    });
    setView('session');
  };

  const handleBackToPicker = () => {
    setActiveWorkout(prev => {
      if (!prev) return null;
      const curId = prev.activeExerciseId;
      const entries = { ...prev.entries };
      let order = [...prev.order];
      if (entries[curId] && entries[curId].logs.length === 0) {
        delete entries[curId];
        order = order.filter(id => id !== curId);
      }
      const anyLogged = order.some(id => (entries[id]?.logs.length || 0) > 0);
      if (!anyLogged) return null;
      const nextActive = entries[curId] ? curId : order.find(id => (entries[id]?.logs.length || 0) > 0) || order[0];
      return { ...prev, activeExerciseId: nextActive, entries, order, inSessionView: false };
    });
    setView('picker');
  };

  const handleResumeTraining = () => {
    if (!activeWorkout || !hasActiveLoggedSets) return;
    setActiveWorkout(prev => (prev ? { ...prev, inSessionView: true } : null));
    setView('session');
  };

  const handleFinishExercise = () => {
    if (!activeWorkout) { setView('picker'); return; }
    const curId = activeWorkout.activeExerciseId;
    const curEx = exercises.find(e => e.id === curId);
    const curEntry = activeWorkout.entries[curId];

    if (curEx && curEntry && curEntry.logs.length > 0) {
      const newHist: HistoryEntryV2 = {
        id: `h_${Date.now()}`,
        date: activeWorkout.startedDate || ymdTaipei(),
        exerciseId: curEx.id,
        exerciseName: curEx.name,
        category: curEx.category,
        detailedSets: curEntry.logs,
        updatedAt: Date.now(),
      };
      setHistory(prev => [newHist, ...prev]);
    }

    const nextEntries = { ...activeWorkout.entries };
    delete nextEntries[curId];
    const remainingIds = activeWorkout.order.filter(id => id !== curId && nextEntries[id]);

    if (remainingIds.length > 0) {
      const randomNextId = remainingIds[Math.floor(Math.random() * remainingIds.length)];
      const nextEx = exercises.find(e => e.id === randomNextId);
      setActiveWorkout({
        ...activeWorkout,
        activeExerciseId: randomNextId,
        entries: nextEntries,
        order: remainingIds,
        inSessionView: true,
      });
      showToast(`已結束「${curEx?.name || ''}」，繼續「${nextEx?.name || ''}」`);
      return;
    }

    setActiveWorkout(null);
    if (curEx && curEntry?.logs.length) showToast(`已存檔「${curEx.name}」至今日紀錄`);
    setView('picker');
  };

  const activeEx = activeWorkout ? exercises.find(e => e.id === activeWorkout.activeExerciseId) : undefined;
  const activeEntry = activeWorkout && activeEx ? activeWorkout.entries[activeEx.id] : undefined;

  const switchableExercises = useMemo(() => {
    if (!activeWorkout) return [];
    return activeWorkout.order
      .map(id => {
        const ex = exercises.find(e => e.id === id);
        const en = activeWorkout.entries[id];
        return ex && en ? { exercise: ex, setsCount: en.logs.length } : null;
      })
      .filter((x): x is { exercise: ExerciseV2; setsCount: number } => x !== null);
  }, [activeWorkout, exercises]);

  return (
    <div id="app-shell">
      {view === 'home' && (
        <HomeView
          exercises={exercises}
          history={history}
          onEnterPicker={() => setView('picker')}
          onNotify={showToast}
        />
      )}

      {view === 'picker' && (
        <ExercisePickerView
          exercises={exercises}
          hasActiveLoggedSets={hasActiveLoggedSets}
          onBackHome={() => setView('home')}
          onStartExercise={handleStartExercise}
          onResumeTraining={handleResumeTraining}
          onAddExercise={(cat: CategoryId) => showToast(`將於 T2 擴充 22 肌群與 3D 綁定編輯器（預選：${cat === '全部' ? '胸部' : cat}）`)}
        />
      )}

      {view === 'session' && activeEx && activeEntry && (
        <WorkoutSessionView
          exercise={activeEx}
          entry={activeEntry}
          switchableExercises={switchableExercises}
          onUpdateEntry={updater => {
            setActiveWorkout(prev => {
              if (!prev) return null;
              const current = prev.entries[activeEx.id];
              if (!current) return prev;
              return { ...prev, entries: { ...prev.entries, [activeEx.id]: updater(current) } };
            });
          }}
          onBackToPicker={handleBackToPicker}
          onSwitchExercise={targetId => {
            setActiveWorkout(prev => (prev ? { ...prev, activeExerciseId: targetId } : null));
            const target = exercises.find(e => e.id === targetId);
            if (target) showToast(`已切換至「${target.name}」`);
          }}
          onFinishExercise={handleFinishExercise}
          onOpen3D={() => showToast(`3D 骨架播放器（${activeEx.clipId}）將於 T2 階段接入`)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};

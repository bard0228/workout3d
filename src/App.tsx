import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { ActiveExerciseEntryV2, ActiveWorkoutV2, CategoryId, ExerciseV2, HistoryEntryV2 } from './types';
import { buildDefaultHistory } from './data/defaultData';
import { buildMapped101Exercises } from './data/catalog';
import { loadActiveWorkout, loadExercises, loadHistory, saveActiveWorkout, saveExercises, saveHistory } from './lib/storage';
import { ymdTaipei } from './lib/date';
import { getLastExerciseDefaults, getRecommendedCategory, reorderExercisesByIds } from './lib/workout';
import { useBackHandler } from './lib/backNav';
import type { MigrationResult } from './lib/migration';
import {
  mergeByUpdatedAt,
  pullCloudV2Data,
  pushCloudV2Data,
  pushCloudV2Exercise,
  pushCloudV2ExercisesBatch,
  pushCloudV2History,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthState,
} from './lib/firebaseSync';
import { HomeView } from './components/HomeView';
import { ExercisePickerView } from './components/ExercisePickerView';
import { WorkoutSessionView } from './components/WorkoutSessionView';
import { Demo3DSheet } from './components/Demo3DSheet';
import { ExerciseEditorSheet } from './components/ExerciseEditorSheet';
import { HistoryEditSheet } from './components/HistoryEditSheet';
import { StatsCalendarView, type StatsTab } from './components/StatsCalendarView';
import { SettingsView } from './components/SettingsView';

type ViewName = 'home' | 'picker' | 'session' | 'stats' | 'settings';

function createEntry(ex: ExerciseV2, history: HistoryEntryV2[]): ActiveExerciseEntryV2 {
  const prev = getLastExerciseDefaults(ex, history);
  return {
    exerciseId: ex.id,
    rir: prev.rir,
    isWarmup: false,
    isDropSet: prev.isDropSet,
    weightUnit: prev.weightUnit,
    isDuration: ex.mode === 'DURATION',
    weightInput: prev.weightInput,
    repsInput: prev.repsInput,
    dropWeightInput: prev.dropWeightInput,
    dropRepsInput: prev.dropRepsInput,
    logs: [],
    restEndAt: 0,
    restTotal: ex.defaultRestSec || 90,
    restDrawerOpen: false,
  };
}

export const App: React.FC = () => {
  const [exercises, setExercises] = useState<ExerciseV2[]>(() => loadExercises(buildMapped101Exercises()));
  const [history, setHistory] = useState<HistoryEntryV2[]>(() => loadHistory(buildDefaultHistory()));
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkoutV2 | null>(() => loadActiveWorkout());
  const [view, setView] = useState<ViewName>(() => {
    const saved = loadActiveWorkout();
    if (saved && (saved.inSessionView || saved.order.some(id => (saved.entries[id]?.logs.length || 0) > 0))) {
      return 'session';
    }
    return 'home';
  });
  const [statsTab, setStatsTab] = useState<StatsTab>('calendar');
  const recommendedCat = useMemo(() => getRecommendedCategory(history, exercises) as CategoryId, [history, exercises]);
  const [pickerCategory, setPickerCategory] = useState<CategoryId>('胸部');
  const [pullingPicker, setPullingPicker] = useState(false);
  const pullTimerRef = useRef<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [show3DSheet, setShow3DSheet] = useState(false);
  const [editingHistory, setEditingHistory] = useState<HistoryEntryV2 | null>(null);
  const [editorState, setEditorState] = useState<{ open: boolean; exercise: ExerciseV2 | null; defaultCat: CategoryId }>({
    open: false,
    exercise: null,
    defaultCat: '胸部',
  });

  // T5 Firebase Auth & Firestore v2_* sync state
  const [user, setUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const latestRef = useRef({ exercises, history });
  latestRef.current = { exercises, history };

  useEffect(() => saveExercises(exercises), [exercises]);
  useEffect(() => saveHistory(history), [history]);
  useEffect(() => saveActiveWorkout(activeWorkout), [activeWorkout]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 2200);
  };

  // Subscribe to Firebase Auth & pull cloud v2_* on sign-in
  useEffect(() => {
    return subscribeAuthState(async (u) => {
      setUser(u);
      if (!u) {
        setSyncStatus('');
        return;
      }
      setSyncing(true);
      setSyncStatus('正在與 Firestore v2_* 同步...');
      try {
        const remote = await pullCloudV2Data(u.uid);
        if (remote.exercises.length > 0) {
          setExercises(prev => mergeByUpdatedAt(prev, remote.exercises));
        }
        if (remote.history.length > 0) {
          setHistory(prev =>
            mergeByUpdatedAt(prev, remote.history).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
          );
        }
        setSyncStatus('已連線 Firestore v2_*（離線可用）');
      } catch (err) {
        setSyncStatus(err instanceof Error ? `雲端同步略過：${err.message}` : '離線本機模式');
      } finally {
        setSyncing(false);
      }
    });
  }, []);

  const handleSignIn = async () => {
    try {
      const signedUser = await signInWithGoogle();
      if (signedUser) showToast(`已登入 ${signedUser.email || 'Google 帳號'}`);
    } catch (err) {
      showToast(err instanceof Error ? `登入失敗：${err.message}` : 'Google 登入失敗');
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    showToast('已登出，資料保留於本機');
  };

  const handleSyncNow = async () => {
    if (!user || syncing) return;
    setSyncing(true);
    setSyncStatus('正在拉取並合併雲端資料...');
    try {
      const remote = await pullCloudV2Data(user.uid);
      const mergedEx = remote.exercises.length ? mergeByUpdatedAt(latestRef.current.exercises, remote.exercises) : latestRef.current.exercises;
      const mergedHist = (remote.history.length ? mergeByUpdatedAt(latestRef.current.history, remote.history) : latestRef.current.history)
        .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
      setExercises(mergedEx);
      setHistory(mergedHist);
      await pushCloudV2Data(user.uid, mergedEx, mergedHist, (done, total) => {
        setSyncStatus(`分批寫入雲端中 (${done}/${total})...`);
      });
      setSyncStatus('已連線 Firestore v2_*（離線可用）');
      showToast(`雲端雙向同步完成（${mergedEx.length} 動作 · ${mergedHist.length} 紀錄）`);
    } catch (err) {
      setSyncStatus('同步失敗，請稍後重試');
      showToast(err instanceof Error ? err.message : '同步失敗');
    } finally {
      setSyncing(false);
    }
  };

  const handleImportMigrated = async (result: MigrationResult) => {
    const mergedEx = result.exercises.length > 0 ? result.exercises : exercises;
    const mergedHist = result.history.length > 0 ? result.history : history;
    setExercises(mergedEx);
    setHistory(mergedHist);

    if (user) {
      setSyncing(true);
      try {
        await pushCloudV2Data(user.uid, mergedEx, mergedHist, (done, total) => {
          setSyncStatus(`分批寫入雲端中 (${done}/${total})...`);
        });
        setSyncStatus('已連線 Firestore v2_*（離線可用）');
        showToast(`已匯入並同步 ${mergedEx.length} 動作＋${mergedHist.length} 筆歷史`);
      } catch {
        setSyncStatus('本機匯入完成（雲端待同步）');
        showToast(`本機已匯入 ${mergedEx.length} 動作＋${mergedHist.length} 筆歷史`);
      } finally {
        setSyncing(false);
      }
    } else {
      showToast(`已匯入 ${mergedEx.length} 動作＋${mergedHist.length} 筆歷史`);
    }
  };

  const hasActiveLoggedSets = useMemo(() => {
    if (!activeWorkout) return false;
    return activeWorkout.order.some(id => (activeWorkout.entries[id]?.logs.length || 0) > 0);
  }, [activeWorkout]);

  useEffect(() => () => { if (pullTimerRef.current) clearTimeout(pullTimerRef.current); }, []);

  const handleEnterPickerFromMonster = () => {
    if (pullingPicker) return;
    setPickerCategory(recommendedCat);
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      window.scrollTo(0, 0);
      setView('picker');
      return;
    }
    setPullingPicker(true);
    if (pullTimerRef.current) clearTimeout(pullTimerRef.current);
    pullTimerRef.current = window.setTimeout(() => {
      window.scrollTo(0, 0);
      setView('picker');
      setPullingPicker(false);
    }, 640);
  };

  const handleUpdateExercisePhoto = (exerciseId: string, photoDataUrl: string) => {
    const ts = Date.now();
    const target = latestRef.current.exercises.find(e => e.id === exerciseId);
    const updated = target ? { ...target, photo: photoDataUrl, updatedAt: ts } : null;
    setExercises(prev => prev.map(e => (e.id === exerciseId ? { ...e, photo: photoDataUrl, updatedAt: ts } : e)));
    if (updated) {
      queueBackgroundSync(() => pushCloudV2Exercise(user!.uid, updated));
    }
    showToast('已更新器材照片');
  };

  const handleStartExercise = (exerciseId: string) => {
    const ex = exercises.find(e => e.id === exerciseId);
    if (!ex) return;
    setActiveWorkout(prev => {
      const keepPrev = prev && prev.order.some(id => (prev.entries[id]?.logs.length || 0) > 0);
      const base: ActiveWorkoutV2 = keepPrev
        ? { ...prev, inSessionView: true }
        : { startedDate: ymdTaipei(), activeExerciseId: ex.id, entries: {}, order: [], inSessionView: true };
      const entries = { ...base.entries };
      if (!entries[ex.id]) entries[ex.id] = createEntry(ex, latestRef.current.history);
      const order = base.order.includes(ex.id) ? base.order : [...base.order, ex.id];
      return { ...base, activeExerciseId: ex.id, entries, order, inSessionView: true };
    });
    window.scrollTo(0, 0);
    setView('session');
  };

  const handleBackToPicker = () => {
    setShow3DSheet(false);
    if (activeWorkout) {
      const curEx = exercises.find(e => e.id === activeWorkout.activeExerciseId);
      if (curEx) setPickerCategory(curEx.category);
    }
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

  const queueBackgroundSync = (task: () => Promise<void>) => {
    if (!user?.uid) return;
    task()
      .then(() => {
        setSyncStatus('已自動同步至雲端 Firestore v2_*');
      })
      .catch((err) => {
        setSyncStatus(err instanceof Error ? `離線排隊／待同步：${err.message}` : '離線排隊／待同步');
      });
  };

  const handleFinishExercise = () => {
    setShow3DSheet(false);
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
      queueBackgroundSync(() => pushCloudV2History(user!.uid, newHist));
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
    if (curEx) setPickerCategory(curEx.category);
    if (curEx && curEntry?.logs.length) showToast(`已存檔「${curEx.name}」至今日紀錄`);
    setView('picker');
  };

  const handleSaveExercise = (saved: ExerciseV2) => {
    const stamped: ExerciseV2 = { ...saved, updatedAt: Date.now() };
    setExercises(prev => {
      const exists = prev.some(e => e.id === stamped.id);
      if (exists) return prev.map(e => (e.id === stamped.id ? stamped : e));
      return [stamped, ...prev];
    });
    queueBackgroundSync(() => pushCloudV2Exercise(user!.uid, stamped));
    setEditorState(s => ({ ...s, open: false }));
    showToast(`已儲存「${stamped.name}」`);
  };

  const handleDeleteExercise = (exerciseId: string) => {
    const target = exercises.find(e => e.id === exerciseId);
    const ts = Date.now();
    const softDeleted = target ? { ...target, deletedAt: ts, updatedAt: ts } : null;
    setExercises(prev => prev.map(e => (e.id === exerciseId ? { ...e, deletedAt: ts, updatedAt: ts } : e)));
    if (softDeleted) {
      queueBackgroundSync(() => pushCloudV2Exercise(user!.uid, softDeleted));
    }
    setEditorState(s => ({ ...s, open: false }));
    if (target) showToast(`已刪除「${target.name}」`);
  };

  const handleReorderExercises = (orderedVisibleIds: string[]) => {
    const visibleSet = new Set(orderedVisibleIds);
    const nextList = reorderExercisesByIds(latestRef.current.exercises, orderedVisibleIds);
    setExercises(nextList);
    const changed = nextList.filter(e => visibleSet.has(e.id));
    if (changed.length > 0) {
      queueBackgroundSync(() => pushCloudV2ExercisesBatch(user!.uid, changed));
    }
    showToast('已更新動作順序');
  };

  const handleSaveHistory = (updated: HistoryEntryV2) => {
    const stamped: HistoryEntryV2 = { ...updated, updatedAt: Date.now() };
    setHistory(prev => prev.map(h => (h.id === stamped.id ? stamped : h)));
    queueBackgroundSync(() => pushCloudV2History(user!.uid, stamped));
    setEditingHistory(null);
    showToast(`已更新「${stamped.exerciseName}」紀錄`);
  };

  const handleDeleteHistory = (historyId: string) => {
    const target = history.find(h => h.id === historyId);
    const ts = Date.now();
    const softDeleted = target ? { ...target, deletedAt: ts, updatedAt: ts } : null;
    setHistory(prev => prev.map(h => (h.id === historyId ? { ...h, deletedAt: ts, updatedAt: ts } : h)));
    if (softDeleted) {
      queueBackgroundSync(() => pushCloudV2History(user!.uid, softDeleted));
    }
    setEditingHistory(null);
    if (target) showToast(`已刪除「${target.exerciseName}」紀錄`);
  };

  const handleAddHistory = (newEntry: HistoryEntryV2) => {
    const stamped: HistoryEntryV2 = { ...newEntry, updatedAt: Date.now() };
    setHistory(prev => [stamped, ...prev]);
    queueBackgroundSync(() => pushCloudV2History(user!.uid, stamped));
  };

  const activeEx = activeWorkout ? exercises.find(e => e.id === activeWorkout.activeExerciseId) : undefined;
  const activeEntry = activeWorkout && activeEx ? activeWorkout.entries[activeEx.id] : undefined;

  const previousBest = useMemo(() => {
    if (!activeEx) return null;
    const matched = history.filter(
      h => !h.deletedAt && (h.exerciseId === activeEx.id || h.exerciseName.trim() === activeEx.name.trim())
    );
    let best: { weight: number; reps: number; rir?: number | null; unit: string } | null = null;
    for (const h of matched) {
      for (const s of h.detailedSets) {
        if (s.isWarmup) continue;
        if (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps)) {
          best = { weight: s.weight, reps: s.reps, rir: s.rir, unit: s.weightUnit || 'kg' };
        }
      }
    }
    if (!best) return null;
    const rirText = best.rir != null ? ` RIR${best.rir >= 5 ? '5+' : best.rir}` : '';
    return `${best.weight} ${best.unit} × ${best.reps}${rirText}`;
  }, [activeEx, history]);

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

  // Android hardware/gesture back navigation for top-level views
  useBackHandler(view === 'picker', () => setView('home'));
  useBackHandler(view === 'stats', () => setView('home'));
  useBackHandler(view === 'settings', () => setView('home'));
  useBackHandler(view === 'session', handleBackToPicker);

  return (
    <div id="app-shell">
      {view === 'home' && (
        <HomeView
          exercises={exercises}
          history={history}
          isPullingPicker={pullingPicker}
          onEnterPicker={handleEnterPickerFromMonster}
          onOpenStats={tab => { setStatsTab(tab); setView('stats'); }}
          onOpenSettings={() => setView('settings')}
          onEditHistory={entry => setEditingHistory(entry)}
        />
      )}

      {pullingPicker && view === 'home' && (
        <div className="picker-pull-overlay" id="picker-pull-overlay" aria-hidden="true">
          <div className="picker-pull-sheet">
            <div className="picker-pull-hands">
              <svg width="86" height="58" viewBox="0 0 86 58" fill="none" style={{ overflow: 'visible' }}>
                <path d="M10 4 C10 2, 76 2, 76 4 L78 26 C78 38, 69 44, 63 38 L61 28 C61 44, 51 50, 45 43 L43 30 C43 46, 33 50, 27 43 L25 30 C25 42, 14 44, 10 34 Z" fill="#67c5aa" stroke="#1d2430" strokeWidth="4" strokeLinejoin="round" />
                <path d="M26 14 L26 24 M44 14 L44 26 M62 14 L62 24" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <svg width="86" height="58" viewBox="0 0 86 58" fill="none" style={{ overflow: 'visible', transform: 'scaleX(-1)' }}>
                <path d="M10 4 C10 2, 76 2, 76 4 L78 26 C78 38, 69 44, 63 38 L61 28 C61 44, 51 50, 45 43 L43 30 C43 46, 33 50, 27 43 L25 30 C25 42, 14 44, 10 34 Z" fill="#67c5aa" stroke="#1d2430" strokeWidth="4" strokeLinejoin="round" />
                <path d="M26 14 L26 24 M44 14 L44 26 M62 14 L62 24" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <ExercisePickerView
              exercises={exercises}
              initialCategory={pickerCategory}
              hasActiveLoggedSets={hasActiveLoggedSets}
              isTransitionPreview
              onBackHome={() => {}}
              onStartExercise={() => {}}
              onResumeTraining={() => {}}
              onAddExercise={() => {}}
              onEditExercise={() => {}}
              onUpdateExercisePhoto={() => {}}
              onReorderExercises={() => {}}
            />
          </div>
        </div>
      )}

      {view === 'picker' && (
        <ExercisePickerView
          exercises={exercises}
          initialCategory={pickerCategory}
          hasActiveLoggedSets={hasActiveLoggedSets}
          onBackHome={() => setView('home')}
          onStartExercise={handleStartExercise}
          onResumeTraining={handleResumeTraining}
          onAddExercise={cat => setEditorState({ open: true, exercise: null, defaultCat: cat })}
          onEditExercise={ex => setEditorState({ open: true, exercise: ex, defaultCat: ex.category })}
          onUpdateExercisePhoto={handleUpdateExercisePhoto}
          onReorderExercises={handleReorderExercises}
        />
      )}

      {view === 'session' && activeEx && activeEntry && (
        <WorkoutSessionView
          exercise={activeEx}
          entry={activeEntry}
          previousBest={previousBest}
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
            setShow3DSheet(false);
            setActiveWorkout(prev => (prev ? { ...prev, activeExerciseId: targetId } : null));
            const target = exercises.find(e => e.id === targetId);
            if (target) showToast(`已切換至「${target.name}」`);
          }}
          onFinishExercise={handleFinishExercise}
          onOpen3D={() => setShow3DSheet(true)}
        />
      )}

      {view === 'stats' && (
        <StatsCalendarView
          initialTab={statsTab}
          exercises={exercises}
          history={history}
          onBackHome={() => setView('home')}
          onEditHistory={entry => setEditingHistory(entry)}
          onAddHistory={handleAddHistory}
          onNotify={showToast}
        />
      )}

      {view === 'settings' && (
        <SettingsView
          user={user}
          syncStatus={syncStatus}
          syncing={syncing}
          exercises={exercises}
          history={history}
          onBackHome={() => setView('home')}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSyncNow={handleSyncNow}
          onImportMigrated={handleImportMigrated}
          onNotify={showToast}
        />
      )}

      {/* Strictly unmount Demo3DSheet & <canvas> on close to release WebGL context */}
      {show3DSheet && activeEx && (
        <Demo3DSheet exercise={activeEx} onClose={() => setShow3DSheet(false)} />
      )}

      {editorState.open && (
        <ExerciseEditorSheet
          initialExercise={editorState.exercise}
          defaultCategory={editorState.defaultCat}
          onSave={handleSaveExercise}
          onDelete={editorState.exercise ? handleDeleteExercise : undefined}
          onClose={() => setEditorState(s => ({ ...s, open: false }))}
        />
      )}

      {editingHistory && (
        <HistoryEditSheet
          entry={editingHistory}
          onSave={handleSaveHistory}
          onDelete={handleDeleteHistory}
          onClose={() => setEditingHistory(null)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};

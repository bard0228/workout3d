import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { ExerciseV2, HistoryEntryV2 } from '../types';

const firebaseConfig = {
  projectId: 'iron-ledger-bard',
  appId: '1:734692779377:web:5aeb4e8cf1924be76e02d0',
  storageBucket: 'iron-ledger-bard.firebasestorage.app',
  apiKey: 'AIzaSyBP9KyL0By_8GhCPc21t14WPh00shkrd6M',
  authDomain: 'iron-ledger-bard.firebaseapp.com',
  messagingSenderId: '734692779377',
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
} catch {
  dbInstance = getFirestore(app);
}
export const db = dbInstance;

const provider = new GoogleAuthProvider();

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const res = await signInWithPopup(auth, provider);
    return res.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

/** Recursively strip `undefined` values so Firestore set() never rejects payloads. */
function cleanForFirestore<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map(v => cleanForFirestore(v)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = cleanForFirestore(v);
      }
    }
    return out as T;
  }
  return val;
}

/** Merge local & remote arrays by `id` using Last-Write-Wins (`updatedAt`). */
export function mergeByUpdatedAt<T extends { id: string; updatedAt: number }>(
  localList: T[],
  remoteList: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of localList) map.set(item.id, item);
  for (const item of remoteList) {
    const existing = map.get(item.id);
    if (!existing || (item.updatedAt || 0) >= (existing.updatedAt || 0)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

/** Pull isolated v2_exercises and v2_history from users/{uid} (never touches legacy collections). */
export async function pullCloudV2Data(uid: string): Promise<{
  exercises: ExerciseV2[];
  history: HistoryEntryV2[];
}> {
  const [exSnap, histSnap] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'v2_exercises')),
    getDocs(collection(db, 'users', uid, 'v2_history')),
  ]);
  const exercises = exSnap.docs.map(d => d.data() as ExerciseV2);
  const history = histSnap.docs.map(d => d.data() as HistoryEntryV2);
  return { exercises, history };
}

/** Batch-write exercises and history to users/{uid}/v2_* in chunks of <= 400 docs. */
export async function pushCloudV2Data(
  uid: string,
  exercises: ExerciseV2[],
  history: HistoryEntryV2[],
  onProgress?: (written: number, total: number) => void
): Promise<void> {
  type Op = { col: 'v2_exercises' | 'v2_history'; id: string; data: Record<string, unknown> };
  const ops: Op[] = [
    ...exercises.map(ex => ({ col: 'v2_exercises' as const, id: ex.id, data: cleanForFirestore(ex) as unknown as Record<string, unknown> })),
    ...history.map(h => ({ col: 'v2_history' as const, id: h.id, data: cleanForFirestore(h) as unknown as Record<string, unknown> })),
  ];
  const CHUNK_SIZE = 400;
  let written = 0;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(doc(db, 'users', uid, op.col, op.id), op.data, { merge: true });
    }
    await batch.commit();
    written += chunk.length;
    onProgress?.(written, ops.length);
  }
}

/**
 * Single-document background write for an explicit user mutation on an exercise.
 * With persistentLocalCache enabled, offline writes are queued automatically and synced when back online.
 */
export async function pushCloudV2Exercise(uid: string, exercise: ExerciseV2): Promise<void> {
  await setDoc(
    doc(db, 'users', uid, 'v2_exercises', exercise.id),
    cleanForFirestore(exercise) as unknown as Record<string, unknown>,
    { merge: true }
  );
}

/**
 * Single-document background write for an explicit user mutation on a history entry.
 * With persistentLocalCache enabled, offline writes are queued automatically and synced when back online.
 */
export async function pushCloudV2History(uid: string, entry: HistoryEntryV2): Promise<void> {
  await setDoc(
    doc(db, 'users', uid, 'v2_history', entry.id),
    cleanForFirestore(entry) as unknown as Record<string, unknown>,
    { merge: true }
  );
}

/** Batch-write only changed exercises (e.g., after drag-reordering). */
export async function pushCloudV2ExercisesBatch(uid: string, exercises: ExerciseV2[]): Promise<void> {
  if (exercises.length === 0) return;
  const CHUNK_SIZE = 400;
  for (let i = 0; i < exercises.length; i += CHUNK_SIZE) {
    const chunk = exercises.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const ex of chunk) {
      batch.set(
        doc(db, 'users', uid, 'v2_exercises', ex.id),
        cleanForFirestore(ex) as unknown as Record<string, unknown>,
        { merge: true }
      );
    }
    await batch.commit();
  }
}

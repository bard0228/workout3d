import { useEffect, useRef } from 'react';

type BackEntry = {
  id: number;
  onBack: () => void;
};

interface HistoryAdapter {
  getState: () => unknown;
  pushState: (state: unknown) => void;
  replaceState: (state: unknown) => void;
  go: (delta: number) => void;
}

const DEPTH_KEY = '__w3dBackDepth';

function getDepthFromState(state: unknown): number {
  if (state && typeof state === 'object') {
    const val = (state as Record<string, unknown>)[DEPTH_KEY];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      return val;
    }
  }
  return 0;
}

/**
 * 1:1 depth-tracked LIFO back-navigation manager for Android hardware/gesture back (`popstate`).
 *
 * Key invariant:
 * - Every registered layer (sub-page, BottomSheet, or confirmation modal) owns its own real
 *   browser history entry (`{ __w3dBackDepth: depth }`) pushed during user interaction.
 * - We NEVER call `pushState` inside `popstate`, preventing Android Chrome's History
 *   Manipulation Intervention from collapsing consecutive back gestures and exiting the PWA.
 * - When layers close via UI buttons rather than gesture back, a single batched `history.go(delta)`
 *   syncs browser history back to `stack.length` while ignoring that synthetic `popstate`.
 */
export class BackNavManager {
  private stack: BackEntry[] = [];
  private nextId = 1;
  private ignoringPop = false;
  private syncScheduled = false;
  private history: HistoryAdapter;

  constructor(adapter?: HistoryAdapter) {
    this.history = adapter ?? {
      getState: () => (typeof window !== 'undefined' ? window.history.state : null),
      pushState: (state) => {
        if (typeof window !== 'undefined') {
          window.history.pushState(state, '');
        }
      },
      replaceState: (state) => {
        if (typeof window !== 'undefined') {
          window.history.replaceState(state, '');
        }
      },
      go: (delta) => {
        if (typeof window !== 'undefined') {
          window.history.go(delta);
        }
      },
    };
  }

  private scheduleHistorySync() {
    if (this.syncScheduled) return;
    this.syncScheduled = true;
    queueMicrotask(() => {
      this.syncScheduled = false;
      const currentDepth = getDepthFromState(this.history.getState());
      const targetDepth = this.stack.length;
      if (currentDepth > targetDepth) {
        this.ignoringPop = true;
        this.history.go(targetDepth - currentDepth);
      }
    });
  }

  register(onBack: () => void): () => void {
    const id = this.nextId++;
    this.stack.push({ id, onBack });
    const targetDepth = this.stack.length;
    const currentDepth = getDepthFromState(this.history.getState());
    const nextState = { [DEPTH_KEY]: targetDepth, __w3dId: id };

    if (currentDepth < targetDepth) {
      this.history.pushState(nextState);
    } else if (currentDepth === targetDepth) {
      this.history.replaceState(nextState);
    }

    return () => {
      const idx = this.stack.findIndex(item => item.id === id);
      if (idx !== -1) {
        this.stack.splice(idx, 1);
      }
      if (getDepthFromState(this.history.getState()) > this.stack.length) {
        this.scheduleHistorySync();
      }
    };
  }

  handlePopState(): boolean {
    if (this.ignoringPop) {
      this.ignoringPop = false;
      return false;
    }
    if (this.stack.length === 0) {
      return false;
    }
    const targetDepth = getDepthFromState(this.history.getState());
    if (targetDepth >= this.stack.length) {
      return false;
    }
    // Pop only the top-most handler (or down to targetDepth if browser jumped multiple steps).
    const toInvoke: BackEntry[] = [];
    while (this.stack.length > targetDepth) {
      const entry = this.stack.pop();
      if (entry) toInvoke.push(entry);
    }
    for (const entry of toInvoke) {
      entry.onBack();
    }
    return toInvoke.length > 0;
  }

  size(): number {
    return this.stack.length;
  }
}

export const backNav = new BackNavManager();

let listenerAttached = false;
function attachGlobalPopStateListener() {
  if (listenerAttached || typeof window === 'undefined') return;
  listenerAttached = true;
  window.addEventListener('popstate', () => {
    backNav.handlePopState();
  });
}

/**
 * Registers an Android gesture-back handler while `active` is true.
 * Handlers fire in LIFO order: nested dialogs -> sheets -> sub-pages.
 */
export function useBackHandler(active: boolean, onBack: () => void): void {
  const cbRef = useRef(onBack);
  cbRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    attachGlobalPopStateListener();
    return backNav.register(() => cbRef.current());
  }, [active]);
}

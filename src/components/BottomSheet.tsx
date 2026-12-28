import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useBackHandler } from '../lib/backNav';

interface BottomSheetProps {
  id?: string;
  isRest?: boolean;
  onClose: () => void;
  children: (requestClose: () => void) => React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({ id, isRest = false, onClose, children }) => {
  const [open, setOpen] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const finishClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setDragging(false);
    setDragY(0);
    setOpen(false);
    closeTimerRef.current = window.setTimeout(() => {
      onCloseRef.current();
    }, 240);
  }, []);

  useBackHandler(true, finishClose);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setOpen(true));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [finishClose]);

  // Native non-passive touch listeners to prevent mobile Pull-to-Refresh when swiping sheet down
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    let startY = 0;
    let startTime = 0;
    let currentDy = 0;
    let activeDrag = false;
    let canSwipe = false;

    const isInsideScrollableChild = (node: HTMLElement | null): boolean => {
      let el = node;
      while (el && el !== panel) {
        const style = window.getComputedStyle(el);
        const oy = style.overflowY;
        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 2) {
          return true;
        }
        el = el.parentElement;
      }
      return false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (closingRef.current || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      // Never hijack touch inside 3D WebGL canvas, range sliders, or nested scrollable menus (.m-dd-list)
      if (
        target &&
        (target.tagName === 'CANVAS' ||
          (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'range') ||
          isInsideScrollableChild(target))
      ) {
        canSwipe = false;
        return;
      }
      const inHandle = Boolean(target?.closest('.sheet-handle-zone'));
      canSwipe = inHandle || panel.scrollTop <= 0;
      startY = e.touches[0].clientY;
      startTime = Date.now();
      currentDy = 0;
      activeDrag = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!canSwipe || closingRef.current || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 4) {
        if (!activeDrag) {
          activeDrag = true;
          setDragging(true);
        }
        // Prevent mobile browser pull-to-refresh & background scroll
        if (e.cancelable) e.preventDefault();
        currentDy = dy;
        setDragY(dy);
      } else if (activeDrag) {
        if (e.cancelable) e.preventDefault();
        currentDy = 0;
        setDragY(0);
      }
    };

    const onTouchEnd = () => {
      if (!activeDrag) return;
      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = currentDy / elapsed; // px/ms
      activeDrag = false;
      setDragging(false);
      if (currentDy > 80 || velocity > 0.55) {
        finishClose();
      } else {
        setDragY(0);
      }
    };

    panel.addEventListener('touchstart', onTouchStart, { passive: true });
    panel.addEventListener('touchmove', onTouchMove, { passive: false });
    panel.addEventListener('touchend', onTouchEnd, { passive: true });
    panel.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      panel.removeEventListener('touchstart', onTouchStart);
      panel.removeEventListener('touchmove', onTouchMove);
      panel.removeEventListener('touchend', onTouchEnd);
      panel.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [finishClose]);

  const panelStyle: React.CSSProperties | undefined = dragging
    ? { transform: `translateY(${dragY}px)` }
    : undefined;

  return (
    <div className={`sheet-portal ${open ? 'is-open' : ''}`} id={id} role="dialog" aria-modal="true">
      <div className="sheet-scrim" onClick={finishClose} />
      <div
        ref={panelRef}
        className={`sheet-panel ${isRest ? 'is-rest' : ''} ${dragging ? 'is-dragging' : ''}`}
        style={panelStyle}
      >
        {children(finishClose)}
      </div>
    </div>
  );
};

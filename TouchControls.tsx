// tslint:disable
/* eslint-disable */
import React, {useEffect, useRef, useState} from 'react';
import {getConfig} from './constants';
import type {GuardDirection} from './types';

export interface TouchState {
  stickX: number;
  stickY: number;
  stickActive: boolean;
  held: Record<string, boolean>;
  taps: Record<string, number>;
  swipeDir: GuardDirection;
  swipeId: number;
  usingTouch: boolean;
}

const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

export const createTouchState = (
  usingTouch = isCoarsePointer(),
): TouchState => ({
  stickX: 0,
  stickY: 0,
  stickActive: false,
  held: {},
  taps: {},
  swipeDir: 'none',
  swipeId: 0,
  usingTouch,
});

/**
 * Input-following visibility hook:
 * Shown on coarse pointers and touch/pen pointerdown; hidden on mouse click
 * and non-input keydown so desktop keyboard/mouse stays clean.
 */
export function useTouchMode(
  touch: React.MutableRefObject<TouchState>,
): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer);

  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer();
    let deferredTouch: boolean | null = null;
    let flushTimer = 0;

    const clearDeferred = () => {
      deferredTouch = null;
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flushTimer = 0;
      }
    };

    const clearActiveTouches = () => {
      Object.assign(touch.current, {
        stickX: 0,
        stickY: 0,
        stickActive: false,
        held: {},
        taps: {},
        swipeDir: 'none' as GuardDirection,
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      touch.current.usingTouch = isTouch;
      if (!isTouch) clearActiveTouches();
      const inModal = (e.target as Element | null)?.closest?.(
        '[data-playground-modal="true"], [data-overlay-container], dialog, [role="dialog"]',
      );
      if (inModal) {
        if (flushTimer) {
          window.clearTimeout(flushTimer);
          flushTimer = 0;
        }
        deferredTouch = isTouch;
        return;
      }
      clearDeferred();
      setShowTouchControls(isTouch);
    };

    const flushNow = () => {
      if (deferredTouch === null) return;
      const next = deferredTouch;
      clearDeferred();
      if (!next) clearActiveTouches();
      setShowTouchControls(next);
    };

    const scheduleFallbackFlush = () => {
      if (deferredTouch === null) return;
      if (flushTimer) window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(flushNow, 120);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      if (
        e.key === 'Unidentified' ||
        e.key.startsWith('AudioVolume') ||
        e.key.startsWith('Media')
      ) {
        return;
      }
      clearDeferred();
      touch.current.usingTouch = false;
      clearActiveTouches();
      setShowTouchControls(false);
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('click', flushNow, false);
    window.addEventListener('pointerup', scheduleFallbackFlush, true);
    window.addEventListener('pointercancel', scheduleFallbackFlush, true);
    window.addEventListener('blur', flushNow);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      clearDeferred();
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('click', flushNow, false);
      window.removeEventListener('pointerup', scheduleFallbackFlush, true);
      window.removeEventListener('pointercancel', scheduleFallbackFlush, true);
      window.removeEventListener('blur', flushNow);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [touch]);

  return showTouchControls;
}

export function useTouchReset(
  touch: React.MutableRefObject<TouchState>,
  resetKey?: unknown,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
) {
  useEffect(() => {
    touch.current = createTouchState(touch.current.usingTouch);
  }, [touch, resetKey, isGameMenuOpen]);

  useEffect(() => {
    if (showTouchControls === false) {
      touch.current = createTouchState(touch.current.usingTouch);
    }
  }, [touch, showTouchControls]);

  useEffect(() => {
    const reset = () => {
      touch.current = createTouchState(touch.current.usingTouch);
    };
    const onVisibility = () => {
      if (document.hidden) reset();
    };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [touch]);
}

const GUARD_LABELS: Record<GuardDirection, string> = {
  none: 'SWIPE GUARD',
  high: 'HIGH',
  left: 'LEFT',
  right: 'RIGHT',
  back: 'BACK',
};

/**
 * Bottom-center 4-way swipe pad for High Guard (up), Left Guard (left),
 * Right Guard (right), and Step Back (down).
 * Triggers immediately on swipe >= threshold during pointermove, holds the
 * chosen guard while the thumb remains down (for natural parry or step-back),
 * and releases cleanly on pointerup / pointercancel / lostpointercapture.
 */
export function GuardSwipePad({
  touch,
  className = '',
  style,
}: {
  touch: React.MutableRefObject<TouchState>;
  className?: string;
  style?: React.CSSProperties;
}) {
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const knobRef = useRef<HTMLDivElement>(null);
  const [activeDir, setActiveDir] = useState<GuardDirection>('none');

  const clearGuard = () => {
    pointerIdRef.current = null;
    touch.current.held.high = false;
    touch.current.held.left = false;
    touch.current.held.right = false;
    touch.current.held.back = false;
    touch.current.stickX = 0;
    touch.current.stickY = 0;
    touch.current.stickActive = false;
    touch.current.swipeDir = 'none';
    setActiveDir('none');
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  useEffect(() => {
    return () => {
      touch.current.held.high = false;
      touch.current.held.left = false;
      touch.current.held.right = false;
      touch.current.held.back = false;
      touch.current.stickActive = false;
      touch.current.swipeDir = 'none';
    };
  }, [touch]);

  const applyDirection = (dir: GuardDirection) => {
    touch.current.held.high = dir === 'high';
    touch.current.held.left = dir === 'left';
    touch.current.held.right = dir === 'right';
    touch.current.held.back = dir === 'back';
    if (dir !== 'none' && touch.current.swipeDir !== dir) {
      touch.current.swipeDir = dir;
      touch.current.swipeId += 1;
      try {
        navigator.vibrate?.(10);
      } catch {
        // Ignore unsupported vibration
      }
    }
    setActiveDir(dir);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    if (e.currentTarget.isConnected) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer capture error
      }
    }
    originRef.current = {x: e.clientX, y: e.clientY};
    touch.current.stickActive = true;
    applyDirection('none');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - originRef.current.x;
    const dy = e.clientY - originRef.current.y;
    const maxOffset = 34;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxOffset ? maxOffset / dist : 1;
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx * scale}px, ${dy * scale}px, 0)`;
    }

    const threshold = getConfig('touchSwipeThresholdPx');
    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) {
      return;
    }

    const dir: GuardDirection =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? 'right'
          : 'left'
        : dy < 0
          ? 'high'
          : 'back';
    applyDirection(dir);
  };

  const handleRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    clearGuard();
  };

  return (
    <div
      aria-label="4-way guard swipe pad"
      data-testid="guard-swipe-pad"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      onLostPointerCapture={handleRelease}
      className={`absolute touch-none select-none pointer-events-auto flex items-center justify-center ${className}`}
      style={{WebkitTouchCallout: 'none', ...style}}>
      <div className="relative w-32 h-32 [@media(max-height:450px)]:w-28 [@media(max-height:450px)]:h-28 rounded-full border-2 border-amber-300/60 bg-slate-950/60 backdrop-blur-sm shadow-lg flex items-center justify-center">
        {/* Cardinal guard hints */}
        <span
          className={`absolute top-1.5 text-[10px] font-bold tracking-wider ${
            activeDir === 'high' ? 'text-amber-300 scale-110' : 'text-amber-100/75'
          }`}>
          ▲ HIGH
        </span>
        <span
          className={`absolute bottom-1.5 text-[10px] font-bold tracking-wider ${
            activeDir === 'back' ? 'text-amber-300 scale-110' : 'text-amber-100/75'
          }`}>
          ▼ BACK
        </span>
        <span
          className={`absolute left-2 text-[10px] font-bold ${
            activeDir === 'left' ? 'text-amber-300 scale-110' : 'text-amber-100/75'
          }`}>
          ◀ L
        </span>
        <span
          className={`absolute right-2 text-[10px] font-bold ${
            activeDir === 'right' ? 'text-amber-300 scale-110' : 'text-amber-100/75'
          }`}>
          R ▶
        </span>

        {/* Thumb puck */}
        <div
          ref={knobRef}
          className={`w-14 h-14 [@media(max-height:450px)]:w-12 [@media(max-height:450px)]:h-12 rounded-full border-2 flex items-center justify-center text-[10px] font-black tracking-tight transition-colors ${
            activeDir !== 'none'
              ? 'border-amber-200 bg-amber-500/80 text-slate-950'
              : 'border-amber-300/50 bg-slate-800/80 text-amber-100'
          }`}>
          {GUARD_LABELS[activeDir]}
        </div>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { formatCurrency } from '../lib/currency';
import { CurrencyCode } from '../types';
import { SketchIcon } from './SketchIcon';

interface MagnetWrapProps {
  padding?: number;
  strength?: number;
  maxOffset?: number;
  children: React.ReactNode;
  className?: string;
}

export const MagnetWrap: React.FC<MagnetWrapProps> = ({
  padding = 32,
  strength = 10,
  maxOffset = 4.5,
  children,
  className = '',
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    wrap.style.transition = 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)';
    const onPointerMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      if (Math.hypot(dx, dy) < padding + r.width / 2) {
        const tx = Math.max(-maxOffset, Math.min(maxOffset, dx / strength));
        const ty = Math.max(-maxOffset, Math.min(maxOffset, dy / strength));
        wrap.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      } else {
        wrap.style.transform = 'translate3d(0,0,0)';
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [padding, strength, maxOffset]);

  return (
    <div ref={wrapRef} className={className}>
      {children}
    </div>
  );
};

interface SlingButtonProps {
  onSling: () => void;
  disabled?: boolean;
}

export const SlingButton: React.FC<SlingButtonProps> = ({ onSling, disabled = false }) => {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [snapping, setSnapping] = useState(false);
  const dragRef = useRef<{ sx: number; sy: number; moved: boolean } | null>(null);

  const dist = Math.hypot(offset.x, offset.y);
  const tension = Math.min(1, dist / 42);
  const isArmed = dist >= 18;

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    setSnapping(false);
    dragRef.current = { sx: e.clientX, sy: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    const rawX = e.clientX - dragRef.current.sx;
    const rawY = e.clientY - dragRef.current.sy;
    if (Math.hypot(rawX, rawY) > 4) {
      dragRef.current.moved = true;
    }
    const dx = Math.max(-44, Math.min(44, rawX));
    const dy = Math.max(-44, Math.min(44, rawY));
    setOffset({ x: dx, y: dy });
  };

  const endDrag = () => {
    if (!dragRef.current) return;
    const wasMoved = dragRef.current.moved;
    const armed = Math.hypot(offset.x, offset.y) >= 18;
    dragRef.current = null;
    setSnapping(true);
    setOffset({ x: 0, y: 0 });
    if (armed || !wasMoved) {
      onSling();
    }
  };

  return (
    <span className="sling-button" aria-label="Sling Proof">
      <svg className="sling-button__fx" viewBox="-45 -45 90 90" aria-hidden="true">
        <g style={{ opacity: dist > 2 ? 1 : 0, transition: 'opacity 140ms ease' }}>
          <path
            className="sling-button__band"
            d={`M -26 0 Q ${(offset.x * 0.5).toFixed(1)} ${(offset.y * 0.5).toFixed(1)} ${offset.x.toFixed(1)} ${offset.y.toFixed(1)}`}
          />
          <path
            className={`sling-button__band ${isArmed ? 'sling-button__band--hot' : ''}`}
            d={`M 26 0 Q ${(offset.x * 0.5).toFixed(1)} ${(offset.y * 0.5).toFixed(1)} ${offset.x.toFixed(1)} ${offset.y.toFixed(1)}`}
          />
        </g>
        <circle className="sling-button__well" r="30.5" />
        <circle
          className="sling-button__arc"
          r="30.5"
          pathLength={1}
          strokeDasharray={`${tension.toFixed(3)} 1`}
          style={{ opacity: dist > 2 ? 1 : 0 }}
        />
      </svg>
      <span
        className="sling-button__move"
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px)`,
          transition: snapping ? 'transform 320ms cubic-bezier(0.23,1,0.32,1)' : undefined,
        }}
      >
        <button
          type="button"
          className="sling-button__pad"
          aria-label="Sling Proof"
          disabled={disabled}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <span className="sling-button__face">
            <SketchIcon name="arrow_upward" className="text-title-sm lg:text-title-md" />
          </span>
        </button>
      </span>
    </span>
  );
};

interface HoldButtonProps {
  idleText?: string;
  doneText?: string;
  icon?: string;
  doneIcon?: string;
  mobileIconOnly?: boolean;
  durationMs?: number;
  onConfirm: () => void;
  disabled?: boolean;
}

export const HoldButton: React.FC<HoldButtonProps> = ({
  idleText = 'Hold to Forfeit',
  doneText = 'Forfeited',
  icon,
  doneIcon = 'check',
  mobileIconOnly = false,
  durationMs = 1000,
  onConfirm,
  disabled = false,
}) => {
  const [phase, setPhase] = useState<'idle' | 'holding' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const timeoutRef = useRef<number>(0);
  const holdingRef = useRef<boolean>(false);
  const pointerIdRef = useRef<number | null>(null);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  const stopHold = useCallback((e?: React.PointerEvent<HTMLButtonElement>) => {
    if (e && pointerIdRef.current !== null && e.pointerId !== pointerIdRef.current) return;
    if (e && pointerIdRef.current !== null) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if pointer capture was already released
      }
      pointerIdRef.current = null;
    }
    if (!holdingRef.current) return;
    holdingRef.current = false;
    cancelAnimationFrame(rafRef.current);
    setPhase((prev) => {
      if (prev === 'holding') {
        setProgress(0);
        return 'idle';
      }
      return prev;
    });
  }, []);

  const beginHold = useCallback(() => {
    if (disabled || holdingRef.current) return;
    cancelAnimationFrame(rafRef.current);
    clearTimeout(timeoutRef.current);
    holdingRef.current = true;
    setPhase('holding');
    setProgress(0);
    startRef.current = performance.now();

    const run = (now: number) => {
      if (!holdingRef.current) return;
      const p = Math.min(1, (now - startRef.current) / Math.max(250, durationMs));
      setProgress(p);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(run);
      } else {
        holdingRef.current = false;
        setPhase('done');
        onConfirmRef.current();
        timeoutRef.current = window.setTimeout(() => {
          setPhase('idle');
          setProgress(0);
        }, 1600);
      }
    };

    rafRef.current = requestAnimationFrame(run);
  }, [disabled, durationMs]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled || e.button !== 0) return;
      pointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      beginHold();
    },
    [beginHold, disabled]
  );

  useEffect(() => {
    return () => {
      holdingRef.current = false;
      cancelAnimationFrame(rafRef.current);
      clearTimeout(timeoutRef.current);
    };
  }, []);

  return (
    <button
      type="button"
      className="hold-button"
      data-phase={phase}
      aria-label={phase === 'done' ? doneText : idleText}
      title={phase === 'done' ? doneText : idleText}
      style={{ '--hb-p': progress.toFixed(3) } as React.CSSProperties}
      onPointerDown={handlePointerDown}
      onPointerUp={stopHold}
      onPointerCancel={stopHold}
      onLostPointerCapture={() => stopHold()}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          beginHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          stopHold();
        }
      }}
      disabled={disabled}
    >
      <span className="hold-button__label">
        <span className="hold-button__idle">
          {icon && <SketchIcon name={icon} className="text-[18px]" />}
          <span className={mobileIconOnly && icon ? 'hidden sm:inline' : undefined}>{idleText}</span>
        </span>
        <span className="hold-button__done">
          {icon && <SketchIcon name={doneIcon} className="text-[18px]" />}
          <span className={mobileIconOnly && icon ? 'hidden sm:inline' : undefined}>{doneText}</span>
        </span>
      </span>
      <span className="hold-button__clip" aria-hidden="true">
        <span className="hold-button__fill">
          <span className="hold-button__label">
            <span className="hold-button__idle">
              {icon && <SketchIcon name={icon} className="text-[18px]" />}
              <span className={mobileIconOnly && icon ? 'hidden sm:inline' : undefined}>{idleText}</span>
            </span>
            <span className="hold-button__done">
              {icon && <SketchIcon name={doneIcon} className="text-[18px]" />}
              <span className={mobileIconOnly && icon ? 'hidden sm:inline' : undefined}>{doneText}</span>
            </span>
          </span>
        </span>
      </span>
    </button>
  );
};

interface FuseButtonProps {
  idleLabel: string;
  settledLabel: string;
  idleIcon?: string;
  undoIcon?: string;
  settledIcon?: string;
  mobileIconOnly?: boolean;
  status: 'idle' | 'armed' | 'settled';
  onArm: () => void;
  onUndo: () => void;
  onSettle: () => void;
}

export const FuseButton: React.FC<FuseButtonProps> = ({
  idleLabel,
  settledLabel,
  idleIcon,
  undoIcon = 'undo',
  settledIcon = 'check',
  mobileIconOnly = false,
  status,
  onArm,
  onUndo,
  onSettle,
}) => {
  const rectRef = useRef<SVGRectElement>(null);
  const animRef = useRef<Animation | null>(null);
  const onSettleRef = useRef(onSettle);
  onSettleRef.current = onSettle;

  useEffect(() => {
    if (status !== 'armed') {
      animRef.current?.cancel();
      animRef.current = null;
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      onSettleRef.current();
    };

    if (rectRef.current) {
      animRef.current?.cancel();
      const anim = rectRef.current.animate(
        [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }],
        { duration: 3500, easing: 'linear', fill: 'forwards' }
      );
      anim.onfinish = finish;
      animRef.current = anim;
    }

    const fallbackTimer = window.setTimeout(finish, 3550);

    return () => {
      settled = true;
      window.clearTimeout(fallbackTimer);
      animRef.current?.cancel();
      animRef.current = null;
    };
  }, [status]);

  return (
    <span className="fuse-button" data-phase={status}>
      <button
        type="button"
        className="fuse-button__face fuse-button__idle"
        onClick={onArm}
        aria-label={idleLabel}
        title={idleLabel}
      >
        {idleIcon && <SketchIcon name={idleIcon} className="text-[16px]" />}
        <span className={mobileIconOnly && idleIcon ? 'hidden sm:inline' : undefined}>
          {idleLabel}
        </span>
      </button>
      <button
        type="button"
        className="fuse-button__face fuse-button__undo"
        onClick={onUndo}
        aria-label="Undo"
        title="Undo"
      >
        {idleIcon && <SketchIcon name={undoIcon} className="text-[16px]" />}
        <span className={mobileIconOnly && idleIcon ? 'hidden sm:inline' : undefined}>Undo</span>
      </button>
      <span className="fuse-button__face fuse-button__settled" title={settledLabel}>
        {idleIcon && <SketchIcon name={settledIcon} className="text-[16px]" />}
        <span className={mobileIconOnly && idleIcon ? 'hidden sm:inline' : undefined}>
          {settledLabel}
        </span>
      </span>
      <svg className="fuse-button__rim" aria-hidden="true">
        <rect ref={rectRef} pathLength={1} />
      </svg>
    </span>
  );
};

interface SlideCommitProps {
  amount: number;
  currency?: CurrencyCode;
  locked: boolean;
  onToggle: (nextLocked: boolean) => void;
  compactLabel?: boolean;
}

export const SlideCommit: React.FC<SlideCommitProps> = ({
  amount,
  currency,
  locked,
  onToggle,
  compactLabel = false,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const capRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; dragging: boolean; moved: boolean }>({
    startX: 0,
    dragging: false,
    moved: false,
  });
  const [dragX, setDragX] = useState(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (locked) return;
    dragRef.current = { startX: e.clientX, dragging: true, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging || !rootRef.current) return;
    const max = rootRef.current.clientWidth - 52;
    const rawDx = e.clientX - dragRef.current.startX;
    if (Math.abs(rawDx) > 4) {
      dragRef.current.moved = true;
    }
    const dx = Math.max(0, Math.min(max, rawDx));
    setDragX(dx);
    if (dx >= max * 0.85) {
      dragRef.current.dragging = false;
      setDragX(0);
      onToggle(true);
    }
  };

  const resetDrag = () => {
    if (!dragRef.current.dragging) return;
    const wasClick = !dragRef.current.moved;
    dragRef.current.dragging = false;
    setDragX(0);
    if (wasClick && !locked) {
      onToggle(true);
    }
  };

  return (
    <div
      ref={rootRef}
      className="slide-commit"
      data-phase={locked ? 'done' : 'idle'}
    >
      <span className="slide-commit__label font-label text-label-md">
        {compactLabel
          ? `Slide to lock ${formatCurrency(amount, currency)}`
          : `Slide to lock ${formatCurrency(amount, currency)} stake`}
      </span>
      <div
        ref={capRef}
        className="slide-commit__capsule"
        role="slider"
        tabIndex={0}
        aria-label={
          locked
            ? 'Stake Locked — click or press Enter to release'
            : `Slide to lock ${formatCurrency(amount, currency)} stake`
        }
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={locked ? 100 : Math.round((dragX / 200) * 100)}
        style={{ transform: !locked && dragX > 0 ? `translateX(${dragX}px)` : undefined }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={resetDrag}
        onPointerCancel={resetDrag}
        onClick={() => {
          if (locked) {
            onToggle(false);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
            e.preventDefault();
            onToggle(!locked);
          }
        }}
      >
        <span className="slide-commit__handle">
          <SketchIcon name="arrow_forward" className="text-title-sm lg:text-title-md" />
        </span>
        <span className="slide-commit__done-text">
          <SketchIcon name="check" className="text-title-sm" />
          Stake Locked
        </span>
      </div>
    </div>
  );
};

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { GlassStyle, NavTab, ThemeMode } from '../types';
import GlassSurface from './reactbits/GlassSurface';
import { SketchIcon } from './SketchIcon';

interface BottomDockProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: ThemeMode;
  glassStyle: GlassStyle;
}

const DOCK_ITEMS: { tab: NavTab; icon: string; label: string }[] = [
  { tab: 'Dashboard', icon: 'grid_view', label: 'Dashboard' },
  { tab: 'Arena', icon: 'timer', label: 'Arena' },
  { tab: 'Blueprints', icon: 'architecture', label: 'Blueprints' },
  { tab: 'Rooms', icon: 'groups', label: 'Rooms' },
  { tab: 'Review', icon: 'fact_check', label: 'Review' },
  { tab: 'Audit', icon: 'receipt_long', label: 'Audit' },
];

const clamp = (val: number, min: number, max: number) => Math.min(max, Math.max(min, val));

export const BottomDock: React.FC<BottomDockProps> = ({
  activeTab,
  onSelectTab,
  theme,
  glassStyle,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [slotWidth, setSlotWidth] = useState(56);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const dragStateRef = useRef({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastTime: 0,
    lastSlot: -1,
  });

  const activeIndex = DOCK_ITEMS.findIndex((item) => item.tab === activeTab);
  const effectiveIndex = isDragging ? previewIndex : activeIndex;

  const isLiquid = glassStyle === 'liquid';
  const isIce = glassStyle === 'ice';
  const isDark = theme === 'dark';

  // Spring-driven liquid lens position, droplet stretch, and dock rubber-band shift
  const rawLensX = useMotionValue(Math.max(0, activeIndex) * slotWidth);
  const lensX = useSpring(rawLensX, { stiffness: 460, damping: 32, mass: 0.72 });

  const rawStretchX = useMotionValue(1);
  const rawStretchY = useMotionValue(1);
  const stretchX = useSpring(rawStretchX, { stiffness: 400, damping: 24, mass: 0.55 });
  const stretchY = useSpring(rawStretchY, { stiffness: 400, damping: 24, mass: 0.55 });

  const rawDockShift = useMotionValue(0);
  const dockShift = useSpring(rawDockShift, { stiffness: 360, damping: 26, mass: 0.6 });

  const rawDockScale = useMotionValue(1);
  const dockScale = useSpring(rawDockScale, { stiffness: 400, damping: 28, mass: 0.6 });

  // Keep slotWidth synced with actual rendered width
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const measure = () => {
      const w = el.clientWidth / DOCK_ITEMS.length;
      if (w > 0) setSlotWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Snap liquid lens whenever activeTab or slotWidth changes (when not dragging)
  useEffect(() => {
    if (isDragging) return;
    if (activeIndex >= 0) {
      rawLensX.set(activeIndex * slotWidth);
    }
  }, [activeIndex, isDragging, rawLensX, slotWidth]);

  const computeFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return { slot: 0, targetX: 0, overflow: 0 };
    const rect = el.getBoundingClientRect();
    const localX = clientX - rect.left;
    const width = rect.width;
    const sw = width / DOCK_ITEMS.length;
    const maxX = width - sw;

    const rawTarget = localX - sw / 2;
    let clampedX = rawTarget;
    let overflow = 0;

    if (rawTarget < 0) {
      overflow = rawTarget;
      clampedX = rawTarget * 0.14;
    } else if (rawTarget > maxX) {
      overflow = rawTarget - maxX;
      clampedX = maxX + overflow * 0.14;
    }

    const slot = clamp(Math.floor(localX / sw), 0, DOCK_ITEMS.length - 1);
    return { slot, targetX: clampedX, overflow };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = trackRef.current;
    if (!el) return;

    e.preventDefault();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer
    }

    const { slot, targetX } = computeFromClientX(e.clientX);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastTime: performance.now(),
      lastSlot: slot,
    };

    setIsDragging(true);
    setPreviewIndex(slot);
    setHoveredIndex(slot);
    rawLensX.set(targetX);
    // Lift & magnify droplet lens on press (Apple Music tactile feedback)
    rawStretchX.set(1.13);
    rawStretchY.set(1.13);
    rawDockScale.set(1.025);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const now = performance.now();
    const dt = Math.max(8, now - state.lastTime);
    const vx = (e.clientX - state.lastX) / dt; // px/ms
    state.lastX = e.clientX;
    state.lastTime = now;

    const { slot, targetX, overflow } = computeFromClientX(e.clientX);
    rawLensX.set(targetX);

    // Liquid inertia squash & stretch based on horizontal scrub speed
    const speed = Math.min(1.8, Math.abs(vx));
    rawStretchX.set(1.13 + speed * 0.12);
    rawStretchY.set(1.13 - speed * 0.07);

    // Gentle rubber-band stretch on outer dock if pulling past edges
    rawDockShift.set(clamp(overflow * 0.12, -9, 9));

    if (slot !== state.lastSlot) {
      state.lastSlot = slot;
      setPreviewIndex(slot);
      setHoveredIndex(slot);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(6);
        } catch {
          // Ignore unsupported vibration
        }
      }
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, commit: boolean) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const el = trackRef.current;
    if (el && el.hasPointerCapture?.(e.pointerId)) {
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    const { slot } = computeFromClientX(e.clientX);
    const finalSlot = state.lastSlot >= 0 ? state.lastSlot : slot;

    state.active = false;
    state.pointerId = -1;
    setIsDragging(false);
    setPreviewIndex(null);

    rawDockShift.set(0);
    rawDockScale.set(1);
    rawStretchX.set(1);
    rawStretchY.set(1);

    if (commit) {
      rawLensX.set(finalSlot * slotWidth);
      onSelectTab(DOCK_ITEMS[finalSlot].tab);
    } else if (activeIndex >= 0) {
      rawLensX.set(activeIndex * slotWidth);
    }
  };

  const activeLabel =
    isDragging && previewIndex !== null
      ? DOCK_ITEMS[previewIndex].label
      : hoveredIndex !== null
        ? DOCK_ITEMS[hoveredIndex].label
        : null;

  // Liquid / Ice / Classic droplet lens optical styles
  const lensBackground = isIce
    ? isDark
      ? isDragging
        ? 'radial-gradient(120% 90% at 30% 15%, rgba(224,246,255,0.34), rgba(147,215,255,0.16) 55%, rgba(30,48,66,0.32) 100%)'
        : 'linear-gradient(180deg, rgba(206,238,255,0.24) 0%, rgba(147,215,255,0.14) 100%)'
      : isDragging
        ? 'radial-gradient(120% 90% at 30% 15%, rgba(255,255,255,0.95), rgba(224,242,254,0.72) 60%, rgba(186,230,253,0.48) 100%)'
        : 'linear-gradient(180deg, rgba(255,255,255,0.88) 0%, rgba(224,242,254,0.68) 100%)'
    : isLiquid
      ? isDark
        ? isDragging
          ? 'radial-gradient(120% 100% at 30% 10%, rgba(255,255,255,0.34) 0%, rgba(255,183,125,0.22) 52%, rgba(255,255,255,0.10) 100%)'
          : 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,183,125,0.16) 62%, rgba(255,255,255,0.08) 100%)'
        : isDragging
          ? 'radial-gradient(120% 100% at 30% 10%, rgba(255,255,255,0.96) 0%, rgba(255,237,220,0.72) 58%, rgba(255,255,255,0.58) 100%)'
          : 'linear-gradient(180deg, rgba(255,255,255,0.90) 0%, rgba(255,244,232,0.72) 100%)'
      : isDark
        ? 'rgba(255, 183, 125, 0.22)'
        : 'rgba(28, 25, 23, 0.11)';

  const lensShadow = isIce
    ? isDark
      ? isDragging
        ? 'inset 0 1.5px 0 rgba(235,248,255,0.72), inset 0 -1px 0 rgba(147,215,255,0.42), 0 0 0 1px rgba(206,236,255,0.35), 0 8px 22px -4px rgba(2,10,20,0.55)'
        : 'inset 0 1.5px 0 rgba(226,246,255,0.52), inset 0 -1px 0 rgba(147,215,255,0.24), 0 2px 10px -2px rgba(2,10,20,0.4)'
      : isDragging
        ? 'inset 0 1.5px 0 rgba(255,255,255,1), inset 0 -1px 0 rgba(14,165,233,0.28), 0 0 0 1px rgba(255,255,255,0.9), 0 8px 20px -6px rgba(15,42,68,0.25)'
        : 'inset 0 1.5px 0 rgba(255,255,255,0.98), inset 0 -1px 0 rgba(14,165,233,0.18), 0 3px 10px -3px rgba(15,42,68,0.14)'
    : isLiquid
      ? isDark
        ? isDragging
          ? 'inset 0 1.5px 0 rgba(255,255,255,0.72), inset 0 -1.5px 0 rgba(255,183,125,0.52), 0 0 0 1px rgba(255,255,255,0.28), 0 10px 24px -6px rgba(0,0,0,0.62)'
          : 'inset 0 1.5px 0 rgba(255,255,255,0.48), inset 0 -1px 0 rgba(255,183,125,0.32), 0 3px 12px -3px rgba(0,0,0,0.48)'
        : isDragging
          ? 'inset 0 1.5px 0 rgba(255,255,255,1), inset 0 -1.5px 0 rgba(217,119,6,0.28), 0 0 0 1px rgba(255,255,255,0.92), 0 10px 22px -6px rgba(28,25,23,0.22)'
          : 'inset 0 1.5px 0 rgba(255,255,255,0.98), inset 0 -1px 0 rgba(141,75,0,0.18), 0 4px 12px -4px rgba(28,25,23,0.15)'
      : isDark
        ? 'inset 0 1px 0 rgba(255,255,255,0.22)'
        : 'inset 0 1px 0 rgba(255,255,255,0.75)';

  return (
    <div className="fixed bottom-4 md:bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center pointer-events-none">
      {/* Floating Apple-style label pill above the dock on hover or drag scrub */}
      <div
        aria-hidden="true"
        className={`mb-2 px-3 py-1 rounded-full font-label text-label-sm tracking-wide transition-all duration-150 ${
          activeLabel ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-1.5 scale-95'
        } ${
          isDragging
            ? 'bg-burnished-amber text-white dark:bg-dark-primary dark:text-dark-on-primary shadow-lg'
            : 'bg-light-on-surface/90 dark:bg-dark-surface-container-high/95 text-light-surface dark:text-dark-on-surface border border-light-outline-variant/20 dark:border-dark-outline-variant/70 shadow-md backdrop-blur-md'
        }`}
      >
        {activeLabel ?? 'Dashboard'}
      </div>

      <motion.nav
        aria-label="Primary dock navigation"
        className="pointer-events-auto"
        style={{ x: dockShift, scale: dockScale }}
        onMouseLeave={() => {
          if (!isDragging) setHoveredIndex(null);
        }}
      >
        <GlassSurface
          width={360}
          height={64}
          borderRadius={999}
          refraction={isLiquid}
          distortionScale={isLiquid ? (isDragging ? -220 : -185) : -120}
          redOffset={isLiquid ? 0 : 0}
          greenOffset={isLiquid ? (isDragging ? 14 : 10) : 4}
          blueOffset={isLiquid ? (isDragging ? 28 : 20) : 8}
          displace={isLiquid ? 0.35 : 0.7}
          blur={isIce ? 18 : 10}
          backgroundOpacity={
            isIce
              ? isDark
                ? 0.55
                : 0.68
              : isLiquid
                ? isDark
                  ? 0.44
                  : 0.54
                : isDark
                  ? 0.62
                  : 0.74
          }
          saturation={isLiquid ? 1.7 : isIce ? 1.25 : 1.15}
          className="bottom-dock-glass max-w-[calc(100vw-24px)]"
        >
          <div
            ref={trackRef}
            role="tablist"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => finishDrag(e, true)}
            onPointerCancel={(e) => finishDrag(e, false)}
            className={`relative w-full h-full grid grid-cols-6 items-center select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            {/* Draggable Apple Music Liquid Glass Lens Pill */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-0 rounded-full z-0"
              style={{
                width: Math.max(40, slotWidth - 6),
                height: 44,
                marginTop: -22,
                marginLeft: 3,
                x: lensX,
                scaleX: stretchX,
                scaleY: stretchY,
                opacity: effectiveIndex !== null && effectiveIndex >= 0 ? 1 : 0,
                background: lensBackground,
                boxShadow: lensShadow,
                backdropFilter: isDragging ? 'brightness(1.18) contrast(1.06)' : 'brightness(1.06)',
                WebkitBackdropFilter: isDragging ? 'brightness(1.18) contrast(1.06)' : 'brightness(1.06)',
              }}
            />

            {DOCK_ITEMS.map(({ tab, icon, label }, index) => {
              const selected = activeTab === tab;
              const isUnderLens = effectiveIndex === index;

              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={label}
                  title={label}
                  onMouseEnter={() => {
                    if (!isDragging) setHoveredIndex(index);
                  }}
                  onFocus={() => setHoveredIndex(index)}
                  onBlur={() => setHoveredIndex((curr) => (curr === index ? null : curr))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTab(tab);
                    }
                  }}
                  className={`relative z-10 h-11 w-full rounded-full flex items-center justify-center transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-burnished-amber ${
                    isDragging ? 'cursor-grabbing' : 'cursor-pointer'
                  } ${
                    isUnderLens
                      ? isIce
                        ? 'text-sky-700 dark:text-sky-200'
                        : 'text-burnished-amber dark:text-dark-primary'
                      : 'text-light-on-surface/72 dark:text-dark-on-surface/75 hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <SketchIcon
                    name={icon}
                    strokeWidth={isUnderLens ? 1.85 : 1.45}
                    className={`text-[22px] transition-transform duration-150 ${
                      isUnderLens
                        ? isDragging
                          ? 'scale-120'
                          : 'scale-108'
                        : 'scale-100'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </GlassSurface>
      </motion.nav>
    </div>
  );
};

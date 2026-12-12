import React, { useEffect, useRef } from 'react';
import { ThemeMode } from '../../types';

interface HeroParticleCanvasProps {
  theme: ThemeMode;
  wordmarkSlotRef: React.RefObject<HTMLDivElement | null>;
  heroSectionRef: React.RefObject<HTMLElement | null>;
  className?: string;
}

interface WordmarkParticle {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  bucket: number;
}

interface VelocityStreak {
  ang: number;
  dist: number;
  speed: number;
  len: number;
}

const GRADIENT_STEPS = 64;

type RGB = readonly [number, number, number];

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function buildMatteGradientPalette(
  stops: readonly [RGB, RGB, RGB],
  alpha: number
): string[] {
  const [c0, c1, c2] = stops;
  return Array.from({ length: GRADIENT_STEPS }, (_, idx) => {
    const t = idx / (GRADIENT_STEPS - 1);
    const localT = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    const from = t < 0.5 ? c0 : c1;
    const to = t < 0.5 ? c1 : c2;
    const r = lerpChannel(from[0], to[0], localT);
    const g = lerpChannel(from[1], to[1], localT);
    const b = lerpChannel(from[2], to[2], localT);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  });
}

// Smooth matte gradient palettes (no harsh specular highlight or speckled shimmer)
const DARK_MATTE_GRADIENT = buildMatteGradientPalette(
  [
    [206, 198, 186],
    [188, 162, 122],
    [156, 114, 68],
  ],
  0.84
);

const LIGHT_MATTE_GRADIENT = buildMatteGradientPalette(
  [
    [58, 50, 44],
    [108, 78, 48],
    [148, 88, 38],
  ],
  0.82
);

export const HeroParticleCanvas: React.FC<HeroParticleCanvasProps> = ({
  theme,
  wordmarkSlotRef,
  heroSectionRef,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef<ThemeMode>(theme);
  const ptrRef = useRef({ x: -9999, y: -9999, active: false });

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const heroEl = heroSectionRef.current;
    if (!canvas || !heroEl) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = !!mq?.matches;

    let rafId = 0;
    let w = 0;
    let h = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles: WordmarkParticle[] = [];
    let streaks: VelocityStreak[] = [];

    const buildWordmark = () => {
      particles = [];
      const slot = wordmarkSlotRef.current;
      const offWidth = Math.round(Math.min(860, Math.max(300, w * 0.8)));
      const offHeight = w < 640 ? 110 : 168;

      const off = document.createElement('canvas');
      off.width = offWidth;
      off.height = offHeight;
      const octx = off.getContext('2d');
      if (!octx) return;

      const fontSize = w < 640 ? Math.round(offWidth * 0.16) : Math.round(offWidth * 0.145);
      octx.fillStyle = '#FFFFFF';
      octx.font = `800 ${fontSize}px "Syne", sans-serif`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText('GAMBIT', offWidth / 2, offHeight / 2);

      const data = octx.getImageData(0, 0, offWidth, offHeight).data;
      const step = w < 640 ? 3 : 4;

      let centerY = h * 0.42;
      if (slot && heroEl) {
        const slotRect = slot.getBoundingClientRect();
        const secRect = heroEl.getBoundingClientRect();
        if (slotRect.height > 0) {
          centerY = slotRect.top - secRect.top + slotRect.height / 2;
        }
      }

      const ox = (w - offWidth) / 2;
      const oy = centerY - offHeight / 2;

      const coords: Array<{ tx: number; ty: number }> = [];
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (let y = 0; y < offHeight; y += step) {
        for (let x = 0; x < offWidth; x += step) {
          if (data[(y * offWidth + x) * 4 + 3] > 140) {
            const tx = ox + x;
            const ty = oy + y;
            coords.push({ tx, ty });
            if (tx < minX) minX = tx;
            if (tx > maxX) maxX = tx;
            if (ty < minY) minY = ty;
            if (ty > maxY) maxY = ty;
          }
        }
      }

      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);

      for (const { tx, ty } of coords) {
        const u = (tx - minX) / spanX;
        const v = (ty - minY) / spanY;
        const t = Math.max(0, Math.min(1, u * 0.85 + v * 0.15));
        const bucket = Math.min(
          GRADIENT_STEPS - 1,
          Math.max(0, Math.round(t * (GRADIENT_STEPS - 1)))
        );
        particles.push({
          x: reducedMotion ? tx : tx + (Math.random() - 0.5) * 42,
          y: reducedMotion ? ty : ty + (Math.random() - 0.5) * 42,
          tx,
          ty,
          vx: 0,
          vy: 0,
          bucket,
        });
      }
    };

    const resizeHero = () => {
      w = Math.max(300, heroEl.clientWidth);
      h = Math.max(520, heroEl.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      buildWordmark();

      const streakCount = w < 640 ? 14 : 22;
      streaks = Array.from({ length: streakCount }, () => ({
        ang: Math.random() * Math.PI * 2,
        dist: 130 + Math.random() * 520,
        speed: 1.8 + Math.random() * 2.4,
        len: 28 + Math.random() * 44,
      }));
    };

    let disposed = false;
    resizeHero();
    if (document.fonts?.load) {
      document.fonts
        .load('800 120px "Syne"', 'GAMBIT')
        .then(() => {
          if (!disposed) {
            buildWordmark();
          }
        })
        .catch(() => {
          // Ignore font load errors and keep fallback glyphs
        });
    } else {
      document.fonts?.ready?.then(() => {
        if (!disposed) {
          buildWordmark();
        }
      });
    }
    const ro = new ResizeObserver(resizeHero);
    ro.observe(heroEl);

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      buildWordmark();
    };
    mq?.addEventListener?.('change', onMotionChange);

    const tick = () => {
      const isDark = themeRef.current === 'dark';
      const ptr = ptrRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.36;

      // 1. Soft, low-glare ambient convergence trails
      if (!reducedMotion) {
        ctx.lineWidth = 1;
        for (const s of streaks) {
          s.dist -= s.speed;
          if (s.dist < 64) s.dist = 420 + Math.random() * 260;
          const x1 = cx + Math.cos(s.ang) * s.dist;
          const y1 = cy + Math.sin(s.ang) * s.dist;
          const x2 = cx + Math.cos(s.ang) * (s.dist + s.len);
          const y2 = cy + Math.sin(s.ang) * (s.dist + s.len);

          const fadeNearCenter = Math.min(1, Math.max(0, (s.dist - 64) / 140));
          const peakAlpha = (isDark ? 0.09 : 0.07) * fadeNearCenter;
          if (peakAlpha <= 0.005) continue;

          const grad = ctx.createLinearGradient(x1, y1, x2, y2);
          const rgb = isDark ? '188, 162, 122' : '128, 86, 48';
          grad.addColorStop(0, `rgba(${rgb}, 0)`);
          grad.addColorStop(0.5, `rgba(${rgb}, ${peakAlpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${rgb}, 0)`);

          ctx.strokeStyle = grad;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      // 2. Cursor-Reactive GAMBIT Particle Wordmark with smooth matte gradient
      const dotSize = w < 640 ? 2.1 : 2.35;
      const palette = isDark ? DARK_MATTE_GRADIENT : LIGHT_MATTE_GRADIENT;

      for (const p of particles) {
        if (!reducedMotion) {
          if (ptr.active) {
            const dx = p.x - ptr.x;
            const dy = p.y - ptr.y;
            const d = Math.hypot(dx, dy);
            if (d < 85 && d > 0.1) {
              const f = (85 - d) / 85;
              p.vx += (dx / d) * f * 4.6;
              p.vy += (dy / d) * f * 4.6;
            }
          }
          p.vx += (p.tx - p.x) * 0.12;
          p.vy += (p.ty - p.y) * 0.12;
          p.vx *= 0.8;
          p.vy *= 0.8;
          p.x += p.vx;
          p.y += p.vy;
        } else {
          p.x = p.tx;
          p.y = p.ty;
        }

        ctx.fillStyle = palette[p.bucket];
        ctx.fillRect(p.x, p.y, dotSize, dotSize);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mq?.removeEventListener?.('change', onMotionChange);
    };
  }, [wordmarkSlotRef, heroSectionRef]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    ptrRef.current.x = e.clientX - rect.left;
    ptrRef.current.y = e.clientY - rect.top;
    ptrRef.current.active = true;
  };

  const handlePointerLeave = () => {
    ptrRef.current.active = false;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`block w-full h-full ${className}`}
      aria-hidden="true"
    />
  );
};

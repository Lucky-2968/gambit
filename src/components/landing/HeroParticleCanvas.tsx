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
  gold: boolean;
}

interface VelocityStreak {
  ang: number;
  dist: number;
  speed: number;
  len: number;
}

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
      const offWidth = Math.round(Math.min(820, Math.max(290, w * 0.76)));
      const offHeight = w < 640 ? 110 : 168;

      const off = document.createElement('canvas');
      off.width = offWidth;
      off.height = offHeight;
      const octx = off.getContext('2d');
      if (!octx) return;

      const fontSize = w < 640 ? Math.round(offWidth * 0.19) : Math.round(offWidth * 0.165);
      octx.fillStyle = '#FFFFFF';
      octx.font = `700 ${fontSize}px "Crimson Pro", Georgia, serif`;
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

      for (let y = 0; y < offHeight; y += step) {
        for (let x = 0; x < offWidth; x += step) {
          if (data[(y * offWidth + x) * 4 + 3] > 140) {
            const tx = ox + x;
            const ty = oy + y;
            particles.push({
              x: reducedMotion ? tx : tx + (Math.random() - 0.5) * 42,
              y: reducedMotion ? ty : ty + (Math.random() - 0.5) * 42,
              tx,
              ty,
              vx: 0,
              vy: 0,
              gold: Math.random() > 0.35,
            });
          }
        }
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

      const streakCount = w < 640 ? 18 : 28;
      streaks = Array.from({ length: streakCount }, () => ({
        ang: Math.random() * Math.PI * 2,
        dist: 110 + Math.random() * 520,
        speed: 2.4 + Math.random() * 3.4,
        len: 26 + Math.random() * 48,
      }));
    };

    resizeHero();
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

      // 1. Converging gold velocity light-streak projectile trails
      if (!reducedMotion) {
        ctx.strokeStyle = isDark
          ? 'rgba(229, 193, 123, 0.22)'
          : 'rgba(180, 83, 9, 0.16)';
        ctx.lineWidth = 1.2;
        for (const s of streaks) {
          s.dist -= s.speed;
          if (s.dist < 40) s.dist = 420 + Math.random() * 260;
          const x1 = cx + Math.cos(s.ang) * s.dist;
          const y1 = cy + Math.sin(s.ang) * s.dist;
          const x2 = cx + Math.cos(s.ang) * (s.dist + s.len);
          const y2 = cy + Math.sin(s.ang) * (s.dist + s.len);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      // 2. Cursor-Reactive GAMBIT Particle Wordmark
      const dotSize = w < 640 ? 2 : 2.3;
      const goldColor = isDark ? '#E5C17B' : '#B45309';
      const baseColor = isDark ? '#F4F1EA' : '#1C1917';

      for (const p of particles) {
        if (!reducedMotion) {
          if (ptr.active) {
            const dx = p.x - ptr.x;
            const dy = p.y - ptr.y;
            const d = Math.hypot(dx, dy);
            if (d < 85 && d > 0.1) {
              const f = (85 - d) / 85;
              p.vx += (dx / d) * f * 5.2;
              p.vy += (dy / d) * f * 5.2;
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

        ctx.fillStyle = p.gold ? goldColor : baseColor;
        ctx.fillRect(p.x, p.y, dotSize, dotSize);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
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

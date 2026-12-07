import React, { useEffect, useRef } from 'react';
import { ThemeMode } from '../../types';

interface AtelierHorizonCanvasProps {
  theme: ThemeMode;
  scrollProgress?: number;
  className?: string;
}

export const AtelierHorizonCanvas: React.FC<AtelierHorizonCanvasProps> = ({
  theme,
  scrollProgress = 0,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef(scrollProgress);
  const ptrRef = useRef({ x: 0.55, y: 0.45, tx: 0.55, ty: 0.45 });

  useEffect(() => {
    scrollRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = !!mq?.matches;

    let rafId = 0;
    let width = container.clientWidth || 1280;
    let height = container.clientHeight || 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const motes = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 83) % 100) / 100,
      y: ((i * 47) % 100) / 100,
      r: 0.8 + (i % 3) * 0.5,
      speed: 0.015 + (i % 5) * 0.005,
      phase: i * 0.65,
      alpha: 0.14 + (i % 4) * 0.08,
    }));

    const resize = () => {
      width = Math.max(320, container.clientWidth);
      height = Math.max(320, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    mq?.addEventListener?.('change', onMotionChange);

    let last = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reducedMotion) elapsed += dt;

      const ptr = ptrRef.current;
      ptr.x += (ptr.tx - ptr.x) * 0.05;
      ptr.y += (ptr.ty - ptr.y) * 0.05;

      const isDark = theme === 'dark';
      const sOff = scrollRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // 1. Moody Dusk / Warm Champagne Architectural Glow
      const focalX = width * (0.64 + (ptr.x - 0.5) * 0.08);
      const focalY = height * (0.44 + (ptr.y - 0.5) * 0.08 - sOff * 0.25);
      const maxR = Math.max(width, height) * 0.68;

      const duskGrad = ctx.createRadialGradient(focalX, focalY, 8, focalX, focalY, maxR);
      if (isDark) {
        duskGrad.addColorStop(0, 'rgba(232, 185, 118, 0.16)');
        duskGrad.addColorStop(0.28, 'rgba(194, 128, 72, 0.09)');
        duskGrad.addColorStop(0.58, 'rgba(72, 61, 88, 0.06)');
        duskGrad.addColorStop(1, 'rgba(19, 20, 17, 0)');
      } else {
        duskGrad.addColorStop(0, 'rgba(217, 119, 6, 0.12)');
        duskGrad.addColorStop(0.32, 'rgba(180, 83, 9, 0.06)');
        duskGrad.addColorStop(0.62, 'rgba(229, 221, 208, 0.08)');
        duskGrad.addColorStop(1, 'rgba(250, 247, 242, 0)');
      }
      ctx.fillStyle = duskGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Sweeping Champagne-Gold Architectural Light Arcs (Venus Aurelia horizon motif)
      const arcCenterX = width * 0.68;
      const arcCenterY = height * 0.5 - sOff * 80;
      const baseRadius = Math.min(width, height) * 0.36;

      for (let i = 0; i < 3; i++) {
        const radius = baseRadius * (0.68 + i * 0.28);
        const startA = -Math.PI * 0.45 + Math.sin(elapsed * 0.22 + i) * 0.12;
        const sweepA = Math.PI * (0.62 - i * 0.08);
        ctx.beginPath();
        ctx.arc(arcCenterX, arcCenterY, radius, startA, startA + sweepA);
        ctx.strokeStyle = isDark
          ? `rgba(232, 185, 118, ${0.14 - i * 0.035})`
          : `rgba(141, 75, 0, ${0.13 - i * 0.03})`;
        ctx.lineWidth = i === 0 ? 1.1 : 0.75;
        ctx.stroke();
      }

      // 3. Diagonal Architectural Dusk Light Beams
      ctx.save();
      const beamAlpha = isDark ? 0.045 : 0.04;
      const beamGrad = ctx.createLinearGradient(width * 0.35, 0, width * 0.9, height);
      beamGrad.addColorStop(0, 'rgba(255, 183, 125, 0)');
      beamGrad.addColorStop(0.45, `rgba(255, 183, 125, ${beamAlpha})`);
      beamGrad.addColorStop(1, 'rgba(255, 183, 125, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(width * 0.52, 0);
      ctx.lineTo(width * 0.76, 0);
      ctx.lineTo(width * 0.98, height);
      ctx.lineTo(width * 0.7, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Subtle Architectural Meridian Grid Lines
      ctx.strokeStyle = isDark
        ? 'rgba(229, 226, 221, 0.045)'
        : 'rgba(28, 25, 23, 0.045)';
      ctx.lineWidth = 0.75;

      const horizonY = height * 0.74 - sOff * 45;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width, horizonY);
      ctx.stroke();

      // Vertical drafting meridians on right viewport side
      for (const ratio of [0.58, 0.78]) {
        ctx.beginPath();
        ctx.moveTo(width * ratio, 0);
        ctx.lineTo(width * ratio, height);
        ctx.stroke();
      }

      // 5. Restrained Ambient Gold Dust Motes
      for (const m of motes) {
        const mx = ((m.x + (reducedMotion ? 0 : elapsed * m.speed * 0.15)) % 1) * width;
        const my =
          ((m.y - (reducedMotion ? 0 : elapsed * m.speed * 0.25) - sOff * 0.08 + 2) % 1) *
          height;
        const pulse = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(elapsed * 1.4 + m.phase);
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(255, 209, 153, ${m.alpha * pulse})`
          : `rgba(141, 75, 0, ${m.alpha * pulse * 0.8})`;
        ctx.fill();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mq?.removeEventListener?.('change', onMotionChange);
    };
  }, [theme]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    ptrRef.current.tx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    ptrRef.current.ty = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      className={`relative w-full h-full ${className}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

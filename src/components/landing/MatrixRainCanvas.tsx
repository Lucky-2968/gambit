import React, { useEffect, useRef } from 'react';
import { ThemeMode } from '../../types';

interface MatrixRainCanvasProps {
  theme: ThemeMode;
  className?: string;
}

export const MatrixRainCanvas: React.FC<MatrixRainCanvasProps> = ({
  theme,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef<ThemeMode>(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = !!mq?.matches;

    let mw = 0;
    let mh = 0;
    let cols: number[] = [];
    const glyphs = '01GAMBITΔΣΩ✦';

    const resize = () => {
      mw = Math.max(280, container.clientWidth);
      mh = Math.max(240, container.clientHeight);
      canvas.width = mw;
      canvas.height = mh;
      cols = Array.from({ length: Math.ceil(mw / 22) }, () => Math.random() * mh);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    mq?.addEventListener?.('change', onMotionChange);

    const stepRain = () => {
      const isDark = themeRef.current === 'dark';
      if (reducedMotion) {
        ctx.clearRect(0, 0, mw, mh);
        ctx.fillStyle = isDark ? 'rgba(129, 140, 248, 0.32)' : 'rgba(180, 83, 9, 0.25)';
        ctx.font = '13px "Spline Sans Mono", monospace';
        cols.forEach((y, i) => {
          const ch = glyphs[i % glyphs.length];
          ctx.fillText(ch, i * 22, y);
        });
        return;
      }

      ctx.fillStyle = isDark ? 'rgba(9, 10, 15, 0.18)' : 'rgba(250, 247, 242, 0.22)';
      ctx.fillRect(0, 0, mw, mh);
      ctx.fillStyle = isDark ? '#818CF8' : '#B45309';
      ctx.font = '13px "Spline Sans Mono", monospace';

      for (let i = 0; i < cols.length; i++) {
        const y = cols[i];
        const ch = glyphs[Math.floor(Math.random() * glyphs.length)];
        ctx.fillText(ch, i * 22, y);
        cols[i] = y > mh && Math.random() > 0.97 ? 0 : y + 18;
      }
    };

    stepRain();
    const timerId = window.setInterval(stepRain, 65);

    return () => {
      window.clearInterval(timerId);
      ro.disconnect();
      mq?.removeEventListener?.('change', onMotionChange);
    };
  }, []);

  return (
    <div ref={containerRef} className={`w-full h-full ${className}`} aria-hidden="true">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

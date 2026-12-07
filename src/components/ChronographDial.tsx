import React, { useMemo } from 'react';
import { ThemeMode } from '../types';

interface ChronographDialProps {
  theme: ThemeMode;
  elapsedSeconds: number;
  targetSeconds: number;
  ghostPacePercent: number;
  category: string;
  isRunning: boolean;
  forfeited?: boolean;
  onToggleRun: () => void;
}

function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ChronographDial: React.FC<ChronographDialProps> = ({
  theme,
  elapsedSeconds,
  targetSeconds,
  ghostPacePercent,
  category,
  isRunning,
  forfeited = false,
  onToggleRun,
}) => {
  const ticks = useMemo(() => {
    return Array.from({ length: 60 }, (_, i) => {
      const angle = (i * 6 * Math.PI) / 180;
      const isMajor = i % 5 === 0;
      const r1 = isMajor ? 120 : 123;
      const r2 = 126;
      return {
        key: i,
        x1: (140 + r1 * Math.cos(angle)).toFixed(2),
        y1: (140 + r1 * Math.sin(angle)).toFixed(2),
        x2: (140 + r2 * Math.cos(angle)).toFixed(2),
        y2: (140 + r2 * Math.sin(angle)).toFixed(2),
        isMajor,
      };
    });
  }, []);

  const progress = Math.min(1, Math.max(0, elapsedSeconds / Math.max(1, targetSeconds)));
  const circumference = 716.28;
  const dashOffset = (circumference * (1 - progress)).toFixed(2);
  const ghostAngle = (ghostPacePercent / 100) * 360;

  const trackStroke = theme === 'dark' ? '#353532' : '#E5DDD0';
  const tickStroke = theme === 'dark' ? '#A38C7C' : '#887364';
  const dotStroke = theme === 'dark' ? '#1C1C19' : '#FFFFFF';
  const formatted = formatTime(elapsedSeconds);

  return (
    <button
      type="button"
      onClick={onToggleRun}
      title={isRunning ? 'Click to pause chronograph' : 'Click to start chronograph'}
      className="relative w-56 h-56 md:w-60 md:h-60 lg:w-72 lg:h-72 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnished-amber cursor-pointer group"
      aria-label={`Chronograph timer ${formatted}, ${isRunning ? 'running, click to pause' : 'paused, click to start'}`}
    >
      <svg className="w-full h-full -rotate-90" viewBox="0 0 280 280" aria-hidden="true">
        <circle cx="140" cy="140" r="126" fill="none" stroke={trackStroke} strokeWidth="2" />
        <g stroke={tickStroke} strokeWidth="1.25" opacity="0.55">
          {ticks.map((t) => (
            <line
              key={t.key}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              strokeWidth={t.isMajor ? 2 : 1.25}
            />
          ))}
        </g>
        <circle cx="140" cy="140" r="102" fill="none" stroke={trackStroke} strokeWidth="1" />
        <circle
          cx="140"
          cy="140"
          r="114"
          fill="none"
          stroke="#D97706"
          strokeWidth="7"
          strokeLinecap="round"
          strokeOpacity={progress > 0 ? 1 : 0}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 250ms cubic-bezier(0.23, 1, 0.32, 1), stroke-opacity 180ms ease' }}
        />
        <g transform={`rotate(${ghostAngle} 140 140)`}>
          <circle cx="254" cy="140" r="5" fill="#C25934" stroke={dotStroke} strokeWidth="2" />
        </g>
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-gutter-md lg:px-gutter-lg">
        <span className="font-mono text-mono-display-mobile md:text-mono-display text-light-on-surface dark:text-dark-on-surface tabular-nums tracking-tight">
          {formatted}
        </span>
        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wider lg:tracking-widest mt-1">
          {category}
        </span>
        <span
          className={`mt-1.5 font-mono text-[10px] transition-opacity ${
            forfeited
              ? 'text-terracotta opacity-100'
              : 'text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 opacity-0 group-hover:opacity-100'
          }`}
        >
          {forfeited ? 'RESET • TAP TO RESTART' : isRunning ? 'LIVE • TAP TO PAUSE' : 'TAP TO RESUME'}
        </span>
      </div>
    </button>
  );
};

import React from 'react';
import { ThemeMode } from '../types';

interface MetricGaugesProps {
  theme: ThemeMode;
  elo: number;
  honor: number;
  accuracy: number;
  variant: 'desktop' | 'tablet' | 'mobile';
}

export const MetricGauges: React.FC<MetricGaugesProps> = ({
  theme,
  elo,
  honor,
  accuracy,
  variant,
}) => {
  const trackStroke = theme === 'dark' ? '#353532' : '#E5DDD0';

  if (variant === 'tablet') {
    const tabletItems = [
      {
        value: String(elo),
        title: 'ELO Rating',
        subtitle: 'Top 10% Mythic',
        stroke: '#D97706',
        dashOffset: Math.max(0, 226.2 * (1 - Math.min(1, elo / 2500))).toFixed(1),
      },
      {
        value: String(honor),
        title: 'HONOR',
        subtitle: 'Verified Streak',
        stroke: '#15803D',
        dashOffset: Math.max(0, 226.2 * (1 - Math.min(1, honor / 100))).toFixed(1),
      },
      {
        value: `${accuracy}%`,
        title: 'ACC',
        subtitle: 'Zero Disputes',
        stroke: '#C25934',
        dashOffset: Math.max(0, 226.2 * (1 - Math.min(1, accuracy / 100))).toFixed(1),
      },
    ];

    return (
      <section className="hidden md:grid lg:hidden grid-cols-3 gap-gutter-md items-stretch">
        {tabletItems.map((item) => (
          <div
            key={item.title}
            className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm dark:shadow-none flex items-center justify-center gap-gutter-md"
          >
            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                <circle cx="44" cy="44" r="36" fill="none" stroke={trackStroke} strokeWidth="5" />
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke={item.stroke}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray="226.2"
                  strokeDashoffset={item.dashOffset}
                />
              </svg>
              <span className="absolute font-mono text-title-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {item.value}
              </span>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                {item.title}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {item.subtitle}
              </p>
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (variant === 'mobile') {
    const mobileItems = [
      {
        value: String(elo),
        label: 'ELO',
        stroke: '#D97706',
        dashOffset: Math.max(0, 251.3 * (1 - Math.min(1, elo / 2500))).toFixed(1),
      },
      {
        value: String(honor),
        label: 'HONOR',
        stroke: '#15803D',
        dashOffset: Math.max(0, 251.3 * (1 - Math.min(1, honor / 100))).toFixed(1),
      },
      {
        value: `${accuracy}%`,
        label: 'ACC',
        stroke: '#C25934',
        dashOffset: Math.max(0, 251.3 * (1 - Math.min(1, accuracy / 100))).toFixed(1),
      },
    ];

    return (
      <section className="grid md:hidden grid-cols-3 gap-gutter-sm items-stretch">
        {mobileItems.map((item) => (
          <div
            key={item.label}
            className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm shadow-sm dark:shadow-none flex flex-col items-center justify-center"
          >
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                <circle cx="48" cy="48" r="40" fill="none" stroke={trackStroke} strokeWidth="4" />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  stroke={item.stroke}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray="251.3"
                  strokeDashoffset={item.dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
                <span className="font-mono text-title-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {item.value}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                  {item.label}
                </span>
              </div>
            </div>
          </div>
        ))}
      </section>
    );
  }

  // Desktop variant
  const desktopItems = [
    {
      value: String(elo),
      label: 'ELO',
      stroke: '#D97706',
      dashOffset: Math.max(0, 289 * (1 - Math.min(1, elo / 2500))).toFixed(1),
    },
    {
      value: String(honor),
      label: 'HONOR',
      stroke: '#15803D',
      dashOffset: Math.max(0, 289 * (1 - Math.min(1, honor / 100))).toFixed(1),
    },
    {
      value: `${accuracy}%`,
      label: 'ACC',
      stroke: '#C25934',
      dashOffset: Math.max(0, 289 * (1 - Math.min(1, accuracy / 100))).toFixed(1),
    },
  ];

  return (
    <section className="hidden lg:grid grid-cols-3 gap-gutter-md items-stretch">
      {desktopItems.map((item) => (
        <div
          key={item.label}
          className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm dark:shadow-none flex flex-col items-center justify-center"
        >
          <div className="relative w-28 h-28 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
              <circle cx="56" cy="56" r="46" fill="none" stroke={trackStroke} strokeWidth="5" />
              <circle
                cx="56"
                cy="56"
                r="46"
                fill="none"
                stroke={item.stroke}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray="289"
                strokeDashoffset={item.dashOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center p-gutter-sm text-center">
              <span className="font-mono text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {item.value}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                {item.label}
              </span>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
};

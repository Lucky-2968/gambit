import React, { useMemo } from 'react';
import { Challenge, GlassStyle, NavTab, ThemeMode, UserAccount } from '../types';
import ProfileCard from './reactbits/ProfileCard';
import { SketchIcon } from './SketchIcon';

interface ProfileViewProps {
  user: UserAccount;
  theme: ThemeMode;
  glassStyle: GlassStyle;
  onChangeGlassStyle: (style: GlassStyle) => void;
  elo: number;
  honor: number;
  accuracy: number;
  walletBalance: number;
  challenge: Challenge;
  utcClock: string;
  onNavigateTab: (tab: NavTab) => void;
  onSignOut: () => void;
}

function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildPortraitSvg(theme: ThemeMode): string {
  const isDark = theme === 'dark';
  const bg1 = isDark ? '#1c1b18' : '#efe9df';
  const bg2 = isDark ? '#2c2620' : '#dfd4c4';
  const accent = isDark ? '#ffb77d' : '#8d4b00';
  const amber = '#d97706';
  const silhouette = isDark ? '#141411' : '#2a2420';
  const ring = isDark ? 'rgba(255,183,125,0.22)' : 'rgba(141,75,0,0.18)';

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 780' width='600' height='780'>
    <defs>
      <radialGradient id='aura' cx='50%' cy='36%' r='62%'>
        <stop offset='0%' stop-color='${amber}' stop-opacity='${isDark ? '0.34' : '0.24'}'/>
        <stop offset='55%' stop-color='${bg2}' stop-opacity='0.9'/>
        <stop offset='100%' stop-color='${bg1}' stop-opacity='1'/>
      </radialGradient>
      <linearGradient id='armor' x1='0%' y1='0%' x2='100%' y2='100%'>
        <stop offset='0%' stop-color='${isDark ? '#3a342e' : '#3d332c'}'/>
        <stop offset='100%' stop-color='${silhouette}'/>
      </linearGradient>
      <linearGradient id='gold' x1='0%' y1='0%' x2='100%' y2='100%'>
        <stop offset='0%' stop-color='${accent}'/>
        <stop offset='100%' stop-color='#c25934'/>
      </linearGradient>
    </defs>
    <rect width='600' height='780' fill='url(#aura)'/>
    <g fill='none' stroke='${ring}' stroke-width='1.5'>
      <circle cx='300' cy='280' r='196'/>
      <circle cx='300' cy='280' r='154' stroke-dasharray='6 10'/>
      <circle cx='300' cy='280' r='112'/>
      <line x1='60' y1='280' x2='540' y2='280' opacity='0.45'/>
      <line x1='300' y1='60' x2='300' y2='520' opacity='0.45'/>
    </g>
    <g transform='translate(300 280)'>
      <polygon points='0,-96 84,-48 84,48 0,96 -84,48 -84,-48' fill='none' stroke='url(#gold)' stroke-width='2.5' opacity='0.75'/>
    </g>
    <path d='M132 780 C142 608 206 530 300 530 C394 530 458 608 468 780 Z' fill='url(#armor)'/>
    <path d='M240 538 L300 620 L360 538' fill='none' stroke='url(#gold)' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/>
    <circle cx='300' cy='610' r='22' fill='none' stroke='${accent}' stroke-width='3'/>
    <circle cx='300' cy='610' r='10' fill='${accent}' opacity='0.9'/>
    <ellipse cx='300' cy='312' rx='88' ry='108' fill='url(#armor)'/>
    <path d='M218 292 C222 212 254 184 300 184 C346 184 378 212 382 292 L366 346 C348 394 326 416 300 416 C274 416 252 394 234 346 Z' fill='url(#armor)' stroke='${accent}' stroke-opacity='0.35' stroke-width='2'/>
    <path d='M246 286 L286 294 L274 304 L248 298 Z' fill='${accent}' opacity='0.9'/>
    <path d='M354 286 L314 294 L326 304 L352 298 Z' fill='${accent}' opacity='0.9'/>
    <path d='M270 364 L300 374 L330 364' fill='none' stroke='${accent}' stroke-width='2.5' stroke-linecap='round' opacity='0.75'/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildMiniAvatarSvg(theme: ThemeMode, initials: string): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#2a241f' : '#efe7dc';
  const accent = isDark ? '#ffb77d' : '#8d4b00';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80' width='80' height='80'>
    <rect width='80' height='80' rx='40' fill='${bg}'/>
    <polygon points='40,14 62,27 62,53 40,66 18,53 18,27' fill='none' stroke='${accent}' stroke-width='3'/>
    <text x='40' y='46' text-anchor='middle' fill='${accent}' font-family='Georgia, serif' font-weight='700' font-size='22'>${initials}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function formatDuration(seconds: number): string {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  theme,
  glassStyle,
  onChangeGlassStyle,
  elo,
  honor,
  accuracy,
  walletBalance,
  challenge,
  utcClock,
  onNavigateTab,
  onSignOut,
}) => {
  const avatarUrl = useMemo(() => buildPortraitSvg(theme), [theme]);
  const miniAvatarUrl = useMemo(
    () => buildMiniAvatarSvg(theme, getInitials(user.displayName)),
    [theme, user.displayName]
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Minimal Header */}
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Profile
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            @{user.username} • Level {user.level} ({user.exp} EXP) • Synced {utcClock}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-edge-glow="true"
            onClick={() => onNavigateTab('Arena')}
            aria-label="Return to Arena"
            title="Return to Arena"
            className="w-10 h-10 sm:w-auto sm:h-auto inline-flex items-center justify-center gap-gutter-xs sm:px-gutter-lg sm:py-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md shadow-sm dark:shadow-none hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors whitespace-nowrap cursor-pointer"
          >
            <SketchIcon name="arrow_back" className="text-title-sm" />
            <span className="hidden sm:inline">Return to Arena</span>
          </button>

          <button
            type="button"
            data-edge-glow="true"
            onClick={onSignOut}
            aria-label="Sign Out"
            title="Sign Out"
            className="w-10 h-10 sm:w-auto sm:h-auto inline-flex items-center justify-center gap-gutter-xs sm:px-gutter-md sm:py-gutter-sm rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-terracotta dark:text-dark-secondary font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
          >
            <SketchIcon name="logout" className="text-title-sm" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </section>

      {/* Main Split: ProfileCard + Surface Switcher & Core Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <div className="lg:col-span-4 flex justify-center">
          <ProfileCard
            avatarUrl={avatarUrl}
            miniAvatarUrl={miniAvatarUrl}
            name={user.displayName}
            title={`${elo} ELO • ${user.rp} RP`}
            handle={user.username}
            status={`Level ${user.level} • ${honor} Honor`}
            statusColor="#15803D"
            contactText="Arena"
            onContactClick={() => onNavigateTab('Arena')}
            theme={theme}
            radius={20}
            tiltStrength={8}
            holo={0.62}
            glare={0.42}
            parallax={6}
            className="w-full max-w-[360px]"
          />
        </div>

        <div className="lg:col-span-8 flex flex-col gap-gutter-md lg:gap-gutter-lg">
          {/* Glass Material Switcher (Liquid Glass / Ice Glass / Classic) */}
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Surface Material &amp; Glass Engine
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Switch live between refracting Liquid Glass, frosted Ice Glass, or Classic matte surfaces.
                </p>
              </div>
              <span className="font-mono text-mono-sm uppercase tracking-wider text-burnished-amber dark:text-dark-primary">
                {glassStyle === 'liquid' ? 'Liquid Glass' : glassStyle === 'ice' ? 'Ice Glass' : 'Classic'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm md:gap-gutter-md">
              {(
                [
                  {
                    id: 'liquid' as GlassStyle,
                    name: 'Liquid Glass',
                    badge: 'Optical Lens',
                    desc: 'Specular meniscus rims, chromatic lens refraction & fluid depth.',
                    swatchStyle:
                      theme === 'dark'
                        ? {
                            background:
                              'radial-gradient(circle at 22% 24%, rgba(255,183,125,0.45), transparent 55%), linear-gradient(135deg, rgba(64,58,52,0.75), rgba(24,24,21,0.62))',
                            boxShadow:
                              'inset 0 1.5px 0 rgba(255,255,255,0.48), inset 0 -1px 0 rgba(255,183,125,0.32)',
                            borderColor: 'rgba(255,255,255,0.22)',
                          }
                        : {
                            background:
                              'radial-gradient(circle at 22% 24%, rgba(217,119,6,0.28), transparent 55%), linear-gradient(135deg, rgba(255,255,255,0.82), rgba(250,247,242,0.58))',
                            boxShadow:
                              'inset 0 1.5px 0 rgba(255,255,255,0.98), inset 0 -1px 0 rgba(141,75,0,0.2)',
                            borderColor: 'rgba(255,255,255,0.92)',
                          },
                    icon: 'water_drop',
                  },
                  {
                    id: 'ice' as GlassStyle,
                    name: 'Ice Glass',
                    badge: 'Frosted Crystal',
                    desc: 'Deep glacial blur, crystalline frost diffusion & cool icy edges.',
                    swatchStyle:
                      theme === 'dark'
                        ? {
                            background:
                              'radial-gradient(circle at 20% 20%, rgba(186,230,253,0.34), transparent 58%), linear-gradient(155deg, rgba(160,214,250,0.18), rgba(22,34,46,0.72))',
                            boxShadow:
                              'inset 0 1.5px 0 rgba(226,246,255,0.55), inset 0 0 18px rgba(186,230,253,0.18)',
                            borderColor: 'rgba(206,236,255,0.38)',
                          }
                        : {
                            background:
                              'radial-gradient(circle at 20% 20%, rgba(125,211,252,0.42), transparent 58%), linear-gradient(155deg, rgba(255,255,255,0.85), rgba(224,242,254,0.74))',
                            boxShadow:
                              'inset 0 1.5px 0 rgba(255,255,255,1), inset 0 0 16px rgba(186,230,253,0.45)',
                            borderColor: 'rgba(186,230,253,0.9)',
                          },
                    icon: 'ac_unit',
                  },
                  {
                    id: 'matte' as GlassStyle,
                    name: 'Classic Matte',
                    badge: 'Solid Tactile',
                    desc: 'Opaque warm charcoal & alabaster surfaces with crisp elevation.',
                    swatchStyle:
                      theme === 'dark'
                        ? {
                            background: '#1C1C19',
                            borderColor: '#353532',
                          }
                        : {
                            background: '#FAF7F2',
                            borderColor: '#E5DDD0',
                          },
                    icon: 'layers',
                  },
                ]
              ).map((option) => {
                const selected = glassStyle === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    data-edge-glow="true"
                    onClick={() => onChangeGlassStyle(option.id)}
                    aria-pressed={selected}
                    className={`group text-left rounded-lg border p-gutter-sm md:p-gutter-md flex flex-col gap-2.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-burnished-amber ring-1 ring-burnished-amber/50 bg-light-primary-container/35 dark:bg-dark-primary-container/35'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/65 dark:bg-dark-surface-container/65 hover:border-burnished-amber/60'
                    }`}
                  >
                    <div
                      className="w-full h-14 rounded-md border flex items-center justify-between px-3 backdrop-blur-md"
                      style={option.swatchStyle}
                    >
                      <SketchIcon
                        name={option.icon}
                        className={`text-[20px] ${
                          option.id === 'ice'
                            ? 'text-sky-600 dark:text-sky-300'
                            : option.id === 'liquid'
                              ? 'text-burnished-amber dark:text-dark-primary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      />
                      <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 text-light-on-surface dark:text-dark-on-surface">
                        {option.badge}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {option.name}
                      </span>
                      {selected && (
                        <SketchIcon
                          name="check_circle"
                          className="text-[16px] text-burnished-amber dark:text-dark-primary"
                        />
                      )}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-snug">
                      {option.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </article>

          {/* Core Stats Overview */}
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Standing &amp; Escrow Overview
              </h2>
              <span className="font-mono text-mono-sm text-burnished-amber tabular-nums">
                {elo} ELO
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm md:gap-gutter-md">
              <div className="rounded-md bg-light-surface-container-low/80 dark:bg-dark-surface-container/80 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  ELO Rating
                </span>
                <span className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {elo}
                </span>
                <span className="font-body text-body-sm text-success">{user.tierLabel}</span>
              </div>

              <div className="rounded-md bg-light-surface-container-low/80 dark:bg-dark-surface-container/80 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Honor Score
                </span>
                <span className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {honor}/100
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Clean Record
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-low/80 dark:bg-dark-surface-container/80 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Accuracy
                </span>
                <span className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {accuracy}%
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Verified Proofs
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-low/80 dark:bg-dark-surface-container/80 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Available Wallet
                </span>
                <span className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  ₹{walletBalance.toLocaleString('en-IN')}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Escrow Ready
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-low/80 dark:bg-dark-surface-container/80 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Locked Stake
                </span>
                <span className="font-mono text-title-lg text-burnished-amber tabular-nums">
                  ₹{challenge.stakeLocked ? challenge.stakeAmount : 0}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {challenge.stakeLocked ? 'Active Escrow' : 'Unlocked'}
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-low/80 dark:bg-dark-surface-container/80 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Active Sprint
                </span>
                <span className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatDuration(challenge.elapsedSeconds)}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {challenge.checkpointsCount} Checkpoints
                </span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};

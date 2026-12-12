import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ThemeMode } from '../types';
import { HeroParticleCanvas } from './landing/HeroParticleCanvas';
import { SketchIcon } from './SketchIcon';

interface LandingPageProps {
  theme: ThemeMode;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onToggleTheme: (event?: React.MouseEvent<HTMLElement>) => void;
  onNavigate: (path: string) => void;
}

type SurfacePresetKey = 'obsidian' | 'stone' | 'rose' | 'light-default';

interface SurfacePreset {
  bg: string;
  border: string;
  ink: string;
  muted: string;
  divider: string;
}

const SURFACES: Record<SurfacePresetKey, SurfacePreset> = {
  obsidian: {
    bg: '#121318',
    border: 'rgba(229, 193, 123, 0.22)',
    ink: '#F4F1EA',
    muted: '#9CA3B8',
    divider: 'rgba(255, 255, 255, 0.08)',
  },
  stone: {
    bg: '#F4EFE6',
    border: 'rgba(28, 25, 23, 0.14)',
    ink: '#1C1917',
    muted: '#6E645A',
    divider: 'rgba(28, 25, 23, 0.1)',
  },
  rose: {
    bg: '#1C1317',
    border: 'rgba(217, 119, 87, 0.28)',
    ink: '#F8ECE8',
    muted: '#B89FA6',
    divider: 'rgba(248, 236, 232, 0.12)',
  },
  'light-default': {
    bg: '#FFFFFF',
    border: 'rgba(28, 25, 23, 0.12)',
    ink: '#1C1917',
    muted: '#6E645A',
    divider: 'rgba(28, 25, 23, 0.08)',
  },
};

const CORE_PILLARS = [
  {
    num: '01',
    title: 'Timed Focus & Flexible Proof',
    desc: 'Start a timed sprint with an automatic difficulty baseline. Verify checkpoints using live camera photos, short video clips, or uploaded documents and project files.',
  },
  {
    num: '02',
    title: 'Honor & Speedrun Verification',
    desc: 'Consistent finishes build your Honor standing and unlock chess-style verdicts up to Mythical. Unusually fast runs trigger focused checks tailored to your topic.',
  },
  {
    num: '03',
    title: 'Personal Stakes & Ranked Rooms',
    desc: 'Commit personal currency stakes on solo goals in your own vault, or enter ranked challenges and private friend rooms judged purely on Elo.',
  },
] as const;

const SYSTEM_CAPABILITIES = [
  {
    num: '01',
    title: 'Adaptive Difficulty',
    desc: 'Every topic blends historical community completion times with sensible baselines to score difficulty and Elo.',
  },
  {
    num: '02',
    title: 'Private Cohort Rooms',
    desc: 'Create invite-only or public study and sprint rooms with shared leaderboards and live member standings.',
  },
  {
    num: '03',
    title: 'Domain Checks',
    desc: 'Software runs verify repositories and notes; academic runs include concise comprehension checks before top credit.',
  },
  {
    num: '04',
    title: 'Personal Stake Vault',
    desc: 'Self-stakes live strictly inside solo sessions in your local currency—never mixed into online rooms.',
  },
] as const;

const SURFACE_OPTIONS = [
  { id: 'obsidian', label: 'Obsidian', swatch: '#121318' },
  { id: 'stone', label: 'Warm Stone', swatch: '#F4EFE6' },
  { id: 'rose', label: 'Espresso Rose', swatch: '#3B1E26' },
] as const;

const ACCENT_OPTIONS = [
  { id: '#E5C17B', label: 'Champagne' },
  { id: '#C25934', label: 'Terracotta' },
  { id: '#10B981', label: 'Emerald' },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  scrollContainerRef,
  onToggleTheme,
  onNavigate,
}) => {
  const heroSectionRef = useRef<HTMLElement>(null);
  const wordmarkSlotRef = useRef<HTMLDivElement>(null);

  const [angleDeg, setAngleDeg] = useState<number>(0);
  const [selectedSurface, setSelectedSurface] = useState<SurfacePresetKey | null>(null);
  const [selectedAccent, setSelectedAccent] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSurface(null);
    setSelectedAccent(null);
  }, [theme]);

  const activeSurfaceKey: SurfacePresetKey =
    selectedSurface ?? (theme === 'dark' ? 'obsidian' : 'light-default');
  const activeSurface = SURFACES[activeSurfaceKey];
  const activeAccent =
    selectedAccent ?? (theme === 'dark' ? '#E5C17B' : '#B45309');

  const handleResetAtelier = () => {
    setAngleDeg(0);
    setSelectedSurface(null);
    setSelectedAccent(null);
  };

  return (
    <div className="min-h-full flex flex-col bg-[#FAF7F2] dark:bg-[#090A0F] text-[#1C1917] dark:text-[#F4F1EA] transition-colors duration-200 overflow-x-hidden">
      {/* Minimal Floating Header */}
      <header className="sticky top-4 z-40 px-gutter-md lg:px-gutter-xl pointer-events-none">
        <div className="max-w-6xl mx-auto rounded-full border border-black/10 dark:border-white/10 bg-white/80 dark:bg-[#11131C]/80 backdrop-blur-xl px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 shadow-sm pointer-events-auto">
          <button
            type="button"
            onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-burnished-amber rounded-full pr-1"
          >
            <span className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/10 flex items-center justify-center bg-[#F3EFE7] dark:bg-[#171A26] shrink-0">
              <SketchIcon name="castle" className="text-title-sm text-[#9A4306] dark:text-[#E5C17B]" />
            </span>
            <span className="font-headline text-title-md sm:text-headline-md tracking-tight whitespace-nowrap">
              Gambit
            </span>
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-10 h-10 rounded-full border border-black/10 dark:border-white/10 bg-[#F3EFE7]/80 dark:bg-[#171A26] flex items-center justify-center hover:border-[#B45309]/50 dark:hover:border-[#E5C17B]/40 transition-colors cursor-pointer shrink-0"
            >
              <SketchIcon
                name={theme === 'dark' ? 'light_mode' : 'dark_mode'}
                className="text-title-sm text-[#9A4306] dark:text-[#E5C17B]"
              />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/login')}
              aria-label="Sign In"
              className="hidden sm:inline-flex h-10 px-5 rounded-full border border-black/10 dark:border-white/10 items-center justify-center gap-1.5 font-label text-label-md hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/register')}
              aria-label="Get Started"
              className="h-10 px-4 sm:px-5 rounded-full bg-[#1C1917] text-[#FAF7F2] dark:bg-[#E5C17B] dark:text-[#090A0F] inline-flex items-center justify-center gap-1.5 font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Get Started</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex flex-col -mt-14">
        {/* 1. Hero: Interactive GAMBIT Particle Centerpiece */}
        <section
          id="hero"
          ref={heroSectionRef}
          className="relative min-h-[640px] lg:min-h-[calc(100dvh)] flex flex-col items-center justify-center px-gutter-md lg:px-gutter-xl pt-24 pb-16 overflow-hidden text-center"
        >
          <div className="absolute inset-0 z-0 pointer-events-auto">
            <HeroParticleCanvas
              theme={theme}
              wordmarkSlotRef={wordmarkSlotRef}
              heroSectionRef={heroSectionRef}
            />
          </div>

          <div className="relative z-10 max-w-3xl mx-auto w-full flex flex-col items-center text-center gap-6 pointer-events-none">
            <p className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] tracking-[0.18em] uppercase">
              Competitive Accountability
            </p>

            {/* Interactive GAMBIT Particle Wordmark Target Spacer */}
            <div
              ref={wordmarkSlotRef}
              role="img"
              aria-label="GAMBIT interactive particle wordmark"
              className="w-full h-28 sm:h-44 flex items-center justify-center"
            />

            <p className="font-body text-body-md sm:text-title-md text-[#5C534A] dark:text-[#9CA3B8] max-w-xl leading-relaxed text-balance">
              Lock in timed focus runs, verify your work with real proof, and compete on ranked Elo ladders or solo stake vaults.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 pointer-events-auto">
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="h-12 px-7 rounded-full bg-[#1C1917] text-[#FAF7F2] dark:bg-[#E5C17B] dark:text-[#090A0F] inline-flex items-center justify-center gap-2 font-label text-label-lg shadow-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <span>Create Account</span>
                <SketchIcon name="arrow_forward" className="text-title-sm" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="h-12 px-7 rounded-full border border-black/15 dark:border-white/15 bg-white/80 dark:bg-[#11131C]/80 backdrop-blur-md inline-flex items-center justify-center font-label text-label-lg hover:border-[#B45309]/50 dark:hover:border-[#E5C17B]/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Sign In</span>
              </button>
            </div>
          </div>
        </section>

        {/* 2. Core Principles — Clean Editorial Layout */}
        <section className="py-20 sm:py-28 px-gutter-md lg:px-gutter-xl border-t border-black/10 dark:border-white/10">
          <div className="max-w-6xl mx-auto flex flex-col gap-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-xl">
                <p className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] tracking-widest uppercase">
                  How It Works
                </p>
                <h2 className="font-display text-display-lg-mobile sm:text-display-lg mt-2 text-balance">
                  Built for measured focus and real follow-through.
                </h2>
              </div>
              <p className="font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8] max-w-md leading-relaxed">
                Every session pairs clear time expectations with real verification, separating solo financial stakes from competitive Elo ladders.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12 pt-4 border-t border-black/10 dark:border-white/10">
              {CORE_PILLARS.map((pillar, idx) => (
                <motion.article
                  key={pillar.num}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col gap-3 pt-2"
                >
                  <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] tabular-nums">
                    {pillar.num}
                  </span>
                  <h3 className="font-headline text-headline-md leading-snug">
                    {pillar.title}
                  </h3>
                  <p className="font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8] leading-relaxed">
                    {pillar.desc}
                  </p>
                </motion.article>
              ))}
            </div>

            {/* Hairline 2x2 Architecture Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px rounded-xl border border-black/10 dark:border-white/10 bg-black/10 dark:bg-white/10 overflow-hidden">
              {SYSTEM_CAPABILITIES.map((item) => (
                <div
                  key={item.num}
                  className="p-6 bg-[#FAF7F2] dark:bg-[#0D0F16] flex flex-col gap-2"
                >
                  <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] tabular-nums">
                    {item.num}
                  </span>
                  <h3 className="font-title text-title-md">{item.title}</h3>
                  <p className="font-body text-body-sm text-[#6E645A] dark:text-[#9CA3B8] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Interactive Instrument Stage & Closing Invitation */}
        <section className="py-20 sm:py-28 px-gutter-md lg:px-gutter-xl border-t border-black/10 dark:border-white/10">
          <div className="max-w-6xl mx-auto flex flex-col gap-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              {/* Controls */}
              <div className="lg:col-span-5 flex flex-col gap-6 order-2 lg:order-1">
                <div>
                  <p className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] tracking-widest uppercase">
                    Interactive Preview
                  </p>
                  <h2 className="font-display text-display-lg-mobile sm:text-display-lg mt-2 text-balance">
                    Crafted like a precision instrument.
                  </h2>
                  <p className="font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8] mt-3 leading-relaxed">
                    Adjust the perspective angle or test surface and accent combinations to preview your session card.
                  </p>
                </div>

                {/* Angle Control */}
                <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#11131C] p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <label htmlFor="angle-scrub" className="font-label text-label-md">
                      Perspective Angle
                    </label>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] tabular-nums">
                        {angleDeg}°
                      </span>
                      <button
                        type="button"
                        onClick={handleResetAtelier}
                        aria-label="Reset preview"
                        className="h-7 px-3 rounded-md border border-black/10 dark:border-white/10 inline-flex items-center gap-1 font-label text-label-sm hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <SketchIcon name="restart_alt" className="text-[14px]" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                  <input
                    id="angle-scrub"
                    type="range"
                    min={-20}
                    max={20}
                    value={angleDeg}
                    onChange={(e) => setAngleDeg(Number(e.target.value))}
                    className="w-full accent-[#B45309] dark:accent-[#E5C17B] cursor-pointer"
                  />
                </div>

                {/* Surface & Accent Selectors */}
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-sm text-[#6E645A] dark:text-[#9CA3B8]">
                      Surface Finish
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {SURFACE_OPTIONS.map((surf) => {
                        const isActive = activeSurfaceKey === surf.id;
                        return (
                          <button
                            key={surf.id}
                            type="button"
                            onClick={() => setSelectedSurface(surf.id)}
                            className={`h-9 px-3.5 rounded-lg border bg-white dark:bg-[#11131C] inline-flex items-center gap-2 font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'border-[#B45309] dark:border-[#E5C17B] text-[#9A4306] dark:text-[#E5C17B]'
                                : 'border-black/10 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-black/15 dark:border-white/20 shrink-0"
                              style={{ backgroundColor: surf.swatch }}
                              aria-hidden="true"
                            />
                            <span>{surf.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-sm text-[#6E645A] dark:text-[#9CA3B8]">
                      Accent Tone
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {ACCENT_OPTIONS.map((acc) => {
                        const isActive = activeAccent === acc.id;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => setSelectedAccent(acc.id)}
                            className={`h-9 px-3.5 rounded-lg border bg-white dark:bg-[#11131C] inline-flex items-center gap-2 font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'border-[#B45309] dark:border-[#E5C17B] text-[#9A4306] dark:text-[#E5C17B]'
                                : 'border-black/10 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: acc.id }}
                              aria-hidden="true"
                            />
                            <span>{acc.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3D Preview Card */}
              <div
                className="lg:col-span-7 flex items-center justify-center order-1 lg:order-2"
                style={{ perspective: '1100px' }}
              >
                <div
                  className="w-full rounded-xl border p-6 sm:p-10 shadow-xl flex flex-col gap-6 sm:gap-8 transition-all duration-200"
                  style={{
                    backgroundColor: activeSurface.bg,
                    borderColor: activeSurface.border,
                    color: activeSurface.ink,
                    transformStyle: 'preserve-3d',
                    transform: `rotateY(${angleDeg}deg) rotateX(${Math.round(-angleDeg * 0.25)}deg)`,
                  }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span
                      className="font-mono text-mono-sm uppercase tracking-wider"
                      style={{ color: activeAccent }}
                    >
                      Ranked Session
                    </span>
                    <span className="font-mono text-mono-sm" style={{ color: activeSurface.muted }}>
                      Baseline 25m
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-6">
                    <div>
                      <h3 className="font-headline text-headline-md sm:text-headline-lg">
                        Deep Focus Sprint
                      </h3>
                      <p className="font-body text-body-sm sm:text-body-md mt-1" style={{ color: activeSurface.muted }}>
                        Photo, video, or document proof enabled
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className="font-mono text-mono-display-mobile sm:text-mono-display tabular-nums"
                        style={{ color: activeAccent }}
                      >
                        25:00
                      </span>
                    </div>
                  </div>

                  <div
                    className="grid grid-cols-3 gap-4 pt-5 border-t"
                    style={{ borderColor: activeSurface.divider }}
                  >
                    <div>
                      <span className="block font-mono text-mono-sm" style={{ color: activeSurface.muted }}>
                        Difficulty
                      </span>
                      <span className="font-title text-title-sm mt-0.5 block">
                        Hard
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-mono-sm" style={{ color: activeSurface.muted }}>
                        Standing
                      </span>
                      <span className="font-title text-title-sm mt-0.5 block">
                        100 Honor
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-mono-sm" style={{ color: activeSurface.muted }}>
                        Reward
                      </span>
                      <span className="font-title text-title-sm mt-0.5 block">
                        +28 Elo
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Closing CTA */}
            <div className="rounded-xl border border-black/10 dark:border-white/10 bg-[#F3EFE7] dark:bg-[#11131C] p-8 sm:p-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-center sm:text-left">
              <div className="max-w-xl">
                <h2 className="font-headline text-headline-md sm:text-headline-lg text-balance">
                  Ready to start your first run?
                </h2>
                <p className="font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8] mt-2">
                  Create your profile, pick a topic or room, and put your focus on the clock.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="h-11 px-6 rounded-full bg-[#1C1917] text-[#FAF7F2] dark:bg-[#E5C17B] dark:text-[#090A0F] inline-flex items-center justify-center gap-2 font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>Create Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="h-11 px-6 rounded-full border border-black/15 dark:border-white/15 bg-white dark:bg-[#171A26] inline-flex items-center justify-center font-label text-label-md hover:opacity-85 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>Sign In</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="px-gutter-md lg:px-gutter-xl py-8 border-t border-black/10 dark:border-white/10">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-body-sm text-[#6E645A] dark:text-[#9CA3B8]">
          <span className="font-headline text-title-sm text-[#1C1917] dark:text-[#F4F1EA]">
            Gambit
          </span>
          <span className="font-mono text-mono-sm">
            Competitive Accountability
          </span>
        </div>
      </footer>
    </div>
  );
};

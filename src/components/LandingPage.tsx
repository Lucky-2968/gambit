import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ThemeMode } from '../types';
import { HeroParticleCanvas } from './landing/HeroParticleCanvas';
import { MatrixRainCanvas } from './landing/MatrixRainCanvas';
import { ScrambleText } from './landing/ScrambleText';
import { SketchIcon } from './SketchIcon';

interface LandingPageProps {
  theme: ThemeMode;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

type SurfacePresetKey = 'obsidian' | 'stone' | 'rose' | 'light-default';

interface SurfacePreset {
  bg: string;
  border: string;
  ink: string;
  divider: string;
}

const SURFACES: Record<SurfacePresetKey, SurfacePreset> = {
  obsidian: {
    bg: '#11131C',
    border: 'rgba(229, 193, 123, 0.28)',
    ink: '#F4F1EA',
    divider: 'rgba(255, 255, 255, 0.1)',
  },
  stone: {
    bg: '#F3EFE7',
    border: 'rgba(28, 25, 23, 0.18)',
    ink: '#1C1917',
    divider: 'rgba(28, 25, 23, 0.12)',
  },
  rose: {
    bg: '#1F1318',
    border: 'rgba(217, 119, 87, 0.38)',
    ink: '#F9ECE8',
    divider: 'rgba(249, 236, 232, 0.14)',
  },
  'light-default': {
    bg: '#FFFFFF',
    border: 'rgba(28, 25, 23, 0.16)',
    ink: '#1C1917',
    divider: 'rgba(28, 25, 23, 0.1)',
  },
};

const MATRIX_PILLARS = [
  {
    code: '01 // CAPTURE',
    icon: 'photo_camera',
    title: 'Timed Focus Runs & Proof Verification',
    desktopDesc:
      'Mechanical stopwatch sprints paired with camera checkpoint verification, EXIF metadata validation, and UTC timestamp locks.',
    mobileDesc: 'Stopwatch sprints paired with camera checkpoint EXIF + UTC verification.',
    scrambleFinal: 'STATUS: EXIF_UTC_VERIFIED',
  },
  {
    code: '02 // HONOR',
    icon: 'shield',
    title: 'Honor Score & Gating',
    desktopDesc:
      'Dynamic trust thresholds gate high-tier Mythic brackets. Unverified forfeits trigger immediate Honor decay and escrow penalties.',
    mobileDesc: 'Dynamic trust thresholds gate Mythic brackets and forfeit penalties.',
    scrambleFinal: 'THRESHOLD: >= 85 HONOR',
  },
  {
    code: '03 // LADDER',
    icon: 'trophy',
    title: 'Dual-Track Progression',
    desktopDesc:
      "Compete on Track 1's global ranked Elo ladder with Top 10% Mythic caps, or host Track 2 private Elo rooms with custom stakes.",
    mobileDesc: 'Track 1 ranked ladder and Track 2 private cohort Elo rooms.',
    scrambleFinal: 'MODE: TRACK_1 | TRACK_2',
  },
] as const;

const GRID_MODULES = [
  {
    num: '01',
    code: 'MODULE 01',
    icon: 'architecture',
    title: 'Blueprints',
    desktopDesc:
      'Structured challenge templates with calibrated hardness ratings, checkpoint intervals, and deterministic win conditions.',
    mobileDesc: 'Calibrated challenge templates.',
  },
  {
    num: '02',
    code: 'MODULE 02',
    icon: 'meeting_room',
    title: 'Private Elo Rooms',
    desktopDesc:
      'Isolated cohort arenas with configurable K-factors, invite-only access keys, and independent season leaderboards.',
    mobileDesc: 'Isolated cohort Elo ladders.',
  },
  {
    num: '03',
    code: 'MODULE 03',
    icon: 'tune',
    title: 'Recalibration Feed',
    desktopDesc:
      'Real-time bracket threshold shifts, Mythic seat defense alerts, and incoming head-to-head sprint challenges.',
    mobileDesc: 'Live bracket & seat alerts.',
  },
  {
    num: '04',
    code: 'MODULE 04',
    icon: 'fact_check',
    title: 'Proof Audit',
    desktopDesc:
      'Immutable ledger of submitted camera proofs, peer/arbiter verifications, and escrow settlement receipts.',
    mobileDesc: 'Immutable EXIF + UTC ledger.',
  },
] as const;

const SYSTEM_SPEC_ITEMS = [
  {
    tag: '01 · TRACKS',
    shortTag: 'TRACKS',
    icon: 'hub',
    title: 'Dual-Track Arena',
    shortVal: 'T1 + T2',
    desc: 'Track 1 Public Ranked Ladder + Track 2 Private Cohort Rooms.',
  },
  {
    tag: '02 · VERIFICATION',
    shortTag: 'PROTOCOL',
    icon: 'verified_user',
    title: 'EXIF + UTC Lock',
    shortVal: 'EXIF + UTC',
    desc: 'Live camera capture verified against device timestamp & sensor hash.',
  },
  {
    tag: '03 · HONOR',
    shortTag: 'HONOR',
    icon: 'shield',
    title: 'Dynamic Gating',
    shortVal: '85+ Gate',
    desc: 'Automated Honor scoring gates Mythic brackets and forfeit penalties.',
  },
  {
    tag: '04 · VAULT',
    shortTag: 'VAULT',
    icon: 'lock',
    title: 'Savings & Stake Vault',
    shortVal: 'Escrow',
    desc: 'Self-betting escrow released strictly upon verified checkpoint completion.',
  },
  {
    tag: '05 · K-FACTORS',
    shortTag: 'K-FACTORS',
    icon: 'tune',
    title: 'Room K-Factors',
    shortVal: '16/32/48',
    desc: 'Configurable Elo volatility (K=16, K=32, K=48) per private room.',
  },
  {
    tag: '06 · ISOLATION',
    shortTag: 'ISOLATION',
    icon: 'security',
    title: 'Per-User Isolation',
    shortVal: 'Scoped',
    desc: 'Strict tenant-scoped wallets, proof ledgers, and private room keys.',
  },
] as const;

const ACCENT_OPTIONS = [
  { id: '#E5C17B', label: 'Champagne Gold', icon: 'auto_awesome' },
  { id: '#818CF8', label: 'Violet Pulse', icon: 'bolt' },
  { id: '#10B981', label: 'Emerald Lock', icon: 'lock' },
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

  // Sync default preview appearance with theme unless user has explicitly picked a swatch
  useEffect(() => {
    setSelectedSurface(null);
    setSelectedAccent(null);
  }, [theme]);

  const activeSurfaceKey: SurfacePresetKey =
    selectedSurface ?? (theme === 'dark' ? 'obsidian' : 'light-default');
  const activeSurface = SURFACES[activeSurfaceKey];
  const activeAccent =
    selectedAccent ?? (theme === 'dark' ? '#E5C17B' : '#B45309');

  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleResetAtelier = () => {
    setAngleDeg(0);
    setSelectedSurface(null);
    setSelectedAccent(null);
  };

  return (
    <div className="min-h-full flex flex-col bg-[#FAF7F2] dark:bg-[#090A0F] text-[#1C1917] dark:text-[#F4F1EA] transition-colors duration-200 overflow-x-hidden">
      {/* 1. Floating Telemetry Header */}
      <header className="sticky top-3 sm:top-4 z-40 px-gutter-md lg:px-gutter-lg pointer-events-none">
        <div className="max-w-7xl mx-auto rounded-full border border-black/15 dark:border-[#E5C17B]/20 bg-white/85 dark:bg-[#11131C]/80 backdrop-blur-md px-gutter-md lg:px-gutter-lg py-gutter-xs sm:py-gutter-sm flex items-center justify-between gap-gutter-xs sm:gap-gutter-md shadow-lg pointer-events-auto">
          {/* Emblem + Wordmark */}
          <button
            type="button"
            onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-1.5 sm:gap-gutter-sm shrink-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-burnished-amber rounded-full"
          >
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-sm border border-black/15 dark:border-[#E5C17B]/20 flex items-center justify-center bg-[#F3EFE7] dark:bg-[#171A26] shrink-0">
              <SketchIcon name="castle" className="text-title-sm text-[#9A4306] dark:text-[#E5C17B]" />
            </span>
            <span className="font-headline text-title-md sm:text-headline-md tracking-tight whitespace-nowrap">
              GAMBIT
            </span>
          </button>

          {/* Roman Chapter Jump Links */}
          <nav aria-label="Chapter navigation" className="hidden lg:flex items-center gap-gutter-md">
            {[
              { id: 'hero', label: 'I · Hero' },
              { id: 'matrix-decode', label: 'II · Matrix Decode' },
              { id: 'grid-assembly', label: 'III · Grid Assembly' },
              { id: 'configurator', label: 'IV · Configurator' },
              { id: 'specs', label: 'V · Specs' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="font-mono text-mono-sm text-[#6E645A] dark:text-[#9CA3B8] hover:text-[#B45309] dark:hover:text-[#E5C17B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Theme Toggle + Auth CTAs */}
          <div className="flex items-center gap-1.5 sm:gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-black/15 dark:border-[#E5C17B]/20 bg-[#F3EFE7] dark:bg-[#171A26] flex items-center justify-center hover:opacity-85 transition-opacity cursor-pointer shrink-0"
            >
              <SketchIcon
                name={theme === 'dark' ? 'light_mode' : 'dark_mode'}
                className="text-label-lg sm:text-title-sm text-[#9A4306] dark:text-[#E5C17B]"
              />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              aria-label="Sign In"
              title="Sign In"
              className="w-8 h-8 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1.5 rounded-full border border-black/15 dark:border-[#E5C17B]/20 inline-flex items-center justify-center gap-1.5 font-label text-label-sm sm:text-label-md hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SketchIcon name="login" className="text-[18px] sm:text-[16px]" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              aria-label="Register"
              title="Register"
              className="w-8 h-8 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1.5 rounded-full bg-[#1C1917] text-[#FAF7F2] dark:bg-[#E5C17B] dark:text-[#090A0F] inline-flex items-center justify-center gap-1.5 font-label text-label-sm sm:text-label-md hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SketchIcon name="person_add" className="text-[18px] sm:text-[16px]" />
              <span className="hidden sm:inline">Register</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex flex-col -mt-12 sm:-mt-16">
        {/* 2. Section I — Hero: Particle Wordmark + Telemetry Header */}
        <section
          id="hero"
          ref={heroSectionRef}
          className="relative min-h-[680px] lg:min-h-[calc(100dvh)] flex flex-col items-center justify-center px-gutter-md lg:px-gutter-xl pt-24 pb-gutter-xl overflow-hidden text-center"
        >
          <div className="absolute inset-0 z-0 pointer-events-auto">
            <HeroParticleCanvas
              theme={theme}
              wordmarkSlotRef={wordmarkSlotRef}
              heroSectionRef={heroSectionRef}
            />
          </div>

          <div className="relative z-10 max-w-4xl mx-auto w-full flex flex-col items-center text-center gap-gutter-md lg:gap-gutter-lg pointer-events-none">
            <div className="inline-flex items-center gap-1.5 sm:gap-gutter-sm px-gutter-sm sm:px-gutter-md py-1 sm:py-1.5 rounded-full border border-black/15 dark:border-[#E5C17B]/20 bg-white/85 dark:bg-[#11131C]/80 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-burnished-amber" aria-hidden="true" />
              <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] tracking-widest uppercase">
                SEASON 01 · DUAL-TRACK ARENA
              </span>
            </div>

            {/* Interactive GAMBIT Particle Wordmark Target Spacer */}
            <div
              ref={wordmarkSlotRef}
              role="img"
              aria-label="GAMBIT interactive particle wordmark"
              className="w-full h-28 sm:h-44 flex items-center justify-center"
            />

            <p className="font-body text-body-md sm:text-title-md text-[#6E645A] dark:text-[#9CA3B8] max-w-2xl text-pretty">
              Competitive accountability engineered like a precision tournament instrument. Lock your focus run, verify checkpoints with live EXIF + UTC proof, and climb ranked Elo ladders or private rooms.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-gutter-sm sm:gap-gutter-md pointer-events-auto">
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                aria-label="Register"
                title="Register"
                className="w-12 h-12 sm:w-auto sm:h-auto inline-flex items-center justify-center sm:gap-gutter-sm sm:px-gutter-xl sm:py-3.5 rounded-full bg-[#1C1917] text-[#FAF7F2] dark:bg-[#E5C17B] dark:text-[#090A0F] font-label text-label-md sm:text-label-lg shadow-lg hover:scale-[1.03] transition-transform cursor-pointer whitespace-nowrap shrink-0"
              >
                <SketchIcon name="person_add" className="text-[22px] sm:hidden" />
                <span className="hidden sm:inline">Register</span>
                <SketchIcon name="arrow_forward" className="hidden sm:inline-block text-title-sm" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                aria-label="Sign In"
                title="Sign In"
                className="w-12 h-12 sm:w-auto sm:h-auto inline-flex items-center justify-center gap-gutter-xs sm:px-gutter-lg sm:py-3.5 rounded-full border border-black/15 dark:border-[#E5C17B]/20 bg-white/85 dark:bg-[#11131C]/80 backdrop-blur-md font-label text-label-md sm:text-label-lg hover:opacity-85 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                <SketchIcon name="login" className="text-[22px] sm:hidden" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            </div>

            {/* Live Telemetry Strip */}
            <div className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-lg pt-gutter-md border-t border-black/15 dark:border-[#E5C17B]/20 w-full max-w-xl">
              <div className="flex flex-col items-center gap-1">
                <SketchIcon
                  name="verified_user"
                  className="sm:hidden text-[20px] text-[#9A4306] dark:text-[#E5C17B]"
                />
                <span className="hidden sm:block font-mono text-mono-sm text-[#6E645A] dark:text-[#9CA3B8]">
                  VERIFICATION
                </span>
                <span className="font-mono text-[11px] sm:text-mono-md text-[#9A4306] dark:text-[#E5C17B] whitespace-nowrap">
                  <span className="sm:hidden">EXIF+UTC</span>
                  <span className="hidden sm:inline">EXIF + UTC LOCK</span>
                </span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <SketchIcon
                  name="trophy"
                  className="sm:hidden text-[20px] text-[#9A4306] dark:text-[#E5C17B]"
                />
                <span className="hidden sm:block font-mono text-mono-sm text-[#6E645A] dark:text-[#9CA3B8]">
                  PROGRESSION
                </span>
                <span className="font-mono text-[11px] sm:text-mono-md whitespace-nowrap">
                  <span className="sm:hidden">T1 &amp; T2</span>
                  <span className="hidden sm:inline">TRACK 1 &amp; TRACK 2</span>
                </span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <SketchIcon
                  name="speed"
                  className="sm:hidden text-[20px] text-[#9A4306] dark:text-[#E5C17B]"
                />
                <span className="hidden sm:block font-mono text-mono-sm text-[#6E645A] dark:text-[#9CA3B8]">
                  TELEMETRY
                </span>
                <span className="font-mono text-[11px] sm:text-mono-md whitespace-nowrap">
                  <span className="sm:hidden">60FPS</span>
                  <span className="hidden sm:inline">60FPS KINETIC</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Section II — Matrix Glyph Reveal Section */}
        <section
          id="matrix-decode"
          className="relative flex flex-col border-t border-black/15 dark:border-[#E5C17B]/20 scroll-mt-16"
        >
          <div className="relative py-gutter-xl sm:py-section px-gutter-md lg:px-gutter-xl overflow-hidden">
            <div className="hidden sm:block absolute inset-0 opacity-25 pointer-events-none">
              <MatrixRainCanvas theme={theme} />
            </div>

            <div className="relative z-10 max-w-7xl mx-auto flex flex-col gap-gutter-md sm:gap-gutter-xl">
              <div className="flex flex-wrap items-end justify-between gap-gutter-md">
                <div>
                  <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] uppercase tracking-widest">
                    II · MATRIX DECODE
                  </span>
                  <h2 className="font-display text-display-lg-mobile sm:text-display-lg mt-1">
                    Core Protocol Mechanics
                  </h2>
                </div>
                <p className="hidden sm:block font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8] max-w-md">
                  Every session resolves from raw telemetry into three immutable accountability pillars.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md lg:gap-gutter-lg items-stretch">
                {MATRIX_PILLARS.map((pillar, idx) => (
                  <motion.article
                    key={pillar.code}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.5, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#11131C] p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-xs sm:gap-gutter-md"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B]">
                        <span className="sm:hidden">{pillar.code.split(' ')[0]}</span>
                        <span className="hidden sm:inline">{pillar.code}</span>
                      </span>
                      <span
                        className="w-8 h-8 sm:w-auto sm:h-auto rounded-lg sm:rounded-none bg-[#F3EFE7] sm:bg-transparent dark:bg-[#171A26] sm:dark:bg-transparent flex items-center justify-center text-[#9A4306] dark:text-[#E5C17B]"
                        aria-hidden="true"
                      >
                        <SketchIcon name={pillar.icon} className="text-title-md" />
                      </span>
                    </div>
                    <h3 className="font-headline text-headline-md">{pillar.title}</h3>
                    <p className="hidden sm:block font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8]">
                      {pillar.desktopDesc}
                    </p>
                    <p className="sm:hidden font-body text-body-sm text-[#6E645A] dark:text-[#9CA3B8]">
                      {pillar.mobileDesc}
                    </p>
                    <ScrambleText
                      text={pillar.scrambleFinal}
                      className="mt-auto pt-gutter-sm border-t border-black/10 dark:border-[#E5C17B]/20 font-mono text-mono-sm text-[#6E645A] dark:text-[#9CA3B8]"
                    />
                  </motion.article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Section III — Staggered Block / Tile Grid Section */}
        <section
          id="grid-assembly"
          className="py-gutter-xl sm:py-section px-gutter-md lg:px-gutter-xl border-t border-black/15 dark:border-[#E5C17B]/20 scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto flex flex-col gap-gutter-md sm:gap-gutter-xl">
            <div className="flex flex-wrap items-end justify-between gap-gutter-md">
              <div>
                <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] uppercase tracking-widest">
                  III · GRID ASSEMBLY
                </span>
                <h2 className="font-display text-display-lg-mobile sm:text-display-lg mt-1">
                  Staggered Architecture Assembly
                </h2>
              </div>
              <p className="hidden sm:block font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8] max-w-md">
                Four modular Arena systems snap into alignment row-by-row from blueprint creation to cryptographic proof audit.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-lg items-stretch">
              {GRID_MODULES.map((mod, idx) => (
                <motion.article
                  key={mod.code}
                  initial={{ opacity: 0, y: 18, scale: 0.97 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.23, 1, 0.32, 1] }}
                  className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#11131C] p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-xs sm:gap-gutter-sm hover:-translate-y-1 hover:border-[#B45309] dark:hover:border-[#E5C17B] transition-all duration-200"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="hidden sm:inline-block px-gutter-sm py-1 rounded-full bg-[#F3EFE7] dark:bg-[#171A26] border border-black/15 dark:border-[#E5C17B]/20 font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B]">
                      {mod.code}
                    </span>
                    <span className="sm:hidden font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B]">
                      {mod.num}
                    </span>
                    <span
                      className="w-9 h-9 sm:w-auto sm:h-auto rounded-lg sm:rounded-none bg-[#F3EFE7] sm:bg-transparent dark:bg-[#171A26] sm:dark:bg-transparent border border-black/10 sm:border-0 dark:border-[#E5C17B]/20 flex items-center justify-center text-[#9A4306] dark:text-[#E5C17B] sm:text-[#6E645A] sm:dark:text-[#9CA3B8]"
                      aria-hidden="true"
                    >
                      <SketchIcon name={mod.icon} className="text-title-md" />
                    </span>
                  </div>
                  <h3 className="font-title text-title-sm sm:font-headline sm:text-headline-md">
                    {mod.title}
                  </h3>
                  <p className="hidden sm:block font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8]">
                    {mod.desktopDesc}
                  </p>
                  <p className="sm:hidden font-body text-body-sm text-[#6E645A] dark:text-[#9CA3B8]">
                    {mod.mobileDesc}
                  </p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Section IV — Interactive Stage & Live "Atelier" Configurator */}
        <section
          id="configurator"
          className="py-gutter-xl sm:py-section px-gutter-md lg:px-gutter-xl border-t border-black/15 dark:border-[#E5C17B]/20 scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
            {/* Controls Column */}
            <div className="lg:col-span-5 flex flex-col gap-gutter-md sm:gap-gutter-lg order-2 lg:order-1">
              <div className="hidden lg:block">
                <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] uppercase tracking-widest">
                  IV · ATELIER CONFIGURATOR
                </span>
                <h2 className="font-display text-display-lg mt-1">Live Finish &amp; Stage Control</h2>
                <p className="font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8] mt-gutter-xs">
                  Scrub the stage angle or switch surface and accent finishes to preview your Arena instrument in real time.
                </p>
              </div>

              {/* Angle Scrub Control */}
              <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#11131C] p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <label htmlFor="angle-scrub" className="font-label text-label-md">
                    Stage Perspective Angle
                  </label>
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] tabular-nums">
                      {angleDeg}°
                    </span>
                    <button
                      type="button"
                      onClick={handleResetAtelier}
                      aria-label="Reset stage configurator"
                      title="Reset"
                      className="w-8 h-8 sm:w-auto sm:h-auto sm:px-gutter-sm sm:py-0.5 rounded-full border border-black/15 dark:border-[#E5C17B]/20 inline-flex items-center justify-center gap-1 font-mono text-mono-sm hover:opacity-80 cursor-pointer"
                    >
                      <SketchIcon name="restart_alt" className="text-[16px]" />
                      <span className="hidden sm:inline">Reset</span>
                    </button>
                  </div>
                </div>
                <input
                  id="angle-scrub"
                  type="range"
                  min={-22}
                  max={22}
                  value={angleDeg}
                  onChange={(e) => setAngleDeg(Number(e.target.value))}
                  className="w-full accent-[#B45309] dark:accent-[#E5C17B] cursor-pointer"
                />
              </div>

              {/* Surface Swatches */}
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm sm:text-label-md text-[#6E645A] dark:text-[#9CA3B8]">
                  Surface Finish
                </span>
                <div className="flex flex-wrap gap-gutter-xs sm:gap-gutter-sm">
                  {(
                    [
                      { id: 'obsidian', label: 'Obsidian Dusk', icon: 'dark_mode', swatch: '#11131C' },
                      { id: 'stone', label: 'Warm Stone', icon: 'light_mode', swatch: '#F3EFE7' },
                      { id: 'rose', label: 'Rose Glass', icon: 'diamond', swatch: '#5E2430' },
                    ] as const
                  ).map((surf) => {
                    const isActive = activeSurfaceKey === surf.id;
                    return (
                      <button
                        key={surf.id}
                        type="button"
                        onClick={() => setSelectedSurface(surf.id)}
                        aria-label={surf.label}
                        title={surf.label}
                        className={`h-10 sm:h-auto px-3.5 sm:px-gutter-md sm:py-gutter-xs rounded-full border bg-white dark:bg-[#11131C] inline-flex items-center justify-center gap-2 font-label text-label-sm sm:text-label-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'border-[#B45309] dark:border-[#E5C17B] text-[#9A4306] dark:text-[#E5C17B]'
                            : 'border-black/15 dark:border-[#E5C17B]/20 hover:opacity-85'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                          style={{ backgroundColor: surf.swatch }}
                          aria-hidden="true"
                        />
                        <SketchIcon name={surf.icon} className="text-[16px] sm:hidden" />
                        <span className="hidden sm:inline">{surf.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent Swatches */}
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm sm:text-label-md text-[#6E645A] dark:text-[#9CA3B8]">
                  Accent Calibration
                </span>
                <div className="flex flex-wrap gap-gutter-xs sm:gap-gutter-sm">
                  {ACCENT_OPTIONS.map((acc) => {
                    const isActive = activeAccent === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setSelectedAccent(acc.id)}
                        aria-label={acc.label}
                        title={acc.label}
                        className={`h-10 sm:h-auto px-3.5 sm:px-gutter-md sm:py-gutter-xs rounded-full border bg-white dark:bg-[#11131C] inline-flex items-center justify-center gap-2 font-label text-label-sm sm:text-label-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'border-[#B45309] dark:border-[#E5C17B] text-[#9A4306] dark:text-[#E5C17B]'
                            : 'border-black/15 dark:border-[#E5C17B]/20 hover:opacity-85'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: acc.id }}
                          aria-hidden="true"
                        />
                        <SketchIcon name={acc.icon} className="text-[16px] sm:hidden" />
                        <span className="hidden sm:inline">{acc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mobile Heading above card */}
            <div className="lg:hidden order-1">
              <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] uppercase tracking-widest">
                IV · ATELIER
              </span>
              <h2 className="font-display text-display-lg-mobile mt-1">
                Live Finish Configurator
              </h2>
            </div>

            {/* Live Preview Card Stage */}
            <div
              className="lg:col-span-7 flex items-center justify-center order-1 lg:order-2"
              style={{ perspective: '1100px' }}
            >
              <div
                className="w-full rounded-xl border p-gutter-md sm:p-gutter-xl shadow-2xl flex flex-col gap-gutter-sm sm:gap-gutter-lg transition-all duration-200"
                style={{
                  backgroundColor: activeSurface.bg,
                  borderColor: activeSurface.border,
                  color: activeSurface.ink,
                  transformStyle: 'preserve-3d',
                  transform: `rotateY(${angleDeg}deg) rotateX(${Math.round(-angleDeg * 0.25)}deg)`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-mono-sm uppercase tracking-widest"
                    style={{ color: activeAccent }}
                  >
                    TRACK 1 · RANKED INSTRUMENT
                  </span>
                  <span className="font-mono text-mono-sm opacity-75">LIVE PREVIEW</span>
                </div>

                <div className="flex items-center justify-between gap-gutter-md sm:gap-gutter-lg">
                  <div>
                    <h3 className="font-headline text-headline-md sm:text-headline-lg">
                      Active Checkpoint
                    </h3>
                    <p className="font-body text-body-sm sm:text-body-md opacity-75 mt-1">
                      EXIF + UTC Camera Proof Armed
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className="font-mono text-mono-md sm:text-mono-display tabular-nums"
                      style={{ color: activeAccent }}
                    >
                      25:00
                    </span>
                    <span className="hidden sm:block font-mono text-mono-sm opacity-70">
                      REMAINING
                    </span>
                  </div>
                </div>

                <div
                  className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-md pt-gutter-sm sm:pt-gutter-md border-t"
                  style={{ borderColor: activeSurface.divider }}
                >
                  <div>
                    <SketchIcon
                      name="person"
                      className="sm:hidden text-[18px] opacity-75 mb-0.5 block"
                      style={{ color: activeAccent }}
                    />
                    <span className="hidden sm:block font-mono text-mono-sm opacity-65">COMPETITOR</span>
                    <span className="font-title text-label-sm sm:text-title-sm">
                      Unassigned Seat
                    </span>
                  </div>
                  <div>
                    <SketchIcon
                      name="verified_user"
                      className="sm:hidden text-[18px] opacity-75 mb-0.5 block"
                      style={{ color: activeAccent }}
                    />
                    <span className="hidden sm:block font-mono text-mono-sm opacity-65">HONOR GATE</span>
                    <span className="font-title text-label-sm sm:text-title-sm">
                      Verified Tier
                    </span>
                  </div>
                  <div>
                    <SketchIcon
                      name="lock"
                      className="sm:hidden text-[18px] opacity-75 mb-0.5 block"
                      style={{ color: activeAccent }}
                    />
                    <span className="hidden sm:block font-mono text-mono-sm opacity-65">STAKE VAULT</span>
                    <span className="font-title text-label-sm sm:text-title-sm">
                      Escrow Ready
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Section V — Editorial Specification Sheet & Final Entry CTA */}
        <section
          id="specs"
          className="py-gutter-xl sm:py-section px-gutter-md lg:px-gutter-xl border-t border-black/15 dark:border-[#E5C17B]/20 scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto flex flex-col gap-gutter-md sm:gap-gutter-xl">
            <div>
              <span className="font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] uppercase tracking-widest">
                V · SYSTEM SPECIFICATIONS
              </span>
              <h2 className="font-display text-display-lg-mobile sm:text-display-lg mt-1">
                Architectural Parameters
              </h2>
            </div>

            {/* Mobile compact icon-led spec grid */}
            <div className="sm:hidden grid grid-cols-3 gap-2">
              {SYSTEM_SPEC_ITEMS.map((item) => (
                <div
                  key={item.tag}
                  title={`${item.title}: ${item.desc}`}
                  className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#11131C] p-3 flex flex-col items-center text-center gap-1.5"
                >
                  <SketchIcon
                    name={item.icon}
                    className="text-[20px] text-[#9A4306] dark:text-[#E5C17B]"
                  />
                  <span className="font-label text-label-sm leading-tight">{item.shortVal}</span>
                </div>
              ))}
            </div>

            {/* Desktop Tabular Specification Grid */}
            <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-px rounded-xl border border-black/10 dark:border-white/10 bg-black/10 dark:bg-[#E5C17B]/15 overflow-hidden">
              {SYSTEM_SPEC_ITEMS.map((item) => (
                <div
                  key={item.tag}
                  className="p-gutter-lg bg-white dark:bg-[#11131C]"
                >
                  <span className="block font-mono text-mono-sm text-[#9A4306] dark:text-[#E5C17B] mb-1">
                    {item.tag}
                  </span>
                  <h3 className="font-title text-title-md mb-1">{item.title}</h3>
                  <p className="font-body text-body-sm text-[#6E645A] dark:text-[#9CA3B8]">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Final Entry CTA Banner */}
            <div className="rounded-xl border border-black/15 dark:border-[#E5C17B]/20 bg-[#F3EFE7] dark:bg-[#171A26] p-gutter-lg sm:p-gutter-xl flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md sm:gap-gutter-lg text-center sm:text-left">
              <div>
                <h2 className="font-headline text-headline-md sm:font-display sm:text-display-lg">
                  Ready to enter the Arena?
                </h2>
                <p className="hidden sm:block font-body text-body-md text-[#6E645A] dark:text-[#9CA3B8] mt-1">
                  Initialize your competitor profile, configure your first blueprint, and lock your opening run.
                </p>
              </div>
              <div className="flex items-center justify-center gap-gutter-sm sm:gap-gutter-md w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  aria-label="Create Account"
                  title="Create Account"
                  className="w-12 h-12 sm:w-auto sm:h-auto sm:px-gutter-xl sm:py-3.5 rounded-full bg-[#1C1917] text-[#FAF7F2] dark:bg-[#E5C17B] dark:text-[#090A0F] inline-flex items-center justify-center gap-2 font-label text-label-md sm:text-label-lg hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <SketchIcon name="person_add" className="text-[22px] sm:text-[18px]" />
                  <span className="hidden sm:inline">Create Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  aria-label="Sign In"
                  title="Sign In"
                  className="w-12 h-12 sm:w-auto sm:h-auto sm:px-gutter-xl sm:py-3.5 rounded-full border border-black/15 dark:border-[#E5C17B]/20 bg-white dark:bg-[#11131C] inline-flex items-center justify-center gap-2 font-label text-label-md sm:text-label-lg hover:opacity-85 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <SketchIcon name="login" className="text-[22px] sm:text-[18px]" />
                  <span className="hidden sm:inline">Sign In</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

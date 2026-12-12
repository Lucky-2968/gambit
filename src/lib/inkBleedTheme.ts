import { flushSync } from 'react-dom';
import { ThemeMode } from '../types';

export interface InkBleedOrigin {
  x: number;
  y: number;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike;
};

interface CapillaryDroplet {
  angle: number;
  radialJitter: number;
  radius: number;
  elongation: number;
  phase: number;
}

const TRANSITION_DURATION_MS = 950;
const FALLBACK_DURATION_MS = 1000;
const POLYGON_VERTICES = 72;
const POLYGON_KEYFRAMES = 14;

let activeCleanup: (() => void) | null = null;
let transitionSeq = 0;

/**
 * Computes the screen-space origin `(x, y)` of the theme toggle interaction.
 */
export function resolveThemeOriginFromEvent(
  event?: {
    currentTarget?: EventTarget | null;
    clientX?: number;
    clientY?: number;
  } | null
): InkBleedOrigin {
  if (typeof window === 'undefined') {
    return { x: 0, y: 0 };
  }

  const target = event?.currentTarget;
  if (target instanceof HTMLElement) {
    const rect = target.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }

  if (
    event &&
    typeof event.clientX === 'number' &&
    typeof event.clientY === 'number' &&
    (event.clientX > 0 || event.clientY > 0)
  ) {
    return { x: event.clientX, y: event.clientY };
  }

  return {
    x: Math.max(window.innerWidth - 56, 32),
    y: 36,
  };
}

function cubicBezierEaseOut(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3.25);
}

function organicRadiusAt(
  baseRadius: number,
  angle: number,
  progress: number,
  seedA: number,
  seedB: number,
  amplitudeScale: number
): number {
  const wave =
    Math.sin(angle * 5 + seedA + progress * 1.6) * 0.48 +
    Math.cos(angle * 11 - seedB + progress * 2.3) * 0.32 +
    Math.sin(angle * 19 + seedA * 0.7 - progress * 1.1) * 0.2;
  const envelope = Math.sin(Math.min(1, progress) * Math.PI);
  const amplitude = (12 + envelope * 36) * amplitudeScale;
  return Math.max(0, baseRadius + wave * amplitude);
}

function buildInkPolygonKeyframes(
  cx: number,
  cy: number,
  endRadius: number,
  seedA: number,
  seedB: number
): string[] {
  const frames: string[] = [];

  for (let k = 0; k <= POLYGON_KEYFRAMES; k += 1) {
    const t = k / POLYGON_KEYFRAMES;
    const baseR = t * endRadius;
    const envelope = t === 0 || t === 1 ? 0 : Math.sin(t * Math.PI);
    const points: string[] = [];

    for (let i = 0; i < POLYGON_VERTICES; i += 1) {
      const angle = (i / POLYGON_VERTICES) * Math.PI * 2;
      const r =
        t === 0
          ? 0
          : t === 1
          ? endRadius + 48
          : organicRadiusAt(baseR, angle, t, seedA, seedB, 0.45 + envelope * 0.9);
      const px = (cx + Math.cos(angle) * r).toFixed(1);
      const py = (cy + Math.sin(angle) * r).toFixed(1);
      points.push(`${px}px ${py}px`);
    }

    frames.push(`polygon(${points.join(', ')})`);
  }

  return frames;
}

function createDroplets(count: number): CapillaryDroplet[] {
  const droplets: CapillaryDroplet[] = [];
  for (let i = 0; i < count; i += 1) {
    droplets.push({
      angle: (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.22,
      radialJitter: 4 + Math.random() * 24,
      radius: 1.6 + Math.random() * 4.4,
      elongation: 1.2 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return droplets;
}

function traceOrganicRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  progress: number,
  seedA: number,
  seedB: number,
  amplitudeScale: number,
  steps = 96
): void {
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    const r = organicRadiusAt(baseRadius, angle, progress, seedA, seedB, amplitudeScale);
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

function createInkOverlayCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  width: number;
  height: number;
} {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.inkBleedCanvas = 'true';
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  canvas.width = Math.max(1, Math.floor(width * dpr));
  canvas.height = Math.max(1, Math.floor(height * dpr));

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  document.body.appendChild(canvas);
  return { canvas, ctx, width, height };
}

function syncHtmlThemeClass(nextTheme: ThemeMode): void {
  const root = document.documentElement;
  if (nextTheme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

function getInkPalette(nextTheme: ThemeMode) {
  if (nextTheme === 'dark') {
    return {
      flood: '#0E0E0C',
      halo: 'rgba(217, 119, 6, 0.30)',
      droplet: 'rgba(18, 17, 14, 0.85)',
    };
  }
  return {
    flood: '#FAF7F2',
    halo: 'rgba(141, 75, 0, 0.22)',
    droplet: 'rgba(243, 233, 220, 0.88)',
  };
}

/**
 * Triggers a theme switch with an organic ink-bleed wavefront expanding from `origin`.
 * Uses the View Transitions API with a multi-harmonic organic polygon clipPath when supported,
 * and gracefully falls back to a two-phase organic canvas ink flood or instant switch under
 * `prefers-reduced-motion`.
 */
export function triggerInkBleedThemeChange({
  nextTheme,
  origin,
  applyTheme,
}: {
  nextTheme: ThemeMode;
  origin: InkBleedOrigin;
  applyTheme: (theme: ThemeMode) => void;
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    applyTheme(nextTheme);
    return;
  }

  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    syncHtmlThemeClass(nextTheme);
    applyTheme(nextTheme);
    return;
  }

  const seq = ++transitionSeq;
  const doc = document as DocumentWithViewTransition;
  const seedA = Math.random() * Math.PI * 2;
  const seedB = Math.random() * Math.PI * 2;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const x = Math.max(0, Math.min(vw, origin.x));
  const y = Math.max(0, Math.min(vh, origin.y));
  const endRadius =
    Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) + 84;

  if (typeof doc.startViewTransition === 'function') {
    let fallbackTimer = 0;
    let clipAnim: Animation | null = null;

    const cleanup = () => {
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      try {
        clipAnim?.cancel();
      } catch {
        // Ignore already-finished animation
      }
      document.documentElement.removeAttribute('data-theme-transitioning');
      if (activeCleanup === cleanup) {
        activeCleanup = null;
      }
    };
    activeCleanup = cleanup;

    // Pause CSS color transitions while taking the View Transition snapshot so
    // ::view-transition-new(root) captures final theme colors at frame 0.
    document.documentElement.setAttribute('data-theme-transitioning', 'true');

    let transition: ViewTransitionLike;
    try {
      transition = doc.startViewTransition(() => {
        syncHtmlThemeClass(nextTheme);
        flushSync(() => {
          applyTheme(nextTheme);
        });
      });
    } catch {
      cleanup();
      syncHtmlThemeClass(nextTheme);
      applyTheme(nextTheme);
      return;
    }

    const polygonFrames = buildInkPolygonKeyframes(x, y, endRadius, seedA, seedB);

    transition.ready
      .then(() => {
        if (seq !== transitionSeq) return;
        clipAnim = document.documentElement.animate(
          {
            clipPath: polygonFrames,
          },
          {
            duration: TRANSITION_DURATION_MS,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // ViewTransition skipped or interrupted; cleanup runs via finished/timeout
      });

    transition.finished.finally(() => {
      if (seq === transitionSeq) {
        cleanup();
      }
    });

    fallbackTimer = window.setTimeout(() => {
      if (seq === transitionSeq) {
        cleanup();
      }
    }, TRANSITION_DURATION_MS + 250);
    return;
  }

  // Fallback for browsers without document.startViewTransition:
  // Two-phase organic canvas ink flood + midpoint DOM theme flip.
  let rafId = 0;
  let switched = false;
  const palette = getInkPalette(nextTheme);
  const droplets = createDroplets(24);
  const { canvas, ctx, width, height } = createInkOverlayCanvas();

  const cleanup = () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    document.documentElement.removeAttribute('data-theme-transitioning');
    canvas.remove();
    if (activeCleanup === cleanup) {
      activeCleanup = null;
    }
  };
  activeCleanup = cleanup;

  if (!ctx) {
    syncHtmlThemeClass(nextTheme);
    applyTheme(nextTheme);
    cleanup();
    return;
  }

  const startTime = performance.now();
  const drawFallback = (now: number) => {
    if (seq !== transitionSeq) return;
    const elapsed = now - startTime;
    const t = Math.min(1, elapsed / FALLBACK_DURATION_MS);

    ctx.clearRect(0, 0, width, height);

    if (t <= 0.56) {
      const spreadT = cubicBezierEaseOut(t / 0.56);
      const radius = spreadT * endRadius;

      ctx.save();
      ctx.beginPath();
      traceOrganicRing(ctx, x, y, radius, spreadT, seedA, seedB, 1.0, 96);
      ctx.fillStyle = palette.flood;
      ctx.fill();

      ctx.lineWidth = 10;
      ctx.strokeStyle = palette.halo;
      ctx.stroke();

      for (const d of droplets) {
        const dr =
          organicRadiusAt(radius, d.angle, spreadT, seedA, seedB, 0.85) +
          d.radialJitter * (0.5 + 0.5 * Math.sin(spreadT * Math.PI + d.phase));
        if (dr < 8 || dr > endRadius) continue;
        const dx = x + Math.cos(d.angle) * dr;
        const dy = y + Math.sin(d.angle) * dr;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(d.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, d.radius * d.elongation, d.radius * 0.78, 0, 0, Math.PI * 2);
        ctx.fillStyle = palette.droplet;
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    } else {
      if (!switched) {
        switched = true;
        document.documentElement.setAttribute('data-theme-transitioning', 'true');
        syncHtmlThemeClass(nextTheme);
        flushSync(() => {
          applyTheme(nextTheme);
        });
        window.requestAnimationFrame(() => {
          document.documentElement.removeAttribute('data-theme-transitioning');
        });
      }
      const dissolveT = (t - 0.56) / 0.44;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - cubicBezierEaseOut(dissolveT));
      ctx.fillStyle = palette.flood;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    if (t < 1) {
      rafId = window.requestAnimationFrame(drawFallback);
    } else {
      if (!switched) {
        syncHtmlThemeClass(nextTheme);
        applyTheme(nextTheme);
      }
      cleanup();
    }
  };

  rafId = window.requestAnimationFrame(drawFallback);
}

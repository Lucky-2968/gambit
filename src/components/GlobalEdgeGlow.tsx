import { useEffect } from 'react';

const EDGE_GLOW_SELECTOR = [
  'main article',
  '[data-glass-surface="card"]',
  '[data-glass-surface="popover"]',
  '[data-edge-glow]',
  '.card-nav__panel',
  '.bottom-dock-glass',
  'header button',
  'main article .rounded-md.border',
].join(', ');

const GLOW_RADIUS = 280;

interface WaveState {
  el: HTMLElement;
  start: number;
  maxRadius: number;
}

export function GlobalEdgeGlow() {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduceMotion) return undefined;

    let rafId = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = false;
    const activeEls = new Set<HTMLElement>();
    const waves = new Map<HTMLElement, WaveState>();

    const clearElement = (el: HTMLElement) => {
      el.style.setProperty('--eg-near', '0');
      el.style.setProperty('--eg-hot', '0');
    };

    const tick = (now: number) => {
      rafId = 0;

      // Update active border click waves
      if (waves.size > 0) {
        waves.forEach((wave, el) => {
          const elapsed = now - wave.start;
          const duration = 640;
          if (elapsed >= duration) {
            el.style.setProperty('--eg-wa', '0');
            el.style.setProperty('--eg-wr', '0px');
            waves.delete(el);
          } else {
            const t = elapsed / duration;
            const eased = 1 - Math.pow(1 - t, 3);
            const alpha = Math.max(0, 1 - t);
            el.style.setProperty('--eg-wr', `${(eased * wave.maxRadius).toFixed(1)}px`);
            el.style.setProperty('--eg-wa', alpha.toFixed(3));
          }
        });
      }

      if (pointerActive) {
        const nodes = document.querySelectorAll<HTMLElement>(EDGE_GLOW_SELECTOR);
        const nextActive = new Set<HTMLElement>();

        for (let i = 0; i < nodes.length; i++) {
          const el = nodes[i];
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;

          // Quick bounding reject before Math.hypot
          if (
            pointerX < rect.left - GLOW_RADIUS ||
            pointerX > rect.right + GLOW_RADIUS ||
            pointerY < rect.top - GLOW_RADIUS ||
            pointerY > rect.bottom + GLOW_RADIUS
          ) {
            continue;
          }

          const clampedX = Math.min(rect.right, Math.max(rect.left, pointerX));
          const clampedY = Math.min(rect.bottom, Math.max(rect.top, pointerY));
          const dist = Math.hypot(pointerX - clampedX, pointerY - clampedY);

          if (dist < GLOW_RADIUS) {
            const near = Math.pow(1 - dist / GLOW_RADIUS, 1.35);
            const inside = dist === 0;
            el.style.setProperty('--eg-x', `${(pointerX - rect.left).toFixed(1)}px`);
            el.style.setProperty('--eg-y', `${(pointerY - rect.top).toFixed(1)}px`);
            el.style.setProperty('--eg-near', near.toFixed(3));
            el.style.setProperty('--eg-hot', inside ? '1' : (near * 0.35).toFixed(3));
            nextActive.add(el);
          }
        }

        // Clear any elements that moved out of proximity
        activeEls.forEach((el) => {
          if (!nextActive.has(el)) {
            clearElement(el);
          }
        });
        activeEls.clear();
        nextActive.forEach((el) => activeEls.add(el));
      } else if (activeEls.size > 0) {
        activeEls.forEach(clearElement);
        activeEls.clear();
      }

      if (waves.size > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      pointerActive = true;
      schedule();
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(EDGE_GLOW_SELECTOR) : null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const lx = event.clientX - rect.left;
      const ly = event.clientY - rect.top;
      const maxRadius = Math.hypot(
        Math.max(lx, rect.width - lx),
        Math.max(ly, rect.height - ly)
      ) + 40;

      target.style.setProperty('--eg-wx', `${lx.toFixed(1)}px`);
      target.style.setProperty('--eg-wy', `${ly.toFixed(1)}px`);
      target.style.setProperty('--eg-wr', '0px');
      target.style.setProperty('--eg-wa', '1');
      waves.set(target, { el: target, start: performance.now(), maxRadius });
      schedule();
    };

    const onPointerLeave = () => {
      pointerActive = false;
      schedule();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave, { passive: true });
    window.addEventListener('blur', onPointerLeave);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      activeEls.forEach(clearElement);
    };
  }, []);

  return null;
}

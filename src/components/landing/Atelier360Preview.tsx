import React, { useEffect, useRef } from 'react';

export type AtelierSurfaceFinish = 'obsidian-dusk' | 'warm-stone' | 'rose-glass';
export type AtelierAccentMode = 'champagne-gold' | 'signal-violet' | 'emerald-lock';

interface Atelier360PreviewProps {
  surfaceFinish: AtelierSurfaceFinish;
  accentMode: AtelierAccentMode;
  rotationDeg: number;
  tiltDeg: number;
  onRotateChange: (nextDeg: number, nextTiltDeg: number) => void;
  className?: string;
}

interface Pt3D {
  x: number;
  y: number;
  z: number;
}

interface FacePoly {
  pts: { x: number; y: number }[];
  depth: number;
  normalZ: number;
  shade: number;
  isAccentBand: boolean;
}

function rotatePt(p: Pt3D, rx: number, ry: number): Pt3D {
  // Yaw around Y
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x1 = p.x * cy + p.z * sy;
  const y1 = p.y;
  const z1 = -p.x * sy + p.z * cy;

  // Pitch around X
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  return {
    x: x1,
    y: y1 * cx - z1 * sx,
    z: y1 * sx + z1 * cx,
  };
}

function projectPt(p: Pt3D, cx: number, cy: number, scale: number, fov = 520) {
  const f = fov / Math.max(140, fov + p.z);
  return { x: cx + p.x * scale * f, y: cy + p.y * scale * f, z: p.z, f };
}

const SURFACE_PALETTES: Record<
  AtelierSurfaceFinish,
  {
    bgTop: string;
    bgBottom: string;
    hullBase: [number, number, number];
    hullRim: [number, number, number];
    wireStroke: string;
    labelText: string;
    isLightSurface: boolean;
  }
> = {
  'obsidian-dusk': {
    bgTop: '#161714',
    bgBottom: '#0B0B0A',
    hullBase: [28, 29, 26],
    hullRim: [74, 70, 62],
    wireStroke: 'rgba(229, 226, 221, 0.16)',
    labelText: '#E5E2DD',
    isLightSurface: false,
  },
  'warm-stone': {
    bgTop: '#EFECE6',
    bgBottom: '#DED7CB',
    hullBase: [224, 217, 206],
    hullRim: [252, 249, 244],
    wireStroke: 'rgba(28, 25, 23, 0.16)',
    labelText: '#1C1917',
    isLightSurface: true,
  },
  'rose-glass': {
    bgTop: '#241B1E',
    bgBottom: '#130E10',
    hullBase: [74, 48, 56],
    hullRim: [158, 108, 122],
    wireStroke: 'rgba(244, 214, 222, 0.2)',
    labelText: '#F5E9EC',
    isLightSurface: false,
  },
};

const ACCENT_PALETTES: Record<
  AtelierAccentMode,
  {
    hex: string;
    rgb: [number, number, number];
    glow: string;
  }
> = {
  'champagne-gold': {
    hex: '#E6B873',
    rgb: [230, 184, 115],
    glow: 'rgba(230, 184, 115, 0.26)',
  },
  'signal-violet': {
    hex: '#B388FF',
    rgb: [179, 136, 255],
    glow: 'rgba(179, 136, 255, 0.26)',
  },
  'emerald-lock': {
    hex: '#34D399',
    rgb: [52, 211, 153],
    glow: 'rgba(52, 211, 153, 0.24)',
  },
};

export const Atelier360Preview: React.FC<Atelier360PreviewProps> = ({
  surfaceFinish,
  accentMode,
  rotationDeg,
  tiltDeg,
  onRotateChange,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ surfaceFinish, accentMode, rotationDeg, tiltDeg });
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    startRot: number;
    startTilt: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    startRot: rotationDeg,
    startTilt: tiltDeg,
  });

  useEffect(() => {
    propsRef.current = { surfaceFinish, accentMode, rotationDeg, tiltDeg };
  }, [surfaceFinish, accentMode, rotationDeg, tiltDeg]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = !!mq?.matches;

    let rafId = 0;
    let width = container.clientWidth || 560;
    let height = container.clientHeight || 380;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(260, container.clientWidth);
      height = Math.max(240, container.clientHeight);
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
    let smoothYaw = (rotationDeg * Math.PI) / 180;
    let smoothPitch = (tiltDeg * Math.PI) / 180;

    // Build architectural faceted prism / Vault Citadel geometry (stacked chamfered octagonal spire)
    const sides = 8;
    const rings = [
      { y: -88, r: 22 },
      { y: -62, r: 52 },
      { y: -12, r: 74 },
      { y: 12, r: 74 },
      { y: 62, r: 52 },
      { y: 88, r: 22 },
    ];

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reducedMotion) elapsed += dt;

      const { surfaceFinish: surf, accentMode: acc, rotationDeg: rDeg, tiltDeg: tDeg } =
        propsRef.current;
      const surfPal = SURFACE_PALETTES[surf];
      const accPal = ACCENT_PALETTES[acc];

      const targetYaw = (rDeg * Math.PI) / 180;
      const targetPitch = (tDeg * Math.PI) / 180;
      smoothYaw += (targetYaw - smoothYaw) * 0.14;
      smoothPitch += (targetPitch - smoothPitch) * 0.14;

      const cx = width * 0.5;
      const cy = height * 0.49;
      const unit = Math.min(width, height) * 0.0029;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Studio Stage Backdrop Gradient responding to live Surface Finish
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, surfPal.bgTop);
      bg.addColorStop(1, surfPal.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Ambient spotlight aura behind 360 Vault Citadel
      const spotlight = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.min(width, height) * 0.52);
      spotlight.addColorStop(0, accPal.glow);
      spotlight.addColorStop(0.55, surfPal.isLightSurface ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.03)');
      spotlight.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spotlight;
      ctx.fillRect(0, 0, width, height);

      // 2. Floor 360° Turntable Calibration Ring
      ctx.save();
      const baseRingY = cy + 106 * unit;
      const rxRing = 128 * unit;
      const ryRing = 28 * unit;
      ctx.beginPath();
      ctx.ellipse(cx, baseRingY, rxRing, ryRing, 0, 0, Math.PI * 2);
      ctx.strokeStyle = surfPal.wireStroke;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Active degree ticks around the 360° turntable
      for (let t = 0; t < 24; t++) {
        const a = (t / 24) * Math.PI * 2 + smoothYaw;
        const inner = 0.92;
        const outer = t % 6 === 0 ? 1.07 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rxRing * inner, baseRingY + Math.sin(a) * ryRing * inner);
        ctx.lineTo(cx + Math.cos(a) * rxRing * outer, baseRingY + Math.sin(a) * ryRing * outer);
        ctx.strokeStyle = t % 6 === 0 ? accPal.hex : surfPal.wireStroke;
        ctx.lineWidth = t % 6 === 0 ? 1.3 : 0.75;
        ctx.stroke();
      }
      ctx.restore();

      // 3. Project & Depth-Sort Architectural Vault Monolith Faces
      const floatY = reducedMotion ? 0 : Math.sin(elapsed * 1.4) * 3.5;
      const grid: { p3: Pt3D; pr: ReturnType<typeof projectPt> }[][] = rings.map((ring) => {
        const pts: { p3: Pt3D; pr: ReturnType<typeof projectPt> }[] = [];
        for (let s = 0; s < sides; s++) {
          const a = (s / sides) * Math.PI * 2 + Math.PI / sides;
          const p3 = rotatePt(
            { x: Math.cos(a) * ring.r, y: ring.y + floatY, z: Math.sin(a) * ring.r },
            smoothPitch,
            smoothYaw
          );
          pts.push({ p3, pr: projectPt(p3, cx, cy, unit) });
        }
        return pts;
      });

      const faces: FacePoly[] = [];
      for (let r = 0; r < rings.length - 1; r++) {
        const isAccentBand = r === 2; // Central waist belt lock band
        for (let s = 0; s < sides; s++) {
          const next = (s + 1) % sides;
          const a = grid[r][s];
          const b = grid[r][next];
          const c = grid[r + 1][next];
          const d = grid[r + 1][s];

          // Compute face normal for lighting
          const v1 = { x: b.p3.x - a.p3.x, y: b.p3.y - a.p3.y, z: b.p3.z - a.p3.z };
          const v2 = { x: d.p3.x - a.p3.x, y: d.p3.y - a.p3.y, z: d.p3.z - a.p3.z };
          const nx = v1.y * v2.z - v1.z * v2.y;
          const ny = v1.z * v2.x - v1.x * v2.z;
          const nz = v1.x * v2.y - v1.y * v2.x;
          const len = Math.hypot(nx, ny, nz) || 1;
          // Light source from upper-right-front
          const lightDot = Math.max(0, (nx / len) * 0.45 + (ny / len) * -0.45 + (nz / len) * 0.77);

          faces.push({
            pts: [a.pr, b.pr, c.pr, d.pr],
            depth: (a.p3.z + b.p3.z + c.p3.z + d.p3.z) * 0.25,
            normalZ: nz / len,
            shade: lightDot,
            isAccentBand,
          });
        }
      }

      // Top & bottom cap polygons
      for (const capIdx of [0, rings.length - 1]) {
        const pts = grid[capIdx].map((v) => v.pr);
        const avgZ = grid[capIdx].reduce((sum, v) => sum + v.p3.z, 0) / sides;
        faces.push({
          pts,
          depth: avgZ,
          normalZ: capIdx === 0 ? 0.5 : -0.5,
          shade: capIdx === 0 ? 0.75 : 0.25,
          isAccentBand: false,
        });
      }

      faces.sort((f1, f2) => f2.depth - f1.depth);

      for (const f of faces) {
        ctx.beginPath();
        ctx.moveTo(f.pts[0].x, f.pts[0].y);
        for (let k = 1; k < f.pts.length; k++) {
          ctx.lineTo(f.pts[k].x, f.pts[k].y);
        }
        ctx.closePath();

        if (f.isAccentBand) {
          const [ar, ag, ab] = accPal.rgb;
          const lum = 0.45 + f.shade * 0.55;
          ctx.fillStyle = `rgba(${Math.round(ar * lum)}, ${Math.round(ag * lum)}, ${Math.round(
            ab * lum
          )}, ${surf === 'rose-glass' ? 0.85 : 0.94})`;
          ctx.fill();
          ctx.strokeStyle = accPal.hex;
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          const [br, bgc, bb] = surfPal.hullBase;
          const [rr, rg, rb] = surfPal.hullRim;
          const mix = f.shade;
          const colR = Math.round(br + (rr - br) * mix);
          const colG = Math.round(bgc + (rg - bgc) * mix);
          const colB = Math.round(bb + (rb - bb) * mix);
          ctx.fillStyle = `rgba(${colR}, ${colG}, ${colB}, ${surf === 'rose-glass' ? 0.72 : 0.92})`;
          ctx.fill();
          ctx.strokeStyle = surfPal.wireStroke;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }

      // 4. Outer Floating Precision Chrono-Gimbal Ring in Active Accent
      ctx.beginPath();
      const gimbalSegs = 64;
      for (let i = 0; i <= gimbalSegs; i++) {
        const a = (i / gimbalSegs) * Math.PI * 2;
        const p3 = rotatePt(
          {
            x: Math.cos(a) * 102,
            y: Math.sin(a) * 24 + floatY,
            z: Math.sin(a) * 98,
          },
          smoothPitch * 0.7 + 0.18,
          smoothYaw + (reducedMotion ? 0 : elapsed * 0.25)
        );
        const pr = projectPt(p3, cx, cy, unit);
        if (i === 0) ctx.moveTo(pr.x, pr.y);
        else ctx.lineTo(pr.x, pr.y);
      }
      ctx.strokeStyle = accPal.hex;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Cardinal verification beacon gliding along gimbal ring
      const beaconA = reducedMotion ? 0.8 : elapsed * 0.85;
      const bp3 = rotatePt(
        {
          x: Math.cos(beaconA) * 102,
          y: Math.sin(beaconA) * 24 + floatY,
          z: Math.sin(beaconA) * 98,
        },
        smoothPitch * 0.7 + 0.18,
        smoothYaw + (reducedMotion ? 0 : elapsed * 0.25)
      );
      const bpr = projectPt(bp3, cx, cy, unit);
      ctx.beginPath();
      ctx.arc(bpr.x, bpr.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = accPal.hex;
      ctx.fill();

      // Subtle azimuth & inclination telemetry readout stamped cleanly inside viewport corner
      ctx.font = '500 10px "Spline Sans Mono", monospace';
      ctx.fillStyle = surfPal.labelText;
      ctx.globalAlpha = 0.72;
      ctx.textAlign = 'left';
      ctx.fillText(
        `AZIMUTH ${Math.round(((rDeg % 360) + 360) % 360)}° · PITCH ${Math.round(tDeg)}°`,
        16,
        height - 16
      );
      ctx.textAlign = 'right';
      ctx.fillText('DRAG TO INSPECT 360°', width - 16, height - 16);
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mq?.removeEventListener?.('change', onMotionChange);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      startRot: rotationDeg,
      startTilt: tiltDeg,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextRot = (dragRef.current.startRot + dx * 0.65 + 360) % 360;
    const nextTilt = Math.max(-28, Math.min(34, dragRef.current.startTilt + dy * 0.25));
    onRotateChange(Math.round(nextRot), Math.round(nextTilt));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.dragging) {
      dragRef.current.dragging = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full h-full cursor-grab active:cursor-grabbing select-none touch-none ${className}`}
      aria-label="Interactive 360-degree Gambit Vault and Arena Atelier preview"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

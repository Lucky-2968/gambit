import React, { useCallback, useEffect, useRef } from 'react';
import { ThemeMode } from '../types';
import { SketchIcon } from './SketchIcon';

interface ReflectiveCardProps {
  theme: ThemeMode;
  name?: string;
  handle?: string;
  seatLabel?: string;
  licenseNumber?: string;
  levelLabel?: string;
}

export const ReflectiveCard: React.FC<ReflectiveCardProps> = ({
  theme,
  name = 'Member',
  handle = '@member',
  seatLabel = 'Level 1 • 0 EXP',
  licenseNumber = 'GB-0001',
  levelLabel = 'Initiate Division',
}) => {
  const rootRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({
    px: 0,
    py: 0,
    glare: 0.25,
    themeVal: theme === 'light' ? 1.0 : 0.0,
    drawFn: null as (() => void) | null,
  });

  useEffect(() => {
    stateRef.current.themeVal = theme === 'light' ? 1.0 : 0.0;
    stateRef.current.drawFn?.();
  }, [theme]);

  useEffect(() => {
    const body = bodyRef.current;
    const canvas = canvasRef.current;
    if (!body || !canvas) return;

    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true });
    if (!gl) return;

    const VS = `#version 300 es
    in vec2 aPosition;
    out vec2 vUv;
    void main(){
      vUv = aPosition * 0.5 + 0.5;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }`;

    const FS = `#version 300 es
    precision highp float;
    in vec2 vUv;
    out vec4 fragColor;
    uniform vec2 uSize;
    uniform vec2 uPointer;
    uniform float uGlare;
    uniform float uTheme;
    void main(){
      vec2 p = (vUv - 0.5) * uSize;
      float grain = fract(sin(dot(floor(vec2(p.x * 0.05, p.y * 1.2)), vec2(12.9898, 78.233))) * 43758.5453) * mix(0.03, 0.04, uTheme);
      vec2 toP = (uPointer - p) / 140.0;
      float glare = exp(-dot(toP, toP) * 1.4) * uGlare;
      float sweep = exp(-pow((vUv.x * 0.6 + vUv.y * 0.4) - 0.55, 2.0) * 18.0) * mix(0.14, 0.18, uTheme);
      vec3 base = mix(vec3(0.11, 0.105, 0.10), vec3(0.92, 0.90, 0.87), uTheme);
      vec3 sheenTint = mix(vec3(1.0, 0.85, 0.68), vec3(1.0, 0.95, 0.88), uTheme);
      vec3 col = base + sheenTint * (glare * 0.35 + sweep) + grain;
      fragColor = vec4(col, 1.0);
    }`;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return;

    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPosition');
    gl.linkProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const uSizeLoc = gl.getUniformLocation(prog, 'uSize');
    const uPointerLoc = gl.getUniformLocation(prog, 'uPointer');
    const uGlareLoc = gl.getUniformLocation(prog, 'uGlare');
    const uThemeLoc = gl.getUniformLocation(prog, 'uTheme');

    const draw = () => {
      if (!body || !canvas) return;
      canvas.width = Math.max(1, body.offsetWidth);
      canvas.height = Math.max(1, body.offsetHeight);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      gl.uniform2f(uSizeLoc, canvas.width, canvas.height);
      gl.uniform2f(uPointerLoc, stateRef.current.px, stateRef.current.py);
      gl.uniform1f(uGlareLoc, stateRef.current.glare);
      gl.uniform1f(uThemeLoc, stateRef.current.themeVal);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    stateRef.current.drawFn = draw;
    draw();

    const ro = new ResizeObserver(() => draw());
    ro.observe(body);

    return () => {
      stateRef.current.drawFn = null;
      ro.disconnect();
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const rc = rootRef.current;
    if (!rc) return;
    const r = rc.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    stateRef.current.px = nx * r.width * 0.5;
    stateRef.current.py = -ny * r.height * 0.5;
    stateRef.current.glare = 0.7;
    rc.style.setProperty('--rc-rotate-x', `${(-ny * 8).toFixed(2)}deg`);
    rc.style.setProperty('--rc-rotate-y', `${(nx * 8).toFixed(2)}deg`);
    stateRef.current.drawFn?.();
  }, []);

  const handlePointerLeave = useCallback(() => {
    const rc = rootRef.current;
    if (!rc) return;
    stateRef.current.glare = 0.25;
    rc.style.setProperty('--rc-rotate-x', '0deg');
    rc.style.setProperty('--rc-rotate-y', '0deg');
    stateRef.current.drawFn?.();
  }, []);

  return (
    <section
      ref={rootRef}
      className="reflective-card"
      data-theme={theme}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Verified Competitor License"
    >
      <div ref={bodyRef} className="reflective-card__body">
        <canvas ref={canvasRef} className="reflective-card__canvas" aria-hidden="true" />
        <div className="reflective-card__content">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-label text-label-md">
              <SketchIcon name="verified" className="text-title-sm" />
              <span className="hidden lg:inline">Verified Competitor</span>
              <span className="lg:hidden">Verified</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm opacity-80">
              <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
              {levelLabel}
            </span>
          </div>

          <div className="mt-auto">
            <h3 className="font-headline text-headline-md">{name}</h3>
            <p className="font-body text-body-sm opacity-85">
              {handle} • {seatLabel}
            </p>
          </div>

          <div className="flex items-end justify-between mt-3 lg:mt-4 pt-2 lg:pt-3 border-t border-light-outline-variant/40 dark:border-dark-outline-variant">
            <div>
              <span className="block font-label text-label-sm opacity-65">ARENA LICENSE</span>
              <span className="font-mono text-mono-sm tabular-nums">{licenseNumber}</span>
            </div>
            <span className="w-9 h-9 lg:w-10 lg:h-10 rounded-md bg-light-surface-container-lowest/80 dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center">
              <SketchIcon name="fingerprint" className="text-title-sm lg:text-title-md" />
            </span>
          </div>
        </div>
        <span className="reflective-card__rim" />
      </div>
    </section>
  );
};

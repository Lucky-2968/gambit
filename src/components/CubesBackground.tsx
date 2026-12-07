import React, { useEffect, useRef } from 'react';
import { ThemeMode } from '../types';

interface CubesBackgroundProps {
  theme: ThemeMode;
}

function hexRgb(h: string): [number, number, number] {
  return [
    parseInt(h.slice(1, 3), 16) / 255,
    parseInt(h.slice(3, 5), 16) / 255,
    parseInt(h.slice(5, 7), 16) / 255,
  ];
}

export const CubesBackground: React.FC<CubesBackgroundProps> = ({ theme }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorsRef = useRef({
    face: hexRgb(theme === 'dark' ? '#131411' : '#FAF7F2'),
    edge: hexRgb(theme === 'dark' ? '#2A2A27' : '#E5DDD0'),
    ripple: hexRgb('#D97706'),
  });

  useEffect(() => {
    colorsRef.current = {
      face: hexRgb(theme === 'dark' ? '#131411' : '#FAF7F2'),
      edge: hexRgb(theme === 'dark' ? '#2A2A27' : '#E5DDD0'),
      ripple: hexRgb('#D97706'),
    };
  }, [theme]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: true,
    });
    if (!gl) return;

    const VS = `#version 300 es
    in vec3 aPosition; in vec3 aNormal; in vec2 aUv; in vec2 aCenter; in vec4 aRotation; in vec2 aState;
    uniform mat4 uProjection; uniform float uSize; out vec3 vNormal; out vec2 vUv; out float vFlash;
    vec3 turn(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
    void main(){
      vec3 local = turn(aRotation, aPosition * uSize * aState.y);
      vNormal = turn(aRotation, aNormal);
      vUv = aUv;
      vFlash = aState.x;
      gl_Position = uProjection * vec4(vec3(aCenter, 0.0) + local, 1.0);
    }`;

    const FS = `#version 300 es
    precision highp float; in vec3 vNormal; in vec2 vUv; in float vFlash;
    uniform vec3 uFace; uniform vec3 uEdge; uniform vec3 uRipple; uniform vec3 uLight; uniform float uShading; uniform float uEdgeWidth;
    out vec4 outColor;
    void main(){
      vec2 span = max(fwidth(vUv), vec2(0.00001));
      vec2 border = min(vUv, 1.0 - vUv) / span;
      float dist = min(border.x, border.y);
      float cover = 1.0 - smoothstep(uEdgeWidth * 0.5 - 0.5, uEdgeWidth * 0.5 + 0.5, dist);
      vec3 n = normalize(vNormal);
      cover *= smoothstep(0.06, 0.28, abs(n.z));
      float side = clamp(1.0 - n.z, 0.0, 1.0);
      float toward = clamp(0.6 + 0.6 * dot(normalize(n.xy + vec2(0.00001)), normalize(uLight.xy)), 0.0, 1.0);
      vec3 face = mix(uFace, uEdge, side * mix(0.12, 0.42, toward) * uShading);
      face = mix(face, uRipple, vFlash * 0.22);
      vec3 edge = mix(uEdge, uRipple, vFlash);
      outColor = vec4(mix(face, edge, cover), 1.0);
    }`;

    const compileShader = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VS);
    const fs = compileShader(gl.FRAGMENT_SHADER, FS);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return;

    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    ['aPosition', 'aNormal', 'aUv', 'aCenter', 'aRotation', 'aState'].forEach((n, i) =>
      gl.bindAttribLocation(prog, i, n)
    );
    gl.linkProgram(prog);

    const FACES = [
      [0, 0, 1, 1, 0, 0, 0, 1, 0],
      [0, 0, -1, -1, 0, 0, 0, 1, 0],
      [1, 0, 0, 0, 0, -1, 0, 1, 0],
      [-1, 0, 0, 0, 0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 0, 0, 0, -1],
      [0, -1, 0, 1, 0, 0, 0, 0, 1],
    ];
    const verts: number[] = [];
    const idxs: number[] = [];
    FACES.forEach(([nx, ny, nz, ux, uy, uz, vx, vy, vz], f) => {
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ].forEach(([u, v]) =>
        verts.push(
          nx * 0.5 + (u - 0.5) * ux + (v - 0.5) * vx,
          ny * 0.5 + (u - 0.5) * uy + (v - 0.5) * vy,
          nz * 0.5 + (u - 0.5) * uz + (v - 0.5) * vz,
          nx,
          ny,
          nz,
          u,
          v
        )
      );
      const b = f * 4;
      idxs.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);

    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idxs), gl.STATIC_DRAW);

    const instB = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instB);
    [
      [3, 2, 0],
      [4, 4, 8],
      [5, 2, 24],
    ].forEach(([l, s, o]) => {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, s, gl.FLOAT, false, 32, o);
      gl.vertexAttribDivisor(l, 1);
    });

    let cols = 1;
    let rows = 1;
    let count = 1;
    let cellSize = 68;
    let rx = new Float32Array(count);
    let ry = new Float32Array(count);
    let wx = new Float32Array(count);
    let wy = new Float32Array(count);
    let glow = new Float32Array(count);
    let instances = new Float32Array(count * 8);

    const ptr = { x: 0, y: 0, inside: false };
    const cur = { x: 0, y: 0 };
    const rings: Array<{ x: number; y: number; born: number }> = [];
    let clk = 0;
    let last = 0;
    let rafId = 0;

    const uProjectionLoc = gl.getUniformLocation(prog, 'uProjection');
    const uSizeLoc = gl.getUniformLocation(prog, 'uSize');
    const uFaceLoc = gl.getUniformLocation(prog, 'uFace');
    const uEdgeLoc = gl.getUniformLocation(prog, 'uEdge');
    const uRippleLoc = gl.getUniformLocation(prog, 'uRipple');
    const uLightLoc = gl.getUniformLocation(prog, 'uLight');
    const uShadingLoc = gl.getUniformLocation(prog, 'uShading');
    const uEdgeWidthLoc = gl.getUniformLocation(prog, 'uEdgeWidth');

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const w = Math.max(1, root.clientWidth);
      const h = Math.max(1, root.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));

      // Keep crisp square cubes while covering 100% of width and height end-to-end
      cellSize = Math.max(54, Math.min(82, Math.min(w, h) / 11));
      const nextCols = Math.ceil(w / cellSize) + 2;
      const nextRows = Math.ceil(h / cellSize) + 2;
      if (nextCols !== cols || nextRows !== rows) {
        cols = nextCols;
        rows = nextRows;
        count = cols * rows;
        rx = new Float32Array(count);
        ry = new Float32Array(count);
        wx = new Float32Array(count);
        wy = new Float32Array(count);
        glow = new Float32Array(count);
        instances = new Float32Array(count * 8);
      }
    };
    resize();

    const onPointerMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      ptr.x = e.clientX - r.left;
      ptr.y = e.clientY - r.top;
      ptr.inside = true;
    };

    const onPointerDown = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      rings.push({
        x: (e.clientX - r.left - r.width / 2) / cellSize,
        y: (r.height / 2 - (e.clientY - r.top)) / cellSize,
        born: clk,
      });
      if (rings.length > 8) rings.shift();
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (!prefersReducedMotion) {
        clk += dt;
      }
      const w = Math.max(1, root.clientWidth);
      const h = Math.max(1, root.clientHeight);
      const scale = cellSize;
      let gx = Math.sin(clk * 0.37) * cols * 0.35;
      let gy = Math.sin(clk * 0.53 + 1.2) * rows * 0.35;
      if (ptr.inside && !prefersReducedMotion) {
        gx = (ptr.x - w / 2) / scale;
        gy = (h / 2 - ptr.y) / scale;
      }
      cur.x += (gx - cur.x) * (1 - Math.exp(-dt * 8));
      cur.y += (gy - cur.y) * (1 - Math.exp(-dt * 8));

      const centerX = (cols - 1) / 2;
      const centerY = (rows - 1) / 2;
      const rippleDecaySpan = Math.max(cols, rows) * 0.65;
      for (let i = 0; i < count; i++) {
        const cx = (i % cols) - centerX;
        const cy = centerY - Math.floor(i / cols);
        const dx = cx - cur.x;
        const dy = cy - cur.y;
        const d = Math.hypot(dx, dy);
        const t = d / 3.2;
        const falloff = t < 1 ? (1 - t * t) * (1 - t * t) : 0;
        const tilt = prefersReducedMotion ? 0 : (32 * Math.PI / 180) * falloff * (d / Math.hypot(d, 0.8));
        const tx = d > 0.001 ? (dy / d) * tilt : 0;
        const ty = d > 0.001 ? (-dx / d) * tilt : 0;
        glow[i] *= Math.exp(-dt * 3.2);
        for (let k = rings.length - 1; k >= 0; k--) {
          const reach = Math.hypot(cx - rings[k].x, cy - rings[k].y);
          const rn = (clk - rings[k].born) * 9;
          if (reach <= rn && reach > rn - 9 * dt && reach > 0.001) {
            glow[i] = Math.max(glow[i], Math.exp(-reach / rippleDecaySpan));
          }
          if (clk - rings[k].born > 4.5) {
            rings.splice(k, 1);
          }
        }
        wx[i] += (160 * (tx - rx[i]) - 15 * wx[i]) * dt;
        wy[i] += (160 * (ty - ry[i]) - 15 * wy[i]) * dt;
        rx[i] += wx[i] * dt;
        ry[i] += wy[i] * dt;
        const ang = Math.hypot(rx[i], ry[i]);
        const s = ang > 0.0001 ? Math.sin(ang / 2) / ang : 0;
        const b = i * 8;
        instances[b] = cx;
        instances[b + 1] = cy;
        instances[b + 2] = rx[i] * s;
        instances[b + 3] = ry[i] * s;
        instances[b + 4] = 0;
        instances[b + 5] = Math.cos(ang / 2);
        instances[b + 6] = glow[i];
        instances[b + 7] = 1;
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instB);
      gl.bufferData(gl.ARRAY_BUFFER, instances, gl.DYNAMIC_DRAW);

      const hw = w / 2 / scale;
      const hh = h / 2 / scale;
      const dep = Math.max(hw, hh) * 4 + 4;
      gl.uniformMatrix4fv(
        uProjectionLoc,
        false,
        new Float32Array([1 / hw, 0, 0, 0, 0, 1 / hh, 0, 0, 0, 0, -1 / dep, 0, 0, 0, 0, 1])
      );
      gl.uniform1f(uSizeLoc, 0.82);
      gl.uniform3fv(uFaceLoc, colorsRef.current.face);
      gl.uniform3fv(uEdgeLoc, colorsRef.current.edge);
      gl.uniform3fv(uRippleLoc, colorsRef.current.ripple);
      gl.uniform3f(uLightLoc, -0.42, 0.55, 0.72);
      gl.uniform1f(uShadingLoc, 0.55);
      gl.uniform1f(uEdgeWidthLoc, 1.2);

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, count);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      gl.deleteBuffer(vb);
      gl.deleteBuffer(ib);
      gl.deleteBuffer(instB);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <div ref={rootRef} id="cubes-bg" className="cubes-bg" aria-hidden="true">
      <canvas ref={canvasRef} className="cubes-canvas" />
    </div>
  );
};

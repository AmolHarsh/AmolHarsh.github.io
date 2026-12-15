"use client";

import { useEffect, useRef } from "react";

/**
 * Decorative background: gradient descent running live on a loss landscape.
 *
 * The landscape is the site's point cloud seen in perspective: a lit mesh of
 * points with real relief, contour lines and the valleys tinted. A ball
 * descends with momentum, leaving a dotted trail. Each run draws its own
 * learning rate and momentum, so some runs settle in a minimum (the global one
 * or a local one, marked with a ring) and others oscillate, crawl or fly off;
 * then a new ball starts elsewhere. A small readout shows the settings, the
 * step, the loss and the outcome. The valleys sit toward the screen edges so,
 * on desktop, the descent plays out beside the content column.
 *
 * One canvas, ~40 fps, point count capped. Colors come from CSS tokens
 * (--fx-point, --fx-1, --fx-2). Reduced motion: one still frame of a finished
 * descent. Constants were tuned offline: balls settle in ~3-5 s.
 */

type RGB = [number, number, number];
type Feature = { x: number; z: number; a: number; s: number };

const CAM_H = 6; // camera height above the ground plane (world units)
const PITCH = (52 * Math.PI) / 180; // camera looks this far below the horizon
const HALF_FOV_Y = (26 * Math.PI) / 180;
const Z_NEAR = 1; // ground distance at the bottom edge of the screen
const Z_FAR = 13; // ... and at the top edge
const MIN_SPACING = 0.42;
const MAX_POINTS = 2800;
const SWAY = 0.07; // slow camera yaw, radians
const SWAY_PERIOD = 60; // seconds
const SCROLL_YAW = 0.1; // extra yaw across a full page scroll

// Landscape in screen-relative terms: u runs -1..1 across the view at depth z
// (depth 4.7 is the middle of the screen). Negative a = valley, positive = hill.
const FEATURES: [u: number, z: number, a: number][] = [
  [-0.86, 4.6, -0.95], // deepest valley, left margin
  [0.74, 6.4, -0.6], // local minimum, right margin
  [0.1, 2.6, -0.45], // local minimum, behind the content
  [0.05, 6.8, 0.45], // hills
  [-0.85, 7.5, 0.4],
  [0.88, 3.2, 0.35],
];
const BASE_LOSS = 1;
const BOWL = 0.25; // gentle rise toward the screen edges
const CONTOURS = [0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2, 1.35];

// Relief and lighting. Heights are exaggerated so the terrain reads as 3D; the
// optimizer only ever sees the loss itself.
const PLATEAU_Y = 1.15; // world height where loss = BASE_LOSS
const RELIEF = 3.6; // world height per unit of loss
const LIGHT: [number, number] = [-0.78, -0.62]; // toward the light along the ground: left, toward the viewer
const SHADE_GAIN = 1.4; // slope steepness -> shade
const SHADE = 0.85; // how much shade changes the strength of points and lines
const MESH = 0.55; // mesh lines relative to the points
const MESH_LEVELS = 12; // mesh lines are batched by strength
const COLUMN = 768; // width of the page's content column (max-w-3xl)
const COLUMN_DIM = 0.45; // the terrain behind the column is this much fainter

// Optimizer: gradient descent with momentum. Every run draws its own learning
// rate and momentum, like a small random search: mostly sensible settings, but
// sometimes momentum is too high (the ball oscillates or flies off), the
// learning rate too small (it crawls) or too large. Weights were tuned offline
// so roughly two runs in three find a minimum.
const REGIMES: [weight: number, lr: [number, number], momentum: [number, number]][] = [
  [0.6, [0.12, 0.9], [0.5, 0.92]], // sensible
  [0.25, [0.25, 1.2], [0.95, 0.985]], // momentum too high
  [0.07, [0.008, 0.025], [0, 0.5]], // learning rate too small
  [0.08, [1.2, 3], [0.9, 0.95]], // learning rate too large
];
const STILL_HYPER: [number, number] = [0.35, 0.85]; // the reduced-motion still frame
const MAX_STEP = 1.2; // update clipping, keeps even wild runs readable (scaled down on tall screens)
const WIDE = 1.49; // aspect ratio the clipping was tuned at (1280 x 860)
const MAX_STEPS = 140; // iteration budget
const STEP_MS = 60;
const HOLD_MS = 2600; // pause on a minimum before the next run
const FAIL_HOLD_MS = 1800; // ... and after a failed run
const FADE_MS = 450; // a finished run fades out, the next one fades in
const GLOBAL_TOL = 0.05; // loss gap that still counts as the global minimum
const TRAIL_MAX = 160;
const FRAME_MS = 1000 / 40;
const HUD_MIN_WIDTH = 1160; // only where the margins have room for it

type Outcome = "running" | "global" | "local" | "plateau" | "diverged" | "budget";
const OUTCOME_TEXT: Record<Outcome, string> = {
  running: "",
  global: "global minimum",
  local: "local minimum",
  plateau: "stalled on a plateau",
  diverged: "diverged",
  budget: "did not converge",
};

const sampleHyper = (): [number, number] => {
  let r = Math.random();
  let k = 0;
  while (k < REGIMES.length - 1 && r > REGIMES[k][0]) {
    r -= REGIMES[k][0];
    k++;
  }
  const [, [l0, l1], [m0, m1]] = REGIMES[k];
  return [l0 * Math.pow(l1 / l0, Math.random()), m0 + Math.random() * (m1 - m0)];
};

const readRgb = (style: CSSStyleDeclaration, name: string, fallback: RGB): RGB => {
  const v = style.getPropertyValue(name).split(",").map((n) => parseFloat(n));
  return v.length === 3 && v.every(Number.isFinite) ? [v[0], v[1], v[2]] : fallback;
};
const css = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const surfaceY = (L: number) => PLATEAU_Y + RELIEF * (L - BASE_LOSS);

export function BackgroundFx() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const maybeCanvas = ref.current;
    const maybeCtx = maybeCanvas?.getContext("2d");
    if (!maybeCanvas || !maybeCtx) return;
    const canvas: HTMLCanvasElement = maybeCanvas;
    const ctx: CanvasRenderingContext2D = maybeCtx;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    const cp = Math.cos(PITCH);
    const sp = Math.sin(PITCH);

    let W = 0;
    let H = 0;
    let F = 1; // focal length in px
    let feats: Feature[] = [];

    // Surface grid (static in world space): position, slope shade, tint bucket.
    let cols = 0;
    let rows = 0;
    let xs = new Float32Array(0);
    let zs = new Float32Array(0);
    let ys = new Float32Array(0);
    let shade = new Float32Array(0); // -1 turned away from the light .. 1 facing it
    let order = new Uint32Array(0); // indices grouped by tint bucket
    const bucketEnd = [0, 0, 0];
    // The grid projected to the screen, refreshed every frame (psz 0 = behind the camera).
    let psx = new Float32Array(0);
    let psy = new Float32Array(0);
    let psz = new Float32Array(0);
    // Contour segments per level: x0, z0, x1, z1, ...
    let segs: Float32Array[] = [];

    let point: RGB = [30, 41, 59];
    let accent: RGB = [16, 150, 120];
    let warm: RGB = [227, 162, 26];
    let maxAlpha = 0.3;
    let darkInk = true; // dark points on a light page

    // Ball state.
    let bx = 0;
    let bz = 0;
    let px = 0;
    let pz = 0;
    let vx = 0;
    let vz = 0;
    let step = 0;
    let lr = STILL_HYPER[0];
    let beta = STILL_HYPER[1];
    let outcome: Outcome = "running";
    let lastStep = start;
    let bornAt = start;
    let holdUntil = 0;
    let settledAt = 0;
    let globalMin = 0;
    let stepClip = MAX_STEP;
    let trail: number[] = []; // positions the ball has left: x, height, z, ...

    let raf = 0;
    let lastDraw = 0;

    const halfVis = (z: number) => ((CAM_H * sp + z * cp) * (W / 2)) / F;

    const loss = (x: number, z: number) => {
      let L = BASE_LOSS;
      for (const f of feats) {
        const dx = x - f.x;
        const dz = z - f.z;
        L += f.a * Math.exp(-(dx * dx + dz * dz) / (2 * f.s * f.s));
      }
      const u = x / halfVis(z);
      return L + BOWL * u * u;
    };

    const grad = (x: number, z: number): [number, number] => {
      const h = 0.01;
      return [(loss(x + h, z) - loss(x - h, z)) / (2 * h), (loss(x, z + h) - loss(x, z - h)) / (2 * h)];
    };

    // Camera: yaw (slow sway + scroll), then pitch down. proj() leaves the
    // screen position in qx, qy and the depth in qz; false if behind the camera.
    let cy = 1;
    let sy = 0;
    let qx = 0;
    let qy = 0;
    let qz = 0;
    const proj = (x: number, y: number, z: number) => {
      const yr = y - CAM_H;
      const xr = x * cy - z * sy;
      const zz = x * sy + z * cy;
      const yc = yr * cp + zz * sp;
      const zc = -yr * sp + zz * cp;
      if (zc < 0.5) return false;
      qx = W / 2 + (xr * F) / zc;
      qy = H / 2 - (yc * F) / zc;
      qz = zc;
      return true;
    };

    const readTheme = () => {
      const s = getComputedStyle(document.documentElement);
      point = readRgb(s, "--fx-point", point);
      accent = readRgb(s, "--fx-1", accent);
      warm = readRgb(s, "--fx-2", warm);
      const a = parseFloat(s.getPropertyValue("--fx-point-max"));
      if (Number.isFinite(a)) maxAlpha = a;
      darkInk = point[0] * 0.299 + point[1] * 0.587 + point[2] * 0.114 < 128;
    };

    const resetBall = (now: number, hyper: [number, number] = sampleHyper()) => {
      [lr, beta] = hyper;
      // Start high up, toward one side, so the run is visible beside the content.
      // The side is picked first so both are equally likely.
      const side = Math.random() < 0.5 ? -1 : 1;
      for (let tries = 0; tries < 60; tries++) {
        const u = side * (0.35 + Math.random() * 0.6);
        const z = 2.5 + Math.random() * 5;
        const x = u * halfVis(z);
        if (loss(x, z) > 0.9 || tries === 59) {
          bx = px = x;
          bz = pz = z;
          break;
        }
      }
      vx = vz = 0;
      step = 0;
      outcome = "running";
      lastStep = now;
      bornAt = now;
      trail = [];
    };

    const finish = (now: number, result: Outcome) => {
      outcome = result;
      settledAt = now;
      holdUntil = now + (result === "global" || result === "local" ? HOLD_MS : FAIL_HOLD_MS);
    };

    // Where the gradient vanished: a minimum, or only a flat spot?
    const isMinimum = (x: number, z: number) => {
      const L = loss(x, z);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        if (loss(x + 0.25 * Math.cos(a), z + 0.25 * Math.sin(a)) < L - 1e-5) return false;
      }
      return true;
    };

    // One optimizer step: v <- momentum * v - lr * grad;  p <- p + v.
    const advance = (now: number) => {
      const [gx, gz] = grad(bx, bz);
      vx = beta * vx - lr * gx;
      vz = beta * vz - lr * gz;
      const speed = Math.hypot(vx, vz);
      if (speed > stepClip) {
        vx = (vx / speed) * stepClip;
        vz = (vz / speed) * stepClip;
      }
      trail.push(bx, surfaceY(loss(bx, bz)), bz);
      if (trail.length > TRAIL_MAX * 3) trail.splice(0, 3);
      px = bx;
      pz = bz;
      bx += vx;
      bz += vz;
      step++;
      if (bz < Z_NEAR + 0.2 || bz > Z_FAR - 0.3 || Math.abs(bx / halfVis(bz)) > 1.1) {
        finish(now, "diverged"); // flew off the landscape
      } else if (Math.hypot(gx, gz) < 0.012 && Math.hypot(vx, vz) < 0.004) {
        const L = loss(bx, bz);
        finish(now, L - globalMin < GLOBAL_TOL ? "global" : isMinimum(bx, bz) ? "local" : "plateau");
      } else if (step >= MAX_STEPS) {
        finish(now, "budget");
      }
    };

    const marching = (level: number, vals: Float32Array, nx: number, nz: number, x0: number, cell: number) => {
      const out: number[] = [];
      const at = (i: number, j: number) => vals[j * (nx + 1) + i];
      const cross = (xa: number, za: number, va: number, xb: number, zb: number, vb: number) => {
        const t = (level - va) / (vb - va);
        out.push(xa + (xb - xa) * t, za + (zb - za) * t);
      };
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          const xa = x0 + i * cell;
          const xb = xa + cell;
          const za = Z_NEAR + j * cell;
          const zb = za + cell;
          const v0 = at(i, j);
          const v1 = at(i + 1, j);
          const v2 = at(i + 1, j + 1);
          const v3 = at(i, j + 1);
          const before = out.length;
          if (v0 > level !== v1 > level) cross(xa, za, v0, xb, za, v1);
          if (v1 > level !== v2 > level) cross(xb, za, v1, xb, zb, v2);
          if (v2 > level !== v3 > level) cross(xb, zb, v2, xa, zb, v3);
          if (v3 > level !== v0 > level) cross(xa, zb, v3, xa, za, v0);
          const n = (out.length - before) / 2;
          if (n !== 2 && n !== 4) out.length = before; // degenerate cell
        }
      }
      return new Float32Array(out);
    };

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      F = H / 2 / Math.tan(HALF_FOV_Y);
      // The visible slice of the landscape narrows with the aspect ratio, so on
      // tall screens the steps are clipped shorter to keep runs on screen.
      stepClip = MAX_STEP * clamp(W / H / WIDE, 0.35, 1);

      // On narrow screens (no side margins) pull the landscape in so the minima stay in view.
      const spread = clamp(0.75 + ((W - 700) / 400) * 0.25, 0.75, 1);
      feats = FEATURES.map(([u, z, a]) => {
        const hv = halfVis(z);
        return { x: u * spread * hv, z, a, s: clamp(0.35 * hv, 1.2, 3.5) };
      });

      // Surface grid: row r, column c is index r * cols + c.
      const halfW = ((Z_FAR * (W / 2)) / F) * 1.15 + 2;
      const area = 2 * halfW * (Z_FAR - Z_NEAR);
      const spacing = Math.max(MIN_SPACING, Math.sqrt(area / MAX_POINTS));
      cols = Math.ceil((2 * halfW) / spacing);
      rows = Math.ceil((Z_FAR - Z_NEAR) / spacing);
      const n = cols * rows;
      xs = new Float32Array(n);
      zs = new Float32Array(n);
      ys = new Float32Array(n);
      shade = new Float32Array(n);
      psx = new Float32Array(n);
      psy = new Float32Array(n);
      psz = new Float32Array(n);
      const bucket = new Uint8Array(n);
      let i = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = -halfW + c * spacing;
          const z = Z_NEAR + r * spacing;
          const L = loss(x, z);
          const [gx, gz] = grad(x, z);
          xs[i] = x;
          zs[i] = z;
          ys[i] = surfaceY(L);
          // Slopes that fall toward the light face it.
          shade[i] = clamp(-SHADE_GAIN * RELIEF * (gx * LIGHT[0] + gz * LIGHT[1]), -1, 1);
          bucket[i] = L < 0.5 ? 2 : L < 0.75 ? 1 : 0; // tint the valleys
          i++;
        }
      }
      order = new Uint32Array(n);
      let k = 0;
      for (let b = 0; b < 3; b++) {
        for (let j = 0; j < n; j++) if (bucket[j] === b) order[k++] = j;
        bucketEnd[b] = k;
      }

      // Contour lines (marching squares on a finer world grid).
      const cell = 0.25;
      const nx = Math.ceil((2 * halfW) / cell);
      const nz = Math.ceil((Z_FAR - Z_NEAR) / cell);
      const vals = new Float32Array((nx + 1) * (nz + 1));
      globalMin = Infinity;
      for (let j = 0; j <= nz; j++) {
        for (let ii = 0; ii <= nx; ii++) {
          const v = loss(-halfW + ii * cell, Z_NEAR + j * cell);
          vals[j * (nx + 1) + ii] = v;
          globalMin = Math.min(globalMin, v);
        }
      }
      segs = CONTOURS.map((level) => marching(level, vals, nx, nz, -halfW, cell));
    };

    const draw = (now: number) => {
      const still = motion.matches;
      const t = still ? 0 : (now - start) / 1000;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const yaw = still ? 0 : SWAY * Math.sin((t * 2 * Math.PI) / SWAY_PERIOD) + SCROLL_YAW * (window.scrollY / maxScroll - 0.5);
      cy = Math.cos(yaw);
      sy = Math.sin(yaw);

      if (!still) {
        if (outcome === "running") {
          // Fixed step rate whatever the display's refresh rate; no burst after a pause.
          if (now - lastStep > STEP_MS * 4) lastStep = now - STEP_MS;
          if (now - lastStep >= STEP_MS) {
            lastStep += STEP_MS;
            advance(now);
          }
        } else if (now >= holdUntil) {
          resetBall(now);
        }
      }
      const running = outcome === "running";
      const found = outcome === "global" || outcome === "local";
      // A finished run fades out and the next one fades in.
      const vis = still
        ? 1
        : clamp((now - bornAt) / FADE_MS, 0, 1) * (running ? 1 : clamp((holdUntil - now) / FADE_MS, 0, 1));

      ctx.clearRect(0, 0, W, H);
      const depth = Z_FAR - Z_NEAR;
      // Lit slopes get more light on a dark page and less ink on a light one.
      const lit = darkInk ? -SHADE : SHADE;

      const n = xs.length;
      for (let i = 0; i < n; i++) {
        if (proj(xs[i], ys[i], zs[i])) {
          psx[i] = qx;
          psy[i] = qy;
          psz[i] = qz;
        } else {
          psz[i] = 0;
        }
      }

      // Mesh through the points, batched into a few strengths.
      const meshMax = maxAlpha * MESH * (1 + SHADE);
      const paths: Path2D[] = [];
      for (let l = 0; l < MESH_LEVELS; l++) paths.push(new Path2D());
      const edge = (i: number, j: number) => {
        if (!psz[i] || !psz[j]) return;
        const x0 = psx[i];
        const y0 = psy[i];
        const x1 = psx[j];
        const y1 = psy[j];
        if ((x0 < 0 && x1 < 0) || (x0 > W && x1 > W) || (y0 < 0 && y1 < 0) || (y0 > H && y1 > H)) return;
        const near = 1 - ((zs[i] + zs[j]) / 2 - Z_NEAR) / depth;
        const s = maxAlpha * MESH * (0.3 + 0.7 * near) * (1 + (lit * (shade[i] + shade[j])) / 2);
        const l = Math.round(clamp(s / meshMax, 0, 1) * (MESH_LEVELS - 1));
        paths[l].moveTo(x0, y0);
        paths[l].lineTo(x1, y1);
      };
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (c + 1 < cols) edge(i, i + 1);
          if (r + 1 < rows) edge(i, i + cols);
        }
      }
      ctx.strokeStyle = css(point);
      ctx.lineWidth = 1;
      for (let l = 1; l < MESH_LEVELS; l++) {
        ctx.globalAlpha = (l / (MESH_LEVELS - 1)) * meshMax;
        ctx.stroke(paths[l]);
      }

      // Points, lit by slope, valleys tinted toward the accent.
      const colors = [point, mix(point, accent, 0.45), mix(point, accent, 0.75)];
      let from = 0;
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = css(colors[b]);
        for (let k = from; k < bucketEnd[b]; k++) {
          const i = order[k];
          const zc = psz[i];
          if (!zc) continue;
          const sx = psx[i];
          const syy = psy[i];
          if (sx < -4 || sx > W + 4 || syy < -4 || syy > H + 4) continue;
          const nearness = 1 - (zs[i] - Z_NEAR) / depth;
          ctx.globalAlpha = Math.min(1, maxAlpha * (0.35 + 0.65 * nearness) * (b === 0 ? 1 : 1.25) * (1 + lit * shade[i]));
          const size = clamp(15 / zc, 1, 3.2);
          ctx.fillRect(sx - size / 2, syy - size / 2, size, size);
        }
        from = bucketEnd[b];
      }

      // Contour lines at their height on the surface; the lower the loss, the stronger.
      ctx.strokeStyle = css(accent);
      for (let li = 0; li < CONTOURS.length; li++) {
        const s = segs[li];
        const y = surfaceY(CONTOURS[li]);
        ctx.beginPath();
        for (let k = 0; k < s.length; k += 4) {
          if (!proj(s[k], y, s[k + 1])) continue;
          const ax = qx;
          const ay = qy;
          if (!proj(s[k + 2], y, s[k + 3])) continue;
          ctx.moveTo(ax, ay);
          ctx.lineTo(qx, qy);
        }
        ctx.globalAlpha = 0.1 + 0.32 * (1 - li / (CONTOURS.length - 1));
        ctx.stroke();
      }

      // Calm the terrain behind the content column so text stays crisp; the
      // margins, where the runs mostly play out, keep full strength.
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "destination-out";
      const edge0 = (W - COLUMN) / 2 - 60;
      if (edge0 <= 0) {
        ctx.fillStyle = `rgba(0,0,0,${COLUMN_DIM})`;
      } else {
        const band = ctx.createLinearGradient(0, 0, W, 0);
        const at = (x: number) => clamp(x / W, 0, 1);
        band.addColorStop(at(edge0), "rgba(0,0,0,0)");
        band.addColorStop(at(edge0 + 140), `rgba(0,0,0,${COLUMN_DIM})`);
        band.addColorStop(at(W - edge0 - 140), `rgba(0,0,0,${COLUMN_DIM})`);
        band.addColorStop(at(W - edge0), "rgba(0,0,0,0)");
        ctx.fillStyle = band;
      }
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";

      // Trail: the path so far with a dot per optimizer step, older steps fainter.
      ctx.fillStyle = css(warm);
      ctx.strokeStyle = css(warm);
      const steps = trail.length / 3;
      let lastX = 0;
      let lastY = 0;
      let hasLast = false;
      for (let k = 0; k < steps; k++) {
        if (!proj(trail[k * 3], trail[k * 3 + 1] + 0.04, trail[k * 3 + 2])) {
          hasLast = false;
          continue;
        }
        const fresh = (k + 1) / steps;
        if (hasLast) {
          ctx.globalAlpha = vis * 0.3 * fresh;
          ctx.beginPath();
          ctx.moveTo(lastX, lastY);
          ctx.lineTo(qx, qy);
          ctx.stroke();
        }
        const r = clamp(9 / qz, 0.9, 1.8);
        ctx.globalAlpha = vis * (0.12 + 0.68 * fresh);
        ctx.beginPath();
        ctx.arc(qx, qy, r, 0, Math.PI * 2);
        ctx.fill();
        lastX = qx;
        lastY = qy;
        hasLast = true;
      }

      // The ball, interpolated between optimizer steps.
      const f = running && !still ? clamp((now - lastStep) / STEP_MS, 0, 1) : 1;
      const rx = px + (bx - px) * f;
      const rz = pz + (bz - pz) * f;
      const L = loss(rx, rz);
      if (proj(rx, surfaceY(L) + 0.12, rz)) {
        const sx = qx;
        const syy = qy;
        const r = clamp(64 / qz, 4, 8);
        if (hasLast) {
          // Join the trail to the ball.
          ctx.globalAlpha = vis * 0.3;
          ctx.beginPath();
          ctx.moveTo(lastX, lastY);
          ctx.lineTo(sx, syy);
          ctx.stroke();
        }
        // A failed run leaves a dimmed, grey ball.
        const failed = !running && !found;
        ctx.fillStyle = css(failed ? mix(warm, point, 0.65) : warm);
        ctx.globalAlpha = (failed ? 0.12 : 0.22) * vis;
        ctx.beginPath();
        ctx.arc(sx, syy, r * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = (failed ? 0.6 : 0.95) * vis;
        ctx.beginPath();
        ctx.arc(sx, syy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = (failed ? 0.35 : 0.65) * vis;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(sx - r * 0.3, syy - r * 0.3, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        // Found a minimum: a ring marks it.
        if (found) {
          const age = still ? 0.35 : clamp((now - settledAt) / (HOLD_MS * 0.7), 0, 1);
          ctx.strokeStyle = css(accent);
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = 0.8 * (1 - age) * vis;
          ctx.beginPath();
          ctx.arc(sx, syy, r + 4 + age * 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 1;
        }
      }

      // Fade the top of the screen, which sits behind the hero text.
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "destination-out";
      const fade = ctx.createLinearGradient(0, 0, 0, H * 0.22);
      fade.addColorStop(0, "rgba(0,0,0,0.85)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, W, H * 0.22);
      ctx.globalCompositeOperation = "source-over";

      // Live readout, where the margins have room for it.
      if (W >= HUD_MIN_WIDTH) {
        ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = css(point);
        ctx.globalAlpha = Math.min(1, maxAlpha * 2.2);
        ctx.fillText("gradient descent", 18, H - 68);
        ctx.fillText(`lr ${lr.toFixed(lr < 0.1 ? 3 : 2)} · momentum ${beta.toFixed(2)}`, 18, H - 52);
        ctx.fillText(running ? `step ${step}` : `step ${step} · ${OUTCOME_TEXT[outcome]}`, 18, H - 36);
        ctx.fillText(`loss ${L.toFixed(3)}`, 18, H - 20);
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - lastDraw < FRAME_MS) return;
      lastDraw = now;
      draw(now);
    };

    // Reduced motion: show one finished, successful descent as a still.
    const settleForStill = () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        resetBall(0, STILL_HYPER);
        while (outcome === "running") advance(0);
        if (outcome === "global" || outcome === "local") break;
      }
    };

    const run = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (motion.matches) {
        settleForStill();
        draw(performance.now());
      } else {
        resetBall(performance.now());
        raf = requestAnimationFrame(loop);
      }
    };

    let resizeQueued = 0;
    const onResize = () => {
      if (resizeQueued) return;
      resizeQueued = requestAnimationFrame(() => {
        resizeQueued = 0;
        layout();
        run(); // the landscape is rebuilt for the new size, so start a fresh descent
      });
    };

    // Theme toggles flip the `dark` class on <html>; re-read the colors then.
    const themeWatch = new MutationObserver(() => {
      readTheme();
      if (motion.matches) draw(performance.now());
    });
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    readTheme();
    layout();
    run();
    window.addEventListener("resize", onResize);
    motion.addEventListener("change", run);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeQueued);
      window.removeEventListener("resize", onResize);
      motion.removeEventListener("change", run);
      themeWatch.disconnect();
    };
  }, []);

  return (
    <div className="bg-fx" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}

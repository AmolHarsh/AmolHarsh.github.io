/**
 * Draws the page background: gradient descent running live on a loss landscape.
 *
 * The landscape is a lit mesh of points in perspective, with contour lines and
 * tinted valleys; it rises out of a flat contour map when the page opens. Each
 * ball descends with its own learning rate and momentum (see descent.ts) and
 * leaves a dotted trail. Some runs settle in a minimum, which sends a ripple
 * through the mesh; others oscillate, crawl or fly off.
 *
 * The pointer lights the mesh around it and, over open terrain, shows the path
 * of steepest descent from that spot. A click or tap there drops a ball.
 *
 * One canvas, point count capped, colors from CSS tokens. Reduced motion: one
 * still frame of a finished descent, and no interaction.
 */

import {
  BASE_LOSS,
  CAM_H,
  PITCH,
  STILL_HYPER,
  Z_FAR,
  Z_NEAR,
  advance,
  createSurface,
  flowPath,
  foundMinimum,
  randomStart,
  startRun,
  type Run,
  type Surface,
} from "./descent";

type RGB = [number, number, number];

// Camera motion, all of it small: a slow sway, a turn across a full page scroll,
// and a lean toward the pointer (radians).
const SWAY = 0.07;
const SWAY_PERIOD = 60; // seconds
const SCROLL_YAW = 0.12;
const POINTER_YAW = 0.05;
const POINTER_PITCH = 0.014;

// Relief and lighting. Heights are exaggerated so the terrain reads as 3D; the
// optimizer only ever sees the loss itself.
const DEPTH = Z_FAR - Z_NEAR;
const MIN_SPACING = 0.42;
const MAX_POINTS = 2800;
const PLATEAU_Y = 1.15; // world height where loss = BASE_LOSS
const RELIEF = 3.6; // world height per unit of loss
const CONTOURS = [0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2, 1.35];
const LIGHT: [number, number] = [-0.78, -0.62]; // toward the light along the ground: left, toward the viewer
const SHADE_GAIN = 1.4; // slope steepness -> shade
const SHADE = 0.85; // how much shade changes the strength of points and lines
const MESH = 0.55; // mesh lines relative to the points
const MESH_LEVELS = 12; // mesh lines are batched by strength
const LAMP = 190; // reach of the pointer's light, px
const LAMP_LEVELS = 5;

// The terrain steps back where there is text in front of it.
const COLUMN = 768; // width of the page's content column (max-w-3xl)
const COLUMN_DIM = 0.7; // how much fainter the terrain is behind it
const BALL_DIM = 0.6; // ... and the ball and its trail

const STEP_MS = 60; // one optimizer step
const HOLD_MS = 2600; // pause on a minimum before the next run
const FAIL_HOLD_MS = 1800; // ... and after a failed run
const FADE_MS = 450; // a finished run fades out, the next one fades in
const RISE_MS = 1900; // the opening: flat contour map to landscape
const FIRST_RUN_MS = 1500;
const FALL_MS = 430; // a dropped ball in the air
const FALL_HEIGHT = 3.6;
const IDLE_FRAME_MS = 1000 / 40; // frame cap while nothing fast is going on

// A mouse only acts on the open margins; a finger on any spot that is not content.
const PAGE = "header, main, footer, .hud, .skip-link";
const CONTENT = "header, footer, a, button, .card, .portrait, .badge, .pill, .chip, h1, h2, h3, p, li, img, .hud";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const css = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
const surfaceY = (L: number) => PLATEAU_Y + RELIEF * (L - BASE_LOSS);

/** Contour segments of one level (marching squares), as x0, z0, x1, z1, ... */
function contour(level: number, vals: Float32Array, nx: number, nz: number, x0: number, cell: number) {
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
}

export type Landscape = {
  setPaused: (paused: boolean) => void;
  destroy: () => void;
};

/** Starts the background on a canvas. `onStep` hears about every new run, step and outcome. */
export function mountLandscape(
  canvas: HTMLCanvasElement,
  onStep: (run: Run, surface: Surface) => void,
): Landscape | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const ctx: CanvasRenderingContext2D = context;
  const root = document.documentElement;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const opened = performance.now();

  let s = createSurface(1, 1);
  let W = 0;
  let H = 0;

  // Surface grid (static in world space); row r, column c is index r * cols + c.
  let cols = 0;
  let rows = 0;
  let xs = new Float32Array(0);
  let zs = new Float32Array(0);
  let ys = new Float32Array(0);
  let shade = new Float32Array(0); // -1 turned away from the light .. 1 facing it
  let order = new Uint32Array(0); // indices grouped by tint: plateau, slope, valley
  const tintEnd = [0, 0, 0];
  let segs: Float32Array[] = []; // contour segments per level
  // The grid projected to the screen, refreshed every frame (psz 0 = behind the camera).
  let psx = new Float32Array(0);
  let psy = new Float32Array(0);
  let psz = new Float32Array(0);

  let point: RGB = [203, 213, 225];
  let accent: RGB = [52, 211, 153];
  let warm: RGB = [251, 191, 36];
  let maxAlpha = 0.32;
  let darkInk = false; // dark points on a light page

  // The current run, or the ball on its way down to start one.
  let run: Run | null = null;
  let falling: { x: number; z: number; at: number } | null = null;
  let landedAt = -1e4;
  let lastStep = 0;
  let bornAt = 0;
  let settledAt = 0;
  let holdUntil = opened + FIRST_RUN_MS;
  let ghost: { path: number[]; at: number } | null = null; // trail of a run that was cut short
  let ripples: { x: number; z: number; at: number; size: number }[] = [];

  const pointer = { x: 0, y: 0, on: false, open: false, movedAt: -1e4 };
  let press: { id: number; x: number; y: number; at: number } | null = null;
  let leanX = 0; // eased pointer position, -1..1
  let leanY = 0;
  let lamp = 0; // eased 0..1
  let probe = 0;
  let scrollShare = 0; // 0 at the top of the page, 1 at the end
  let scrollTop = 0;

  let clock = opened; // time of the frame being drawn
  let raf = 0;
  let lastDraw = 0;
  let drawn = false;
  let paused = false;

  /* ---------------- Camera ---------------- */

  let cy = 1; // yaw
  let sy = 0;
  let cp = Math.cos(PITCH);
  let sp = Math.sin(PITCH);
  // proj() leaves the screen position in qx, qy and the depth in qz.
  let qx = 0;
  let qy = 0;
  let qz = 0;
  const proj = (x: number, y: number, z: number) => {
    const yr = y - CAM_H;
    const xr = x * cy - z * sy;
    const zr = x * sy + z * cy;
    const depth = zr * cp - yr * sp;
    if (depth < 0.5) return false; // behind the camera
    qx = W / 2 + (xr * s.F) / depth;
    qy = H / 2 - ((yr * cp + zr * sp) * s.F) / depth;
    qz = depth;
    return true;
  };

  /** The spot on the terrain under a point of the screen: marches along the sight line until it dips below the surface. */
  const pick = (sx: number, sy2: number): [number, number] | null => {
    const a = (sx - W / 2) / s.F;
    const b = (H / 2 - sy2) / s.F;
    const at = (t: number): [number, number, number] => {
      const xr = a * t;
      const zr = (b * sp + cp) * t;
      return [xr * cy + zr * sy, CAM_H + (b * cp - sp) * t, zr * cy - xr * sy];
    };
    const below = (t: number) => {
      const [x, y, z] = at(t);
      return y < surfaceY(s.loss(x, z));
    };
    let near = 1;
    for (let t = 1.2; t < 24; t += 0.2) {
      if (!below(t)) {
        near = t;
        continue;
      }
      let far = t;
      for (let k = 0; k < 9; k++) {
        const m = (near + far) / 2;
        if (below(m)) far = m;
        else near = m;
      }
      const [x, , z] = at(far);
      return s.inside(x, z) ? [x, z] : null;
    }
    return null;
  };

  /* ---------------- Surface heights over time ---------------- */

  const rippleAt = (x: number, z: number) => {
    let y = 0;
    for (const r of ripples) {
      const t = (clock - r.at) / 1000;
      const front = Math.hypot(x - r.x, z - r.z) - 4.4 * t;
      if (front > 2 || front < -2.4) continue;
      y -= r.size * Math.exp(-front * front * 1.5 - t * 2.2) * Math.cos(front * 3.4);
    }
    return y;
  };
  /** The opening: 0 while the map is flat at this depth, then up to 1 with a slight overshoot. */
  const riseAt = (z: number) => {
    const t = clamp((clock - opened - (600 * (z - Z_NEAR)) / DEPTH) / 1250, 0, 1) - 1;
    return 1 + 1.9 * t * t * t + 0.9 * t * t;
  };
  let rising = true;
  const lift = (y: number, x: number, z: number) => {
    if (rising) y = PLATEAU_Y + (y - PLATEAU_Y) * riseAt(z);
    return ripples.length ? y + rippleAt(x, z) : y;
  };
  const ground = (x: number, z: number) => lift(surfaceY(s.loss(x, z)), x, z);

  /* ---------------- Setup ---------------- */

  const readTheme = () => {
    const style = getComputedStyle(root);
    const rgb = (name: string, fallback: RGB): RGB => {
      const v = style.getPropertyValue(name).split(",").map(parseFloat);
      return v.length === 3 && v.every(Number.isFinite) ? [v[0], v[1], v[2]] : fallback;
    };
    point = rgb("--fx-point", point);
    accent = rgb("--fx-1", accent);
    warm = rgb("--fx-2", warm);
    const a = parseFloat(style.getPropertyValue("--fx-point-max"));
    if (Number.isFinite(a)) maxAlpha = a;
    darkInk = point[0] * 0.299 + point[1] * 0.587 + point[2] * 0.114 < 128;
  };

  /** Fits everything to the canvas. False if its size has not changed. */
  const layout = () => {
    if (canvas.clientWidth === W && canvas.clientHeight === H) return false;
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!W || !H) return false;
    s = createSurface(W, H);

    const halfW = ((Z_FAR * (W / 2)) / s.F) * 1.15 + 2;
    const spacing = Math.max(MIN_SPACING, Math.sqrt((2 * halfW * DEPTH) / MAX_POINTS));
    cols = Math.ceil((2 * halfW) / spacing);
    rows = Math.ceil(DEPTH / spacing);
    const n = cols * rows;
    xs = new Float32Array(n);
    zs = new Float32Array(n);
    ys = new Float32Array(n);
    shade = new Float32Array(n);
    psx = new Float32Array(n);
    psy = new Float32Array(n);
    psz = new Float32Array(n);
    const tint = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const x = -halfW + (i % cols) * spacing;
      const z = Z_NEAR + Math.floor(i / cols) * spacing;
      const L = s.loss(x, z);
      const [gx, gz] = s.grad(x, z);
      xs[i] = x;
      zs[i] = z;
      ys[i] = surfaceY(L);
      // Slopes that fall toward the light face it.
      shade[i] = clamp(-SHADE_GAIN * RELIEF * (gx * LIGHT[0] + gz * LIGHT[1]), -1, 1);
      tint[i] = L < 0.5 ? 2 : L < 0.75 ? 1 : 0;
    }
    order = new Uint32Array(n);
    let k = 0;
    for (let b = 0; b < 3; b++) {
      for (let i = 0; i < n; i++) if (tint[i] === b) order[k++] = i;
      tintEnd[b] = k;
    }

    // Contour lines come from a finer grid.
    const cell = 0.25;
    const nx = Math.ceil((2 * halfW) / cell);
    const nz = Math.ceil(DEPTH / cell);
    const vals = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) vals[j * (nx + 1) + i] = s.loss(-halfW + i * cell, Z_NEAR + j * cell);
    }
    segs = CONTOURS.map((level) => contour(level, vals, nx, nz, -halfW, cell));
    return true;
  };

  /* ---------------- Runs ---------------- */

  const begin = (x: number, z: number, now: number) => {
    run = startRun(s, x, z);
    lastStep = bornAt = now;
    onStep(run, s);
  };

  const step = (r: Run, now: number) => {
    advance(s, r);
    if (r.outcome !== "running") {
      const found = foundMinimum(r.outcome);
      settledAt = now;
      holdUntil = now + (found ? HOLD_MS : FAIL_HOLD_MS);
      if (found && !motion.matches) ripples.push({ x: r.x, z: r.z, at: now, size: 0.16 });
    }
    onStep(r, s);
  };

  const drop = (sx: number, sy2: number) => {
    const spot = pick(sx, sy2);
    if (!spot) return;
    if (run && run.path.length) ghost = { path: [...run.path, run.x, run.z], at: performance.now() };
    run = null;
    falling = { x: spot[0], z: spot[1], at: performance.now() };
  };

  /** One finished, successful descent, for the still frame. */
  const settleStill = () => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const [x, z] = randomStart(s);
      run = startRun(s, x, z, STILL_HYPER);
      while (run.outcome === "running") advance(s, run);
      if (foundMinimum(run.outcome)) break;
    }
    settledAt = -1e6;
    falling = null;
    ripples = [];
    if (run) onStep(run, s);
  };

  const simulate = (now: number) => {
    if (falling) {
      if (now - falling.at < FALL_MS) return;
      ripples.push({ x: falling.x, z: falling.z, at: now, size: 0.5 });
      begin(falling.x, falling.z, now);
      bornAt = now - FADE_MS; // already in view, so no fade in
      landedAt = now;
      falling = null;
    } else if (run && run.outcome === "running") {
      // Fixed step rate whatever the display's refresh rate; no burst after a pause.
      if (now - lastStep > STEP_MS * 4) lastStep = now - STEP_MS;
      if (now - lastStep >= STEP_MS) {
        lastStep += STEP_MS;
        step(run, now);
      }
    } else if (now >= holdUntil) {
      begin(...randomStart(s), now);
    }
  };

  /* ---------------- Drawing ---------------- */

  // On phones the terrain keeps its strength in the open space beside the
  // photo, until scrolling moves text there.
  const clearing = { x: 0.73, y: 170, r: 0.4 };
  const clearingOpen = () => (s.isPhone ? clamp(1 - scrollTop / 160, 0, 1) : 0);
  /** 0 on open terrain, 1 behind the text. */
  const quietAt = (sx: number, sy2: number) => {
    if (s.isPhone) {
      const d = Math.hypot(sx - clearing.x * W, sy2 - clearing.y) / (clearing.r * W);
      return 1 - clearingOpen() * clamp((1 - d) / 0.5, 0, 1);
    }
    const edge = (W - COLUMN) / 2 - 60;
    return edge <= 0 ? 1 : clamp((Math.min(sx, W - sx) - edge) / 140, 0, 1);
  };

  const quietBehindText = () => {
    const full = `rgba(0,0,0,${COLUMN_DIM})`;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-out";
    const edge = (W - COLUMN) / 2 - 60;
    if (s.isPhone) {
      const hole = ctx.createRadialGradient(clearing.x * W, clearing.y, 0, clearing.x * W, clearing.y, clearing.r * W);
      const inner = `rgba(0,0,0,${COLUMN_DIM * (1 - clearingOpen())})`;
      hole.addColorStop(0, inner);
      hole.addColorStop(0.5, inner);
      hole.addColorStop(1, full);
      ctx.fillStyle = hole;
    } else if (edge <= 0) {
      ctx.fillStyle = full;
    } else {
      const band = ctx.createLinearGradient(0, 0, W, 0);
      band.addColorStop(edge / W, "rgba(0,0,0,0)");
      band.addColorStop((edge + 140) / W, full);
      band.addColorStop(1 - (edge + 140) / W, full);
      band.addColorStop(1 - edge / W, "rgba(0,0,0,0)");
      ctx.fillStyle = band;
    }
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
  };

  const drawTerrain = () => {
    // Lit slopes get more light on a dark page and less ink on a light one.
    const lit = darkInk ? -SHADE : SHADE;
    const n = xs.length;
    for (let i = 0; i < n; i++) {
      if (proj(xs[i], lift(ys[i], xs[i], zs[i]), zs[i])) {
        psx[i] = qx;
        psy[i] = qy;
        psz[i] = qz;
      } else {
        psz[i] = 0;
      }
    }

    // Mesh through the points, batched into a few strengths. Lines near the
    // pointer are drawn once more in the accent color.
    const meshMax = maxAlpha * MESH * (1 + SHADE);
    const lines = Array.from({ length: MESH_LEVELS }, () => new Path2D());
    const glow = Array.from({ length: LAMP_LEVELS }, () => new Path2D());
    const lampOn = lamp > 0.02;
    const edge = (i: number, j: number) => {
      if (!psz[i] || !psz[j]) return;
      const x0 = psx[i];
      const y0 = psy[i];
      const x1 = psx[j];
      const y1 = psy[j];
      if ((x0 < 0 && x1 < 0) || (x0 > W && x1 > W) || (y0 < 0 && y1 < 0) || (y0 > H && y1 > H)) return;
      const near = 1 - ((zs[i] + zs[j]) / 2 - Z_NEAR) / DEPTH;
      const a = maxAlpha * MESH * (0.3 + 0.7 * near) * (1 + (lit * (shade[i] + shade[j])) / 2);
      const path = lines[Math.round(clamp(a / meshMax, 0, 1) * (MESH_LEVELS - 1))];
      path.moveTo(x0, y0);
      path.lineTo(x1, y1);
      if (!lampOn) return;
      const q = 1 - (((x0 + x1) / 2 - pointer.x) ** 2 + ((y0 + y1) / 2 - pointer.y) ** 2) / (LAMP * LAMP);
      if (q <= 0) return;
      const bright = glow[Math.min(LAMP_LEVELS - 1, Math.floor(q * q * LAMP_LEVELS))];
      bright.moveTo(x0, y0);
      bright.lineTo(x1, y1);
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c + 1 < cols) edge(i, i + 1);
        if (r + 1 < rows) edge(i, i + cols);
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = css(point);
    for (let l = 1; l < MESH_LEVELS; l++) {
      ctx.globalAlpha = (l / (MESH_LEVELS - 1)) * meshMax;
      ctx.stroke(lines[l]);
    }
    if (lampOn) {
      ctx.strokeStyle = css(accent);
      for (let l = 0; l < LAMP_LEVELS; l++) {
        ctx.globalAlpha = lamp * 0.62 * ((l + 0.6) / LAMP_LEVELS);
        ctx.stroke(glow[l]);
      }
    }

    // Points, lit by slope, valleys tinted toward the accent.
    const colors = [point, mix(point, accent, 0.45), mix(point, accent, 0.75)];
    let from = 0;
    for (let b = 0; b < 3; b++) {
      ctx.fillStyle = css(colors[b]);
      for (let k = from; k < tintEnd[b]; k++) {
        const i = order[k];
        const depth = psz[i];
        if (!depth) continue;
        const x = psx[i];
        const y = psy[i];
        if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
        const near = 1 - (zs[i] - Z_NEAR) / DEPTH;
        ctx.globalAlpha = Math.min(1, maxAlpha * (0.35 + 0.65 * near) * (b === 0 ? 1 : 1.25) * (1 + lit * shade[i]));
        const size = clamp(15 / depth, 1, 3.2);
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
      from = tintEnd[b];
    }

    // Contour lines at their height on the surface; the lower the loss, the stronger.
    ctx.strokeStyle = css(accent);
    for (let li = 0; li < CONTOURS.length; li++) {
      const seg = segs[li];
      const y = surfaceY(CONTOURS[li]);
      ctx.beginPath();
      for (let k = 0; k < seg.length; k += 4) {
        if (!proj(seg[k], lift(y, seg[k], seg[k + 1]), seg[k + 1])) continue;
        const ax = qx;
        const ay = qy;
        if (!proj(seg[k + 2], lift(y, seg[k + 2], seg[k + 3]), seg[k + 3])) continue;
        ctx.moveTo(ax, ay);
        ctx.lineTo(qx, qy);
      }
      ctx.globalAlpha = 0.1 + 0.32 * (1 - li / (CONTOURS.length - 1));
      ctx.stroke();
    }
  };

  /** A circle lying on the terrain. */
  const ringOn = (x: number, z: number, radius: number) => {
    ctx.beginPath();
    let started = false;
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const rx = x + radius * Math.cos(a);
      const rz = z + radius * Math.sin(a);
      if (!proj(rx, ground(rx, rz) + 0.03, rz)) continue;
      if (started) ctx.lineTo(qx, qy);
      else ctx.moveTo(qx, qy);
      started = true;
    }
    ctx.stroke();
  };

  /** Under the pointer: where a very careful optimizer would go from here. */
  const drawProbe = () => {
    const spot = probe > 0.02 ? pick(pointer.x, pointer.y) : null;
    if (!spot) return;
    const path = flowPath(s, spot[0], spot[1]);
    ctx.strokeStyle = css(accent);
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.9 * probe;
    ringOn(spot[0], spot[1], 0.2);
    ctx.setLineDash([2, 6]);
    ctx.lineDashOffset = -clock / 45;
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.7 * probe;
    ctx.beginPath();
    let started = false;
    for (let k = 4; k < path.length; k += 2) {
      if (!proj(path[k], ground(path[k], path[k + 1]) + 0.04, path[k + 1])) continue;
      if (started) ctx.lineTo(qx, qy);
      else ctx.moveTo(qx, qy);
      started = true;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = "butt";
    ctx.lineWidth = 1;
  };

  /** The path so far with a dot per optimizer step, older steps fainter. Ends at `tip`, if given. */
  const drawTrail = (path: number[], strength: number, tip?: [number, number, number]) => {
    ctx.fillStyle = css(warm);
    ctx.strokeStyle = css(warm);
    ctx.lineWidth = 1;
    const steps = path.length / 2;
    let lastX = 0;
    let lastY = 0;
    let joined = false;
    for (let k = 0; k < steps; k++) {
      if (!proj(path[k * 2], ground(path[k * 2], path[k * 2 + 1]) + 0.04, path[k * 2 + 1])) {
        joined = false;
        continue;
      }
      const fresh = ((k + 1) / steps) * strength * (1 - BALL_DIM * quietAt(qx, qy));
      if (joined) {
        ctx.globalAlpha = 0.34 * fresh;
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(qx, qy);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.12 * strength + 0.68 * fresh;
      ctx.beginPath();
      ctx.arc(qx, qy, clamp(9 / qz, 0.9, 1.8), 0, Math.PI * 2);
      ctx.fill();
      lastX = qx;
      lastY = qy;
      joined = true;
    }
    if (tip && joined && proj(...tip)) {
      ctx.globalAlpha = 0.34 * strength * (1 - BALL_DIM * quietAt(qx, qy));
      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(qx, qy);
      ctx.stroke();
    }
  };

  const drawBall = (x: number, z: number, above: number, strength: number, failed: boolean) => {
    const y = ground(x, z);
    if (!proj(x, y + 0.02, z)) return;
    const gx = qx;
    const gy = qy;
    if (!proj(x, y + 0.13 + above, z)) return;
    const r = clamp(68 / qz, 4.5, 9);
    const a = strength * (1 - BALL_DIM * quietAt(qx, qy));
    // Contact shadow, tighter and darker as the ball nears the ground.
    const lifted = clamp(above / FALL_HEIGHT, 0, 1);
    ctx.fillStyle = "#000";
    ctx.globalAlpha = a * (darkInk ? 0.2 : 0.5) * (1 - 0.7 * lifted);
    ctx.beginPath();
    ctx.ellipse(gx + r * 0.5, gy + r * 0.35, r * (1.15 + lifted), r * (0.5 + 0.4 * lifted), 0, 0, Math.PI * 2);
    ctx.fill();
    // A failed run leaves a dimmed, grey ball.
    const color = failed ? mix(warm, point, 0.65) : warm;
    ctx.fillStyle = css(color);
    ctx.globalAlpha = a * (failed ? 0.1 : 0.2);
    ctx.beginPath();
    ctx.arc(qx, qy, r * 2.5, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(qx - r * 0.35, qy - r * 0.4, r * 0.1, qx, qy, r);
    body.addColorStop(0, css(mix(color, [255, 255, 255], 0.75)));
    body.addColorStop(0.45, css(color));
    body.addColorStop(1, css(mix(color, [70, 30, 0], 0.45)));
    ctx.fillStyle = body;
    ctx.globalAlpha = a * (failed ? 0.65 : 1);
    ctx.beginPath();
    ctx.arc(qx, qy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawRun = (now: number, still: boolean) => {
    if (ghost) {
      const left = 1 - (now - ghost.at) / FADE_MS;
      if (left > 0) drawTrail(ghost.path, left);
      else ghost = null;
    }
    if (falling) {
      const t = clamp((now - falling.at) / FALL_MS, 0, 1);
      drawBall(falling.x, falling.z, FALL_HEIGHT * (1 - t * t), clamp(t * 4, 0, 1), false);
      return;
    }
    if (!run) return;
    const running = run.outcome === "running";
    const found = foundMinimum(run.outcome);
    // A finished run fades out and the next one fades in.
    const strength = still
      ? 1
      : clamp((now - bornAt) / FADE_MS, 0, 1) * (running ? 1 : clamp((holdUntil - now) / FADE_MS, 0, 1));
    // The ball glides between optimizer steps.
    const f = running && !still ? clamp((now - lastStep) / STEP_MS, 0, 1) : 1;
    const x = run.px + (run.x - run.px) * f;
    const z = run.pz + (run.z - run.pz) * f;
    const t = (now - landedAt) / 1000;
    const bounce = t < 0.8 ? 0.55 * Math.abs(Math.sin(t * 11)) * Math.exp(-t * 5) : 0;

    drawTrail(run.path, strength, [x, ground(x, z) + 0.13 + bounce, z]);
    if (found) {
      // A ring spreads over the ground from the minimum.
      const age = still ? 0.3 : clamp((now - settledAt) / (HOLD_MS * 0.6), 0, 1);
      ctx.strokeStyle = css(accent);
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.9 * (1 - age) * strength;
      ringOn(x, z, 0.25 + 1.5 * (1 - (1 - age) ** 2));
      ctx.lineWidth = 1;
    }
    drawBall(x, z, bounce, strength, !running && !found);
  };

  const fadeHorizon = () => {
    const h = s.isPhone ? 76 : H * 0.2;
    const fade = ctx.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, "rgba(0,0,0,0.9)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, W, h);
    ctx.globalCompositeOperation = "source-over";
  };

  const draw = (now: number) => {
    if (!W || !H) return;
    const still = motion.matches;
    const dt = Math.min(0.1, (now - lastDraw) / 1000);
    clock = lastDraw = now;
    drawn = true;
    rising = !still && !paused && now - opened < RISE_MS;
    ripples = ripples.filter((r) => now - r.at < 1800);

    // Ease toward the pointer rather than jumping to it.
    const active = pointer.on && !still;
    const k = 1 - Math.exp(-dt * 5);
    leanX += ((active ? (pointer.x / W) * 2 - 1 : 0) - leanX) * k;
    leanY += ((active ? (pointer.y / H) * 2 - 1 : 0) - leanY) * k;
    lamp += ((active ? 1 : 0) - lamp) * (1 - Math.exp(-dt * 7));
    probe += ((active && pointer.open && !falling ? 1 : 0) - probe) * (1 - Math.exp(-dt * 10));

    const sway = still ? 0 : SWAY * Math.sin(((now - opened) * 2 * Math.PI) / (SWAY_PERIOD * 1000));
    const yaw = sway + (still ? 0 : SCROLL_YAW * (scrollShare - 0.5)) + POINTER_YAW * leanX;
    const pitch = PITCH + POINTER_PITCH * leanY;
    cy = Math.cos(yaw);
    sy = Math.sin(yaw);
    cp = Math.cos(pitch);
    sp = Math.sin(pitch);

    ctx.clearRect(0, 0, W, H);
    drawTerrain();
    quietBehindText();
    drawProbe();
    drawRun(now, still);
    fadeHorizon();
    ctx.globalAlpha = 1;
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const lively = now - opened < RISE_MS || falling || ripples.length > 0 || now - pointer.movedAt < 1200;
    if (!lively && now - lastDraw < IDLE_FRAME_MS - 2) return;
    simulate(now);
    draw(now);
  };

  /** Runs, or shows a still frame, depending on the pause control and the motion preference. */
  const refresh = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    const now = performance.now();
    if (motion.matches || paused) {
      if (motion.matches || !drawn || !run) settleStill();
      holdUntil = Infinity;
      draw(now);
      return;
    }
    holdUntil = run ? now + FADE_MS : Math.max(now, opened + FIRST_RUN_MS);
    lastStep = now;
    raf = requestAnimationFrame(loop);
  };

  /* ---------------- Events ---------------- */

  const onScroll = () => {
    scrollTop = window.scrollY;
    scrollShare = scrollTop / Math.max(1, root.scrollHeight - window.innerHeight);
  };
  let resizeQueued = 0;
  const onResize = () => {
    resizeQueued ||= requestAnimationFrame(() => {
      resizeQueued = 0;
      onScroll();
      // A phone's address bar also fires this; the canvas keeps its size then.
      if (!layout()) return;
      // The landscape was rebuilt for the new size, so start afresh.
      run = falling = ghost = null;
      ripples = [];
      drawn = false;
      refresh();
    });
  };

  const isOff = () => motion.matches || paused;
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.on = true;
    pointer.open = e.target instanceof Element && !e.target.closest(PAGE);
    pointer.movedAt = performance.now();
  };
  const onPointerLeave = () => {
    pointer.on = pointer.open = false;
  };
  const onPointerDown = (e: PointerEvent) => {
    const solid = e.pointerType === "touch" ? CONTENT : PAGE;
    const open = e.button === 0 && e.isPrimary && e.target instanceof Element && !e.target.closest(solid);
    press = open && !isOff() ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() } : null;
  };
  // Taps are read from pointer events because iOS sends no click for plain page areas.
  const onPointerUp = (e: PointerEvent) => {
    const p = press;
    press = null;
    if (!p || p.id !== e.pointerId || isOff() || performance.now() - p.at > 500) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10) drop(e.clientX, e.clientY);
  };
  const onPointerCancel = () => {
    press = null;
  };

  // The theme switch flips the `dark` class on <html>; repaint at once so the
  // new colors are already in place when the page wipes to them.
  const themeWatch = new MutationObserver(() => {
    const before = css(point);
    readTheme();
    if (drawn && css(point) !== before) draw(performance.now());
  });
  themeWatch.observe(root, { attributes: true, attributeFilter: ["class"] });

  readTheme();
  layout();
  onScroll();
  refresh();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerdown", onPointerDown, { passive: true });
  document.addEventListener("pointerup", onPointerUp, { passive: true });
  document.addEventListener("pointercancel", onPointerCancel);
  root.addEventListener("pointerleave", onPointerLeave);
  motion.addEventListener("change", refresh);

  return {
    setPaused(next) {
      if (next === paused) return;
      paused = next;
      refresh();
    },
    destroy() {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeQueued);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerCancel);
      root.removeEventListener("pointerleave", onPointerLeave);
      motion.removeEventListener("change", refresh);
      themeWatch.disconnect();
    },
  };
}

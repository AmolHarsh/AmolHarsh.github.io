"use client";

import { useEffect, useRef } from "react";

/**
 * Decorative background: a gently rippling 3D point cloud seen in perspective.
 * The camera drifts forward over it (faster as you scroll) and slowly sways;
 * every few seconds a scan pulse expands across the surface and lights up the
 * points it passes, joining them into a glowing wireframe patch: a nod to
 * point-level 3D grounding and reconstruction.
 *
 * One canvas, ~40 fps, point count capped regardless of screen size. Colors
 * come from CSS tokens (--fx-point, --fx-1, --fx-2) so it follows the theme.
 * With reduced motion it draws a single still frame.
 */

type RGB = [number, number, number];

// The camera looks steeply down so the dots spread evenly over the whole
// screen; a shallower angle crams most rows into a thin band at the top.
const CAM_H = 6; // camera height above the surface (world units)
const PITCH = (52 * Math.PI) / 180; // how far below the horizon the camera looks
const HALF_FOV_Y = (26 * Math.PI) / 180;
const Z_NEAR = 1; // ground distance at the bottom edge of the screen
const Z_FAR = 13; // ... and at the top edge
const MIN_SPACING = 0.42; // grid spacing in world units (grows on big screens)
const MAX_POINTS = 3000;
// The field flows away from the camera (up the screen) over time and as you
// scroll down: slower than the page, like ordinary parallax.
const DRIFT = 0.22; // units per second
const SCROLL_GAIN = 0.0025; // units per scrolled pixel
const SWAY = 0.1; // yaw amplitude, radians
const SWAY_PERIOD = 70; // seconds
const PULSE_EVERY = 5200; // ms between scan pulses
const PULSE_FIRST = 1200; // ms after load for the first one
const PULSE_SPEED = 2.2; // ring growth, units per second
const PULSE_LIFE = 3200; // ms
const PULSE_BAND = 1.1; // ring thickness, units (wide enough to read as a curve, not a staircase)
const PULSE_FILL = 0.4; // tint just behind the wavefront, like a segmented region
const PULSE_TRAIL = 1.8; // how far behind the wavefront that tint lingers, units
const MESH_MIN = 0.06; // glow needed before a point joins the wireframe patch
const MESH_ALPHA = 0.6; // wireframe opacity at full glow
const FRAME_MS = 1000 / 40;

const surface = (x: number, z: number, t: number) =>
  0.16 * Math.sin(0.55 * x + 0.55 * t) +
  0.14 * Math.sin(0.45 * z - 0.4 * t) +
  0.08 * Math.sin(0.3 * (x + z) + 0.3 * t);

const readRgb = (style: CSSStyleDeclaration, name: string, fallback: RGB): RGB => {
  const v = style.getPropertyValue(name).split(",").map((n) => parseFloat(n));
  return v.length === 3 && v.every(Number.isFinite) ? [v[0], v[1], v[2]] : fallback;
};

const css = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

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

    let W = 0;
    let H = 0;
    let F = 1; // focal length in px
    let spacing = MIN_SPACING;
    let cols = 0;
    let xs = new Float32Array(0);
    let zs = new Float32Array(0);
    // Per-frame scratch, one slot per grid point.
    let px = new Float32Array(0); // screen x (NaN = not drawn)
    let py = new Float32Array(0);
    let pa = new Float32Array(0); // base alpha
    let ps = new Float32Array(0); // size in px
    let pg = new Float32Array(0); // pulse glow 0..1
    let pc = new Uint8Array(0); // pulse color: 0 accent, 1 warm

    let point: RGB = [30, 41, 59];
    let accent: RGB = [16, 150, 120];
    let warm: RGB = [227, 162, 26];
    let maxAlpha = 0.3;

    const pulses: { x: number; z: number; t0: number; ci: 0 | 1 }[] = [];
    let nextPulse = start + PULSE_FIRST;
    let pulseCount = 0;
    let raf = 0;
    let lastDraw = 0;

    const readTheme = () => {
      const s = getComputedStyle(document.documentElement);
      point = readRgb(s, "--fx-point", point);
      accent = readRgb(s, "--fx-1", accent);
      warm = readRgb(s, "--fx-2", warm);
      const a = parseFloat(s.getPropertyValue("--fx-point-max"));
      if (Number.isFinite(a)) maxAlpha = a;
    };

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      F = H / 2 / Math.tan(HALF_FOV_Y);

      // Just wide enough to reach the screen edges at the far plane.
      const halfW = ((Z_FAR * (W / 2)) / F) * 1.15 + 2;
      const area = 2 * halfW * (Z_FAR - Z_NEAR);
      spacing = Math.max(MIN_SPACING, Math.sqrt(area / MAX_POINTS));
      cols = Math.ceil((2 * halfW) / spacing);
      const rows = Math.ceil((Z_FAR - Z_NEAR) / spacing);
      const n = cols * rows;
      xs = new Float32Array(n);
      zs = new Float32Array(n);
      px = new Float32Array(n);
      py = new Float32Array(n);
      pa = new Float32Array(n);
      ps = new Float32Array(n);
      pg = new Float32Array(n);
      pc = new Uint8Array(n);
      let i = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          xs[i] = -halfW + c * spacing;
          zs[i] = Z_NEAR + r * spacing;
          i++;
        }
      }
    };

    const draw = (now: number) => {
      const still = motion.matches;
      const t = still ? 0 : (now - start) / 1000;
      const travel = still ? 0 : -(t * DRIFT + window.scrollY * SCROLL_GAIN);
      // Shift the grid by the fractional part of the travel only: in world
      // space every point stays put, so the flow is seamless.
      const frac = travel - spacing * Math.floor(travel / spacing);
      const yaw = still ? 0 : SWAY * Math.sin((t * 2 * Math.PI) / SWAY_PERIOD);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(PITCH);
      const sp = Math.sin(PITCH);
      const depth = Z_FAR - Z_NEAR;
      const n = xs.length;

      if (!still && now >= nextPulse) {
        // Somewhere in the visible middle distance, fixed in world space so it
        // flows with the surface.
        const zr = Z_NEAR + 2 + Math.random() * 6;
        const halfVis = (zr * (W / 2)) / F;
        pulses.push({
          x: (Math.random() * 2 - 1) * 0.7 * halfVis,
          z: zr + travel,
          t0: now,
          ci: pulseCount++ % 2 === 0 ? 0 : 1,
        });
        nextPulse = now + PULSE_EVERY;
      }
      for (let k = pulses.length - 1; k >= 0; k--) {
        if (now - pulses[k].t0 > PULSE_LIFE) pulses.splice(k, 1);
      }

      // Pass 1: project every point, work out its alpha, size and pulse glow.
      for (let i = 0; i < n; i++) {
        px[i] = NaN;
        pg[i] = 0;
        const x = xs[i];
        const zr = zs[i] - frac; // camera-relative depth
        const wz = zr + travel; // world depth, for the surface and the pulses
        const y = surface(x, wz, t) - CAM_H;

        const xr = x * cy - zr * sy;
        const zz = x * sy + zr * cy;
        const yc = y * cp + zz * sp;
        const zc = -y * sp + zz * cp;
        if (zc < 0.5) continue;

        const sx = W / 2 + (xr * F) / zc;
        const syy = H / 2 - (yc * F) / zc;
        if (sx < -6 || sx > W + 6 || syy < -6 || syy > H + 6) continue;

        // Near points (bottom of the screen) read stronger; the far edge (top,
        // behind the hero text) fades out, so rows leave there invisibly.
        const nearness = 1 - (zr - Z_NEAR) / depth;
        const farFade = Math.min(1, (Z_FAR - zr) / (depth * 0.3));
        const a = maxAlpha * (0.35 + 0.65 * nearness) * farFade;
        if (a < 0.01) continue;

        let glow = 0;
        let ci = 0;
        for (const p of pulses) {
          const age = (now - p.t0) / PULSE_LIFE;
          const radius = (PULSE_SPEED * (now - p.t0)) / 1000;
          const d = Math.hypot(x - p.x, wz - p.z);
          const band = 1 - Math.abs(d - radius) / PULSE_BAND;
          // Bright at the expanding edge, with a softer tint trailing behind it
          // that dissolves, so only a band is lit rather than the whole disk.
          let g = band > 0 ? band * (1 - age) : 0;
          if (d < radius) g = Math.max(g, PULSE_FILL * (1 - age) * Math.exp(-(radius - d) / PULSE_TRAIL));
          if (g > glow) {
            glow = g;
            ci = p.ci;
          }
        }

        px[i] = sx;
        py[i] = syy;
        pa[i] = a;
        ps[i] = Math.max(1.1, Math.min(3.4, 16 / zc));
        pg[i] = glow * farFade;
        pc[i] = ci;
      }

      ctx.clearRect(0, 0, W, H);

      // Pass 2: where a pulse is passing, join neighbouring points into a
      // glowing wireframe patch, like a surface being reconstructed. Edges are
      // batched into one path per color and opacity step.
      if (pulses.length) {
        const paths: (Path2D | undefined)[] = new Array(20);
        const edge = (i: number, j: number) => {
          const gj = pg[j];
          if (gj < MESH_MIN || Number.isNaN(px[j])) return;
          const step = Math.min(9, Math.round(Math.min(pg[i], gj) * MESH_ALPHA * 10));
          if (step === 0) return;
          const key = pc[i] * 10 + step;
          const path = (paths[key] ??= new Path2D());
          path.moveTo(px[i], py[i]);
          path.lineTo(px[j], py[j]);
        };
        for (let i = 0; i < n; i++) {
          if (pg[i] < MESH_MIN || Number.isNaN(px[i])) continue;
          if (i % cols < cols - 1) edge(i, i + 1); // neighbour in the same row
          if (i + cols < n) edge(i, i + cols); // neighbour in the next row
        }
        ctx.lineWidth = 1;
        for (let key = 0; key < paths.length; key++) {
          const path = paths[key];
          if (!path) continue;
          ctx.globalAlpha = (key % 10) / 10;
          ctx.strokeStyle = css(key < 10 ? accent : warm);
          ctx.stroke(path);
        }
      }

      // Pass 3: the points themselves, lit ones on top of the mesh.
      ctx.fillStyle = css(point);
      for (let i = 0; i < n; i++) {
        const sx = px[i];
        if (Number.isNaN(sx)) continue;
        const size = ps[i];
        const glow = pg[i];
        if (glow > 0.03) {
          ctx.globalAlpha = Math.min(1, pa[i] + glow * 0.8);
          ctx.fillStyle = css(pc[i] === 0 ? accent : warm);
          ctx.beginPath();
          ctx.arc(sx, py[i], (size / 2) * (1 + glow * 1.6), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = css(point);
        } else {
          ctx.globalAlpha = pa[i];
          ctx.fillRect(sx - size / 2, py[i] - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - lastDraw < FRAME_MS) return;
      lastDraw = now;
      draw(now);
    };

    const run = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (motion.matches) draw(performance.now());
      else raf = requestAnimationFrame(loop);
    };

    let resizeQueued = 0;
    const onResize = () => {
      if (resizeQueued) return;
      resizeQueued = requestAnimationFrame(() => {
        resizeQueued = 0;
        layout();
        if (motion.matches) draw(performance.now());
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

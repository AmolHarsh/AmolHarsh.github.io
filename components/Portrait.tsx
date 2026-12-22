"use client";

import { useEffect, useRef } from "react";

/**
 * The profile photo, seen through a layer of points.
 *
 * On load the photo's own pixels fly in as points and settle into the picture.
 * From then on the photo stays put: the pointer carries a small lens under
 * which it separates into points again, a ring of light runs out from where the
 * pointer enters (or a finger taps), and the disc tilts toward the pointer.
 * The picture itself is never altered. Without JS, on a slow start, or with
 * reduced motion it is just the photo.
 */

const ACROSS = 96; // points across the photo
const ROOM = 2; // canvas size relative to the photo, so points can fly in from outside it
const CAMERA = 2.4; // camera distance in photo widths, for the perspective of the intro
const LENS = 0.24; // lens radius in photo widths
const LENS_MAX = 0.55; // strength at its center; low enough that the face stays easy to see
const RING_SPEED = 1; // photo widths per second
const RING_WIDTH = 0.08;
const RING_REACH = 1.15; // rings have faded out by this radius
const TILT = 10; // degrees
const INTRO_MS = 1500;
const INTRO_DEADLINE = 2000; // ready later than this after navigation: skip the intro

type RGB = [number, number, number];
type Ring = { u: number; v: number; at: number };
type Points = {
  n: number;
  uv: Float32Array; // place in the photo, -0.5..0.5
  cell: Uint32Array; // top left pixel of that place on the canvas
  rgb: Uint8Array;
  from: Float32Array; // where each point starts in the intro, relative to its place
  delay: Float32Array; // 0..1, bottom of the picture first
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const pack = (r: number, g: number, b: number, a: number) =>
  ((clamp(a, 0, 255) << 24) | (clamp(b, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(r, 0, 255)) >>> 0;

/** Samples the photo on a grid; `side` is the width of the canvas the points are drawn on. */
function samplePhoto(img: HTMLImageElement, grid: number, cell: number, side: number): Points | null {
  const c = document.createElement("canvas");
  c.width = c.height = grid;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, grid, grid);
  const px = ctx.getImageData(0, 0, grid, grid).data;

  const uv: number[] = [];
  const cells: number[] = [];
  const rgb: number[] = [];
  const from: number[] = [];
  const delay: number[] = [];
  const corner = Math.round((side - grid * cell) / 2);
  for (let j = 0; j < grid; j++) {
    for (let i = 0; i < grid; i++) {
      const u = (i + 0.5) / grid - 0.5;
      const v = (j + 0.5) / grid - 0.5;
      if (u * u + v * v > 0.25) continue; // the photo is a disc
      const k = (j * grid + i) * 4;
      uv.push(u, v);
      cells.push((corner + j * cell) * side + corner + i * cell);
      rgb.push(px[k], px[k + 1], px[k + 2]);
      const a = Math.random() * Math.PI * 2;
      const r = 0.2 + Math.random() * 0.6;
      from.push(Math.cos(a) * r, Math.sin(a) * r * 0.6 + 0.3, (Math.random() - 0.35) * 1.1);
      delay.push(clamp(0.5 - v + (Math.random() - 0.5) * 0.3, 0, 1));
    }
  }
  return {
    n: delay.length,
    uv: new Float32Array(uv),
    cell: new Uint32Array(cells),
    rgb: new Uint8Array(rgb),
    from: new Float32Array(from),
    delay: new Float32Array(delay),
  };
}

export function Portrait({ src, alt }: { src: string; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = box.current;
    const disc = plate.current;
    const img = photo.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !disc || !img || !cv || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const show = (view: "photo" | "intro") => {
      el.dataset.view = view;
    };

    let cancelled = false;
    let raf = 0;
    let last = 0;

    let size = 0; // photo width in device pixels
    let side = 0; // canvas width in device pixels
    let cell = 0; // pixels per point
    let points: Points | null = null;
    let image: ImageData | null = null;
    let out = new Uint32Array(0);
    let glow: RGB = [52, 211, 153];
    let gap: RGB = [8, 9, 12]; // what shows between the points

    let introAt = 0; // start of the intro, 0 when it is not running
    let settledAt = -1e4; // end of the intro
    let lens = 0; // 0..1, how open the lens is
    let open = false;
    let at = { u: 0, v: 0 }; // lens center, which trails the pointer slightly
    let aim = { u: 0, v: 0 };
    let rings: Ring[] = [];

    /** Matches the points to the photo's current size and theme. False if it is not laid out. */
    const prepare = () => {
      const dark = document.documentElement.classList.contains("dark");
      glow = dark ? [52, 211, 153] : [16, 150, 120];
      gap = dark ? [8, 9, 12] : [251, 252, 253];
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const next = Math.round(img.clientWidth * dpr);
      if (!next) return false;
      if (next !== size) {
        size = next;
        side = size * ROOM;
        cell = Math.max(2, Math.round(size / ACROSS));
        cv.width = cv.height = side;
        cv.style.width = cv.style.height = `${side / dpr}px`;
        image = ctx.createImageData(side, side);
        out = new Uint32Array(image.data.buffer);
        points = samplePhoto(img, Math.floor(size / cell), cell, side);
      }
      return points !== null;
    };

    /** The points on their way in, t = 0..1. The picture swings to face front as they land. */
    const drawIntro = (t: number) => {
      if (!points || !image) return;
      out.fill(0);
      const { n, uv, rgb, from, delay } = points;
      const turn = -0.9 * (1 - easeOut(t));
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      for (let i = 0; i < n; i++) {
        const p = clamp((t - delay[i] * 0.42) / 0.58, 0, 1);
        if (p <= 0) continue;
        const k = i * 3;
        const away = 1 - easeOut(p);
        const x = uv[i * 2] + from[k] * away;
        const y = uv[i * 2 + 1] + from[k + 1] * away;
        const z = from[k + 2] * away;
        const scale = (CAMERA / (CAMERA - (z * c - x * s))) * size;
        const px = Math.round(side / 2 + (x * c + z * s) * scale - cell / 2);
        const py = Math.round(side / 2 + y * scale - cell / 2);
        if (px < 0 || py < 0 || px + cell > side || py + cell > side) continue;
        const g = (1 - p) * 0.9;
        const color = pack(
          rgb[k] * (1 - g) + glow[0] * g,
          rgb[k + 1] * (1 - g) + glow[1] * g,
          rgb[k + 2] * (1 - g) + glow[2] * g,
          Math.min(1, p * 4) * 255,
        );
        const dot = p < 0.96 ? cell - 1 : cell;
        for (let yy = 0; yy < dot; yy++) out.fill(color, (py + yy) * side + px, (py + yy) * side + px + dot);
      }
      ctx.putImageData(image, 0, 0);
    };

    /** Points over the photo, wherever the lens or a ring is. Transparent elsewhere. */
    const drawPoints = (now: number) => {
      if (!points || !image) return;
      out.fill(0);
      const { n, uv, cell: cells, rgb } = points;
      const veil = clamp(1 - (now - settledAt - 200) / 450, 0, 1); // the intro's picture, melting into the photo
      for (let i = 0; i < n; i++) {
        const u = uv[i * 2];
        const v = uv[i * 2 + 1];
        let s = 0;
        if (lens > 0.01) {
          const q = 1 - ((u - at.u) ** 2 + (v - at.v) ** 2) / (LENS * LENS);
          if (q > 0) s = LENS_MAX * lens * q * (2 - q);
        }
        for (const r of rings) {
          const radius = ((now - r.at) / 1000) * RING_SPEED;
          const d = (Math.hypot(u - r.u, v - r.v) - radius) / RING_WIDTH;
          if (d > -1 && d < 1) s = Math.max(s, (1 - d * d) * clamp(1.2 - radius / RING_REACH, 0, 1));
        }
        const cover = Math.max(veil, Math.min(1, s * 2.6));
        if (cover < 0.02) continue;
        const k = i * 3;
        const [r, g, b] = [rgb[k], rgb[k + 1], rgb[k + 2]];
        const m = s * 0.45; // tint
        const lift = 1 + s * 0.3;
        const color = pack(
          r * lift * (1 - m) + glow[0] * m,
          g * lift * (1 - m) + glow[1] * m,
          b * lift * (1 - m) + glow[2] * m,
          cover * 255,
        );
        // Between the points the picture shows through, darkened (or, on a light page, paled).
        const d = Math.min(1, s * 0.9);
        const between = pack(r + (gap[0] - r) * d, g + (gap[1] - g) * d, b + (gap[2] - b) * d, cover * 255);
        const dot = s > 0.1 ? cell - 1 : cell;
        const o = cells[i];
        for (let yy = 0; yy < cell; yy++) {
          const row = o + yy * side;
          out.fill(between, row, row + cell);
          if (yy < dot) out.fill(color, row, row + dot);
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    const loop = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (introAt) {
        const t = (now - introAt) / INTRO_MS;
        drawIntro(clamp(t, 0, 1));
        if (t >= 1) {
          introAt = 0;
          settledAt = now;
          show("photo");
          rings.push({ u: 0, v: 0, at: now + 200 });
        }
        raf = requestAnimationFrame(loop);
        return;
      }

      const k = 1 - Math.exp(-dt * 14);
      lens += ((open ? 1 : 0) - lens) * (1 - Math.exp(-dt * 9));
      at.u += (aim.u - at.u) * k;
      at.v += (aim.v - at.v) * k;
      rings = rings.filter((r) => ((now - r.at) / 1000) * RING_SPEED < RING_REACH * 1.2);
      drawPoints(now);

      const moving = Math.abs(aim.u - at.u) + Math.abs(aim.v - at.v) > 0.002;
      const opening = Math.abs((open ? 1 : 0) - lens) > 0.01;
      if (rings.length || opening || (open && moving) || now - settledAt < 700) {
        raf = requestAnimationFrame(loop);
      } else if (!open) {
        lens = 0;
        ctx.clearRect(0, 0, side, side);
      }
    };
    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };

    const place = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return {
        u: clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5),
        v: clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5),
      };
    };
    const tilt = (u: number, v: number) => {
      disc.style.transform =
        u || v ? `perspective(640px) rotateX(${(-v * 2 * TILT).toFixed(2)}deg) rotateY(${(u * 2 * TILT).toFixed(2)}deg)` : "";
    };

    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "touch" || motion.matches || !img.complete || !prepare()) return;
      aim = place(e);
      at = { ...aim };
      open = true;
      if (!introAt) rings.push({ ...aim, at: performance.now() });
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (!open) return;
      aim = place(e);
      tilt(aim.u, aim.v);
      wake();
    };
    const onLeave = () => {
      if (!open) return;
      open = false;
      tilt(0, 0);
      wake();
    };
    const onClick = (e: MouseEvent) => {
      if (motion.matches || introAt || !img.complete || !prepare()) return;
      rings.push({ ...place(e), at: performance.now() });
      wake();
    };
    const onMotion = () => {
      if (!motion.matches) return;
      cancelAnimationFrame(raf);
      raf = introAt = lens = 0;
      open = false;
      rings = [];
      tilt(0, 0);
      ctx.clearRect(0, 0, side, side);
      show("photo");
    };

    img
      .decode()
      .then(() => {
        if (cancelled) return;
        const wanted = !motion.matches && !document.hidden && window.scrollY < 80;
        if (wanted && performance.now() < INTRO_DEADLINE && prepare()) {
          show("intro");
          introAt = last = performance.now();
          raf = requestAnimationFrame(loop);
        } else {
          show("photo");
        }
      })
      .catch(() => {
        if (!cancelled) show("photo");
      });

    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("click", onClick);
    motion.addEventListener("change", onMotion);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("click", onClick);
      motion.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <div ref={box} className="portrait" data-view="boot">
      <div ref={plate} className="portrait-plate">
        <span className="portrait-disc h-36 w-36 sm:h-48 sm:w-48">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={photo} src={src} alt={alt} width={576} height={576} fetchPriority="high" decoding="async" />
        </span>
        <canvas ref={canvas} className="portrait-points" aria-hidden="true" />
      </div>
    </div>
  );
}

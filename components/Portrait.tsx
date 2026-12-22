"use client";

import { useEffect, useRef } from "react";

/**
 * The profile photo as a moving portrait.
 *
 * The frame opens on an empty wall, the sitter walks in and takes up the pose,
 * and the clip melts into the real photo, which then stays. There are several
 * entrances and they take turns: each page load, and each click, tap or Enter,
 * plays the next one. Over the photo the pointer carries a small lens under
 * which the picture separates into points, and the disc tilts toward it.
 *
 * A clip is fetched whole before it starts, so the walk never stalls halfway;
 * the next one is fetched once the first is over. If the first is not here soon
 * after the page opens, or with reduced motion, data saving or no JS, this is
 * simply the photo.
 */

const KEY = "amolharsh-portrait"; // which entrance played last, so a refresh shows another

const PATIENCE = 2600; // ms the empty wall may show; a clip that arrives later waits for a click instead
const ACROSS = 96; // points across the photo
const LENS = 0.24; // lens radius in photo widths
const LENS_MAX = 0.55; // strength at its center; low enough that the face stays easy to see
const RING_SPEED = 1; // photo widths per second
const RING_WIDTH = 0.08;
const RING_REACH = 1.15; // rings have faded out by this radius
const TILT = 10; // degrees

type RGB = [number, number, number];
type Ring = { u: number; v: number; at: number };
type View = "wait" | "clip" | "photo"; // the empty wall, the walk, the photo ("boot" until the script runs)
type Points = {
  n: number;
  uv: Float32Array; // place in the photo, -0.5..0.5
  cell: Uint32Array; // top left pixel of that place on the canvas
  rgb: Uint8Array;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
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
  const corner = Math.floor((side - grid * cell) / 2);
  for (let j = 0; j < grid; j++) {
    for (let i = 0; i < grid; i++) {
      const u = (i + 0.5) / grid - 0.5;
      const v = (j + 0.5) / grid - 0.5;
      if (u * u + v * v > 0.25) continue; // the photo is a disc
      const k = (j * grid + i) * 4;
      uv.push(u, v);
      cells.push((corner + j * cell) * side + corner + i * cell);
      rgb.push(px[k], px[k + 1], px[k + 2]);
    }
  }
  return { n: cells.length, uv: new Float32Array(uv), cell: new Uint32Array(cells), rgb: new Uint8Array(rgb) };
}

/** The entrance after the one that played last; on a first visit, any of them. */
function nextEntrance(count: number) {
  try {
    const last = localStorage.getItem(KEY);
    if (last !== null) return (Number(last) + 1) % count || 0;
  } catch {
    // Storage blocked: leave it to chance.
  }
  return Math.floor(Math.random() * count);
}

export function Portrait({ src, clips, alt }: { src: string; clips: string[]; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = clips.join(" "); // compared by value, so a re-render never restarts the portrait

  useEffect(() => {
    const el = box.current;
    const disc = plate.current;
    const img = photo.current;
    const clip = film.current;
    const cv = canvas.current;
    const again = button.current;
    const ctx = cv?.getContext("2d");
    if (!el || !disc || !img || !clip || !cv || !again || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

    let view: View = "photo";
    const show = (next: View) => {
      view = next;
      el.dataset.view = next;
    };

    // ---- the walk-in ----
    const stop = new AbortController();
    const entrances = list.split(" ");
    const urls: string[] = []; // the fetched clips
    let fetching = false;
    let turn = nextEntrance(entrances.length);
    let late = 0; // timer that gives up on the opening walk

    const play = () => {
      const i = urls[turn] ? turn : urls.findIndex(Boolean); // the next one may still be on its way
      if (i < 0 || view === "clip") return;
      if (clip.src !== urls[i]) clip.src = urls[i];
      clip.muted = true; // React does not write this attribute into the markup
      clip.currentTime = 0;
      clip.play().then(
        () => {
          if (stop.signal.aborted) return;
          if (motion.matches) return settle();
          show("clip");
          turn = (i + 1) % entrances.length;
          try {
            localStorage.setItem(KEY, String(i));
          } catch {
            // The turns still work within this visit.
          }
        },
        () => settle(), // autoplay refused, for example in low power mode
      );
    };
    const settle = () => {
      window.clearTimeout(late);
      if (stop.signal.aborted) return;
      show("photo");
      load();
    };

    /** Fetches the entrance whose turn it is. */
    const load = async () => {
      const i = turn;
      if (fetching || urls[i] || motion.matches || saveData) return;
      fetching = true;
      try {
        const res = await fetch(entrances[i], { signal: stop.signal });
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        if (stop.signal.aborted) return;
        urls[i] = URL.createObjectURL(blob);
        if (!clip.src) clip.src = urls[i];
        el.dataset.clip = "ready"; // offers the replay button
        if (view === "wait" && !document.hidden) play();
      } catch {
        if (view === "wait" && !stop.signal.aborted) show("photo");
      } finally {
        fetching = false;
      }
    };

    /** The opening: the empty wall, then the walk as soon as its clip is here. */
    const begin = (patience: number) => {
      show("wait");
      window.clearTimeout(late);
      late = window.setTimeout(() => view === "wait" && settle(), patience);
      play();
    };
    const onSeen = () => {
      if (view === "wait" && !document.hidden) begin(PATIENCE);
    };
    // Counted from when the page first showed, so a slow first visit still gets its walk.
    const shown = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? performance.now();
    const patience = PATIENCE - (performance.now() - shown);
    if (motion.matches || saveData || window.scrollY >= 80) {
      show("photo");
    } else if (document.hidden) {
      show("wait"); // opened in a background tab: hold the walk until someone looks
      document.addEventListener("visibilitychange", onSeen, { signal: stop.signal });
    } else if (patience > 0) {
      begin(patience);
    } else {
      show("photo");
    }
    load();

    // ---- the points under the pointer ----
    let raf = 0;
    let last = 0;
    let size = 0; // photo width in device pixels
    let cell = 0; // pixels per point
    let points: Points | null = null;
    let image: ImageData | null = null;
    let out = new Uint32Array(0);
    let glow: RGB = [52, 211, 153];
    let gap: RGB = [8, 9, 12]; // what shows between the points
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
      if (!next || !img.complete) return false;
      if (next !== size) {
        size = next;
        cell = Math.max(2, Math.round(size / ACROSS));
        cv.width = cv.height = size;
        cv.style.width = cv.style.height = `${size / dpr}px`;
        image = ctx.createImageData(size, size);
        out = new Uint32Array(image.data.buffer);
        points = samplePhoto(img, Math.floor(size / cell), cell, size);
      }
      return points !== null;
    };

    /** Points over the photo, wherever the lens or a ring is. Transparent elsewhere. */
    const drawPoints = (now: number) => {
      if (!points || !image) return;
      out.fill(0);
      const { n, uv, cell: cells, rgb } = points;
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
        const cover = Math.min(1, s * 2.6);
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
          const row = o + yy * size;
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
      if (view !== "photo") {
        lens = 0; // the points are the photo's, so they wait for it
        rings = [];
        ctx.clearRect(0, 0, size, size);
        if (open) raf = requestAnimationFrame(loop);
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
      if (rings.length || opening || (open && moving)) {
        raf = requestAnimationFrame(loop);
      } else if (!open) {
        lens = 0;
        ctx.clearRect(0, 0, size, size);
      }
    };
    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };

    const place = (e: PointerEvent) => {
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
      if (e.pointerType === "touch" || motion.matches || !prepare()) return;
      aim = place(e);
      at = { ...aim };
      open = true;
      if (view === "photo") rings.push({ ...aim, at: performance.now() });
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
    const onMotion = () => {
      if (!motion.matches) return void load();
      cancelAnimationFrame(raf);
      raf = lens = 0;
      open = false;
      rings = [];
      tilt(0, 0);
      ctx.clearRect(0, 0, size, size);
      clip.pause();
      settle();
    };

    clip.addEventListener("ended", settle);
    again.addEventListener("click", play);
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    motion.addEventListener("change", onMotion);
    return () => {
      stop.abort();
      window.clearTimeout(late);
      cancelAnimationFrame(raf);
      clip.pause();
      clip.removeAttribute("src");
      urls.forEach((url) => URL.revokeObjectURL(url));
      clip.removeEventListener("ended", settle);
      again.removeEventListener("click", play);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      motion.removeEventListener("change", onMotion);
    };
  }, [list]);

  return (
    <div ref={box} className="portrait" data-view="boot">
      <div ref={plate} className="portrait-plate">
        <span className="portrait-disc h-36 w-36 sm:h-48 sm:w-48">
          <video ref={film} className="portrait-clip" muted playsInline preload="none" disablePictureInPicture tabIndex={-1} aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={photo} src={src} alt={alt} width={576} height={576} fetchPriority="high" decoding="async" />
        </span>
        <canvas ref={canvas} className="portrait-points" aria-hidden="true" />
        <button ref={button} type="button" className="portrait-again" aria-label="Play the moving portrait again" />
      </div>
    </div>
  );
}

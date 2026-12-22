"use client";

import { useEffect, useRef } from "react";

const PLAY_MS = 3900; // a little longer than the longest scene in PaperArt

/**
 * Plays the illustration inside it: once when it scrolls into view, and again
 * whenever its card is hovered (or, on touch screens, comes back into view).
 * It only sets data-play; the scenes are CSS (see "Paper thumbnails" in
 * globals.css). Without JS, or with reduced motion, the picture is still.
 */
export function ArtStage({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canHover = window.matchMedia("(hover: hover)").matches;
    let timer = 0;
    let seen = false;

    const play = () => {
      if (timer || motion.matches) return;
      el.dataset.play = "run";
      timer = window.setTimeout(() => {
        delete el.dataset.play;
        timer = 0;
      }, PLAY_MS);
    };

    // Hold the opening pose until it is seen for the first time.
    if (!motion.matches && el.getBoundingClientRect().top > window.innerHeight) el.dataset.play = "wait";

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || (seen && canHover)) return;
        seen = true;
        play();
      },
      { threshold: 0.6 },
    );
    io.observe(el);

    const card = el.closest(".card");
    const onEnter = (e: Event) => {
      if ((e as PointerEvent).pointerType === "mouse" && seen) play();
    };
    card?.addEventListener("pointerenter", onEnter);
    return () => {
      window.clearTimeout(timer);
      delete el.dataset.play;
      io.disconnect();
      card?.removeEventListener("pointerenter", onEnter);
    };
  }, []);

  return (
    <div ref={ref} className={`thumb ${className}`}>
      {children}
    </div>
  );
}

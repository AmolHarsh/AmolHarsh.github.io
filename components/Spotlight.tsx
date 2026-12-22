"use client";

import { useEffect } from "react";

const REACH = 220; // px outside a card at which the pointer still lights its border

/**
 * The pointer as a lamp for the cards: feeds its position (as --mx / --my) to
 * every card within reach and marks those cards data-lit, so borders glow as
 * the pointer approaches and neighbours catch the light. One delegated
 * listener, at most one update per frame. Mouse and trackpad only.
 */
export function Spotlight() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let frame = 0;
    let x = -1e4;
    let y = -1e4;

    const apply = () => {
      frame = 0;
      // Read every box first, then write, so the browser lays out only once.
      const cards = Array.from(document.querySelectorAll<HTMLElement>(".card"));
      const boxes = cards.map((c) => c.getBoundingClientRect());
      cards.forEach((card, i) => {
        const r = boxes[i];
        const dx = Math.max(r.left - x, 0, x - r.right);
        const dy = Math.max(r.top - y, 0, y - r.bottom);
        const lit = dx * dx + dy * dy < REACH * REACH;
        if (lit) {
          card.style.setProperty("--mx", `${Math.round(x - r.left)}px`);
          card.style.setProperty("--my", `${Math.round(y - r.top)}px`);
        }
        if (lit !== card.hasAttribute("data-lit")) card.toggleAttribute("data-lit", lit);
      });
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      queue();
    };
    const onLeave = () => {
      x = y = -1e4;
      queue();
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    // Cards slide under a resting pointer while the page scrolls.
    window.addEventListener("scroll", queue, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", queue);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}

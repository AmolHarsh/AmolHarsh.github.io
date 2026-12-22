"use client";

import { useEffect, useState } from "react";

/**
 * Appears after a screen or so of scrolling. It is sticky, not fixed: at the
 * end of the page it stops above the footer instead of covering it. Render it
 * after <main>, inside a wrapper that spans the page's content.
 */
export function BackToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="no-print pointer-events-none sticky bottom-5 z-30 -mt-10 flex h-10 justify-end px-5 sm:bottom-6 sm:px-6">
      <button
        type="button"
        aria-label="Back to top"
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          })
        }
        className={`group flex h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas/90 text-muted
          shadow-lg backdrop-blur transition-all duration-300 hover:border-accent hover:text-accent active:scale-90
          ${show ? "pointer-events-auto translate-y-0 opacity-100" : "invisible translate-y-3 opacity-0"}`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5"
          aria-hidden="true"
        >
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>
    </div>
  );
}

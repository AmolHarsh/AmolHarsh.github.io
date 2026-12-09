"use client";

import { useEffect, useRef } from "react";

/**
 * Fixed decorative layer behind the page: drifting color fields, a dot grid,
 * and two "cameras" orbiting tilted rings. Styles live in globals.css (.bg-fx).
 * The orbits are SMIL animations, which CSS can't stop, so they are paused here
 * for visitors who ask for reduced motion.
 */
export function BackgroundFx() {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = svg.current;
    if (!el || typeof el.pauseAnimations !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => (mq.matches ? el.pauseAnimations() : el.unpauseAnimations());
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return (
    <div className="bg-fx" aria-hidden="true">
      <div className="blob b1" />
      <div className="blob b2" />
      <div className="blob b3" />
      <div className="dots" />
      <svg ref={svg} viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" focusable="false">
        <g transform="rotate(-7 800 620)">
          <ellipse className="ring r3" cx="800" cy="620" rx="900" ry="250" />
          <ellipse className="ring r1" cx="800" cy="620" rx="720" ry="190" />
          <ellipse className="ring r2" cx="800" cy="620" rx="540" ry="140" />
          <g>
            <circle className="halo1" r="16" />
            <circle className="cam1" r="5.5" />
            <animateMotion
              dur="30s"
              repeatCount="indefinite"
              path="M80,620 a720,190 0 1,0 1440,0 a720,190 0 1,0 -1440,0"
            />
          </g>
          <g>
            <circle className="halo2" r="15" />
            <circle className="cam2" r="5" />
            <animateMotion
              dur="22s"
              repeatCount="indefinite"
              path="M1340,620 a540,140 0 1,1 -1080,0 a540,140 0 1,1 1080,0"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}

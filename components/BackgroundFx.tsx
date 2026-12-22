"use client";

import { useEffect, useRef } from "react";
import { MAX_STEPS, foundMinimum, stepsOf, type Outcome, type Run, type Surface } from "./descent";
import { mountLandscape, type Landscape } from "./landscape";
import { setBackgroundPaused, useBackgroundPaused } from "./backgroundPause";

const OUTCOME_TEXT: Record<Outcome, string> = {
  running: "descending",
  global: "global minimum",
  local: "local minimum",
  plateau: "stalled on a plateau",
  diverged: "diverged",
  budget: "did not converge",
};

// Drawing area of the loss curve (viewBox units).
const CURVE_W = 150;
const CURVE_H = 38;

/**
 * The page background (see landscape.ts) and, where the margin has room, a
 * small readout of the current run. The readout is written straight to the DOM
 * on every optimizer step; React only renders its frame.
 */
export function BackgroundFx() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hud = useRef<HTMLElement>(null);
  const landscape = useRef<Landscape | null>(null);
  const paused = useBackgroundPaused();

  useEffect(() => {
    if (!canvas.current || !hud.current) return;
    const el = hud.current;
    const field = <T extends Element = HTMLElement>(name: string) => el.querySelector<T>(`[data-hud="${name}"]`)!;
    const [lr, momentum, step, loss, outcome] = ["lr", "momentum", "step", "loss", "outcome"].map((n) => field(n));
    const line = field<SVGPathElement>("line");
    const head = field<SVGCircleElement>("head");

    const report = (run: Run, s: Surface) => {
      const n = stepsOf(run);
      const L = run.losses[n];
      lr.textContent = run.lr.toFixed(run.lr < 0.1 ? 3 : 2);
      momentum.textContent = run.momentum.toFixed(2);
      step.textContent = `${n}`;
      loss.textContent = L.toFixed(3);
      outcome.textContent = OUTCOME_TEXT[run.outcome];
      outcome.dataset.outcome =
        run.outcome === "running" ? "running" : foundMinimum(run.outcome) ? "found" : "failed";

      // The curve fills the width as the run goes on; its floor is the global minimum.
      const across = Math.min(MAX_STEPS, Math.max(45, n * 1.08));
      const px = (k: number) => (k / across) * (CURVE_W - 4) + 2;
      const py = (v: number) => CURVE_H - 2 - Math.min(1, Math.max(0, (v - s.minLoss) / (1.5 - s.minLoss))) * (CURVE_H - 5);
      line.setAttribute("d", run.losses.map((v, k) => `${k ? "L" : "M"}${px(k).toFixed(1)} ${py(v).toFixed(1)}`).join(""));
      head.setAttribute("r", "2.6");
      head.setAttribute("cx", px(n).toFixed(1));
      head.setAttribute("cy", py(L).toFixed(1));
    };

    const mounted = mountLandscape(canvas.current, report);
    landscape.current = mounted;
    return () => {
      landscape.current = null;
      mounted?.destroy();
    };
  }, []);

  useEffect(() => {
    landscape.current?.setPaused(paused);
    document.documentElement.toggleAttribute("data-background-paused", paused);
  }, [paused]);

  return (
    <>
      <div className="bg-fx" aria-hidden="true">
        <canvas ref={canvas} />
      </div>
      <aside ref={hud} className="hud" aria-label="Background animation">
        <div className="hud-title">
          <span aria-hidden="true">gradient descent</span>
          <button
            type="button"
            className="hud-button"
            onClick={() => setBackgroundPaused(!paused)}
            aria-label={paused ? "Play background animation" : "Pause background animation"}
            title={paused ? "Play" : "Pause"}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3" aria-hidden="true">
              {paused ? <path d="M7 4.5v15l12-7.5z" /> : <path d="M6 5h4v14H6zM14 5h4v14h-4z" />}
            </svg>
          </button>
        </div>
        <div aria-hidden="true">
          <svg viewBox={`0 0 ${CURVE_W} ${CURVE_H}`} className="hud-curve">
            <path className="axis" d={`M0 ${CURVE_H - 1.5}H${CURVE_W}`} strokeDasharray="2 4" />
            <path className="loss" data-hud="line" />
            <circle className="head" data-hud="head" r="0" />
          </svg>
          <div className="flex justify-between">
            <span>
              lr <b data-hud="lr">–</b>
            </span>
            <span>
              momentum <b data-hud="momentum">–</b>
            </span>
          </div>
          <div className="flex justify-between">
            <span>
              step <b data-hud="step">0</b>
            </span>
            <span>
              loss <b data-hud="loss">–</b>
            </span>
          </div>
          <div data-hud="outcome" data-outcome="running">
            drawing the surface
          </div>
          <div className="hud-hint">Click the terrain to drop a ball</div>
        </div>
      </aside>
    </>
  );
}

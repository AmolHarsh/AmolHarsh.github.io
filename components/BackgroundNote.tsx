"use client";

import { setBackgroundPaused, useBackgroundPaused } from "./backgroundPause";

/** Footer line that explains the background and lets anyone stop it. Not shown when motion is reduced: nothing moves then. */
export function BackgroundNote() {
  const paused = useBackgroundPaused();
  return (
    <div className="bg-note mt-6 flex-wrap items-center gap-x-4 gap-y-3 text-xs leading-relaxed">
      <p className="min-w-0 flex-1 basis-72">
        The background is gradient descent running live. Each run draws a random learning rate and momentum, so not every
        run converges. Click or tap open terrain to drop a ball.
      </p>
      <button type="button" className="pill" onClick={() => setBackgroundPaused(!paused)}>
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3" aria-hidden="true">
          {paused ? <path d="M7 4.5v15l12-7.5z" /> : <path d="M6 5h4v14H6zM14 5h4v14h-4z" />}
        </svg>
        {paused ? "Play background" : "Pause background"}
      </button>
    </div>
  );
}

import { useSyncExternalStore } from "react";

/** Whether the visitor paused the moving background. Shared by the readout and the footer, and remembered. */
const KEY = "amolharsh-background";
const listeners = new Set<() => void>();
let paused: boolean | null = null; // null until first read

function read() {
  if (paused === null) {
    try {
      paused = localStorage.getItem(KEY) === "paused";
    } catch {
      paused = false; // storage blocked
    }
  }
  return paused;
}

export function setBackgroundPaused(next: boolean) {
  paused = next;
  try {
    if (next) localStorage.setItem(KEY, "paused");
    else localStorage.removeItem(KEY);
  } catch {
    // Still applies to this visit.
  }
  listeners.forEach((fn) => fn());
}

export function useBackgroundPaused() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    () => false,
  );
}

/**
 * The optimization behind the page background, free of any drawing: a loss
 * surface, runs of gradient descent with momentum on it, and the path of
 * steepest descent from any point. landscape.ts turns it into the picture.
 *
 * Everything here was tuned offline over thousands of runs: balls settle in
 * about 3-5 s, and roughly two runs in three find a minimum.
 */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/* ---------------- The view, which decides what lies on screen ---------------- */

export const CAM_H = 6; // camera height above the ground plane (world units)
export const PITCH = (52 * Math.PI) / 180; // the camera looks this far below the horizon
export const HALF_FOV_Y = (26 * Math.PI) / 180;
export const Z_NEAR = 1; // ground distance at the bottom edge of the screen
export const Z_FAR = 13; // ... and at the top edge

/* ---------------- The surface ---------------- */

type Placement = [u: number, z: number, a: number];

// Valleys (negative) and hills, placed relative to the screen: u runs -1..1
// across the view at depth z, and depth 4.7 is the middle of the screen. The
// valleys sit where the page leaves room, so descents play out beside the text.
const WIDE: Placement[] = [
  [-0.86, 4.6, -0.95], // deepest valley, left margin
  [0.74, 6.4, -0.6], // local minimum, right margin
  [0.1, 2.6, -0.45], // local minimum, behind the content
  [0.05, 6.8, 0.45], // hills
  [-0.85, 7.5, 0.4],
  [0.88, 3.2, 0.35],
];
const PHONE_WIDTH = 640; // below this the photo has a row to itself (Tailwind's sm)
const phone = (H: number): Placement[] => [
  [0.56, clamp(6 + 0.0059 * H, 9, 11.4), -0.95], // deepest valley: about 170 px down, in the open space beside the photo
  [-0.55, 5.2, -0.5], // local minimum, lower left
  [0.6, 6.2, 0.4], // hills
  [-0.7, 9.4, 0.45],
  [0.3, 2.4, 0.3],
];

export const BASE_LOSS = 1; // the plateau between the features
const BOWL = 0.25; // gentle rise toward the screen edges

export type Surface = {
  W: number;
  H: number;
  F: number; // focal length in px
  isPhone: boolean;
  /** Half the width of ground that is visible at depth z. */
  halfVis: (z: number) => number;
  loss: (x: number, z: number) => number;
  grad: (x: number, z: number) => [number, number];
  inside: (x: number, z: number) => boolean;
  minLoss: number; // at the bottom of the deepest valley
  stepClip: number;
};

export function createSurface(W: number, H: number): Surface {
  const F = H / 2 / Math.tan(HALF_FOV_Y);
  const cp = Math.cos(PITCH);
  const sp = Math.sin(PITCH);
  const halfVis = (z: number) => ((CAM_H * sp + z * cp) * (W / 2)) / F;

  const isPhone = W < PHONE_WIDTH;
  // Without side margins, pull the landscape in so the minima stay in view.
  const spread = isPhone ? 1 : clamp(0.75 + ((W - 700) / 400) * 0.25, 0.75, 1);
  const features = (isPhone ? phone(H) : WIDE).map(([u, z, a]) => {
    const half = halfVis(z);
    return { x: u * spread * half, z, a, s: clamp(0.35 * half, 1.2, 3.5) };
  });

  const loss = (x: number, z: number) => {
    let L = BASE_LOSS;
    for (const f of features) {
      const dx = x - f.x;
      const dz = z - f.z;
      L += f.a * Math.exp(-(dx * dx + dz * dz) / (2 * f.s * f.s));
    }
    const u = x / halfVis(z);
    return L + BOWL * u * u;
  };

  const grad = (x: number, z: number): [number, number] => {
    const h = 0.01;
    return [(loss(x + h, z) - loss(x - h, z)) / (2 * h), (loss(x, z + h) - loss(x, z - h)) / (2 * h)];
  };

  const inside = (x: number, z: number) => z > Z_NEAR + 0.2 && z < Z_FAR - 0.3 && Math.abs(x / halfVis(z)) <= 1.1;

  let minLoss = Infinity;
  for (let z = Z_NEAR; z <= Z_FAR; z += 0.1) {
    const half = halfVis(z);
    for (let k = -20; k <= 20; k++) minLoss = Math.min(minLoss, loss((k / 20) * half, z));
  }

  // The visible slice of the landscape narrows with the aspect ratio, so on
  // tall screens the steps are clipped shorter to keep runs on screen.
  const stepClip = MAX_STEP * clamp(W / H / TUNED_ASPECT, 0.35, 1);

  return { W, H, F, isPhone, halfVis, loss, grad, inside, minLoss, stepClip };
}

/* ---------------- The optimizer ---------------- */

// Every run draws its own learning rate and momentum, like a small random
// search: mostly sensible settings, but sometimes momentum is too high (the
// ball oscillates or flies off), or the learning rate too small (it crawls) or
// too large.
const REGIMES: [weight: number, lr: [number, number], momentum: [number, number]][] = [
  [0.6, [0.12, 0.9], [0.5, 0.92]], // sensible
  [0.25, [0.25, 1.2], [0.95, 0.985]], // momentum too high
  [0.07, [0.008, 0.025], [0, 0.5]], // learning rate too small
  [0.08, [1.2, 3], [0.9, 0.95]], // learning rate too large
];
const MAX_STEP = 1.2; // update clipping, keeps even wild runs readable
const TUNED_ASPECT = 1.49; // aspect ratio the clipping was tuned at (1280 x 860)
export const MAX_STEPS = 140; // iteration budget
const GLOBAL_TOL = 0.05; // loss gap that still counts as the global minimum

export type Outcome = "running" | "global" | "local" | "plateau" | "diverged" | "budget";
export type Hyper = [lr: number, momentum: number];

/** Reliable settings, for the still frame shown when motion is reduced. */
export const STILL_HYPER: Hyper = [0.35, 0.85];

export type Run = {
  lr: number;
  momentum: number;
  x: number;
  z: number;
  px: number; // where the ball was one step ago
  pz: number;
  vx: number;
  vz: number;
  outcome: Outcome;
  path: number[]; // every position the ball has left: x, z, x, z, ...
  losses: number[]; // the loss at the start and after each step
};

export const stepsOf = (run: Run) => run.losses.length - 1;
export const foundMinimum = (o: Outcome) => o === "global" || o === "local";

export function sampleHyper(): Hyper {
  let r = Math.random();
  let k = 0;
  while (k < REGIMES.length - 1 && r > REGIMES[k][0]) {
    r -= REGIMES[k][0];
    k++;
  }
  const [, [l0, l1], [m0, m1]] = REGIMES[k];
  return [l0 * Math.pow(l1 / l0, Math.random()), m0 + Math.random() * (m1 - m0)];
}

export function startRun(s: Surface, x: number, z: number, [lr, momentum]: Hyper = sampleHyper()): Run {
  return { lr, momentum, x, z, px: x, pz: z, vx: 0, vz: 0, outcome: "running", path: [], losses: [s.loss(x, z)] };
}

/** Somewhere high up and toward one side; on phones more often the side with open space. */
export function randomStart(s: Surface): [number, number] {
  const side = Math.random() < (s.isPhone ? 0.3 : 0.5) ? -1 : 1;
  for (let tries = 0; ; tries++) {
    const z = s.isPhone ? 6 + Math.random() * 6 : 2.5 + Math.random() * 5;
    const x = side * (0.35 + Math.random() * 0.6) * s.halfVis(z);
    if (s.loss(x, z) > 0.9 || tries === 60) return [x, z];
  }
}

// Where the gradient vanished: a minimum, or only a flat spot?
function isMinimum(s: Surface, x: number, z: number) {
  const L = s.loss(x, z);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    if (s.loss(x + 0.25 * Math.cos(a), z + 0.25 * Math.sin(a)) < L - 1e-5) return false;
  }
  return true;
}

/** One optimizer step: v <- momentum * v - lr * gradient, then p <- p + v. */
export function advance(s: Surface, run: Run) {
  const [gx, gz] = s.grad(run.x, run.z);
  run.vx = run.momentum * run.vx - run.lr * gx;
  run.vz = run.momentum * run.vz - run.lr * gz;
  const speed = Math.hypot(run.vx, run.vz);
  if (speed > s.stepClip) {
    run.vx *= s.stepClip / speed;
    run.vz *= s.stepClip / speed;
  }
  run.path.push(run.x, run.z);
  run.px = run.x;
  run.pz = run.z;
  run.x += run.vx;
  run.z += run.vz;
  const L = s.loss(run.x, run.z);
  run.losses.push(L);

  if (!s.inside(run.x, run.z)) {
    run.outcome = "diverged"; // flew off the landscape
  } else if (Math.hypot(gx, gz) < 0.012 && Math.hypot(run.vx, run.vz) < 0.004) {
    run.outcome = L - s.minLoss < GLOBAL_TOL ? "global" : isMinimum(s, run.x, run.z) ? "local" : "plateau";
  } else if (stepsOf(run) >= MAX_STEPS) {
    run.outcome = "budget";
  }
}

/** Steepest descent from a point in tiny steps, as x, z, x, z, ...: where a perfectly careful optimizer would go. */
export function flowPath(s: Surface, x: number, z: number): number[] {
  const out = [x, z];
  for (let i = 0; i < 180; i++) {
    const [gx, gz] = s.grad(x, z);
    const g = Math.hypot(gx, gz);
    if (g < 0.015) break;
    const h = Math.min(0.12, g * 0.7) / g; // shorter steps near the bottom
    x -= gx * h;
    z -= gz * h;
    if (!s.inside(x, z)) break;
    out.push(x, z);
  }
  return out;
}

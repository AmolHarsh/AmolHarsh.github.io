/**
 * Original thumbnail illustrations, one per paper. Schematic: each shows what
 * the work is about, never invented results. Inline SVG with colors from CSS
 * tokens (.art in globals.css), so they follow the light/dark theme. Rendered
 * at build time; point clouds use a seeded RNG so output is deterministic.
 *
 * Each is a finished picture that can also act itself out. The a-* classes
 * mark the moving parts; they only move while ArtStage.tsx plays the scene, and
 * every movement ends exactly where the still picture is. `at` sets a part's
 * cue in seconds.
 */

export type ArtKind = "ground3d" | "mapckd" | "density" | "tnfc" | "speaking" | "worldai" | "sango";

type Pt = [number, number];

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Many dots as one path: strokes of no real length with round caps. */
const dots = (pts: Pt[]) => pts.map(([x, y]) => `M${x} ${y}h.01`).join("");

/** One capillary as it looks through the microscope: up, around and back down. */
const hairpin = (x: number, base: number, h: number, w = 10) =>
  `M ${x} ${base} C ${x} ${base - h}, ${x + w} ${base - h}, ${x + w} ${base}`;

/** A kidney and its ureter, centered on 160, 102. */
const KIDNEY =
  "M 172 66 C 140 62, 128 96, 138 120 C 146 140, 176 142, 182 124 C 186 112, 172 108, 172 98 C 172 88, 188 84, 184 74 C 182 68, 178 66, 172 66 Z";
const URETER = "M 172 98 C 182 98, 192 100, 200 106";

/** When in the scene a part starts to move. */
const at = (seconds: number) => ({ "--at": `${seconds}s` }) as React.CSSProperties;

function Frame({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 320 200" className="art block h-full w-full" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="bg-a" />
          <stop offset="1" className="bg-b" />
        </linearGradient>
        <pattern id={`${id}-dots`} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.9" className="f-dot" />
        </pattern>
      </defs>
      <rect width="320" height="200" fill={`url(#${id}-bg)`} />
      <rect width="320" height="200" fill={`url(#${id}-dots)`} />
      {children}
    </svg>
  );
}

/* 1. Ground3D-LMM — a point-cloud room; the chair is grounded at object level
   (emerald) and part level (amber backrest), and its height is measured. */
function Ground3D() {
  const S = 42;
  const ox = 129;
  const oy = 76;
  const iso = (x: number, y: number, z: number): Pt => [
    r1(ox + (x - z) * 0.866 * S),
    r1(oy + (x + z) * 0.5 * S - y * S),
  ];
  const rnd = seeded(7);
  const box = (n: number, x: [number, number], y: [number, number], z: [number, number]) =>
    Array.from({ length: n }, () =>
      iso(x[0] + rnd() * (x[1] - x[0]), y[0] + rnd() * (y[1] - y[0]), z[0] + rnd() * (z[1] - z[0])),
    );
  const leg = (x: number, z: number, top: number, n: number) =>
    Array.from({ length: n }, (_, i) => iso(x, (top * i) / (n - 1), z));

  const floor: Pt[] = [];
  for (let x = -0.3; x <= 3.51; x += 0.25) for (let z = -0.3; z <= 1.81; z += 0.25) floor.push(iso(x, 0, z));

  const seat = box(90, [0.2, 1.2], [0.9, 0.98], [0.45, 1.45]);
  const back = box(90, [0.2, 1.2], [0.98, 1.8], [0.4, 0.52]);
  const chairLegs = [
    ...leg(0.26, 0.5, 0.9, 8),
    ...leg(1.14, 0.5, 0.9, 8),
    ...leg(0.26, 1.4, 0.9, 8),
    ...leg(1.14, 1.4, 0.9, 8),
  ];
  const tableTop = box(140, [2.0, 3.3], [1.15, 1.22], [0.15, 1.3]);
  const tableLegs = [
    ...leg(2.06, 0.2, 1.15, 10),
    ...leg(3.24, 0.2, 1.15, 10),
    ...leg(2.06, 1.25, 1.15, 10),
    ...leg(3.24, 1.25, 1.15, 10),
  ];
  const glow = iso(0.7, 0, 0.95);
  // Height marker just left of the backrest.
  const [mx0, my0] = iso(0.12, 0, 0.46);
  const [, my1] = iso(0.12, 1.8, 0.46);
  const mx = mx0 - 12;

  return (
    <Frame id="g3d">
      <path d={dots(floor)} className="s-faint" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx={glow[0]} cy={glow[1]} rx="54" ry="27" className="f-acc a-pop" style={at(0.9)} fillOpacity="0.13" />
      <path d={dots([...tableTop, ...tableLegs])} className="s-soft" strokeWidth="3.2" strokeLinecap="round" />
      <path d={dots([...seat, ...chairLegs])} className="s-acc a-found" style={at(0.75)} strokeWidth="3.8" strokeLinecap="round" />
      <path d={dots(back)} className="s-warm a-found" style={at(1.35)} strokeWidth="3.8" strokeLinecap="round" />

      {/* measured height */}
      <path d={`M${mx - 5} ${my0}h10`} className="s-ink a-fade" style={at(1.85)} strokeWidth="1.6" />
      <path d={`M${mx} ${my0}V${my1}`} pathLength="1" className="s-ink a-draw" style={at(1.95)} strokeWidth="1.6" />
      <path d={`M${mx - 5} ${my1}h10`} className="s-ink a-fade" style={at(2.5)} strokeWidth="1.6" />
      <g transform={`translate(${r1(mx - 66)} 52)`}>
        <g className="a-pop" style={at(2.6)}>
          <rect width="58" height="24" rx="12" className="f-paper s-faint" strokeWidth="1.2" />
          <text x="29" y="16.5" textAnchor="middle" className="t-ink" fontSize="13" fontWeight="700">
            0.9 m
          </text>
        </g>
      </g>

      {/* the question, pointing at the chair */}
      <g transform="translate(206 14)">
        <g className="a-pop a-from-tail" style={at(0.1)}>
          <rect width="98" height="30" rx="11" className="f-paper s-faint" strokeWidth="1.2" />
          <path d="M 16 29 L 4 40 L 30 29 Z" className="f-paper" />
          <text x="49" y="20" textAnchor="middle" className="t-ink" fontSize="13" fontWeight="600">
            How tall?
          </text>
        </g>
      </g>
    </Frame>
  );
}

/* 2. MAP-CKD — the three things the study relates: circular mitochondrial DNA,
   kidney function, and nailfold capillaries. */
function MapCkd() {
  const ring = (cx: number, cy: number, r: number) =>
    `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
    const p = (a: number): Pt => [r1(cx + r * Math.cos(a)), r1(cy + r * Math.sin(a))];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
  };

  return (
    <Frame id="ckd">
      {/* links between the three measures */}
      <path d="M 92 92 Q 126 70 138 88" className="s-soft a-flow" strokeWidth="1.6" strokeDasharray="4 4" fill="none" />
      <path d="M 186 88 Q 202 68 228 90" className="s-soft a-flow" strokeWidth="1.6" strokeDasharray="4 4" fill="none" />
      <path d="M 88 150 Q 160 186 234 150" className="s-soft a-flow" strokeWidth="1.6" strokeDasharray="4 4" fill="none" />

      {/* circular mitochondrial DNA, its two strands turning against each other */}
      <g className="a-turn" style={{ transformOrigin: "62px 100px" }}>
        <path d={ring(62, 100, 30)} className="s-cool" strokeWidth="3" fill="none" />
        <path d={arc(62, 100, 30, -0.6, 0.5)} className="s-warm" strokeWidth="5" strokeLinecap="round" fill="none" />
        <path d={arc(62, 100, 30, 2.2, 3.0)} className="s-acc" strokeWidth="5" strokeLinecap="round" fill="none" />
      </g>
      <g className="a-turn a-back" style={{ transformOrigin: "62px 100px" }}>
        <path d={ring(62, 100, 23)} className="s-acc" strokeWidth="3" fill="none" />
        <path d={arc(62, 100, 23, 3.6, 4.5)} className="s-warm" strokeWidth="5" strokeLinecap="round" fill="none" />
      </g>

      {/* kidney */}
      <g className="a-beat">
        <path
          d={KIDNEY}
          className="f-acc s-acc"
          fillOpacity="0.16"
          strokeWidth="2.6"
        />
        <path d={URETER} className="s-acc" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </g>

      {/* fingertip with nailfold capillaries */}
      <rect x="236" y="44" width="54" height="112" rx="27" className="f-paper s-soft" strokeWidth="1.6" />
      <rect x="245" y="52" width="36" height="34" rx="12" className="f-faint" />
      {[244, 254, 264, 274].map((x, i) => {
        const loop = hairpin(x, 124, [30, 36, 28, 34][i], 8);
        return (
          <g key={x} fill="none" strokeLinecap="round">
            <path d={loop} className="s-warm" strokeWidth="3" />
            {/* blood cells moving through the loop */}
            <path d={loop} className="s-paper a-blood" strokeWidth="1.5" strokeDasharray="0.1 7.9" />
          </g>
        );
      })}

      <text x="62" y="152" textAnchor="middle" className="t-soft" fontSize="12">
        mtDNA
      </text>
      <text x="160" y="160" textAnchor="middle" className="t-soft" fontSize="12">
        kidney
      </text>
      <text x="263" y="176" textAnchor="middle" className="t-soft" fontSize="12">
        capillaries
      </text>
    </Frame>
  );
}

/* 3. Capillary density and kidney injury — the fingertip through a microscope
   beside the kidney: dense capillaries with a healthy one, sparse capillaries
   with a scarred one. */
function Density() {
  const views: { y: number; label: string; fill: string; stroke: string; loops: Pt[]; scars: Pt[] }[] = [
    {
      y: 55,
      label: "dense",
      fill: "f-acc",
      stroke: "s-acc",
      loops: [[81, 52], [91, 52], [101, 52], [111, 52], [121, 52], [86, 76], [96, 76], [106, 76], [116, 76]],
      scars: [],
    },
    {
      y: 145,
      label: "sparse",
      fill: "f-warm",
      stroke: "s-warm",
      loops: [[87, 142], [114, 142], [101, 166]],
      scars: [[157, 80], [146, 94], [161, 99], [150, 114], [165, 126]],
    },
  ];

  return (
    <Frame id="dens">
      {views.map(({ y, label, fill, stroke, loops, scars }) => (
        <g key={label}>
          {/* what the microscope shows */}
          <circle cx="104" cy={y} r="38" className="f-paper s-soft" strokeWidth="1.6" />
          {loops.map(([x, base]) => (
            <g key={`${x}-${base}`} fill="none" strokeLinecap="round">
              <path d={hairpin(x, base, 25, 6)} className="s-warm" strokeWidth="2.6" />
              <path d={hairpin(x, base, 25, 6)} className="s-paper a-blood" strokeWidth="1.3" strokeDasharray="0.1 7.9" />
            </g>
          ))}
          <path d={`M 149 ${y}H190`} className="s-soft a-flow" strokeWidth="1.6" strokeDasharray="4 4" />
          <text x="169" y={y - 8} textAnchor="middle" className="t-soft" fontSize="12">
            {label}
          </text>
          {/* the kidney that goes with it */}
          <g transform={`translate(218 ${y}) scale(0.86) translate(-160 -102)`}>
            <g className={scars.length ? undefined : "a-beat"}>
              <path d={KIDNEY} className={`${fill} ${stroke}`} fillOpacity="0.16" strokeWidth="2.9" />
              <path d={URETER} className={stroke} strokeWidth="2.7" fill="none" strokeLinecap="round" />
              {scars.map(([sx, sy], i) => (
                <circle key={sy} cx={sx} cy={sy} r="4" className={`${fill} a-pop`} style={at(r1(0.6 + i * 0.35))} />
              ))}
            </g>
          </g>
        </g>
      ))}
    </Frame>
  );
}

/* 4. Time-resolved capillaroscopy — a stack of video frames, capillary loops
   detected in each, and their density traced over time. */
function Tnfc() {
  const loops: { x: number; h: number; box: boolean }[] = [
    { x: 46, h: 46, box: true },
    { x: 74, h: 54, box: false },
    { x: 100, h: 42, box: true },
    { x: 126, h: 50, box: true },
    { x: 152, h: 38, box: false },
  ];
  const chart: Pt[] = [
    [214, 130],
    [228, 118],
    [242, 124],
    [256, 104],
    [270, 110],
    [284, 92],
    [298, 98],
  ];

  return (
    <Frame id="tnfc">
      {/* frames further back in time */}
      <g className="a-advance">
        <rect x="44" y="32" width="152" height="112" rx="10" className="f-paper s-faint" opacity="0.5" strokeWidth="1.2" />
        <rect x="34" y="42" width="152" height="112" rx="10" className="f-paper s-faint" opacity="0.75" strokeWidth="1.2" />
      </g>
      {/* current frame */}
      <rect x="24" y="52" width="152" height="112" rx="10" className="f-paper s-soft" strokeWidth="1.4" />
      <path d="M 30 150 C 70 140, 130 140, 170 150" className="s-faint" strokeWidth="2" fill="none" />
      {loops.map(({ x, h, box }, i) => (
        <g key={x} fill="none">
          <path d={hairpin(x, 140, h)} className="s-warm" strokeWidth="3.4" strokeLinecap="round" />
          <path d={hairpin(x, 140, h)} className="s-paper a-blood" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="0.1 7.9" />
          {box && (
            <rect
              x={x - 6}
              y={r1(140 - h * 0.78 - 8)}
              width="22"
              height={r1(h * 0.78 + 12)}
              rx="4"
              className="s-acc a-pop"
              style={at(0.5 + i * 0.16)}
              strokeWidth="1.6"
            />
          )}
        </g>
      ))}
      {/* time axis */}
      <path d="M 30 176 L 182 176" pathLength="1" className="s-soft a-draw a-slow" style={at(0.4)} strokeWidth="1.4" />
      <path d="M 176 171 L 184 176 L 176 181" className="s-soft" strokeWidth="1.4" fill="none" />
      <text x="190" y="180" className="t-soft" fontSize="12">
        t
      </text>
      {/* density over time */}
      <path d="M 210 64 L 210 140 L 304 140" className="s-faint" strokeWidth="1.4" fill="none" />
      <path
        d={`M${chart.map((p) => p.join(" ")).join("L")}`}
        pathLength="1"
        className="s-acc a-draw a-slow"
        style={at(1.1)}
        strokeWidth="2.4"
        fill="none"
        strokeLinejoin="round"
      />
      {chart.map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r="2.6" className="f-acc a-pop" style={at(r1(1.1 + i * 0.2))} />
      ))}
      <text x="214" y="58" className="t-soft" fontSize="12">
        density
      </text>
    </Frame>
  );
}

/* 5. Public speaking — a speaker's voice, gestures and words, read by a model
   that returns feedback. */
function Speaking() {
  // The voice, as bars. Split into three sets that swell at different moments.
  const wave = [0, 1, 2].map((set) =>
    Array.from({ length: 34 }, (_, i) => {
      if (i % 3 !== set) return "";
      const amp = 9 * Math.abs(Math.sin(i * 0.55)) * (0.5 + 0.5 * Math.sin(i * 0.21));
      return `M${104 + i * 3} ${r1(70 - amp)}V${r1(70 + amp)}`;
    }).join(""),
  );

  return (
    <Frame id="spk">
      {/* speaker, with tracked pose */}
      <circle cx="56" cy="62" r="12" className="f-ink" />
      <path d="M 32 112 C 32 88, 80 88, 80 112 Z" className="f-ink" opacity="0.85" />
      <path d="M 34 116 L 78 116 L 72 166 L 40 166 Z" className="f-soft" />
      <g className="s-acc" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 44 96 L 30 82" />
        <path d="M 68 96 L 80 108 L 92 102" />
      </g>
      <path d={dots([[44, 96], [30, 82], [68, 96], [80, 108], [92, 102]])} className="s-acc" strokeWidth="5.6" strokeLinecap="round" />
      <g className="a-wave" style={{ transformOrigin: "30px 82px" }}>
        <path d="M 30 82 L 26 60" className="s-acc" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="26" cy="60" r="2.8" className="f-acc" />
        <path d="M 26 60 C 14 52, 18 40, 30 44" className="s-acc" strokeWidth="1.6" strokeDasharray="3 3" fill="none" />
      </g>

      {/* three streams: voice, gesture, words */}
      {wave.map((d, i) => (
        <path key={i} d={d} className="s-cool a-voice" style={at(i * 0.13)} strokeWidth="2" strokeLinecap="round" />
      ))}
      <path
        d="M 104 102 C 124 88, 140 116, 160 102 S 190 90, 200 100"
        pathLength="1"
        className="s-acc a-draw a-slow"
        style={at(0.2)}
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      {[
        [104, 128, 34],
        [142, 128, 22],
        [168, 128, 28],
        [104, 136, 26],
        [134, 136, 40],
      ].map(([x, y, w], i) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height="4" rx="2" className="f-faint a-grow" style={at(r1(0.3 + i * 0.22))} />
      ))}
      <path d="M 202 70 Q 214 70 218 88 M 202 100 L 216 100 M 202 132 Q 214 132 218 114" className="s-soft" strokeWidth="1.6" fill="none" />

      {/* the model */}
      <rect x="216" y="84" width="32" height="32" rx="9" className="f-paper s-warm" strokeWidth="2" />
      <path
        d="M 232 90 L 235 97 L 242 100 L 235 103 L 232 110 L 229 103 L 222 100 L 229 97 Z"
        className="f-warm a-spark"
        style={at(1.3)}
      />

      {/* feedback */}
      <path d="M 250 100 L 258 100" className="s-soft" strokeWidth="1.6" />
      <rect x="260" y="52" width="48" height="96" rx="9" className="f-paper s-faint" strokeWidth="1.2" />
      <rect x="268" y="62" width="24" height="4" rx="2" className="f-faint" />
      {[
        [80, 30, "f-acc"],
        [100, 22, "f-cool"],
        [120, 26, "f-warm"],
      ].map(([y, w, cls], i) => (
        <g key={y as number}>
          <rect x="268" y={y as number} width={w as number} height="6" rx="3" className={`${cls} a-grow`} style={at(r1(1.9 + i * 0.3))} />
          <circle cx="300" cy={(y as number) + 3} r="3" className="f-acc a-pop" style={at(r1(2.2 + i * 0.3))} />
        </g>
      ))}
    </Frame>
  );
}

/* 6. The World of AI — a world woven from a neural network, for students. */
function WorldAi() {
  const cx = 160;
  const cy = 108;
  const R = 62;
  const nodes: Pt[] = [
    [cx - 38, cy - 30],
    [cx + 6, cy - 46],
    [cx + 44, cy - 22],
    [cx - 48, cy + 8],
    [cx - 4, cy - 6],
    [cx + 40, cy + 18],
    [cx - 26, cy + 40],
    [cx + 18, cy + 46],
  ];
  const edges: [number, number][] = [
    [0, 1], [1, 2], [0, 4], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [4, 6], [4, 7], [5, 7], [6, 7], [0, 3],
  ];

  return (
    <Frame id="wai">
      <ellipse cx={cx} cy={cy + 2} rx="128" ry="34" className="s-faint a-orbit" strokeWidth="1.4" strokeDasharray="4 5" fill="none" />
      <circle cx={cx} cy={cy} r={R} className="f-acc s-soft" fillOpacity="0.08" strokeWidth="1.6" />
      <ellipse cx={cx} cy={cy} rx={r1(R * 0.45)} ry={R} className="s-faint a-meridian" strokeWidth="1.2" fill="none" />
      <ellipse cx={cx} cy={cy} rx={r1(R * 0.82)} ry={R} className="s-faint a-meridian" strokeWidth="1.2" fill="none" />
      <ellipse cx={cx} cy={cy - 24} rx={R * 0.92} ry="10" className="s-faint" strokeWidth="1.2" fill="none" />
      <ellipse cx={cx} cy={cy + 2} rx={R} ry="12" className="s-faint" strokeWidth="1.2" fill="none" />
      <ellipse cx={cx} cy={cy + 28} rx={R * 0.9} ry="10" className="s-faint" strokeWidth="1.2" fill="none" />
      {edges.map(([a, b], i) => (
        <path
          key={`${a}-${b}`}
          d={`M${nodes[a].join(" ")}L${nodes[b].join(" ")}`}
          pathLength="1"
          className="s-acc a-draw"
          style={at(r1(0.2 + i * 0.12))}
          strokeWidth="1.5"
          opacity="0.75"
        />
      ))}
      {nodes.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4.2" className="f-acc a-pop" style={at(r1(0.1 + i * 0.2))} />
      ))}

      {/* graduation cap */}
      <g transform="translate(112 22)">
        <path d="M 0 18 L 34 6 L 68 18 L 34 30 Z" className="f-ink" />
        <path d="M 16 23 L 16 34 C 26 41, 42 41, 52 34 L 52 23 L 34 30 Z" className="f-ink" opacity="0.85" />
        <g className="a-swing" style={{ transformOrigin: "62px 20px" }}>
          <path d="M 62 20 L 62 38" className="s-warm" strokeWidth="2" />
          <circle cx="62" cy="40" r="3.2" className="f-warm" />
        </g>
      </g>

      {/* what students meet: language, images, code */}
      <g transform="translate(26 112)">
        <g className="a-bob" style={at(0.15)}>
          <rect width="30" height="30" rx="8" className="f-paper s-faint" strokeWidth="1.2" />
          <path d="M 8 10 H 22 V 18 H 14 L 10 22 V 18 H 8 Z" className="s-cool" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        </g>
      </g>
      <g transform="translate(262 60)">
        <g className="a-bob" style={at(0.5)}>
          <rect width="30" height="30" rx="8" className="f-paper s-faint" strokeWidth="1.2" />
          <path d="M 7 21 L 13 14 L 17 18 L 20 15 L 24 21 Z" className="f-warm" />
          <circle cx="20" cy="10" r="2.4" className="f-warm" />
        </g>
      </g>
      <g transform="translate(266 138)">
        <g className="a-bob" style={at(0.85)}>
          <rect width="30" height="30" rx="8" className="f-paper s-faint" strokeWidth="1.2" />
          <path d="M 12 10 L 7 15 L 12 20 M 18 10 L 23 15 L 18 20" className="s-acc" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </Frame>
  );
}

/* 7. SANGO — a robot that plans around *groups* of people rather than
   threading between individuals. */
const ROUTE = "M 34 172 C 92 172, 112 112, 160 104 S 214 76, 228 86 S 270 96, 292 32";

function Sango() {
  const groups: { hull: string; people: Pt[]; heading: Pt }[] = [
    {
      hull: "M 96 50 C 120 36, 150 44, 150 64 C 150 84, 118 92, 100 82 C 86 74, 82 58, 96 50 Z",
      people: [
        [104, 60],
        [120, 54],
        [136, 64],
        [116, 76],
      ],
      heading: [-12, 6],
    },
    {
      hull: "M 182 116 C 202 102, 238 108, 238 128 C 238 148, 204 154, 188 144 C 174 136, 170 124, 182 116 Z",
      people: [
        [192, 126],
        [210, 118],
        [224, 132],
        [204, 140],
      ],
      heading: [10, -8],
    },
    {
      hull: "M 232 40 C 248 30, 274 36, 272 52 C 270 66, 246 70, 236 62 C 226 56, 224 46, 232 40 Z",
      people: [
        [242, 48],
        [258, 44],
        [256, 60],
      ],
      heading: [-6, 12],
    },
  ];
  const loners: Pt[] = [
    [72, 128],
    [170, 72],
    [286, 112],
  ];

  return (
    <Frame id="sango">
      {groups.map((g, gi) => (
        <g key={gi}>
          <path d={g.hull} className="f-warm s-warm a-notice" style={at([0.9, 1.5, 2.2][gi])} fillOpacity="0.12" strokeWidth="1.5" strokeDasharray="4 3" />
          <path
            d={g.people.map(([x, y]) => `M${x} ${y}l${r1(g.heading[0] * 0.8)} ${r1(g.heading[1] * 0.8)}`).join("")}
            className="s-soft"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path d={dots(g.people)} className="s-ink" strokeWidth="10" strokeLinecap="round" />
        </g>
      ))}
      <path d={dots(loners)} className="s-soft" strokeWidth="9" strokeLinecap="round" />

      {/* the planned path, weaving between groups */}
      <path d={ROUTE} className="s-acc" strokeWidth="2.6" strokeDasharray="7 5" fill="none" strokeLinecap="round" />
      {/* goal */}
      <path d="M 292 34 L 292 12" className="s-ink" strokeWidth="2" strokeLinecap="round" />
      <path d="M 292 12 L 306 17 L 292 22 Z" className="f-acc a-flag" style={{ transformOrigin: "292px 17px" }} />
      {/* robot, drawn around the origin so it can travel along the route */}
      <g transform="translate(34 172)" className="a-rest">
        <circle r="9" className="f-acc" />
        <path d="M -5 -4.6 L 6.5 0 L -5 4.6 L -2 0 Z" className="f-paper" />
      </g>
      <g className="a-travel" style={{ offsetPath: `path("${ROUTE}")` }}>
        <circle r="9" className="f-acc" />
        <path d="M -5 -4.6 L 6.5 0 L -5 4.6 L -2 0 Z" className="f-paper" />
      </g>
    </Frame>
  );
}

const ART: Record<ArtKind, () => React.JSX.Element> = {
  ground3d: Ground3D,
  mapckd: MapCkd,
  density: Density,
  tnfc: Tnfc,
  speaking: Speaking,
  worldai: WorldAi,
  sango: Sango,
};

export function PaperArt({ kind }: { kind: ArtKind }) {
  const Art = ART[kind];
  return <Art />;
}

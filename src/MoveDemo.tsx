import { Pause, Play } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { tr, type Lang } from "./domain";
import { exerciseMuscles, muscleNames, type Muscle } from "./muscles";
import {
  FLOOR,
  cycleLength,
  dir,
  moveDemos,
  mistakeDemo,
  poseAt,
  solve,
  type Demo,
  type Joints,
  type Pt,
} from "./move-demos";

const M = (...pts: Pt[]) => `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L")}`;
const circle = ([x, y]: Pt, r: number) =>
  `M${(x - r).toFixed(1)} ${y.toFixed(1)} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

function gearPath(demo: Demo, j: Joints, i: 0 | 1) {
  const hand = j.hand[i];
  if (!demo.gear || (demo.gear === "db-near" && i === 1)) return "";
  if (demo.gear === "bar") return circle(hand, 13);
  if (demo.gear === "handle") return circle(hand, 4.5);
  // Dumbbell drawn across the grip: a handle with a plate at each end.
  const f = [hand[0] - j.elbow[i][0], hand[1] - j.elbow[i][1]];
  const len = Math.hypot(f[0], f[1]) || 1;
  const p: Pt = [-f[1] / len, f[0] / len];
  const end = (k: number): Pt => [hand[0] + p[0] * k, hand[1] + p[1] * k];
  const plate = (c: Pt) => M([c[0] - (f[0] / len) * 5, c[1] - (f[1] / len) * 5], [c[0] + (f[0] / len) * 5, c[1] + (f[1] / len) * 5]);
  return `${M(end(-8), end(8))} ${plate(end(-8))} ${plate(end(8))}`;
}

/** Comic action lines trailing whichever body point moves fastest. */
function speedLines(now: Joints, before: Joints) {
  const points = (j: Joints) => [j.hand[0], j.hand[1], j.ankle[0], j.ankle[1], j.hip, j.head];
  const prev = points(before);
  let best: [Pt, number, number] | null = null;
  points(now).forEach((p, i) => {
    const v = [p[0] - prev[i][0], p[1] - prev[i][1]];
    const speed = Math.hypot(v[0], v[1]);
    if (speed > 2.5 && (!best || speed > Math.hypot(best[1], best[2]))) best = [p, v[0], v[1]];
  });
  if (!best) return "";
  const [p, vx, vy] = best as [Pt, number, number];
  const speed = Math.hypot(vx, vy);
  const u: Pt = [vx / speed, vy / speed];
  const len = Math.min(16, 5 + speed);
  return [-7, 0, 7]
    .map((k, i) => {
      const start = 13 + (i === 1 ? 0 : 4);
      const s: Pt = [p[0] - u[0] * start - u[1] * k, p[1] - u[1] * start + u[0] * k];
      return M(s, [s[0] - u[0] * len, s[1] - u[1] * len]);
    })
    .join(" ");
}

/** Every animated path, keyed so a frame update only rewrites `d`. */
function shapes(demo: Demo, j: Joints, before?: Joints, muscles: Muscle[] = []): Record<string, string> {
  const segment = (a: Pt, b: Pt, start = 0.15, end = 0.85) =>
    M([a[0] + (b[0] - a[0]) * start, a[1] + (b[1] - a[1]) * start],
      [a[0] + (b[0] - a[0]) * end, a[1] + (b[1] - a[1]) * end]);
  const has = (...names: Muscle[]) => names.some((name) => muscles.includes(name));
  const limb = (i: 0 | 1) => ({
    arm: M(j.shoulder[i], j.elbow[i], j.hand[i]),
    leg: M(j.pelvis[i], j.knee[i], j.ankle[i]),
    shorts: M(j.pelvis[i], [
      j.pelvis[i][0] + (j.knee[i][0] - j.pelvis[i][0]) * 0.5,
      j.pelvis[i][1] + (j.knee[i][1] - j.pelvis[i][1]) * 0.5,
    ]),
    foot: M(j.ankle[i], j.toe[i]),
    gear: gearPath(demo, j, i),
  });
  const near = limb(0);
  const far = limb(1);
  const face = Math.atan2(j.head[0] - j.neck[0], -(j.head[1] - j.neck[1])) * (180 / Math.PI);
  const eyeDir = dir(demo.view === "front" ? face + 180 : face + 90);
  const eye: Pt = demo.view === "front"
    ? [j.head[0], j.head[1] + 1]
    : [j.head[0] + eyeDir[0] * 5 + dir(face)[0] * 1.5, j.head[1] + eyeDir[1] * 5 + dir(face)[1] * 1.5];
  const back = dir(face - 90);
  const hair = demo.view === "front"
    ? M([j.head[0] - 9, j.head[1] - 3], [j.head[0], j.head[1] - 11], [j.head[0] + 9, j.head[1] - 3])
    : M(
        [j.head[0] + dir(face)[0] * 9 + back[0] * 2, j.head[1] + dir(face)[1] * 9 + back[1] * 2],
        [j.head[0] + dir(face - 45)[0] * 9, j.head[1] + dir(face - 45)[1] * 9],
        [j.head[0] + back[0] * 9, j.head[1] + back[1] * 9],
      );
  const extras = Object.fromEntries(
    (demo.extras ?? []).map((x, i) => [`x${i}`, x.d(j)]),
  );
  return {
    ...extras,
    muscleTorso: has("chest", "back", "core") ? segment(j.hip, j.neck) : "",
    muscleArm: has("biceps", "triceps", "shoulders")
      ? segment(j.shoulder[0], j.elbow[0], 0.12, has("biceps", "triceps") ? 0.85 : 0.4) : "",
    muscleThigh: has("quads", "hamstrings", "glutes")
      ? segment(j.pelvis[0], j.knee[0], 0.1, has("quads", "hamstrings") ? 0.85 : 0.4) : "",
    muscleShin: has("calves") ? segment(j.knee[0], j.ankle[0]) : "",
    armFar: far.arm,
    legFar: far.leg,
    footFar: far.foot,
    shortsFar: far.shorts,
    gearFar: far.gear,
    torso: M(j.hip, j.neck),
    head: circle(j.head, 11),
    hair,
    speed: before ? speedLines(j, before) : "",
    eye: demo.view === "front"
      ? `${circle([eye[0] - 3.5, eye[1]], 1.3)} ${circle([eye[0] + 3.5, eye[1]], 1.3)}`
      : circle(eye, 1.4),
    legNear: near.leg,
    footNear: near.foot,
    shortsNear: near.shorts,
    armNear: near.arm,
    gearNear: near.gear,
  };
}

/** Back-to-front paint order: [key, class] pairs; ink outlines precede fills. */
const layers: [string, string][] = [
  ["armFar", "ink limb"],
  ["armFar", "skin far"],
  ["gearFar", "gear"],
  ["legFar", "ink leg"],
  ["legFar", "skin far leg"],
  ["shortsFar", "shorts far"],
  ["footFar", "shoe"],
  ["x0", "extra"],
  ["x1", "extra"],
  ["torso", "ink trunk"],
  ["torso", "shirt"],
  ["muscleTorso", "muscle-highlight trunk"],
  ["legNear", "ink leg"],
  ["legNear", "skin leg"],
  ["shortsNear", "shorts"],
  ["muscleThigh", "muscle-highlight thigh"],
  ["muscleShin", "muscle-highlight shin"],
  ["footNear", "shoe"],
  ["head", "head"],
  ["hair", "hair"],
  ["eye", "eye"],
  ["armNear", "ink limb"],
  ["armNear", "skin"],
  ["muscleArm", "muscle-highlight arm"],
  ["gearNear", "gear"],
  ["speed", "speed"],
];

// Animate "on twos" (12 drawings a second), the stepped cadence of Spider-Verse-style comics in motion.
const STEP = 1000 / 12;
const SFX = ["POW!", "BAM!", "WHAM!", "KAPOW!", "BOOM!", "ZAP!"];
const burst = Array.from({ length: 24 }, (_, i) => {
  const r = i % 2 ? 17 : 31;
  const a = (i / 24) * Math.PI * 2;
  return `${(Math.cos(a) * r * 1.35).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
}).join(" ");
const rays = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return `M${(120 + c * 84).toFixed(1)} ${(98 + s * 84).toFixed(1)} L${(120 + c * 190).toFixed(1)} ${(98 + s * 190).toFixed(1)}`;
}).join(" ");

export default function MoveDemo({ id, lang, name }: { id: string; lang: Lang; name: string }) {
  const [playing, setPlaying] = useState(
    () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  const [slow, setSlow] = useState(false);
  const [showMistake, setShowMistake] = useState(false);
  const mistake = useMemo(() => showMistake ? mistakeDemo(id) : null, [id, showMistake]);
  const muscles = exerciseMuscles[id] ?? [];
  if (!moveDemos[id]) return null;
  return (
    <div className="demo-comparison">
      <DemoPanel key={id} id={id} demo={moveDemos[id]} lang={lang} name={name} playing={playing} slow={slow} muscles={muscles} />
      <div className="demo-muscle-legend">
        <span className="demo-muscle-dot" aria-hidden="true" />
        {tr(lang, "Working muscles", "Aktivni mišići")}: {muscles.map((muscle) => tr(lang, ...muscleNames[muscle])).join(", ")}
      </div>
      <div className="demo-controls">
        <button type="button" className="btn secondary small" aria-pressed={!playing} onClick={() => setPlaying((value) => !value)}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
          {playing ? tr(lang, "Pause animation", "Pauzirajte animaciju") : tr(lang, "Play animation", "Pokrenite animaciju")}
        </button>
        <button type="button" className="btn secondary small" aria-pressed={slow}
          aria-label={tr(lang, "Slow animation at half speed", "Usporite animaciju na pola brzine")} onClick={() => setSlow((value) => !value)}>
          {slow ? tr(lang, "Slow ×0.5", "Sporo ×0.5") : tr(lang, "Normal", "Normalno")}
        </button>
        <button type="button" className="btn secondary small" aria-expanded={showMistake} onClick={() => setShowMistake((value) => !value)}>
          {showMistake ? tr(lang, "Hide common mistake", "Sakrijte čestu grešku") : tr(lang, "Show common mistake", "Prikažite čestu grešku")}
        </button>
      </div>
      {mistake && <div className="demo-mistake">
        <p className="eyebrow">{tr(lang, "Common mistake", "Česta greška")}</p>
        <DemoPanel key={`${id}-mistake`} id={id} demo={mistake.demo} lang={lang}
          name={`${name}: ${tr(lang, ...mistake.say)}`} playing={playing} slow={slow} />
        <p className="demo-mistake-caption">{tr(lang, ...mistake.say)}</p>
      </div>}
    </div>
  );
}

function DemoPanel({ id, demo, lang, name, playing, slow, muscles }: {
  id: string; demo: Demo; lang: Lang; name: string; playing: boolean; slow: boolean; muscles?: Muscle[];
}) {
  const uid = `d${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const svg = useRef<SVGSVGElement>(null);
  const caption = useRef<HTMLSpanElement>(null);
  const sfx = useRef<SVGGElement>(null);
  const clock = useRef(0);
  const highlighted = muscles ?? [];
  const effort =
    demo?.effort ??
    demo?.frames.reduce((best, f, i, all) => ((f.hold ?? 0) > (all[best].hold ?? 0) ? i : best), 0);
  const word = SFX[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % SFX.length];

  useEffect(() => {
    const root = svg.current;
    if (!demo || !root) return;
    const paths = [...root.querySelectorAll<SVGPathElement>("[data-k]")];
    const extraClass = (demo.extras ?? []).map((x) => x.cls);
    paths.forEach((el) => {
      const k = el.dataset.k!;
      if (k.startsWith("x")) el.setAttribute("class", `extra ${extraClass[Number(k.slice(1))] ?? ""}`);
    });
    let shown = -1;
    let drawn = -1;
    const draw = () => {
      const t = Math.floor(clock.current / STEP) * STEP;
      if (t === drawn) return;
      drawn = t;
      const { pose, frame, holding } = poseAt(demo, t);
      const before = playing ? solve(demo, poseAt(demo, t - 120).pose) : undefined;
      const d = shapes(demo, solve(demo, pose), before, highlighted);
      for (const el of paths) el.setAttribute("d", d[el.dataset.k!] ?? "");
      sfx.current?.classList.toggle("on", playing && holding && frame === effort);
      if (frame !== shown && caption.current) {
        shown = frame;
        caption.current.textContent = tr(lang, ...demo.frames[frame].say);
      }
    };
    draw();
    // Direct manipulation: dragging across the panel scrubs the rep 1:1 (panel width = one full cycle).
    let scrub: { id: number; x: number; clock: number; active: boolean } | null = null;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      scrub = { id: e.pointerId, x: e.clientX, clock: clock.current, active: false };
    };
    const move = (e: PointerEvent) => {
      if (!scrub || scrub.id !== e.pointerId) return;
      const dx = e.clientX - scrub.x;
      if (!scrub.active) {
        if (Math.abs(dx) < 6) return;
        scrub.active = true;
        root.setPointerCapture(e.pointerId);
        root.classList.add("scrubbing");
      }
      clock.current = scrub.clock + (dx / root.getBoundingClientRect().width) * cycleLength(demo);
      draw();
    };
    const up = (e: PointerEvent) => {
      if (!scrub || scrub.id !== e.pointerId) return;
      scrub = null;
      root.classList.remove("scrubbing");
    };
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);
    const detach = () => {
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerup", up);
      root.removeEventListener("pointercancel", up);
    };
    if (!playing) return detach;
    let last = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      if (!scrub?.active) clock.current += (now - last) * (slow ? 0.5 : 1);
      last = now;
      draw();
      raf = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(raf);
      detach();
    };
  }, [demo, effort, lang, playing, slow, muscles]);

  if (!demo) return null;
  const label = tr(lang, `Animated demonstration: ${name}`, `Animirana demonstracija: ${name}`);
  const tint = (color: string, suffix: string) => (
    <filter id={`${uid}-${suffix}`}>
      <feFlood floodColor={color} />
      <feComposite in2="SourceAlpha" operator="in" />
    </filter>
  );
  return (
    <figure className="move-demo">
      <svg
        ref={svg}
        viewBox="0 0 240 180"
        role="img"
        aria-label={label}
        style={{ "--benday": `url(#${uid}-benday)`, "--muscle-dots": `url(#${uid}-muscles)` } as CSSProperties}
      >
        <defs>
          <pattern id={`${uid}-muscles`} width="2.8" height="2.8" patternUnits="userSpaceOnUse">
            <rect width="2.8" height="2.8" fill="#ff2e8855" />
            <circle cx="1.4" cy="1.4" r="0.9" fill="#ff2e88" />
          </pattern>
          <pattern id={`${uid}-dots`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
            <circle cx="3.5" cy="3.5" r="1.5" fill="#ff2e8840" />
          </pattern>
          <pattern id={`${uid}-benday`} width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
            <rect width="3.2" height="3.2" fill="#e8a477" />
            <circle cx="1.6" cy="1.6" r="0.95" fill="#b8553d" />
          </pattern>
          {tint("#00b7ff", "cyan")}
          {tint("#ff2e88", "magenta")}
        </defs>
        <rect className="demo-paper" width="240" height="180" />
        <path className="demo-rays" d={rays} />
        <circle className="demo-sun" cx="120" cy="98" r="74" />
        <circle className="demo-dots" cx="120" cy="98" r="74" fill={`url(#${uid}-dots)`} />
        <circle className="demo-ring" cx="123" cy="96" r="74" />
        {demo.props?.map((d) => <path key={d} className="prop" d={d} />)}
        <path className="floor" d={`M0 ${FLOOR + 1.5} H240`} />
        <path className="hatch" d={Array.from({ length: 16 }, (_, i) => `M${i * 16 + 4} ${FLOOR + 5} l-6 6`).join(" ")} />
        <use href={`#${uid}-fig`} className="misreg" filter={`url(#${uid}-cyan)`} transform="translate(-2.4 1)" />
        <use href={`#${uid}-fig`} className="misreg" filter={`url(#${uid}-magenta)`} transform="translate(2.2 -0.8)" />
        <g id={`${uid}-fig`}>
          {layers.map(([k, cls], i) => (
            <path key={i} data-k={k} className={cls} />
          ))}
        </g>
        <g ref={sfx} className="demo-sfx" transform="translate(178 66) rotate(-9)">
          <g>
            <polygon points={burst} />
            <text textAnchor="middle" dominantBaseline="central">{word}</text>
          </g>
        </g>
      </svg>
      <figcaption>
        <span ref={caption} className="demo-caption" aria-hidden="true" />
      </figcaption>
    </figure>
  );
}

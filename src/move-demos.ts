import { exercises } from "./exercises";

// Comic-style exercise demonstrations: authored key poses, 2-bone IK and
// forward kinematics in a 240 × 180 side-view stage (floor at y = 168).
export type Pt = [number, number];
type Pair<T> = [T, T];
export type Say = [en: string, bs: string];

export interface Pose {
  hip: Pt;
  /** Degrees: 0 points up, 90 faces right (the figure's front in side view). */
  torso: number;
  /** Hand targets relative to each shoulder, or absolute when `fixedHands`. */
  arms: Pair<Pt>;
  /** Ankle targets, absolute. */
  legs: Pair<Pt>;
  /** Foot angles; side view defaults to flat (90). */
  feet?: Pair<number>;
  /** Front view: torso foreshortening (1 = upright, smaller = bent forward). */
  lean?: number;
  /** Head angle; defaults to the torso angle. */
  head?: number;
}
export interface Frame extends Pose {
  /** Caption shown while moving into, and holding, this frame. */
  say: Say;
  hold?: number;
}
export interface Joints {
  hip: Pt;
  neck: Pt;
  head: Pt;
  shoulder: Pair<Pt>;
  elbow: Pair<Pt>;
  hand: Pair<Pt>;
  pelvis: Pair<Pt>;
  knee: Pair<Pt>;
  ankle: Pair<Pt>;
  toe: Pair<Pt>;
}
export interface Demo {
  view?: "side" | "front";
  frames: Frame[];
  /** Milliseconds per movement between frames. */
  ms?: number;
  gear?: "db" | "db-near" | "bar" | "handle";
  fixedHands?: Pair<boolean>;
  /** Draw arms as straight projections (movement across the viewing plane). */
  straight?: boolean;
  elbows?: Pair<1 | -1>;
  knees?: Pair<1 | -1>;
  /** Static scenery drawn behind the figure (bench, seat, wall). */
  props?: string[];
  /** Moving scenery derived from joints (bands, cables, pads). */
  extras?: { cls: "band" | "cable" | "pad" | "frame"; d: (j: Joints) => string }[];
  /** Frame whose hold gets the comic sound-effect burst (the hard part of the rep). */
  effort?: number;
}

export const FLOOR = 168;
export const BONES = {
  torso: 44,
  neck: 13,
  upperArm: 24,
  forearm: 22,
  thigh: 32,
  shin: 30,
  foot: 12,
} as const;
const HOLD = 320;
const MOVE = 1050;

const rad = (deg: number) => (deg * Math.PI) / 180;
export const dir = (deg: number): Pt => [
  Math.sin(rad(deg)),
  -Math.cos(rad(deg)),
];
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
];
export const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Two-bone IK; `bend` picks the side the middle joint points to. */
export function ik(
  root: Pt,
  target: Pt,
  a: number,
  b: number,
  bend: number,
  straight = false,
): [mid: Pt, end: Pt] {
  const d = Math.max(dist(root, target), 1e-6);
  const u: Pt = [(target[0] - root[0]) / d, (target[1] - root[1]) / d];
  if (straight) {
    const len = Math.min(d, a + b);
    return [add(root, u, (len * a) / (a + b)), add(root, u, len)];
  }
  const reach = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.01);
  const x = (a * a - b * b + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const perp: Pt = bend > 0 ? [u[1], -u[0]] : [-u[1], u[0]];
  return [add(add(root, u, x), perp, h), add(root, u, reach)];
}

export function solve(demo: Demo, pose: Pose): Joints {
  const front = demo.view === "front";
  const up = dir(pose.torso);
  const side: Pt = [Math.cos(rad(pose.torso)), Math.sin(rad(pose.torso))];
  const neck = add(pose.hip, up, BONES.torso * (pose.lean ?? 1));
  const head = add(neck, dir(pose.head ?? pose.torso), BONES.neck);
  const spread = (p: Pt, w: number): Pair<Pt> =>
    front ? [add(p, side, w), add(p, side, -w)] : [p, p];
  const shoulder = spread(neck, 14);
  const pelvis = spread(pose.hip, 8);
  const elbows = demo.elbows ?? (front ? [1, -1] : [-1, -1]);
  const knees = demo.knees ?? (front ? [1, -1] : [1, 1]);
  const arm = [0, 1].map((i) =>
    ik(
      shoulder[i],
      demo.fixedHands?.[i] ? pose.arms[i] : add(shoulder[i], pose.arms[i]),
      BONES.upperArm,
      BONES.forearm,
      elbows[i],
      demo.straight,
    ),
  );
  const leg = [0, 1].map((i) =>
    ik(pelvis[i], pose.legs[i], BONES.thigh, BONES.shin, knees[i]),
  );
  const feet = pose.feet ?? (front ? [90, -90] : [90, 90]);
  const footLen = front ? 7 : BONES.foot;
  const ankle: Pair<Pt> = [leg[0][1], leg[1][1]];
  return {
    hip: pose.hip,
    neck,
    head,
    shoulder,
    elbow: [arm[0][0], arm[1][0]],
    hand: [arm[0][1], arm[1][1]],
    pelvis,
    knee: [leg[0][0], leg[1][0]],
    ankle,
    toe: [add(ankle[0], dir(feet[0]), footLen), add(ankle[1], dir(feet[1]), footLen)],
  };
}

const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

export function blend(a: Pose, b: Pose, t: number): Pose {
  const k = ease(t);
  const footPath = (i: 0 | 1): Pt => {
    const p = lerpPt(a.legs[i], b.legs[i], k);
    // A stepping foot lifts instead of sliding along the floor.
    return Math.abs(b.legs[i][0] - a.legs[i][0]) > 12
      ? [p[0], p[1] - Math.sin(Math.PI * k) * 14]
      : p;
  };
  const af = a.feet ?? [90, 90];
  const bf = b.feet ?? [90, 90];
  return {
    hip: lerpPt(a.hip, b.hip, k),
    torso: lerp(a.torso, b.torso, k),
    arms: [lerpPt(a.arms[0], b.arms[0], k), lerpPt(a.arms[1], b.arms[1], k)],
    legs: [footPath(0), footPath(1)],
    feet: a.feet || b.feet ? [lerp(af[0], bf[0], k), lerp(af[1], bf[1], k)] : undefined,
    lean: lerp(a.lean ?? 1, b.lean ?? 1, k),
    head: lerp(a.head ?? a.torso, b.head ?? b.torso, k),
  };
}

export const cycleLength = (demo: Demo) =>
  demo.frames.reduce((sum, f) => sum + (f.hold ?? HOLD) + (demo.ms ?? MOVE), 0);

/** Pose at `time` ms. Each step holds frame i, then moves into the next frame. */
export function poseAt(demo: Demo, time: number): { pose: Pose; frame: number; holding: boolean } {
  const n = demo.frames.length;
  const move = demo.ms ?? MOVE;
  let t = ((time % cycleLength(demo)) + cycleLength(demo)) % cycleLength(demo);
  for (let i = 0; i < n; i++) {
    const from = demo.frames[i];
    const hold = from.hold ?? HOLD;
    if (t < hold) return { pose: from, frame: i, holding: true };
    t -= hold;
    const next = (i + 1) % n;
    if (t < move) return { pose: blend(from, demo.frames[next], t / move), frame: next, holding: false };
    t -= move;
  }
  return { pose: demo.frames[0], frame: 0, holding: true };
}

// ---------- authoring helpers ----------
const A = FLOOR - 4; // ankle height when the foot is flat
const at = (p: Pt, deg: number, len: number): Pt => add(p, dir(deg), len);
const hang: Pair<Pt> = [
  [3, 45],
  [-1, 45],
];
const standing = (x = 110): Pose => ({
  hip: [x, 103],
  torso: 0,
  arms: hang,
  legs: [
    [x + 3, A],
    [x - 3, A],
  ],
});
/** A straight body from an anchor (ankle or knee) at `deg`, e.g. plank lines. */
const line = (anchor: Pt, deg: number, lower: number) => ({
  hip: at(anchor, deg, lower),
  torso: deg,
});
const with_ = (base: Pose, say: Say, patch: Partial<Frame> = {}): Frame => ({
  ...base,
  ...patch,
  say,
});
const say = {
  stand: ["Stand tall", "Uspravite se"],
  sit: ["Sit down", "Spustite se"],
  lower: ["Lower", "Spustite"],
  press: ["Press", "Potisnite"],
  pushAway: ["Push away", "Odgurnite se"],
  pull: ["Pull", "Povucite"],
  raise: ["Raise", "Podignite"],
  curl: ["Curl", "Savijte"],
  hipsBack: ["Hips back", "Kukovi nazad"],
  squeeze: ["Squeeze up", "Stisnite gore"],
} satisfies Record<string, Say>;

// Squats
const squatBottom: Pose = {
  hip: [92, 136],
  torso: 40,
  arms: [
    [44, 2],
    [42, 4],
  ],
  legs: standing().legs,
};
const squat: Demo = {
  frames: [
    with_(standing(), say.stand),
    with_(squatBottom, say.sit),
  ],
};
const gobletArms: Pair<Pt> = [
  [12, 12],
  [11, 13],
];
const goblet: Demo = {
  gear: "db-near",
  frames: [
    with_({ ...standing(), arms: gobletArms }, say.stand),
    with_({ ...squatBottom, torso: 28, arms: [[14, 16], [13, 17]] }, say.sit),
  ],
};
const splitStance: Pair<Pt> = [
  [130, A],
  [80, 158],
];
const split = (gear?: Demo["gear"]): Demo => ({
  gear,
  frames: [
    with_({ hip: [108, 106], torso: 0, arms: hang, legs: splitStance, feet: [90, 122] }, say.stand),
    with_({ hip: [104, 134], torso: 4, arms: hang, legs: splitStance, feet: [90, 140] }, say.lower),
  ],
});
const lunge = (gear?: Demo["gear"]): Demo => ({
  gear,
  ms: 1150,
  frames: [
    with_(standing(), ["Drive up tall", "Odgurnite se gore"]),
    with_(
      {
        hip: [98, 134],
        torso: 6,
        arms: hang,
        legs: [
          [120, A],
          [66, 158],
        ],
        feet: [90, 140],
      },
      ["Step back", "Korak nazad"],
    ),
  ],
});

// Hinges (floor)
const lying = { hip: [118, 158] as Pt, torso: -90 };
const bridgeDown: Pose = {
  ...lying,
  arms: [
    [44, 4],
    [43, 5],
  ],
  legs: [
    [151, A],
    [148, A],
  ],
};
const bridgeUp: Pose = {
  hip: [118, 126],
  torso: -130,
  arms: [
    [42, 9],
    [41, 10],
  ],
  legs: bridgeDown.legs,
};
const bridge: Demo = {
  elbows: [1, 1],
  frames: [
    with_(bridgeDown, say.lower),
    with_(bridgeUp, say.squeeze, { hold: 600 }),
  ],
};
const singleBridge: Demo = {
  elbows: [1, 1],
  frames: [
    with_({ ...bridgeDown, legs: [bridgeDown.legs[0], [170, 128]] }, say.lower),
    with_(
      { ...bridgeUp, legs: [bridgeDown.legs[0], at(bridgeUp.hip, 50, 60)] },
      say.squeeze,
      { hold: 600 },
    ),
  ],
};
const dbBridge: Demo = {
  gear: "db-near",
  frames: [
    with_({ ...bridgeDown, arms: [[44, -9], [43, -8]] }, say.lower),
    with_({ ...bridgeUp, arms: [[33, -32], [32, -31]] }, say.squeeze, { hold: 600 }),
  ],
};

// Standing hinges
const rdlBottom: Pose = {
  hip: [93, 106],
  torso: 72,
  arms: [
    [-3, 44],
    [-5, 44],
  ],
  legs: standing().legs,
};
const rdl = (gear?: Demo["gear"], extras?: Demo["extras"]): Demo => ({
  gear,
  extras,
  ms: 1250,
  frames: [
    with_({ ...standing(), arms: [[5, 44], [3, 44]] }, say.stand),
    with_(rdlBottom, say.hipsBack),
  ],
});
const deadlift: Demo = {
  gear: "bar",
  ms: 1200,
  frames: [
    with_({ ...standing(), arms: [[5, 44], [3, 44]] }, say.stand),
    with_(
      { hip: [87, 128], torso: 56, arms: [[-5, 45], [-6, 45]], legs: standing().legs },
      ["Brace & push the floor", "Zategnite i odgurnite pod"],
    ),
  ],
};

// Push-ups and planks (head to the right)
const toes: Pt = [40, 152];
const plankFeet: Pair<number> = [150, 150];
const pushLegs: Pair<Pt> = [toes, [toes[0] - 2, toes[1]]];
const pushUp: Demo = {
  fixedHands: [true, true],
  frames: [
    with_({ ...line(toes, 72, 61), arms: [[141, A], [138, A]], legs: pushLegs, feet: plankFeet }, say.pushAway),
    with_({ ...line(toes, 85, 61), arms: [[141, A], [138, A]], legs: pushLegs, feet: plankFeet }, say.lower),
  ],
};
const knee: Pt = [72, 163];
const kneeShins: Pair<Pt> = [at(knee, -75, 30), at([knee[0] - 2, knee[1]], -75, 30)];
const kneePushUp: Demo = {
  fixedHands: [true, true],
  frames: [
    with_({ ...line(knee, 55.5, 32), arms: [[136, A], [133, A]], legs: kneeShins, feet: [-120, -120] }, say.pushAway),
    with_({ ...line(knee, 78, 32), arms: [[136, A], [133, A]], legs: kneeShins, feet: [-120, -120] }, say.lower),
  ],
};
const pikeFeet: Pair<Pt> = [
  [48, 158],
  [46, 158],
];
const pikePushUp: Demo = {
  fixedHands: [true, true],
  elbows: [1, 1],
  frames: [
    with_({ hip: [85, 110], torso: 129.7, arms: [[150, A], [147, A]], legs: pikeFeet, feet: [118, 118] }, say.pushAway),
    with_({ hip: [90, 116], torso: 140, arms: [[150, A], [147, A]], legs: pikeFeet, feet: [118, 118] }, say.lower),
  ],
};
const forearms: Pair<Pt> = [
  [166, 163],
  [163, 163],
];
const plank: Demo = {
  fixedHands: [true, true],
  ms: 1400,
  frames: [
    with_({ ...line(toes, 82.3, 61), arms: forearms, legs: pushLegs, feet: plankFeet }, ["Brace", "Zategnite"], { hold: 900 }),
    with_({ ...line(toes, 81.6, 61), arms: forearms, legs: pushLegs, feet: plankFeet }, ["Breathe", "Dišite"], { hold: 900 }),
  ],
};
const sideFeet: Pair<Pt> = [
  [42, 163],
  [38, 153],
];
const sidePlank: Demo = {
  view: "front",
  fixedHands: [true, false],
  straight: true,
  ms: 1100,
  frames: [
    with_(
      { hip: [100, 158], torso: 50, arms: [[144, A], [2, -46]], legs: sideFeet, feet: [-90, -90] },
      ["Elbow under shoulder", "Lakat ispod ramena"],
    ),
    with_(
      { ...line([40, 160], 70.7, 61), arms: [[144, A], [2, -46]], legs: sideFeet, feet: [-90, -90] },
      ["Hips up", "Kukovi gore"],
      { hold: 1400 },
    ),
  ],
};

// Core: dead bug (supine, head to the left)
const supine = { hip: [130, 156] as Pt, torso: -90 };
const tableTop: Pt = [160, 126];
const deadBugBase: Pose = {
  ...supine,
  arms: [
    [2, -45],
    [-1, -45],
  ],
  legs: [tableTop, [157, 127]],
};
const deadBug: Demo = {
  ms: 1150,
  frames: [
    with_(deadBugBase, ["Back to start", "Nazad"], { hold: 200 }),
    with_({ ...deadBugBase, arms: [[-45, 6], deadBugBase.arms[1]], legs: [tableTop, [188, 150]] }, ["Reach long", "Ispružite"]),
    with_(deadBugBase, ["Back to start", "Nazad"], { hold: 200 }),
    with_({ ...deadBugBase, arms: [deadBugBase.arms[0], [-45, 7]], legs: [[190, 150], [157, 127]] }, ["Other side", "Druga strana"]),
  ],
};

// Calves
const calf = (gear?: Demo["gear"], single = false): Demo => {
  const toe: Pair<Pt> = [
    [125, A],
    [119, A],
  ];
  const raised = (t: Pt): Pt => at(t, 325, BONES.foot);
  const lift = raised(toe[0]);
  const freeLeg = (p: Pt): Pt => (single ? [p[0] - 20, p[1] - 30] : p);
  const wall = single ? ["M152 20 V168"] : undefined;
  return {
    gear,
    props: wall,
    fixedHands: single ? [false, true] : undefined,
    frames: [
      with_(
        {
          ...standing(),
          arms: single ? [hang[0], [148, 78]] : hang,
          legs: [standing().legs[0], freeLeg(standing().legs[1])],
        },
        ["Lower heels", "Spustite pete"],
      ),
      with_(
        {
          ...standing(),
          hip: [standing().hip[0] + lift[0] - 113, standing().hip[1] + lift[1] - A],
          arms: single ? [hang[0], [148, 78]] : hang,
          legs: [raised(toe[0]), single ? freeLeg(standing().legs[1]) : raised(toe[1])],
          feet: [145, single ? 90 : 145],
        },
        ["Rise up", "Na prste"],
        { hold: 600 },
      ),
    ],
  };
};

// Presses (supine floor press, standing and seated presses)
const floorLegs: Pair<Pt> = [
  [168, A],
  [165, A],
];
const floorPress: Demo = {
  gear: "db",
  frames: [
    with_({ ...supine, arms: [[4, -46], [2, -46]], legs: floorLegs }, say.press),
    with_({ ...supine, arms: [[14, -18], [12, -19]], legs: floorLegs }, say.lower),
  ],
};
const overhead = (base: Pose): Pose[] => [
  { ...base, arms: [[3, -46], [1, -46]] },
  { ...base, arms: [[9, -3], [7, -3]] },
];
const seatKnee: Pt = [127, 134];
const seated: Pose = {
  hip: [96, 132],
  torso: -4,
  arms: hang,
  legs: [at(seatKnee, 178, 30), at([seatKnee[0] - 4, seatKnee[1]], 178, 30)],
};
const seatProps = ["M70 141 H124 V150 H70 Z", "M64 60 L74 60 L80 141 L70 141 Z", "M92 150 V168 M78 168 H108"];
const press = (base: Pose, gear: Demo["gear"], props?: string[]): Demo => {
  const [top, bottom] = overhead(base);
  return { gear, props, frames: [with_(top, say.press), with_(bottom, say.lower)] };
};

// Rows
const bentOver: Pose = {
  hip: [96, 104],
  torso: 70,
  arms: [
    [1, 44],
    [-1, 44],
  ],
  legs: standing().legs,
};
const row = (gear: Demo["gear"]): Demo => ({
  gear,
  frames: [
    with_(bentOver, say.lower),
    with_({ ...bentOver, arms: [[-14, 22], [-16, 22]] }, say.pull, { hold: 450 }),
  ],
});
const oneArmBase: Pose = {
  hip: [100, 108],
  torso: 70,
  arms: [
    [1, 44],
    [122, 132],
  ],
  legs: [
    [86, A],
    [126, A],
  ],
};
const oneArmRow: Demo = {
  gear: "db-near",
  fixedHands: [false, true],
  frames: [
    with_(oneArmBase, say.lower),
    with_({ ...oneArmBase, arms: [[-14, 22], oneArmBase.arms[1]] }, say.pull, { hold: 450 }),
  ],
};

// Shoulders and arms
const frontStand: Pose = {
  hip: [120, 103],
  torso: 0,
  arms: [
    [5, 45],
    [-5, 45],
  ],
  legs: [
    [127, A],
    [113, A],
  ],
};
const lateral: Demo = {
  view: "front",
  gear: "db",
  frames: [
    with_(frontStand, say.lower),
    with_({ ...frontStand, arms: [[44, 6], [-44, 6]] }, say.raise, { hold: 450 }),
  ],
};
const hinged: Pose = {
  ...frontStand,
  hip: [120, 106],
  lean: 0.62,
  head: 180,
  arms: [
    [2, 42],
    [-2, 42],
  ],
  legs: [
    [128, A],
    [112, A],
  ],
};
const reverseFly: Demo = {
  view: "front",
  gear: "db",
  frames: [
    with_(hinged, say.lower),
    with_({ ...hinged, arms: [[44, -2], [-44, -2]] }, ["Open wide", "Raširite"], { hold: 450 }),
  ],
};
const bandPull: Demo = {
  view: "front",
  straight: true,
  extras: [{ cls: "band", d: (j) => `M${j.hand[0]} L${j.hand[1]}` }],
  frames: [
    with_({ ...frontStand, arms: [[-12, 2], [12, 2]] }, ["Return slowly", "Polako nazad"]),
    with_({ ...frontStand, arms: [[45, 2], [-45, 2]] }, ["Pull apart", "Razvucite"], { hold: 450 }),
  ],
};
const curled: Pt = [9, 2];
const curlDown: Pose = { ...standing(), arms: hang };
const altCurl: Demo = {
  gear: "db",
  ms: 950,
  frames: [
    with_(curlDown, say.lower, { hold: 150 }),
    with_({ ...curlDown, arms: [curled, hang[1]] }, say.curl),
    with_(curlDown, say.lower, { hold: 150 }),
    with_({ ...curlDown, arms: [hang[0], [7, 2]] }, ["Other arm", "Druga ruka"]),
  ],
};
const bandFromFeet: Demo["extras"] = [
  { cls: "band", d: (j) => `M${j.toe[0]} L${j.hand[0]} M${j.toe[1]} L${j.hand[1]}` },
];
const curl = (gear?: Demo["gear"], extras?: Demo["extras"]): Demo => ({
  gear,
  extras,
  frames: [
    with_(curlDown, say.lower),
    with_({ ...curlDown, arms: [curled, [7, 2]] }, say.curl, { hold: 400 }),
  ],
});
const triceps: Demo = {
  gear: "db-near",
  frames: [
    with_({ ...standing(), arms: [[3, -46], [1, -46]] }, ["Extend", "Ispružite"]),
    with_({ ...standing(), arms: [[-10, -10], [-11, -10]] }, ["Lower behind", "Spustite iza glave"]),
  ],
};

// Seated band row (on the floor, band around the soles)
const floorSit = { hip: [72, 159] as Pt };
const sitLegs: Pair<Pt> = [
  [134, 160],
  [131, 160],
];
const bandRow: Demo = {
  extras: [{ cls: "band", d: (j) => `M${j.toe[0]} L${j.hand[0]} M${j.toe[1]} L${j.hand[1]}` }],
  frames: [
    with_({ ...floorSit, torso: 16, arms: [[44, 10], [43, 11]], legs: sitLegs, feet: [10, 10] }, ["Reach forward", "Ispružite naprijed"]),
    with_({ ...floorSit, torso: -2, arms: [[8, 34], [6, 34]], legs: sitLegs, feet: [10, 10] }, say.pull, { hold: 450 }),
  ],
};

// Machines
const legPressLegs = (pull: number): Pair<Pt> => [
  [132 - pull * 0.8, 94 + pull * 0.6],
  [129 - pull * 0.8, 95 + pull * 0.6],
];
const legPress: Demo = {
  props: ["M26 86 L42 80 L92 140 L76 146 Z", "M60 150 H118 M84 150 V168", "M118 140 L226 59"],
  extras: [
    { cls: "frame", d: (j) => `M${add(j.ankle[0], [8.8, 3.4])} L${add(j.ankle[0], [-6.8, -17.4])}` },
  ],
  ms: 1250,
  frames: [
    with_({ hip: [86, 134], torso: -55, arms: [[34, 22], [33, 23]], legs: legPressLegs(0), feet: [-37, -37] }, say.press),
    with_({ hip: [86, 134], torso: -55, arms: [[34, 22], [33, 23]], legs: legPressLegs(25), feet: [-37, -37] }, say.lower),
  ],
};
const legMachineProps = [...seatProps, "M160 90 V168 M150 168 H172"];
const roller: NonNullable<Demo["extras"]>[number] = {
  cls: "pad",
  d: (j) => {
    const [x, y] = j.ankle[0];
    return `M${x - 7} ${y} a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0`;
  },
};
const legCurl: Demo = {
  props: [...legMachineProps, "M108 118 H146 V125 H108 Z"],
  extras: [roller],
  frames: [
    with_({ ...seated, legs: [at(seatKnee, 95, 30), at([seatKnee[0] - 4, seatKnee[1]], 95, 30)] }, ["Return slowly", "Polako nazad"]),
    with_({ ...seated, legs: [at(seatKnee, 205, 30), at([seatKnee[0] - 4, seatKnee[1]], 205, 30)] }, say.curl, { hold: 400 }),
  ],
};
const legExtension: Demo = {
  props: legMachineProps,
  extras: [roller],
  frames: [
    with_({ ...seated, legs: [at(seatKnee, 175, 30), at([seatKnee[0] - 4, seatKnee[1]], 175, 30)] }, say.lower),
    with_({ ...seated, legs: [at(seatKnee, 95, 30), at([seatKnee[0] - 4, seatKnee[1]], 95, 30)] }, ["Extend", "Ispružite"], { hold: 400 }),
  ],
};
const chestPress: Demo = {
  effort: 1,
  gear: "handle",
  props: [...seatProps, "M196 30 V168 M186 168 H210"],
  extras: [{ cls: "cable", d: (j) => `M${j.hand[0]} L196 ${j.hand[0][1]}` }],
  frames: [
    with_({ ...seated, arms: [[10, 6], [8, 7]] }, say.lower),
    with_({ ...seated, arms: [[44, 4], [42, 5]] }, say.press),
  ],
};
const machineRow: Demo = {
  gear: "handle",
  props: [...seatProps.slice(0, 1), "M92 150 V168 M78 168 H108", "M128 84 H136 V122 H128 Z", "M200 30 V168 M190 168 H214"],
  extras: [{ cls: "cable", d: (j) => `M${j.hand[0]} L200 ${j.hand[0][1]}` }],
  frames: [
    with_({ ...seated, torso: 4, arms: [[46, 6], [45, 7]] }, ["Arms long", "Ruke ispružene"]),
    with_({ ...seated, torso: 0, arms: [[4, 22], [2, 22]] }, say.pull, { hold: 450 }),
  ],
};
const pulldown: Demo = {
  gear: "handle",
  props: [...seatProps.slice(0, 1), "M92 150 V168 M78 168 H108", "M112 118 H140 V126 H112 Z", "M104 2 H170"],
  extras: [{ cls: "cable", d: (j) => `M${j.hand[0]} L${j.hand[0][0]} 2` }],
  frames: [
    with_({ ...seated, torso: 2, arms: [[8, -45], [6, -45]] }, ["Arms up", "Ruke gore"]),
    with_({ ...seated, torso: -8, arms: [[10, 8], [8, 8]] }, ["Pull to chest", "Povucite do prsa"], { hold: 400 }),
  ],
};

// ---------- Jeff Nippard top-ranked library movements ----------
const frontSeat: Pose = {
  hip: [120, 120],
  torso: 0,
  arms: [
    [10, 30],
    [-10, 30],
  ],
  legs: [
    [136, A],
    [104, A],
  ],
};
const frontSeatProps = ["M98 80 H142 V128 H98 Z", "M92 128 H148 V136 H92 Z", "M120 136 V168"];
const cableFly: Demo = {
  view: "front",
  straight: true,
  gear: "handle",
  effort: 1,
  props: [...frontSeatProps, "M22 20 V168 M218 20 V168"],
  extras: [{ cls: "cable", d: (j) => `M${j.hand[0]} L218 46 M${j.hand[1]} L22 46` }],
  frames: [
    with_({ ...frontSeat, arms: [[44, 0], [-44, 0]] }, ["Open the chest", "Otvorite prsa"]),
    with_({ ...frontSeat, arms: [[-11, 6], [11, 6]] }, ["Hug in", "Spojite ruke"], { hold: 450 }),
  ],
};
const reversePecDeck: Demo = {
  view: "front",
  straight: true,
  gear: "handle",
  effort: 1,
  props: [...frontSeatProps, "M30 40 V168 M210 40 V168"],
  frames: [
    with_({ ...frontSeat, arms: [[-11, 2], [11, 2]] }, ["Arms forward", "Ruke naprijed"]),
    with_({ ...frontSeat, arms: [[44, 0], [-44, 0]] }, ["Sweep back", "Vodite unazad"], { hold: 450 }),
  ],
};
const cableLateral: Demo = {
  view: "front",
  gear: "handle",
  effort: 1,
  props: ["M40 30 V168 M30 168 H52"],
  extras: [{ cls: "cable", d: (j) => `M44 160 L${j.hand[0]}` }],
  frames: [
    with_({ ...frontStand, arms: [[-8, 44], [-5, 45]] }, say.lower),
    with_({ ...frontStand, arms: [[44, 4], [-5, 45]] }, ["Out to the side", "U stranu"], { hold: 450 }),
  ],
};
const inclineBench = ["M44.6 97.6 L83.5 136.5 L77.9 142.1 L39 103 Z", "M76 140 H112 V147 H76 Z", "M96 147 V168 M82 168 H110"];
const inclinePress: Demo = {
  gear: "db",
  props: inclineBench,
  frames: [
    with_({ hip: [92, 128], torso: -45, arms: [[10, -45], [8, -45]], legs: [[136, A], [132, A]] }, say.press),
    with_({ hip: [92, 128], torso: -45, arms: [[12, -6], [10, -6]], legs: [[136, A], [132, A]] }, say.lower),
  ],
};
const proneBench = ["M93.5 128.6 L134.5 99.9 L139 106.5 L98 135.2 Z", "M116 122 V168 M104 168 H128"];
const chestRow: Demo = {
  gear: "db",
  effort: 1,
  props: proneBench,
  frames: [
    with_({ hip: [86, 118], torso: 55, arms: [[0, 44], [-2, 44]], legs: [[52, A], [48, A]] }, say.lower),
    with_({ hip: [86, 118], torso: 55, arms: [[-14, 20], [-16, 20]], legs: [[52, A], [48, A]] }, say.pull, { hold: 450 }),
  ],
};
const pullUp: Demo = {
  fixedHands: [true, true],
  effort: 1,
  props: ["M60 22 H180", "M64 22 V168 M176 22 V168"],
  frames: [
    with_({ hip: [114, 112], torso: 5, arms: [[118, 22], [115, 22]], legs: [[100, 150], [97, 150]] }, ["Hang long", "Visite opušteno"]),
    with_({ hip: [114, 80], torso: 5, arms: [[118, 22], [115, 22]], legs: [[100, 118], [97, 118]] }, ["Chest up", "Prsa gore"], { hold: 400 }),
  ],
};
const bayesianCurl: Demo = {
  gear: "handle",
  elbows: [1, 1],
  effort: 1,
  props: ["M24 30 V168 M16 168 H34"],
  extras: [{ cls: "cable", d: (j) => `M30 150 L${j.hand[0]}` }],
  frames: [
    with_({ ...standing(), hip: [110, 104], arms: [[-15, 43], [4, 40]], legs: [[124, A], [98, A]] }, ["Arm behind", "Ruka iza tijela"]),
    with_({ ...standing(), hip: [110, 104], arms: [[-4, 1], [4, 40]], legs: [[124, A], [98, A]] }, say.curl, { hold: 400 }),
  ],
};
const preacher: Demo = {
  gear: "db-near",
  effort: 1,
  props: ["M115.8 73.2 L131.3 88.7 L126.4 93.7 L110.8 78.2 Z", "M120 90 V168 M108 168 H132"],
  frames: [
    with_({ hip: [100, 104], torso: 20, arms: [[28, 36], [28, 36]], legs: [[113, A], [107, A]] }, say.lower),
    with_({ hip: [100, 104], torso: 20, arms: [[20.7, -4.7], [28, 36]], legs: [[113, A], [107, A]] }, say.curl, { hold: 400 }),
  ],
};
const cableTriceps: Demo = {
  gear: "handle",
  elbows: [1, 1],
  props: ["M34 30 V168 M24 168 H44"],
  extras: [{ cls: "cable", d: (j) => `M40 112 L${j.hand[0]}` }],
  frames: [
    with_({ hip: [104, 110], torso: 35, arms: [[19, -41], [18, -41]], legs: [[132, A], [80, 160]], feet: [90, 120] }, ["Extend", "Ispružite"]),
    with_({ hip: [104, 110], torso: 35, arms: [[4.4, -0.9], [3.4, -0.9]], legs: [[132, A], [80, 160]], feet: [90, 120] }, ["Deep stretch", "Duboko istezanje"]),
  ],
};
const skullCrusher: Demo = {
  gear: "bar",
  props: ["M58 127 H162 V135 H58 Z", "M74 135 V168 M146 135 V168"],
  frames: [
    with_({ hip: [128, 118], torso: -90, arms: [[-4, -45], [-5, -45]], legs: [[160, A], [156, A]] }, ["Extend", "Ispružite"]),
    with_({ hip: [128, 118], torso: -90, arms: [[-27, -16], [-28, -16]], legs: [[160, A], [156, A]] }, ["Behind the head", "Iza čela"]),
  ],
};
const sledDir = dir(145);
const hackSquat: Demo = {
  props: ["M44 56 L119 162", "M98 160 L140 150"],
  extras: [
    {
      cls: "frame",
      d: (j) => `M${add(j.hip, [-10, -7])} L${add(j.neck, [-12, -4])}`,
    },
  ],
  frames: [
    with_({ hip: [92, 96], torso: -35, arms: [[6, 10], [4, 10]], legs: [[114, 152], [111, 153]], feet: [75, 75] }, ["Drive up", "Odgurnite se"]),
    with_(
      { hip: add([92, 96], sledDir, 36), torso: -35, arms: [[6, 10], [4, 10]], legs: [[114, 152], [111, 153]], feet: [75, 75] },
      ["Sink deep", "Spustite se duboko"],
    ),
  ],
};
const backSquat = (props?: string[], legs = standing().legs): Demo => ({
  gear: "bar",
  elbows: [1, 1],
  props,
  frames: [
    with_({ ...standing(), arms: [[-8, 4], [-9, 4]], legs }, say.stand),
    with_({ hip: [92, 136], torso: 42, arms: [[-9, -2], [-10, -2]], legs }, say.sit),
  ],
});
const bulgarian: Demo = {
  gear: "db",
  props: ["M48 132 H88 V140 H48 Z", "M56 140 V168 M80 140 V168"],
  frames: [
    with_({ hip: [110, 108], torso: 4, arms: hang, legs: [[128, A], [74, 128]], feet: [90, -95] }, say.stand),
    with_({ hip: [104, 136], torso: 10, arms: hang, legs: [[128, A], [74, 128]], feet: [90, -95] }, say.lower),
  ],
};
const lungeFront = (near: boolean): Pose => {
  const front: Pt = [138, A];
  const back: Pt = [84, 157];
  return {
    hip: [112, 132],
    torso: 6,
    arms: hang,
    legs: near ? [front, back] : [back, front],
    feet: near ? [90, 140] : [140, 90],
  };
};
const walkingLunge: Demo = {
  ms: 1150,
  frames: [
    with_(standing(), ["Step through", "Iskoračite"], { hold: 150 }),
    with_(lungeFront(true), say.lower),
    with_(standing(), ["Step through", "Iskoračite"], { hold: 150 }),
    with_(lungeFront(false), say.lower),
  ],
};
const kneePads: NonNullable<Demo["extras"]>[number] = {
  cls: "pad",
  d: (j) =>
    [j.knee[0], j.knee[1]]
      .map(([x, y], i) => {
        const cx = x + (i === 0 ? 9 : -9);
        return `M${cx - 6} ${y} a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0`;
      })
      .join(" "),
};
const hipAbduction: Demo = {
  view: "front",
  effort: 1,
  props: frontSeatProps,
  extras: [kneePads],
  frames: [
    with_({ ...frontSeat, legs: [[128, A], [112, A]] }, ["Knees in", "Koljena unutra"]),
    with_({ ...frontSeat, legs: [[156, A], [84, A]] }, ["Push out", "Gurajte van"], { hold: 450 }),
  ],
};
const extensionFeet: Pair<Pt> = [
  [60, 150],
  [57, 150],
];
const backExtension: Demo = {
  props: ["M111.6 109.8 L94.6 126.8 L100.2 132.4 L117.2 115.4 Z", "M104 128 L74 168 M50 158 L64 144"],
  frames: [
    with_({ ...line(extensionFeet[0], 45, 61), arms: [[12, 8], [11, 9]], legs: extensionFeet, feet: [140, 140] }, ["Rise to a line", "Do ravne linije"]),
    with_({ ...line(extensionFeet[0], 45, 61), torso: 150, arms: [[6, 6], [5, 7]], legs: extensionFeet, feet: [140, 140] }, ["Hinge down", "Spustite se"]),
  ],
};
const hipThrust: Demo = {
  gear: "bar",
  elbows: [1, 1],
  effort: 1,
  props: ["M28 134 H80 V142 H28 Z", "M36 142 V168 M72 142 V168"],
  frames: [
    with_({ hip: [110, 150], torso: -62, arms: [[38.8, 10.7], [37.8, 11]], legs: [[142, A], [139, A]] }, say.lower),
    with_({ hip: [112, 126], torso: -95.4, arms: [[43.8, -14], [42.8, -13.5]], legs: [[142, A], [139, A]] }, ["Hips up", "Kukovi gore"], { hold: 600 }),
  ],
};

export const moveDemos: Record<string, Demo> = {
  squat,
  "split-squat": split(),
  "reverse-lunge": lunge(),
  "glute-bridge": bridge,
  "single-bridge": singleBridge,
  "push-up": pushUp,
  "knee-push-up": kneePushUp,
  "pike-push-up": pikePushUp,
  "calf-raise": calf(),
  "dead-bug": deadBug,
  plank,
  "side-plank": sidePlank,
  "db-goblet": goblet,
  "db-split": split("db"),
  "db-lunge": lunge("db"),
  "db-rdl": rdl("db"),
  "db-bridge": dbBridge,
  "db-floor": floorPress,
  "db-row": row("db"),
  "db-one-row": oneArmRow,
  "db-press": press(standing(), "db"),
  "db-lateral": lateral,
  "db-rear": reverseFly,
  "db-curl": altCurl,
  "db-hammer": altCurl,
  "db-triceps": triceps,
  "db-calf": calf("db-near", true),
  "bb-deadlift": deadlift,
  "bb-rdl": rdl("bar"),
  "bb-row": row("bar"),
  "bb-curl": curl("bar"),
  "band-row": bandRow,
  "band-pull": bandPull,
  "band-curl": curl(undefined, bandFromFeet),
  "band-rdl": rdl(undefined, bandFromFeet),
  "leg-press": legPress,
  "leg-curl": legCurl,
  "chest-press": chestPress,
  "machine-row": machineRow,
  pulldown,
  "leg-extension": legExtension,
  "machine-shoulder": press(seated, "handle", seatProps),
  "cable-fly": cableFly,
  "db-incline": inclinePress,
  "chest-row": chestRow,
  "pull-up": pullUp,
  "cable-lateral": cableLateral,
  "reverse-pec-deck": reversePecDeck,
  "bayesian-curl": bayesianCurl,
  "db-preacher": preacher,
  "cable-triceps": cableTriceps,
  "skull-crusher": skullCrusher,
  "hack-squat": hackSquat,
  "bb-squat": backSquat(),
  "smith-squat": backSquat(["M112 6 V168", "M104 6 H120"], [[120, A], [114, A]]),
  bulgarian,
  "walking-lunge": walkingLunge,
  "hip-abduction": hipAbduction,
  "back-extension": backExtension,
  "hip-thrust": hipThrust,
};

/** Derive the comparison from the exercise itself, never from an unrelated movement. */
export function mistakeDemo(id: string): { demo: Demo; say: Say } {
  const source = moveDemos[id];
  const pattern = exercises.find((exercise) => exercise.id === id)?.pattern;
  const leaning = pattern === "squat" || pattern === "pull" || pattern === "arms";
  const say: Say = pattern === "squat"
    ? ["Chest caves forward", "Prsa padaju naprijed"]
    : ["Swinging", "Njihanje trupa"];
  if (leaning) {
    const demo: Demo = {
      ...source,
      frames: source.frames.map((frame, i) => ({
        ...frame,
        torso: frame.torso + (i > 0 && (pattern === "squat" || i === (source.effort ?? 1)) ? 18 : 0),
        say,
      })),
    };
    // Fixed grips and floor exercises cannot always accommodate extra torso lean.
    let valid = true;
    for (let t = 0; t < cycleLength(demo) && valid; t += 25) {
      const pose = poseAt(demo, t).pose;
      const j = solve(demo, pose);
      valid = [j.head, j.hip, ...j.hand, ...j.elbow, ...j.knee, ...j.ankle]
        .every(([x, y]) => x >= 0 && x <= 240 && y >= 0 && y <= FLOOR)
        && ([0, 1] as const).every((i) =>
          dist(j.ankle[i], pose.legs[i]) < 1.5
          && (!demo.fixedHands?.[i] || dist(j.hand[i], pose.arms[i]) < 1.5));
    }
    if (valid) return { demo, say };
  }
  const half: Say = ["Half reps", "Nepotpuna ponavljanja"];
  return {
    demo: {
      ...source,
      frames: source.frames.map((frame, i) => ({
        ...frame,
        ...(i > 0 ? blend(source.frames[0], frame, 0.5) : {}),
        say: half,
      })),
    },
    say: half,
  };
}

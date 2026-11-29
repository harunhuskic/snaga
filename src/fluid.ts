// Fluid-interface physics (WWDC 2018 "Designing Fluid Interfaces"): springs described by
// damping ratio + response, momentum projection and rubber-banding.

/** One spring integration step; mass 1, stiffness and damping derived from Apple's parameters. */
export function springStep(
  x: number,
  v: number,
  target: number,
  dt: number,
  damping: number,
  response: number,
): [number, number] {
  const stiffness = (2 * Math.PI / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  // Sub-step so long frames stay stable.
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    v += (-stiffness * (x - target) - friction * v) * h;
    x += v * h;
  }
  return [x, v];
}

export interface Spring {
  stop(): void;
  value(): number;
  velocity(): number;
}

/** Animates from the current (presentation) value with an inherited velocity in units/s. */
export function animateSpring(
  from: number,
  to: number,
  { damping = 1, response = 0.35, velocity = 0 }: { damping?: number; response?: number; velocity?: number },
  onUpdate: (value: number) => void,
  onDone?: () => void,
): Spring {
  let x = from;
  let v = velocity;
  let last = performance.now();
  let raf = requestAnimationFrame(function tick(now) {
    const dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    [x, v] = springStep(x, v, to, dt, damping, response);
    if (Math.abs(x - to) < 0.5 && Math.abs(v) < 20) {
      x = to;
      onUpdate(x);
      raf = 0;
      onDone?.();
      return;
    }
    onUpdate(x);
    raf = requestAnimationFrame(tick);
  });
  return {
    stop: () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    value: () => x,
    velocity: () => v,
  };
}

/** Where a flick at `velocity` px/s would come to rest (Apple's exponential deceleration). */
export const project = (velocity: number, decelerationRate = 0.998) =>
  ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);

/** Progressive resistance past a boundary instead of a hard stop. */
export const rubberband = (overshoot: number, dimension: number, constant = 0.55) =>
  (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));

/** Release velocity from the last ~100 ms of pointer samples, in px/s. */
export function velocityTracker() {
  let samples: [t: number, y: number][] = [];
  return {
    add(y: number, t = performance.now()) {
      samples.push([t, y]);
      samples = samples.filter(([time]) => t - time <= 100);
    },
    velocity() {
      if (samples.length < 2) return 0;
      const [t0, y0] = samples[0];
      const [t1, y1] = samples[samples.length - 1];
      return t1 > t0 ? ((y1 - y0) / (t1 - t0)) * 1000 : 0;
    },
    reset() {
      samples = [];
    },
  };
}

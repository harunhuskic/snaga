import { describe, expect, it } from "vitest";
import { project, rubberband, springStep, velocityTracker } from "./fluid";

const run = (damping: number, velocity = 0) => {
  let [x, v] = [100, velocity];
  let min = x;
  for (let i = 0; i < 120; i++) {
    [x, v] = springStep(x, v, 0, 1 / 60, damping, 0.35);
    min = Math.min(min, x);
  }
  return { x, min };
};

describe("fluid physics", () => {
  it("critically damped springs settle without overshoot; under-damped ones bounce", () => {
    const calm = run(1);
    expect(Math.abs(calm.x)).toBeLessThan(0.5);
    expect(calm.min).toBeGreaterThan(-0.5);
    expect(run(0.8).min).toBeLessThan(-0.5);
  });

  it("projects flicks with Apple's exponential deceleration", () => {
    expect(project(1000)).toBeCloseTo(499, 0);
    expect(project(-500)).toBeCloseTo(-249.5, 0);
  });

  it("rubber-bands with growing resistance and never exceeds the raw drag", () => {
    const a = rubberband(50, 600);
    const b = rubberband(200, 600);
    expect(a).toBeLessThan(50);
    expect(b).toBeLessThan(200);
    expect(b - a).toBeLessThan(150);
  });

  it("measures release velocity from recent samples only", () => {
    const tracker = velocityTracker();
    tracker.add(0, 0);
    tracker.add(500, 50); // stale relative to later samples
    tracker.add(510, 200);
    tracker.add(530, 220);
    expect(tracker.velocity()).toBeCloseTo(1000, 0);
  });
});

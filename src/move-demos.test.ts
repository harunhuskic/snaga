import { describe, expect, it } from "vitest";
import { exercises } from "./exercises";
import { BONES, FLOOR, cycleLength, dist, mistakeDemo, moveDemos, poseAt, solve } from "./move-demos";

describe("exercise demos", () => {
  it("animates every catalogue exercise and nothing else", () => {
    expect(Object.keys(moveDemos).sort()).toEqual(exercises.map((e) => e.id).sort());
  });

  it("derives bilingual mistakes without changing the authored demos", () => {
    for (const exercise of exercises) {
      const source = moveDemos[exercise.id];
      const snapshot = JSON.stringify(source.frames);
      const mistake = mistakeDemo(exercise.id);
      expect(mistake.say.every((caption) => caption.length > 0)).toBe(true);
      expect(mistake.demo).not.toBe(source);
      expect(mistake.demo.frames).toHaveLength(source.frames.length);
      expect(JSON.stringify(source.frames)).toBe(snapshot);
      expect(mistake.demo.frames.some((frame, i) =>
        JSON.stringify({ ...frame, say: source.frames[i].say }) !== JSON.stringify(source.frames[i]),
      )).toBe(true);
    }
  });

  for (const [id, demo] of Object.entries(moveDemos).flatMap(([id, demo]) => [
    [id, demo] as const,
    [`${id} mistake`, mistakeDemo(id).demo] as const,
  ])) {
    it(`${id}: keeps bones rigid, planted points reached and the body above the floor`, () => {
      demo.frames.forEach((frame, f) => {
        const j = solve(demo, frame);
        // Authored ankle (and fixed hand) targets must be reachable, or feet slide.
        [0, 1].forEach((i) => {
          expect(dist(j.ankle[i], frame.legs[i]), `${id} frame ${f} ankle ${i}`).toBeLessThan(1.5);
          if (demo.fixedHands?.[i])
            expect(dist(j.hand[i], frame.arms[i]), `${id} frame ${f} hand ${i}`).toBeLessThan(1.5);
        });
      });
      for (let t = 0; t < cycleLength(demo); t += 50) {
        const j = solve(demo, poseAt(demo, t).pose);
        [0, 1].forEach((i) => {
          expect(dist(j.pelvis[i], j.knee[i])).toBeCloseTo(BONES.thigh, 0);
          expect(dist(j.knee[i], j.ankle[i])).toBeCloseTo(BONES.shin, 0);
          if (!demo.straight) {
            expect(dist(j.shoulder[i], j.elbow[i])).toBeCloseTo(BONES.upperArm, 0);
            expect(dist(j.elbow[i], j.hand[i])).toBeCloseTo(BONES.forearm, 0);
          }
        });
        for (const [x, y] of [j.head, j.hip, ...j.hand, ...j.elbow, ...j.knee, ...j.ankle]) {
          expect(y, `${id} at ${t}ms`).toBeLessThanOrEqual(FLOOR);
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(240);
          expect(y).toBeGreaterThanOrEqual(0);
        }
      }
    });
  }
});

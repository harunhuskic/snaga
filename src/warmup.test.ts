import { describe, expect, it } from "vitest";
import { sessionSchema, type WorkoutSession } from "./domain";
import { exercises, type ProgramExercise } from "./exercises";
import { emptySet, nextProposal, repeatWorkout, targetFor } from "./progression";
import { addSuggestedWarmups, suggestedWarmups } from "./warmup";

const pair = exercises.find((exercise) => exercise.id === "db-floor")!;
function entry(exercise = pair, load = 20): WorkoutSession["exercises"][number] {
  return {
    exerciseId: exercise.id,
    name: exercise.name,
    nameBs: exercise.nameBs,
    convention: exercise.convention,
    target: "8–12 reps",
    skipped: false,
    sets: [{ ...emptySet(), id: "work", load, reps: 10, rir: 2, done: true }],
  };
}
function session(work: WorkoutSession["exercises"][number]): WorkoutSession {
  return {
    id: "session", date: "2026-11-26", title: "Training", location: "home",
    startedAt: "2026-11-26T10:00:00Z", finishedAt: "2026-11-26T11:00:00Z",
    notes: "", restUntil: null, exercises: [work],
  };
}

describe("warm-up preparation", () => {
  it.each(["db-floor", "db-goblet", "bb-deadlift"])("keeps the entered kg convention for %s", (id) => {
    const exercise = exercises.find((item) => item.id === id)!;
    expect(suggestedWarmups(exercise, entry(exercise))).toEqual([
      { load: 10, reps: 8, seconds: 0 },
      { load: 14, reps: 5, seconds: 0 },
    ]);
  });

  it.each([0, -1, NaN, Infinity, 1001, 0.25])("does not invent a weighted load from %s", (load) => {
    expect(suggestedWarmups(pair, entry(pair, load))).toEqual([]);
  });

  it("rounds down to positive lighter loads and removes duplicate rounded loads", () => {
    expect(suggestedWarmups(pair, entry(pair, 0.5))).toEqual([
      { load: 0.25, reps: 8, seconds: 0 },
    ]);
    const work = entry(pair, 13);
    work.sets.push({ ...emptySet(), load: 100 });
    expect(suggestedWarmups(pair, work).map((set) => set.load)).toEqual([6.5, 9]);
  });

  it("gives bodyweight, band and timed practice instead of weighted suggestions", () => {
    for (const equipment of ["bodyweight", "bands"] as const) {
      const exercise = exercises.find((item) => item.equipment === equipment && !item.timed)!;
      expect(suggestedWarmups(exercise, entry(exercise, 0))).toEqual([
        { load: 0, reps: 5, seconds: 0 },
      ]);
    }
    const exercise = exercises.find((item) => item.timed)!;
    const work = entry(exercise, 0);
    work.sets[0] = { ...work.sets[0], reps: 0, seconds: 8 };
    expect(suggestedWarmups(exercise, work)).toEqual([{ load: 0, reps: 0, seconds: 4 }]);
  });

  it("prepends uncompleted warmups without changing working sets or targets", () => {
    const work = entry();
    const original = structuredClone(work);
    const sets = addSuggestedWarmups(pair, work);
    expect(work).toEqual(original);
    expect(sets.slice(2)).toEqual(work.sets);
    expect(sets.slice(0, 2).every((set) => set.warmup && !set.done && set.rir === null)).toBe(true);
    expect(new Set(sets.map((set) => set.id)).size).toBe(3);
    const prepared = { ...work, sets };
    expect(addSuggestedWarmups(pair, prepared)).toBe(sets);
    const repeated = repeatWorkout(session(prepared));
    expect(addSuggestedWarmups(pair, repeated.exercises[0])).toBe(repeated.exercises[0].sets);
    expect(repeated.exercises[0].sets.every((set) => !set.done)).toBe(true);
  });

  it("respects the 30-set schema limit without dropping any working sets", () => {
    const work = entry();
    work.sets = Array.from({ length: 29 }, (_, index) => ({ ...emptySet(), id: `work-${index}`, load: 20 }));
    const sets = addSuggestedWarmups(pair, work);
    expect(sets).toHaveLength(30);
    expect(sets.slice(1)).toEqual(work.sets);
    const full = { ...work, sets };
    expect(sessionSchema.safeParse(session(full)).success).toBe(true);
    expect(addSuggestedWarmups(pair, full)).toBe(sets);
  });

  it("does not insert into skipped, empty or incompatible logs", () => {
    for (const work of [
      { ...entry(), skipped: true },
      { ...entry(), sets: [] },
      { ...entry(), convention: "old convention" },
    ]) expect(addSuggestedWarmups(pair, work)).toBe(work.sets);
  });

  it("leaves progression proposals unchanged even when prep is incomplete", () => {
    const plan: ProgramExercise = { exercise: pair, sets: 1, min: 8, max: 12, rest: 120, rir: 2 };
    const work = { ...entry(), target: targetFor(plan) };
    const source = session(work);
    const prepared = session({ ...work, sets: addSuggestedWarmups(pair, work) });
    const values = (records: WorkoutSession[]) => nextProposal(records, plan).sets.map(({ id: _id, ...set }) => set);
    expect(values([prepared])).toEqual(values([source]));
  });
});

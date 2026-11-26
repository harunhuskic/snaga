import { describe, expect, it } from "vitest";
import { exercises, type ProgramExercise } from "./exercises";
import {
  emptySet,
  nextProposal,
  repeatWorkout,
  targetFor,
} from "./progression";
import { moveSchedule, scheduleStatus, weekDates } from "./WorkoutCalendar";
import type { Schedule, WorkoutSession } from "./domain";

const plan: ProgramExercise = {
  exercise: exercises.find((e) => e.id === "db-floor")!,
  sets: 2,
  min: 8,
  max: 12,
  rest: 120,
  rir: 2,
};
function session(id: string, day: string, p = plan): WorkoutSession {
  return {
    id,
    date: day,
    title: "Workout",
    location: "home",
    startedAt: `${day}T10:00:00Z`,
    finishedAt: `${day}T11:00:00Z`,
    notes: "old notes",
    restUntil: 123,
    exercises: [
      {
        exerciseId: p.exercise.id,
        name: p.exercise.name,
        nameBs: p.exercise.nameBs,
        convention: p.exercise.convention,
        target: targetFor(p),
        skipped: false,
        sets: Array.from({ length: 2 }, () => ({
          ...emptySet(),
          reps: 12,
          load: 10,
          rir: 2,
          done: true,
        })),
      },
    ],
  };
}
const schedule: Schedule = {
  id: "plan",
  date: "2026-11-23",
  dayIndex: 5,
  location: "home",
  sessionId: null,
};

describe("next workout proposals", () => {
  it("uses total pair increment as half per dumbbell and never records proposed work as done", () => {
    const next = nextProposal(
      [session("a", "2026-11-20"), session("b", "2026-11-22")],
      plan,
      2.5,
    );
    expect(next.sets.map((s) => [s.load, s.reps, s.done, s.rir])).toEqual([
      [11.25, 8, false, null],
      [11.25, 8, false, null],
    ]);
  });
  it("uses the full increment for a single dumbbell", () => {
    const single = {
      ...plan,
      exercise: exercises.find((e) => e.id === "db-goblet")!,
    };
    expect(
      nextProposal(
        [
          session("a", "2026-11-20", single),
          session("b", "2026-11-22", single),
        ],
        single,
      ).sets[0].load,
    ).toBe(12.5);
  });
  it.each(["partial", "unknown effort", "fatigue", "mixed load"])(
    "does not increase after %s",
    (reason) => {
      const old = session("a", "2026-11-20");
      const latest = session("b", "2026-11-22");
      const sets = latest.exercises[0].sets;
      if (reason === "partial") sets[1].done = false;
      if (reason === "unknown effort") sets[0].rir = null;
      if (reason === "fatigue") sets[0].rir = 0;
      if (reason === "mixed load") sets[1].load = 8;
      expect(
        nextProposal([old, latest], plan).sets.every(
          (s) => s.load <= 10 && s.reps <= 12 && !s.done,
        ),
      ).toBe(true);
    },
  );
  it("rejects changed conventions instead of translating historic load", () => {
    const old = session("a", "2026-11-20");
    old.exercises[0].convention = "combined pair kg";
    expect(nextProposal([old], plan).sets.every((s) => s.load === 0)).toBe(
      true,
    );
  });
  it("adds reps with the same load below the range ceiling", () => {
    const old = session("a", "2026-11-20");
    old.exercises[0].sets.forEach((s) => {
      s.reps = 9;
    });
    expect(nextProposal([old], plan).sets.map((s) => [s.reps, s.load])).toEqual(
      [
        [10, 10],
        [10, 10],
      ],
    );
  });
  it("holds rather than increasing when repetitions declined against the previous comparable log", () => {
    const old = session("a", "2026-11-20");
    const latest = session("b", "2026-11-22");
    latest.exercises[0].sets.forEach((s) => {
      s.reps = 9;
    });
    expect(nextProposal([old, latest], plan).sets.map((s) => s.reps)).toEqual([
      9, 9,
    ]);
  });
  it("never invents kg for bodyweight, bands, or timed exercises", () => {
    for (const id of ["squat", "band-row", "plank"]) {
      const exercise = exercises.find((e) => e.id === id)!;
      const p = {
        ...plan,
        exercise,
        min: exercise.timed ? 20 : 8,
        max: exercise.timed ? 40 : 12,
      };
      const old = session("a", "2026-11-20", p);
      old.exercises[0].sets.forEach((s) => {
        s.load = 0;
        if (exercise.timed) {
          s.seconds = 20;
          s.reps = 0;
        }
      });
      expect(
        nextProposal([old], p).sets.every((s) => s.load === 0 && !s.done),
      ).toBe(true);
    }
  });
});
describe("repeating a historical workout", () => {
  it("resets identity, effort, completion and transient data without mutating the snapshot", () => {
    const old = session("a", "2026-11-20");
    old.exercises[0].skipped = true;
    const repeated = repeatWorkout(old);
    expect(repeated.id).not.toBe(old.id);
    expect(repeated.finishedAt).toBeNull();
    expect(repeated.restUntil).toBeNull();
    expect(repeated.notes).toBe("");
    expect(repeated.exercises[0]).toMatchObject({
      name: old.exercises[0].name,
      convention: old.exercises[0].convention,
      skipped: false,
    });
    expect(repeated.exercises[0].sets[0]).toMatchObject({
      reps: 12,
      load: 10,
      done: false,
      rir: null,
    });
    expect(repeated.exercises[0].sets[0].id).not.toBe(
      old.exercises[0].sets[0].id,
    );
    expect(old.exercises[0].sets[0].done).toBe(true);
    expect(old.exercises[0].skipped).toBe(true);
  });
});
describe("calendar planning choices", () => {
  it("keeps missed plans independently movable and clamps a removed program day", () => {
    expect(scheduleStatus(schedule, [], "2026-11-26")).toBe("missed");
    expect(moveSchedule(schedule, "2026-12-03", 5, "gym", 2)).toEqual({
      ...schedule,
      date: "2026-12-03",
      dayIndex: 1,
      location: "gym",
    });
    expect(schedule.date).toBe("2026-11-23");
  });
  it("derives completion solely from the linked log and preserves linked workout choices", () => {
    const linked = { ...schedule, sessionId: "a" };
    const log = session("a", "2026-11-20");
    expect(scheduleStatus(linked, [log])).toBe("completed");
    expect(scheduleStatus(linked, [{ ...log, finishedAt: null }])).toBe(
      "active",
    );
    expect(scheduleStatus(linked, [])).toBe("missing");
    expect(moveSchedule(linked, "2026-12-03", 0, "gym", 2)).toEqual({
      ...linked,
      date: "2026-12-03",
    });
  });
  it("navigates local Monday weeks across month boundaries", () => {
    expect(weekDates("2026-11-29")).toEqual([
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
    ]);
    expect(weekDates("2026-11-29", 1)[0]).toBe("2026-11-30");
  });
});

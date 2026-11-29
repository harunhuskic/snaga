import { describe, expect, it } from "vitest";
import type { WorkoutSession } from "./domain";
import { estimate1RM, exerciseHistory, exerciseTrend } from "./exercise-stats";

const session = (id: string, date: string, finishedAt: string | null, sets: Partial<WorkoutSession["exercises"][number]["sets"][number]>[] = []): WorkoutSession => ({
  id, date, title: "Workout", location: "gym", startedAt: `${date}T10:00:00Z`, finishedAt, notes: "", restUntil: null,
  exercises: [{ exerciseId: "press", name: "Press", nameBs: "Potisak", convention: "kg", target: "reps", skipped: false, sets: sets.map((set, i) => ({ id: `${id}-${i}`, reps: 0, load: 0, seconds: 0, rir: null, warmup: false, done: true, ...set })) }],
});

describe("exercise statistics", () => {
  it("estimates Epley 1RM only for 1–12 reps", () => {
    expect(estimate1RM(60, 10)).toBe(80);
    expect(estimate1RM(60, 0)).toBeNull();
    expect(estimate1RM(60, 13)).toBeNull();
    expect(estimate1RM(Infinity, 5)).toBeNull();
  });

  it("orders completed history newest first and excludes warmups, skipped and unfinished work", () => {
    const recent = session("recent", "2026-03-03", "done", [
      { load: 60, reps: 8 }, { load: 100, reps: 2, warmup: true }, { load: 70, reps: 5, done: false },
    ]);
    const old = session("old", "2026-03-01", "done", [{ load: 50, reps: 10 }]);
    const skipped = session("skipped", "2026-03-04", "done", [{ load: 200, reps: 1 }]);
    skipped.exercises[0].skipped = true;
    const unfinished = session("unfinished", "2026-03-05", null, [{ load: 300, reps: 1 }]);
    const history = exerciseHistory([old, skipped, unfinished, recent], "press");
    expect(history.map(({ id }) => id)).toEqual(["recent", "old"]);
    expect(history[0].sets.map(({ load }) => load)).toEqual([60]);
  });

  it("summarizes each session and returns trend oldest first", () => {
    const workouts = [session("new", "2026-03-02", "done", [{ load: 60, reps: 10 }, { load: 50, reps: 12 }]), session("old", "2026-03-01", "done", [{ load: 55, reps: 8 }])];
    expect(exerciseTrend(workouts, "press")).toEqual([
      { date: "2026-03-01", bestLoad: 55, best1RM: 55 * (1 + 8 / 30), volume: 440, reps: 8 },
      { date: "2026-03-02", bestLoad: 60, best1RM: 80, volume: 1200, reps: 22 },
    ]);
  });
});

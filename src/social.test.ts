import { describe, expect, it } from "vitest";
import { buildWorkoutSummary, socialStats, validHandle, workoutSummarySchema } from "./social";
import type { WorkoutSession } from "./domain";

function workout(date = "2026-11-23"): WorkoutSession {
  return { id: `workout:${date}`, date, title: "Monday training", startedAt: `${date}T10:00:00Z`, finishedAt: `${date}T11:00:00Z`, location: "gym", notes: "PRIVATE injury and bodyweight notes", restUntil: null,
    exercises: [{ exerciseId: "squat", name: "Squat", nameBs: "Čučanj", convention: "external load", target: "8–12", skipped: false,
      sets: [{ id: "working", reps: 10, load: 40, seconds: 0, rir: 2, warmup: false, done: true },
        { id: "warmup", reps: 10, load: 20, seconds: 0, rir: null, warmup: true, done: true },
        { id: "unfinished", reps: 10, load: 50, seconds: 0, rir: null, warmup: false, done: false }] }] };
}

describe("social workout summaries", () => {
  it("shares only completed working sets and explicitly typed post notes", () => {
    const session = workout();
    session.exercises.push({ ...session.exercises[0], exerciseId: "skipped", skipped: true });
    const summary = buildWorkoutSummary(session, "  Felt good today!  ", "bs");
    expect(summary).toEqual({ title: "Monday training", date: "2026-11-23", working_sets: 1, exercises: 1, best_set: "Čučanj: 40 kg × 10", volume_kg: 400, note: "Felt good today!" });
    expect(JSON.stringify(summary)).not.toContain("PRIVATE");
    expect(buildWorkoutSummary(session)).not.toHaveProperty("note");
    expect(Object.keys(summary).sort()).toEqual(["title", "date", "working_sets", "exercises", "best_set", "volume_kg", "note"].sort());
  });
  it("includes timed work without inventing bodyweight or load volume", () => {
    const session = workout();
    session.exercises[0].sets = [{ id: "timed", reps: 0, load: 0, seconds: 60, rir: null, warmup: false, done: true }];
    expect(buildWorkoutSummary(session)).toMatchObject({ working_sets: 1, exercises: 1, volume_kg: 0, best_set: "Squat: 60 s" });
    session.exercises[0].sets[0].seconds = 0;
    expect(buildWorkoutSummary(session)).toMatchObject({ working_sets: 0, exercises: 0, best_set: "" });
  });
  it("rejects unfinished workouts, oversized notes and non-allowlisted payload fields", () => {
    expect(() => buildWorkoutSummary({ ...workout(), finishedAt: null })).toThrow();
    expect(() => buildWorkoutSummary({ ...workout(), finishedAt: "not a date" })).toThrow();
    expect(() => buildWorkoutSummary(workout(), "x".repeat(281))).toThrow();
    expect(() => workoutSummarySchema.parse({ ...buildWorkoutSummary(workout()), body_weight: 80 })).toThrow();
    expect(() => workoutSummarySchema.parse({ ...buildWorkoutSummary(workout()), volume_kg: Infinity })).toThrow();
  });
  it("uses logged external volume, including drop sets, without per-hand multipliers", () => {
    const session = workout();
    session.exercises[0].sets.push({ ...session.exercises[0].sets[0], id: "drop", load: 15.5, reps: 12, type: "drop" });
    expect(buildWorkoutSummary(session)).toMatchObject({ working_sets: 2, volume_kg: 586, best_set: "Squat: 40 kg × 10" });
  });
});

describe("social handles", () => {
  it.each(["amy", "sam_123", "a".repeat(20), "123"])("accepts exact lowercase handle %s", handle => expect(validHandle(handle)).toBe(true));
  it.each(["ab", "a".repeat(21), "Sam", "@sam", " sam", "sam ", "sam-name", "sa.m", "čučanj", "sam\n"])("rejects invalid handle %s", handle => expect(validHandle(handle)).toBe(false));
});

describe("consistency leaderboard stats", () => {
  it("counts distinct valid days Monday to Sunday and total rank XP", () => {
    const monday = workout("2026-11-23");
    const sessions = [workout("2026-11-22"), monday, { ...monday, id: "second" }, workout("2026-11-29"), workout("2026-11-30"), { ...workout("2026-11-25"), finishedAt: null }];
    expect(socialStats(sessions, "2026-11-29")).toEqual({ weekly_days: 2, xp: 300, stats_week: "2026-11-23" });
    expect(socialStats(sessions, "2026-11-30")).toEqual({ weekly_days: 1, xp: 400, stats_week: "2026-11-30" });
  });
  it("does not reward warmups, skipped exercises or empty sets", () => {
    const warmup = workout(); warmup.exercises[0].sets[0].warmup = true;
    expect(socialStats([warmup], "2026-11-29")).toMatchObject({ weekly_days: 0, xp: 0 });
    expect(socialStats([], "2026-01-01")).toEqual({ weekly_days: 0, xp: 0, stats_week: "2025-12-29" });
  });
});

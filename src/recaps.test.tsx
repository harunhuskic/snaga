import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { WorkoutSession } from "./domain";
import { emptySet } from "./progression";
import { periodRecap, weekStreak } from "./training-recaps";
import { weeklyVolume } from "./volume";
import MuscleHeatmap from "./MuscleHeatmap";
import Recaps, { WeekStreak } from "./Recaps";

function workout(date: string, load = 20, changes: Partial<WorkoutSession> = {}): WorkoutSession {
  return { id: date, date, title: "Training", location: "home", startedAt: `${date}T10:00:00Z`, finishedAt: `${date}T11:00:00Z`, notes: "", restUntil: null,
    exercises: [{ exerciseId: "db-row", name: "Row", nameBs: "Veslanje", convention: "kg", target: "8 reps", skipped: false, sets: [{ ...emptySet(), load, reps: 8, done: true }] }], ...changes };
}

describe("week streak", () => {
  it("uses distinct days meeting the plan and preserves last week's streak while this week is in progress", () => {
    const workouts = [workout("2026-11-09"), workout("2026-11-10"), workout("2026-11-16"), workout("2026-11-17"), workout("2026-11-23")];
    expect(weekStreak(workouts, 2, "2026-11-25")).toBe(2);
    expect(weekStreak([...workouts, workout("2026-11-24")], 2, "2026-11-25")).toBe(3);
    expect(weekStreak([workout("2026-11-16"), workout("2026-11-16", 20, { id: "second" })], 2, "2026-11-25")).toBe(0);
    expect(weekStreak(workouts, 1, "2026-11-25")).toBe(3);
  });
  it("handles year boundaries, minimum goal, breaks, future and unfinished workouts", () => {
    expect(weekStreak([workout("2026-12-28"), workout("2027-01-04")], 1, "2027-01-04")).toBe(2);
    expect(weekStreak([workout("2026-11-09")], 1, "2026-11-25")).toBe(0);
    expect(weekStreak([workout("2026-11-23")], 0, "2026-11-25")).toBe(1);
    const warmup = workout("2026-11-23"); warmup.exercises[0].sets[0].warmup = true;
    const skipped = workout("2026-11-24"); skipped.exercises[0].skipped = true;
    expect(weekStreak([warmup, skipped, workout("2026-11-25", 20, { finishedAt: null }), workout("2026-11-29")], 1, "2026-11-25")).toBe(0);
  });
});

describe("period recaps", () => {
  it("totals completed working sets only, distinct days, and PRs against history outside the period", () => {
    const first = workout("2026-11-01", 25);
    first.exercises[0].sets.push({ ...emptySet(), load: 30, reps: 8, done: true }, { ...emptySet(), load: 100, reps: 8, done: true, warmup: true }, { ...emptySet(), load: 100, reps: 8, done: false });
    const second = workout("2026-11-01", 30, { id: "second", startedAt: "2026-11-01T12:00:00Z" });
    const skipped = workout("2026-11-02"); skipped.exercises[0].skipped = true;
    const workouts = [workout("2026-10-30"), first, second, skipped, workout("2026-11-03", 100, { finishedAt: null }), workout("2026-12-01", 100)];
    const before = JSON.stringify(workouts);
    expect(periodRecap(workouts, "2026-11", "2026-11-29")).toEqual({ trainingDays: 1, workouts: 2, workingSets: 3, volume: 680, prs: 1, topMuscle: "back", topExercises: [{ id: "db-row", name: "Row", nameBs: "Veslanje", sets: 3 }] });
    expect(JSON.stringify(workouts)).toBe(before);
    expect(periodRecap(workouts, "2026", "2026-11-29").workouts).toBe(3);
  });
  it("does not award PRs for first entries; handles duration records and empty periods", () => {
    const first = workout("2026-10-31"); first.exercises[0].sets[0] = { ...emptySet(), done: true, seconds: 30 };
    const second = workout("2026-11-01"); second.exercises[0].sets[0] = { ...emptySet(), done: true, seconds: 40 };
    expect(periodRecap([first], "2026-10", "2026-11-29").prs).toBe(0);
    expect(periodRecap([second, first], "2026-11", "2026-11-29").prs).toBe(1);
    expect(periodRecap([], "2025", "2026-11-29")).toMatchObject({ workouts: 0, trainingDays: 0, volume: 0, prs: 0, topMuscle: null, topExercises: [] });
    expect(periodRecap([first], "", "2026-11-29").workouts).toBe(0);
  });
  it("includes custom muscles and sorts the top three exercises by working sets", () => {
    const session = workout("2026-11-01");
    session.exercises = ["custom:core", "db-row", "db-curl", "db-lateral"].map((id, index) => ({ ...session.exercises[0], exerciseId: id, sets: Array.from({ length: 4 - index }, () => ({ ...emptySet(), reps: 8, done: true })) }));
    const result = periodRecap([session], "2026-11", "2026-11-29", { customExercises: [{ id: "custom:core", name: "Core", equipment: "bodyweight", pattern: "core", muscles: ["core"], timed: false }] });
    expect(result.topExercises.map(exercise => exercise.id)).toEqual(["custom:core", "db-row", "db-curl"]);
    expect(result.topMuscle).toBe("core");
  });
});

it("renders accessible front/back regions, all shading buckets and a textual equivalent", () => {
  const volume = weeklyVolume([], "2026-11-23");
  Object.assign(volume, { chest: 1, back: 10, quads: 20, calves: 21 });
  const html = renderToStaticMarkup(<MuscleHeatmap volume={volume} lang="en" />);
  expect(html).toContain('role="img"');
  expect(html).toContain("Front"); expect(html).toContain("Back");
  for (const bucket of [0, 1, 2, 3]) expect(html).toContain(`heat-${bucket}`);
  expect(html).toContain("<title>Chest: 1 working sets</title>");
  expect(html).toContain("Muscle totals in text");
  expect((html.match(/<title>/g) ?? []).length).toBe(12);
  expect(renderToStaticMarkup(<Recaps workouts={[]} lang="bs" />)).toContain("Vaš pregled");
  expect(renderToStaticMarkup(<WeekStreak workouts={[]} plannedDays={3} lang="en" compact />)).toContain("week streak");
});

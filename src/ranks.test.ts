import { describe, expect, it } from "vitest";
import { trainingRank, ranks } from "./ranks";
import { emptySet } from "./progression";
import type { WorkoutSession } from "./domain";

function workout(date: string, changes: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: `workout:${date}`, date, title: "Training", location: "home",
    startedAt: `${date}T10:00:00Z`, finishedAt: `${date}T11:00:00Z`, notes: "", restUntil: null,
    exercises: [{ exerciseId: "squat", name: "Squat", nameBs: "Čučanj", convention: "bodyweight", target: "8 reps", skipped: false, sets: [{ ...emptySet(), reps: 8, done: true }] }],
    ...changes,
  };
}
function history(count: number) {
  return Array.from({ length: count }, (_, index) => workout(new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10)));
}
const asOf = "2026-12-31";
describe("training ranks", () => {
  it("starts at Rookie and counts one reward per completed day, including timed/bodyweight work", () => {
    expect(trainingRank([], asOf)).toMatchObject({ rank: ranks[0], days: 0, xp: 0, progress: 0 });
    const first = workout("2026-11-20");
    const timed = workout("2026-11-21");
    timed.exercises[0].sets[0] = { ...emptySet(), seconds: 20, done: true };
    expect(trainingRank([first, { ...first, id: "another workout" }, timed], asOf)).toMatchObject({ days: 2, xp: 200, remainingDays: 1 });
  });
  it("excludes unfinished, skipped, warm-up-only, proposed, empty and future work", () => {
    const skipped = workout("2026-11-20"); skipped.exercises[0].skipped = true;
    const warmup = workout("2026-11-21"); warmup.exercises[0].sets[0].warmup = true;
    const proposed = workout("2026-11-22"); proposed.exercises[0].sets[0].done = false;
    const empty = workout("2026-11-23"); empty.exercises[0].sets[0].reps = 0;
    const rows = [workout("2026-11-19", { finishedAt: null }), skipped, warmup, proposed, empty, workout("2027-01-01"), workout("2026-11-24", { finishedAt: "invalid" }), workout("2026-11-25", { finishedAt: "2027-01-01T12:00:00Z" })];
    expect(trainingRank(rows, asOf).xp).toBe(0);
  });
  it.each(ranks.slice(1))("unlocks $en exactly at $days distinct days", rank => {
    const before = trainingRank(history(rank.days - 1), asOf);
    expect(before.rank.days).toBeLessThan(rank.days);
    const unlocked = trainingRank(history(rank.days), asOf);
    expect(unlocked.rank.id).toBe(rank.id);
    expect(unlocked.xp).toBe(rank.days * 100);
    expect(unlocked.progress).toBe(rank.id === "legend" ? 1 : 0);
  });
  it("does not decay with rest and recomputes when logs are reopened/deleted", () => {
    const rows = history(3);
    expect(trainingRank(rows, "2026-01-01").xp).toBe(trainingRank(rows, asOf).xp);
    expect(trainingRank(rows, asOf).rank.id).toBe("iron");
    expect(trainingRank(rows.slice(1), asOf).rank.id).toBe("rookie");
    rows[0].finishedAt = null;
    expect(trainingRank(rows, asOf)).toMatchObject({ days: 2, xp: 200, rank: ranks[0] });
  });
  it("keeps maximum rank and a finite full bar beyond the ladder", () => {
    expect(trainingRank(history(500), asOf)).toMatchObject({ rank: ranks.at(-1), next: undefined, xp: 50000, progress: 1, remainingDays: 0 });
  });
});

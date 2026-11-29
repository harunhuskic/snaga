import { describe, expect, it } from "vitest";
import { emptyData, profileSchema } from "./domain";
import type { FoodLog, WorkoutSession } from "./domain";
import { emptySet } from "./progression";
import { weeklyVolume } from "./volume";
import { weeklyChallenges } from "./challenges";

const weekStart = "2026-11-23";
function workout(date: string, changes: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: `workout:${date}`, date, title: "Training", location: "home",
    startedAt: `${date}T10:00:00Z`, finishedAt: `${date}T11:00:00Z`, notes: "", restUntil: null,
    exercises: [{ exerciseId: "squat", name: "Squat", nameBs: "Čučanj", convention: "bodyweight", target: "8 reps", skipped: false, sets: [{ ...emptySet(), reps: 8, done: true }] }],
    ...changes,
  };
}
function foodLog(date: string): FoodLog {
  return {
    id: `food:${date}`, date, meal: "lunch", grams: 100,
    food: { id: "food", name: "Rice", nameBs: "Riža", calories: 130, protein: 3, carbs: 28, fat: 0.3, fibre: 1, source: "custom", estimated: false, allergens: "", pricePerKg: null },
  };
}
function fixture() {
  const state = emptyData();
  state.profile = profileSchema.parse({
    id: "profile", name: "Test", lang: "en", age: 30, height: 175, weight: 80, sex: "male", goals: ["muscle"], activity: "moderate", experience: "intermediate", days: 3, minutes: 45, location: "gym", equipment: [], restrictions: "", allergies: "", dislikes: "", diet: "mixed", budget: 80, meals: 3, cookingMinutes: 30, usualFoods: "", specialNutrition: false, manualCalories: null, manualProtein: null,
  });
  return state;
}

describe("weekly muscle volume", () => {
  it("counts every primary muscle, excludes unfinished/skipped/warm-up/uncompleted sets and unknown moves", () => {
    const session = workout(weekStart);
    session.exercises[0].sets.push({ ...emptySet(), done: true, warmup: true }, { ...emptySet(), done: false });
    session.exercises.push({ ...session.exercises[0], exerciseId: "push-up", sets: [{ ...emptySet(), done: true }] });
    session.exercises.push({ ...session.exercises[0], skipped: true });
    session.exercises.push({ ...session.exercises[0], exerciseId: "unknown" });
    const volume = weeklyVolume([session, workout("2026-11-24", { finishedAt: null })], weekStart);
    expect(volume).toEqual({ chest: 1, back: 0, shoulders: 0, biceps: 0, triceps: 1, quads: 1, hamstrings: 0, glutes: 1, calves: 0, core: 0 });
  });
  it("includes Monday and Sunday but excludes adjacent weeks across a year boundary", () => {
    expect(weeklyVolume(["2026-12-27", "2026-12-28", "2027-01-03", "2027-01-04"].map(date => workout(date)), "2026-12-28").quads).toBe(2);
    expect(Object.values(weeklyVolume([], weekStart)).every(sets => sets === 0)).toBe(true);
  });
  it("counts custom exercise muscles alongside built-in muscles", () => {
    const custom = workout(weekStart);
    custom.exercises[0].exerciseId = "custom:row";
    const volume = weeklyVolume([custom, workout(weekStart)], weekStart, { customExercises: [{ id: "custom:row", name: "My row", equipment: "dumbbells", pattern: "pull", muscles: ["back", "biceps"], timed: false }] });
    expect(volume.back).toBe(1);
    expect(volume.biceps).toBe(1);
    expect(volume.quads).toBe(1);
    expect(volume.chest).toBe(0);
  });
});

describe("weekly challenges", () => {
  it("counts distinct dates, excludes adjacent weeks and unfinished or non-working sessions", () => {
    const state = fixture();
    const warmup = workout("2026-11-25"); warmup.exercises[0].sets[0].warmup = true;
    const skipped = workout("2026-11-26"); skipped.exercises[0].skipped = true;
    const proposed = workout("2026-11-27"); proposed.exercises[0].sets[0].done = false;
    state.workouts = [workout(weekStart), workout(weekStart, { id: "duplicate" }), workout("2026-11-29"), workout("2026-11-22"), workout("2026-11-30"), workout("2026-11-24", { finishedAt: null }), warmup, skipped, proposed];
    state.foodLogs = [weekStart, weekStart, "2026-11-29", "2026-11-22", "2026-11-30"].map(foodLog);
    state.checkIns = [{ id: "old", weekStart: "2026-11-16", reviewedAt: "2026-11-23T12:00:00Z", fatigue: 3, hunger: 3, notes: "", caloriesBefore: null, caloriesSuggested: null, accepted: false }];
    expect(weeklyChallenges(state, weekStart)).toEqual([
      { id: "training", progress: 2, target: 3, done: false },
      { id: "food", progress: 2, target: 5, done: false },
      { id: "check-in", progress: 0, target: 1, done: false },
    ]);
  });
  it("awards all three stamps only at their targets, without mutating state", () => {
    const state = fixture();
    state.workouts = ["2026-11-23", "2026-11-25", "2026-11-27"].map(date => workout(date));
    state.foodLogs = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-29"].map(foodLog);
    state.checkIns = [{ id: "current", weekStart, reviewedAt: "2026-11-29T12:00:00Z", fatigue: 3, hunger: 3, notes: "", caloriesBefore: null, caloriesSuggested: null, accepted: false }];
    const before = JSON.stringify(state);
    expect(weeklyChallenges(state, weekStart).every(challenge => challenge.done)).toBe(true);
    expect(JSON.stringify(state)).toBe(before);
    expect(weeklyChallenges(emptyData(), weekStart).every(challenge => !challenge.done)).toBe(true);
  });
});

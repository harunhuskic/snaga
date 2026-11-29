import { describe, expect, it } from "vitest";
import { profileSchema, type WorkoutSession, type WorkoutSet } from "./domain";
import { availableExercises, buildProgram } from "./exercises";
import { calculatePlates, isPersonalRecord, sessionHighlights } from "./training-features";

const set: WorkoutSet = { id: "set", load: 40, reps: 8, seconds: 0, rir: null, warmup: false, done: true };
const session: WorkoutSession = {
  id: "session", date: "2026-11-26", startedAt: "2026-11-26T10:00:00Z", finishedAt: "2026-11-26T11:00:00Z",
  title: "Workout", location: "gym", notes: "", restUntil: null,
  exercises: [{ exerciseId: "bb-row", name: "Row", nameBs: "Veslanje", convention: "total kg", target: "8–12", skipped: false, sets: [set] }],
};

describe("working-set records", () => {
  it("requires finished history and ignores warmups, skipped entries and incomplete sets", () => {
    expect(isPersonalRecord([], "bb-row", set, false)).toBe(false);
    expect(isPersonalRecord([{ ...session, finishedAt: null }], "bb-row", { ...set, load: 50 }, false)).toBe(false);
    expect(isPersonalRecord([{ ...session, exercises: [{ ...session.exercises[0], skipped: true }] }], "bb-row", { ...set, load: 50 }, false)).toBe(false);
    expect(isPersonalRecord([session], "bb-row", { ...set, load: 50, warmup: true }, false)).toBe(false);
    expect(isPersonalRecord([session], "bb-row", { ...set, load: 50, done: false }, false)).toBe(false);
    const history = [{ ...session, exercises: [{ ...session.exercises[0], sets: [set, { ...set, load: 100, warmup: true }] }] }];
    expect(isPersonalRecord(history, "bb-row", { ...set, load: 50 }, false)).toBe(true);
  });
  it("recognizes heavier loads, more reps at the best load, and timed records", () => {
    expect(isPersonalRecord([session], "bb-row", { ...set, load: 45, reps: 5 }, false)).toBe(true);
    expect(isPersonalRecord([session], "bb-row", { ...set, reps: 9 }, false)).toBe(true);
    expect(isPersonalRecord([session], "bb-row", { ...set, load: 35, reps: 20 }, false)).toBe(false);
    expect(isPersonalRecord([session], "bb-row", set, false)).toBe(false);
    const timed = { ...session, exercises: [{ ...session.exercises[0], sets: [{ ...set, load: 0, reps: 0, seconds: 30 }] }] };
    expect(isPersonalRecord([timed], "bb-row", { ...set, seconds: 31 }, true)).toBe(true);
    expect(isPersonalRecord([timed], "bb-row", { ...set, seconds: 30 }, true)).toBe(false);
  });
});

it("calculates equal plate stacks and reports the total unfilled remainder", () => {
  expect(calculatePlates(132.5, 20)).toEqual({ plates: [25, 25, 5, 1.25], remainder: 0 });
  expect(calculatePlates(101, 20)).toEqual({ plates: [25, 15], remainder: 1 });
  expect(calculatePlates(15, 15)).toEqual({ plates: [], remainder: 0 });
  expect(calculatePlates(10, 20)).toBeNull();
  expect(calculatePlates(NaN, 20)).toBeNull();
});

it("summarizes only completed working sets, breaking best-load ties by reps", () => {
  const workout = { ...session, exercises: [{ ...session.exercises[0], sets: [set, { ...set, reps: 10 }, { ...set, load: 100, warmup: true }, { ...set, load: 200, done: false }] }] };
  expect(sessionHighlights(workout)).toMatchObject({ sets: 2, exercises: 1, best: { set: { load: 40, reps: 10 } } });
});

it("keeps legacy profiles standard and ranked plans prefer higher tiers within the location inventory", () => {
  const profile = profileSchema.parse({
    id: "profile", name: "Test", lang: "en", age: 30, height: 175, weight: 75, sex: "manual", goals: ["muscle"],
    activity: "moderate", experience: "intermediate", days: 2, minutes: 60, location: "home", equipment: ["dumbbells"],
    homeEquipment: ["dumbbells"], gymEquipment: ["machines", "barbell", "dumbbells"], restrictions: "", allergies: "", dislikes: "",
    diet: "mixed", budget: 100, meals: 3, cookingMinutes: 30, usualFoods: "", specialNutrition: false, manualCalories: null, manualProtein: null,
  });
  expect(profile.planStyle).toBeUndefined();
  const standard = buildProgram(profile, "home")[0].exercises.find(entry => entry.exercise.pattern === "push")!;
  const rankedProfile = { ...profile, planStyle: "ranked" as const };
  const home = buildProgram(rankedProfile, "home");
  const ranked = home[0].exercises.find(entry => entry.exercise.pattern === "push")!;
  expect(standard.exercise.tier?.rank).toBe("C");
  expect(ranked.exercise.id).toBe("db-incline");
  expect(ranked.exercise.tier?.rank).toBe("A");
  expect(ranked.exercise.auto).toBe(false);
  const allowed = availableExercises(rankedProfile, "home");
  expect(home.flatMap(day => day.exercises).every(entry => allowed.includes(entry.exercise) && entry.exercise.equipment !== "machines")).toBe(true);
  const gymSquat = buildProgram(rankedProfile, "gym")[0].exercises.find(entry => entry.exercise.pattern === "squat");
  expect(gymSquat?.exercise.id).toBe("hack-squat");
});

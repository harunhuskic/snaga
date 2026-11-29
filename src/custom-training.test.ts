import { describe, expect, it } from "vitest";
import { customExerciseSchema, preferencesSchema, routineSchema, sessionSchema, type Preferences, type Profile, type Routine } from "./domain";
import { allExercises, availableExercises, exercises, previousExercise } from "./exercises";
import { addedExercise, groupSize, routineSession, sessionRoutine, shouldStartGroupRest, toggleExerciseLink } from "./custom-training";
import { emptySet, nextProposal } from "./progression";
import { isPersonalRecord, sessionHighlights } from "./training-features";
import { exerciseTrend } from "./exercise-stats";

const custom = customExerciseSchema.parse({ id: "custom:row", name: "My row", equipment: "dumbbells", pattern: "pull", muscles: ["back"], timed: false });
const oldPreferences = { id: "preferences", trainingReminders: false, weighInReminders: false, trainingTime: "18:00", weighInTime: "08:00", weighInDay: 1, timezone: "Europe/Sarajevo" };
const preferences: Preferences = preferencesSchema.parse({ ...oldPreferences, customExercises: [custom] });
const routine: Routine = { id: "routine", name: "Pull and push", exercises: [
  { exerciseId: custom.id, sets: 2, min: 8, max: 12, rest: 120, group: "pair" },
  { exerciseId: "push-up", sets: 2, min: 6, max: 10, rest: 90, group: "pair" },
] };

function roundEntries() {
  return routineSession(routine, preferences, [], "home").exercises;
}

describe("custom exercise catalogue", () => {
  it("keeps the built-ins intact and uses the English name when Bosnian is absent", () => {
    const merged = allExercises(preferences);
    expect(merged).toHaveLength(exercises.length + 1);
    expect(merged.slice(0, exercises.length)).toEqual(exercises);
    expect(merged.at(-1)).toMatchObject({ id: custom.id, nameBs: custom.name, timed: false, auto: false });
    expect(allExercises(null)).toBe(exercises);
    expect(exercises.some(entry => entry.id === custom.id)).toBe(false);
  });
  it("uses custom equipment in the shared availability filter", () => {
    const profile: Profile = {
      id: "profile", name: "Test", lang: "en", age: 30, height: 175, weight: 80,
      sex: "male", goals: ["muscle"], activity: "moderate", experience: "beginner",
      days: 3, minutes: 45, location: "home",
      equipment: ["dumbbells"], homeEquipment: ["dumbbells"], gymEquipment: [],
      restrictions: "", allergies: "", dislikes: "", diet: "mixed", budget: 80,
      meals: 3, cookingMinutes: 30, usualFoods: "", specialNutrition: false,
      manualCalories: null, manualProtein: null,
    };
    expect(availableExercises(profile, "home", preferences).some(entry => entry.id === custom.id)).toBe(true);
    expect(availableExercises(profile, "gym", preferences).some(entry => entry.id === custom.id)).toBe(false);
  });
  it("validates custom ids and primary muscles", () => {
    expect(customExerciseSchema.safeParse({ ...custom, id: "push-up" }).success).toBe(false);
    expect(customExerciseSchema.safeParse({ ...custom, muscles: [] }).success).toBe(false);
    expect(customExerciseSchema.safeParse({ ...custom, muscles: ["unknown"] }).success).toBe(false);
  });
});

describe("saved routines", () => {
  it("creates a fresh unfinished session with ordered exercises, groups and prescriptions", () => {
    const session = routineSession(routine, preferences, [], "gym");
    expect(session).toMatchObject({ title: routine.name, routineId: routine.id, location: "gym", finishedAt: null, restUntil: null });
    expect(session.exercises.map(entry => entry.exerciseId)).toEqual([custom.id, "push-up"]);
    expect(session.exercises[0]).toMatchObject({ min: 8, max: 12, rest: 120, group: "pair" });
    expect(session.exercises.every(entry => entry.sets.length === 2 && entry.sets.every(set => !set.done && set.load === 0))).toBe(true);
    expect(new Set(session.exercises.flatMap(entry => entry.sets.map(set => set.id))).size).toBe(4);
    expect(sessionRoutine(session, preferences)).toEqual(routine);
  });
  it("does not silently omit missing routine exercises", () => {
    expect(() => routineSession(routine, null, [], "home")).toThrow("no longer available");
    expect(routineSchema.safeParse({ ...routine, exercises: [{ ...routine.exercises[0], min: 15, max: 12 }] }).success).toBe(false);
  });
  it("reuses custom exercise history for previous performance and progression", () => {
    const old = routineSession(routine, preferences, [], "home");
    old.startedAt = "2026-11-01T10:00:00Z";
    old.finishedAt = "2026-11-01T11:00:00Z";
    old.exercises[0].sets.forEach(set => { set.done = true; set.reps = 9; set.load = 10; set.rir = 3; });
    const next = routineSession(routine, preferences, [old], "home");
    expect(previousExercise([old], next, custom.id)).toBe(old.exercises[0]);
    expect(next.exercises[0].sets.map(set => [set.reps, set.load, set.done])).toEqual([[10, 10, false], [10, 10, false]]);
    const plan = { ...routine.exercises[0], exercise: allExercises(preferences).at(-1)!, rir: 3 };
    expect(nextProposal([old], plan).sets[0].load).toBe(10);
  });
  it("saves ad-hoc reps/timed sessions without warmups or skipped exercises", () => {
    const session = routineSession(routine, preferences, [], "home");
    delete session.routineId;
    const timed = addedExercise(exercises.find(entry => entry.id === "plank")!);
    delete timed.min; delete timed.max; delete timed.rest;
    timed.sets = [{ ...emptySet(), seconds: 10, warmup: true }, { ...emptySet(), seconds: 30, done: true }];
    session.exercises = [timed, { ...session.exercises[0], skipped: true }];
    expect(sessionRoutine(session, preferences).exercises).toEqual([{ exerciseId: "plank", sets: 1, min: 30, max: 30, rest: 90 }]);
  });
});

describe("superset and circuit rounds", () => {
  it("joins, extends and splits consecutive groups without mutating entries", () => {
    const original: { exerciseId: string; group?: string }[] = [{ exerciseId: "a" }, { exerciseId: "b" }, { exerciseId: "c" }];
    const pair = toggleExerciseLink(original, 0);
    expect(groupSize(pair, 0)).toBe(2);
    const circuit = toggleExerciseLink(pair, 1);
    expect(groupSize(circuit, 1)).toBe(3);
    const split = toggleExerciseLink(circuit, 0);
    expect(split[0].group).toBeUndefined();
    expect(groupSize(split, 1)).toBe(2);
    expect(original).toEqual([{ exerciseId: "a" }, { exerciseId: "b" }, { exerciseId: "c" }]);
  });
  it("starts rest only after the whole working round is complete", () => {
    const entries = roundEntries();
    entries[0].sets[0].done = true;
    expect(shouldStartGroupRest(entries, 0, entries[0].sets[0].id)).toBe(false);
    entries[1].sets[0].done = true;
    expect(shouldStartGroupRest(entries, 1, entries[1].sets[0].id)).toBe(true);
    entries[1].sets[1].done = true;
    expect(shouldStartGroupRest(entries, 1, entries[1].sets[1].id)).toBe(false);
    entries[0].sets[1].done = true;
    expect(shouldStartGroupRest(entries, 0, entries[0].sets[1].id)).toBe(true);
  });
  it("ignores warmups, skipped members and absent rounds in uneven groups", () => {
    const entries = roundEntries();
    const warmup = { ...emptySet(), done: true, warmup: true };
    entries[0].sets.unshift(warmup);
    expect(shouldStartGroupRest(entries, 0, warmup.id)).toBe(false);
    entries[0].sets[1].done = true;
    entries[1].skipped = true;
    expect(shouldStartGroupRest(entries, 0, entries[0].sets[1].id)).toBe(true);
    entries[1].skipped = false;
    entries[1].sets = entries[1].sets.slice(0, 1);
    entries[0].sets[2].done = true;
    expect(shouldStartGroupRest(entries, 0, entries[0].sets[2].id)).toBe(true);
  });
  it("counts normal, drop and failure as working sets for totals and PRs", () => {
    const session = routineSession(routine, preferences, [], "home");
    session.exercises = [session.exercises[0]];
    session.exercises[0].sets = (["normal", "drop", "failure"] as const).map(type => ({ ...emptySet(), type, reps: 10, load: 10, done: true }));
    expect(sessionHighlights(session).sets).toBe(3);
    session.finishedAt = "2026-11-29T11:00:00Z";
    expect(exerciseTrend([session], custom.id)[0].volume).toBe(300);
    const previous = { ...session, id: "previous", exercises: [{ ...session.exercises[0], sets: [{ ...emptySet(), reps: 8, load: 5, done: true }] }] };
    expect(isPersonalRecord([previous], custom.id, session.exercises[0].sets[2], false)).toBe(true);
  });
});

describe("training schema compatibility", () => {
  it("still parses old preferences and session JSON without new fields", () => {
    expect(preferencesSchema.parse(oldPreferences)).toEqual(oldPreferences);
    const old = { id: "old", date: "2026-11-01", title: "Old", location: "home", startedAt: "2026-11-01T10:00:00Z", finishedAt: null, notes: "", restUntil: null,
      exercises: [{ exerciseId: "push-up", name: "Push-up", nameBs: "Sklek", convention: "Bodyweight", target: "8 reps", skipped: false, sets: [{ id: "set", reps: 8, load: 0, seconds: 0, rir: null, warmup: false, done: true }] }] };
    expect(sessionSchema.parse(JSON.parse(JSON.stringify(old)))).toEqual(old);
  });
  it("retains all new optional fields through persisted JSON", () => {
    const session = routineSession(routine, preferences, [], "home");
    session.exercises[0].sets[0].type = "drop";
    expect(sessionSchema.parse(JSON.parse(JSON.stringify(session)))).toEqual(session);
    expect(preferencesSchema.parse({ ...preferences, routines: [routine] }).routines).toEqual([routine]);
  });
});

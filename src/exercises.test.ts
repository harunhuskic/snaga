import { describe, expect, it } from "vitest";
import { type Profile, type WorkoutSession } from "./domain";
import {
  availableExercises,
  buildProgram,
  exercises,
  readyToProgress,
} from "./exercises";

const profile: Profile = {
  id: "profile",
  name: "Test",
  lang: "en",
  age: 30,
  height: 175,
  weight: 75,
  sex: "manual",
  goals: ["muscle"],
  activity: "moderate",
  experience: "intermediate",
  days: 2,
  minutes: 60,
  location: "home",
  equipment: ["dumbbells"],
  restrictions: "",
  allergies: "",
  dislikes: "",
  diet: "mixed",
  budget: 100,
  meals: 3,
  cookingMinutes: 30,
  usualFoods: "",
  specialNutrition: false,
  manualCalories: null,
  manualProtein: null,
};
const session = (id: string): WorkoutSession => ({
  id,
  date: "2026-11-26",
  title: "Training",
  location: "home",
  startedAt: `2026-11-${id}T10:00:00.000Z`,
  finishedAt: `2026-11-${id}T11:00:00.000Z`,
  notes: "",
  restUntil: null,
  exercises: [
    {
      exerciseId: "db-floor",
      name: "Floor press",
      nameBs: "Potisak",
      convention: "kg each",
      target: "8–12",
      skipped: false,
      sets: [1, 2].map((index) => ({
        id: `${id}-${index}`,
        reps: 12,
        load: 10,
        seconds: 0,
        rir: 2,
        warmup: false,
        done: true,
      })),
    },
  ],
});

describe("equipment-aware original training programs", () => {
  it("keeps home and gym inventories separate, excludes machines at home and supports legacy equipment", () => {
    const split: Profile = {
      ...profile,
      homeEquipment: ["bands"],
      gymEquipment: ["dumbbells", "machines"],
    };
    expect(
      availableExercises(split, "home").every((e) =>
        ["bodyweight", "bands"].includes(e.equipment),
      ),
    ).toBe(true);
    expect(
      availableExercises(split, "gym").some((e) => e.equipment === "machines"),
    ).toBe(true);
    expect(
      availableExercises(split, "gym").some((e) => e.equipment === "bands"),
    ).toBe(false);
    expect(
      availableExercises(profile, "home").some(
        (e) => e.equipment === "dumbbells",
      ),
    ).toBe(true);
    expect(
      availableExercises({ ...split, homeEquipment: [] }, "home").every(
        (e) => e.equipment === "bodyweight",
      ),
    ).toBe(true);
  });
  it("uses lower reps and longer rests for loaded strength work without heavy isolation prescriptions", () => {
    const muscle = buildProgram(profile, "home")[0].exercises.find(
      (e) => e.exercise.pattern === "push",
    )!;
    const strength = buildProgram(
      { ...profile, goals: ["strength"] },
      "home",
    )[0].exercises.find((e) => e.exercise.pattern === "push")!;
    expect([muscle.min, muscle.max]).toEqual([8, 12]);
    expect([strength.min, strength.max]).toEqual([4, 6]);
    expect(strength.rest).toBeGreaterThan(muscle.rest);
    expect(
      buildProgram({ ...profile, goals: ["fat"] }, "home")[0].exercises.every(
        (e) => e.rir === 3,
      ),
    ).toBe(true);
  });
  it("fits fifteen-minute mini-sessions and rotates all four main movement patterns over two days", () => {
    for (const goal of ["muscle", "strength", "fat", "maintain"] as const) {
      const days = buildProgram(
        { ...profile, goals: [goal], minutes: 15 },
        "home",
      );
      expect(
        days.every(
          (day) =>
            day.estimatedMinutes <= 15 &&
            day.exercises.length === 2 &&
            day.exercises.every((e) => e.sets === 2),
        ),
      ).toBe(true);
      expect(
        [
          ...new Set(
            days.flatMap((day) => day.exercises.map((e) => e.exercise.pattern)),
          ),
        ].sort(),
      ).toEqual(["hinge", "pull", "push", "squat"]);
    }
  });
  it("marks unsupported pulling honestly and assigns single-dumbbell conventions", () => {
    expect(
      buildProgram({ ...profile, equipment: [] }, "home").some(
        (day) => day.missingPull,
      ),
    ).toBe(true);
    for (const id of ["db-goblet", "db-bridge", "db-triceps", "db-calf"])
      expect(exercises.find((e) => e.id === id)?.convention).toContain(
        "ONE dumbbell",
      );
    expect(exercises.find((e) => e.id === "db-floor")?.convention).toContain(
      "per dumbbell",
    );
  });
});

describe("conservative progression from actual comparable work", () => {
  it("requires two distinct completed sessions, not two entries from one session", () => {
    expect(
      readyToProgress(
        [session("25"), session("26")],
        "db-floor",
        "kg each",
        "8–12",
        12,
      ),
    ).toBe(true);
    const duplicate = session("26");
    duplicate.exercises.push(structuredClone(duplicate.exercises[0]));
    expect(
      readyToProgress([duplicate], "db-floor", "kg each", "8–12", 12),
    ).toBe(false);
  });
  it("rejects unfinished, warmup-only, failed, unmatched-load, unknown-effort and changed-target logs", () => {
    for (const mutate of [
      (s: WorkoutSession) => {
        s.finishedAt = null;
      },
      (s: WorkoutSession) => {
        s.exercises[0].sets.forEach((set) => {
          set.warmup = true;
        });
      },
      (s: WorkoutSession) => {
        s.exercises[0].sets[0].done = false;
      },
      (s: WorkoutSession) => {
        s.exercises[0].sets[0].load = 12;
      },
      (s: WorkoutSession) => {
        s.exercises[0].sets[0].rir = null;
      },
      (s: WorkoutSession) => {
        s.exercises[0].target = "4–6";
      },
      (s: WorkoutSession) => {
        s.exercises[0].sets[0].reps = 11;
      },
    ]) {
      const changed = session("26");
      mutate(changed);
      expect(
        readyToProgress(
          [session("25"), changed],
          "db-floor",
          "kg each",
          "8–12",
          12,
        ),
      ).toBe(false);
    }
  });
});

it("retains strength prescriptions and fat-loss effort when muscle, fat loss and strength are selected together", () => {
  const program = buildProgram(
    { ...profile, goals: ["muscle", "fat", "strength"] },
    "home",
  );
  const push = program[0].exercises.find(
    (entry) => entry.exercise.pattern === "push",
  )!;
  expect([push.min, push.max, push.rest, push.rir]).toEqual([4, 6, 150, 3]);
  expect(
    program.flatMap((day) => day.exercises).every((entry) => entry.rir === 3),
  ).toBe(true);
});

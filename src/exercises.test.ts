import { describe, expect, it } from "vitest";
import { type Profile } from "./domain";
import {
  availableExercises,
  buildProgram,
  exercises,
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

it("keeps tier-list library extras out of generated plans so existing programs do not change", () => {
  const gym = { ...profile, days: 6, location: "gym" as const, equipment: ["dumbbells", "barbell", "bands", "machines"] as Profile["equipment"] };
  const ids = buildProgram(gym, "gym").flatMap((day) => day.exercises.map((e) => e.exercise.id));
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.every((id) => exercises.find((e) => e.id === id)?.auto)).toBe(true);
  expect(exercises.filter((e) => !e.auto).length).toBe(18);
});

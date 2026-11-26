import { describe, expect, it } from "vitest";
import {
  foodLogSchema,
  foodSchema,
  measurementSchema,
  nutrition,
  profileSchema,
  recipeFood,
  totals,
  weightTrend,
} from "./domain";
import { mergeBackup, parseBackup, serializeBackup } from "./store";
const profile = profileSchema.parse({
  id: "profile",
  name: "Test",
  lang: "en",
  age: 30,
  height: 175,
  weight: 80,
  sex: "male",
  goals: ["muscle"],
  activity: "moderate",
  experience: "beginner",
  days: 3,
  minutes: 45,
  location: "gym",
  equipment: ["bodyweight"],
  restrictions: "",
  allergies: "",
  dislikes: "",
  diet: "mixed",
  budget: 80,
  meals: 3,
  cookingMinutes: 30,
  usualFoods: "",
  specialNutrition: false,
  manualCalories: null,
  manualProtein: null,
});
const rice = foodSchema.parse({
  id: "rice",
  name: "Dry rice",
  nameBs: "Suha riža",
  calories: 360,
  protein: 7,
  carbs: 80,
  fat: 1,
  fibre: null,
  source: "test",
  estimated: true,
  allergens: "",
  pricePerKg: 3,
});
describe("nutrition and historical calculations", () => {
  it("respects explicit targets and keeps macro energy within rounding tolerance", () => {
    const target = nutrition({
      ...profile,
      manualCalories: 2200,
      manualProtein: 150,
    })!;
    expect(target.calories).toBe(2200);
    expect(target.protein).toBe(150);
    expect(
      Math.abs(target.protein * 4 + target.carbs * 4 + target.fat * 9 - 2200),
    ).toBeLessThan(8);
  });
  it("does not generate targets for protected profiles or missing equation inputs", () => {
    expect(nutrition({ ...profile, age: 17, manualCalories: 2000 })).toBeNull();
    expect(nutrition({ ...profile, specialNutrition: true })).toBeNull();
    expect(nutrition({ ...profile, sex: "manual" })).toBeNull();
    expect(
      nutrition({ ...profile, manualCalories: 800, manualProtein: 350 }),
    ).toBeNull();
  });
  it("uses cooked yield and preserves the unknown fibre rather than inventing zero", () => {
    const recipe = {
      id: "meal",
      name: "Rice pot",
      cookedGrams: 600,
      ingredients: [{ food: rice, grams: 200 }],
    };
    const cooked = recipeFood(recipe);
    expect(cooked.calories).toBe(120);
    expect(cooked.fibre).toBeNull();
    expect(cooked.pricePerKg).toBeCloseTo(1, 8);
    const log = {
      id: "log",
      date: "2026-11-26",
      meal: "lunch" as const,
      food: cooked,
      grams: 300,
    };
    expect(totals([log]).calories).toBe(360);
    expect(totals([log]).unknownFibre).toBe(true);
    recipe.ingredients[0].food = { ...rice, calories: 400 };
    expect(log.food.calories).toBe(120);
  });
  it("rejects impossible calendar dates and non-finite imported values", () => {
    expect(
      measurementSchema.safeParse({
        id: "w",
        date: "2026-02-30",
        weight: 80,
        waist: null,
      }).success,
    ).toBe(false);
    expect(
      foodLogSchema.safeParse({
        id: "l",
        date: "2026-11-26",
        meal: "lunch",
        food: rice,
        grams: Infinity,
      }).success,
    ).toBe(false);
  });
  it("does not treat missing weigh-in days as zero or smooth across long gaps", () => {
    const trend = weightTrend([
      { id: "1", date: "2026-11-01", weight: 80, waist: null },
      { id: "2", date: "2026-11-03", weight: 82, waist: null },
      { id: "3", date: "2026-11-20", weight: 79, waist: null },
    ]);
    expect(trend.map((p) => p.trend)).toEqual([80, 81, 79]);
  });
});

describe("combined goals and existing journals", () => {
  it("supports muscle, fat loss and strength together without stacking contradictory calorie adjustments", () => {
    const combined = {
      ...profile,
      goals: ["muscle", "fat", "strength"] as const,
    };
    const target = nutrition({ ...combined, goals: [...combined.goals] })!;
    expect(target.calories).toBe(2470);
    expect(target.protein).toBe(144);
    expect(
      nutrition({ ...profile, goals: ["strength", "fat", "muscle"] }),
    ).toEqual(target);
    expect(
      nutrition({
        ...profile,
        goals: ["muscle", "fat", "strength", "maintain"],
      })!.calories,
    ).toBe(2620);
    expect(
      nutrition({ ...profile, goals: ["muscle", "fat"], manualCalories: 2200 })!
        .calories,
    ).toBe(2200);
  });

  it("requires a nonempty unique selection and migrates the previous choice without losing profile values", () => {
    const { goals: _goals, ...details } = profile;
    const migrated = profileSchema.parse({ ...details, goal: "fat" });
    expect(migrated).toEqual({ ...details, goals: ["fat"] });
    expect(profileSchema.safeParse({ ...profile, goals: [] }).success).toBe(
      false,
    );
    expect(
      profileSchema.safeParse({ ...profile, goals: ["fat", "fat"] }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ ...profile, goals: ["unknown"] }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ ...details, goal: "fat", goals: [] }).success,
    ).toBe(false);
  });

  it("normalizes legacy backups and makes restoring the migrated profile idempotent", () => {
    const { goals: _goals, ...details } = profile;
    const legacy = { ...details, goal: "muscle" };
    const row = {
      kind: "profile" as const,
      id: "profile",
      data: legacy as never,
    };
    const raw = JSON.stringify({
      format: "snaga",
      version: 1,
      exportedAt: "2026-11-26T12:00:00.000Z",
      records: [row],
    });
    const imported = parseBackup(raw);
    expect(imported[0].data).toEqual(profile);
    expect(mergeBackup([{ ...row, revision: 1 }], imported)).toEqual([]);
    expect(JSON.parse(serializeBackup([row])).records[0].data).toEqual(profile);
  });
});

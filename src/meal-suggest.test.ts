import { describe, expect, it } from "vitest";
import { foodLogSchema, profileSchema, recipeFood, totals, type FoodLog } from "./domain";
import { allowedRecipe, curatedRecipes, portionGrams } from "./meal-planner";
import { nextMeal, suggestMeals } from "./meal-suggest";

const profile = profileSchema.parse({
  id: "profile", name: "Test", lang: "en", age: 30, height: 175, weight: 80,
  sex: "male", goals: ["maintain"], activity: "moderate", experience: "beginner",
  days: 3, minutes: 45, location: "gym", equipment: ["bodyweight"], restrictions: "",
  allergies: "", dislikes: "", diet: "mixed", budget: 80, meals: 3, cookingMinutes: 90,
  usualFoods: "", specialNutrition: false, manualCalories: 2400, manualProtein: 130,
});
const date = "2026-11-29";
const now = new Date(`${date}T08:00:00`);
const input = { profile, logs: [] as FoodLog[], date, meal: "breakfast" as const, now };
const food = recipeFood(curatedRecipes()[0].recipe);
const log = (meal: FoodLog["meal"], calories = 500): FoodLog => ({
  id: meal, date, meal, grams: 100, food: { ...food, calories, protein: 0 },
});

describe("meal suggestions", () => {
  it("selects the next unlogged main meal without revisiting earlier slots late in the day", () => {
    expect(nextMeal([], date, now)).toBe("breakfast");
    expect(nextMeal([log("breakfast")], date, now)).toBe("lunch");
    expect(nextMeal([], date, new Date(`${date}T12:00:00`))).toBe("lunch");
    expect(nextMeal([], date, new Date(`${date}T18:00:00`))).toBe("dinner");
    expect(nextMeal([log("dinner")], date, new Date(`${date}T18:00:00`))).toBe("snack");
  });
  it("returns three deterministic meal-appropriate portions with correct per-gram logging", () => {
    const result = suggestMeals(input);
    expect(result.suggestions).toHaveLength(3);
    expect(suggestMeals(input)).toEqual(result);
    result.suggestions.forEach((entry) => {
      expect(entry.recipe.meal).toBe("breakfast");
      const logged = foodLogSchema.parse({ id: "idea", date, meal: "breakfast", grams: entry.grams, food: recipeFood(entry.recipe.recipe) });
      expect(totals([logged]).calories).toBeCloseTo(entry.calories!);
      expect(totals([logged]).protein).toBeCloseTo(entry.protein!);
      expect(Math.abs(entry.calories! - 800)).toBeLessThan(25);
    });
  });
  it("subtracts only the selected day's intake and shares remaining calories over remaining meals", () => {
    const result = suggestMeals({ ...input, meal: "lunch", logs: [log("breakfast", 600), { ...log("dinner", 900), date: "2026-11-28" }] });
    result.suggestions.forEach((entry) => {
      expect(entry.grams).toBe(portionGrams(entry.recipe.recipe, 900));
      expect(entry.calories).toBeCloseTo(recipeFood(entry.recipe.recipe).calories * entry.grams / 100);
    });
    const snacks = suggestMeals({ ...input, meal: "snack" });
    expect(snacks.suggestions.length).toBeGreaterThan(0);
    snacks.suggestions.forEach((entry) => expect(entry.calories!).toBeLessThan(625));
  });
  it("does not recommend food after meeting the calorie target or exceed a tiny remainder", () => {
    expect(suggestMeals({ ...input, logs: [log("breakfast", 800), log("lunch", 800), log("dinner", 800)] })).toEqual({ status: "on-target", suggestions: [] });
    const result = suggestMeals({ ...input, logs: [log("breakfast", 800), log("lunch", 800), log("dinner", 799)] });
    result.suggestions.forEach((entry) => expect(entry.calories!).toBeLessThanOrEqual(1));
  });
  it("keeps suggestions nonnumeric when nutrition targets are unavailable", () => {
    for (const changes of [{ specialNutrition: true }, { age: 16 }, { sex: "manual" as const, manualCalories: null }]) {
      const result = suggestMeals({ ...input, profile: { ...profile, ...changes } });
      expect(result.suggestions).toHaveLength(3);
      result.suggestions.forEach((entry) => {
        expect(entry.calories).toBeNull(); expect(entry.protein).toBeNull();
        expect(entry.grams).toBeGreaterThan(0);
      });
    }
  });
  it("respects diet, allergy and dislike exclusions, including unknown allergies", () => {
    for (const changes of [{ diet: "vegetarian" as const }, { diet: "halal" as const }, { allergies: "milk", dislikes: "banana" }]) {
      const restricted = { ...profile, ...changes };
      const result = suggestMeals({ ...input, profile: restricted, meal: "dinner" });
      expect(result.suggestions.length).toBeGreaterThan(0);
      result.suggestions.forEach((entry) => expect(allowedRecipe(entry.recipe.recipe, restricted)).toBe(true));
    }
    expect(suggestMeals({ ...input, profile: { ...profile, allergies: "celery" } }).suggestions).toEqual([]);
    expect(suggestMeals({ ...input, profile: null }).status).toBe("unavailable");
  });
  it("prioritizes quick dinners late and protein when intake is behind", () => {
    const late = suggestMeals({ ...input, meal: "dinner", now: new Date(`${date}T20:00:00`) });
    expect(late.suggestions[0].recipe.tags).toContain("quick");
    const behind = suggestMeals({ ...input, meal: "lunch", logs: [log("breakfast", 600)] });
    expect(behind.suggestions[0].recipe.tags).toContain("high-protein");
  });
  it("varies the deterministic ordering across dates", () => {
    const choices = new Set(Array.from({ length: 7 }, (_, index) => suggestMeals({ ...input, date: `2026-11-${index + 20}` }).suggestions[0].recipe.recipe.id));
    expect(choices.size).toBeGreaterThan(1);
  });
});

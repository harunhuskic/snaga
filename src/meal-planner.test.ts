import { needsProteinHint } from "./food-hints";

import { describe, expect, it } from "vitest";
import { mealPlanSchema, profileSchema, recipeFood } from "./domain";
import {
  allowedRecipe,
  batchRemaining,
  cookingTime,
  curatedRecipes,
  generateWeek,
  groceryList,
  plannedLog,
  planTotals,
  portionGrams,
  preparedBatch,
  resizedPortion,
  unknownAllergies,
} from "./meal-planner";

const profile = profileSchema.parse({
  id: "profile",
  name: "Test",
  lang: "en",
  age: 30,
  height: 175,
  weight: 80,
  sex: "male",
  goals: ["maintain"],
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
  cookingMinutes: 90,
  usualFoods: "",
  specialNutrition: false,
  manualCalories: 2400,
  manualProtein: 130,
});
const recipe = curatedRecipes()[0].recipe;
const plan = mealPlanSchema.parse({
  id: "plan:test",
  date: "2026-11-26",
  meal: "breakfast",
  recipe,
  grams: 280,
  batchId: "batch:test",
  batchGrams: 560,
  cookDate: "2026-11-26",
});

describe("weekly meal planning", () => {
  it("corrects measured water-weight density without changing nutrients or groceries", () => {
    const next = { ...plan, id: "next", grams: 140, date: "2026-11-27" };
    const batch = [plan, next];
    const diarySnapshot = plannedLog(plan);
    const before = structuredClone(batch);
    const measured = preparedBatch(plan, 420, batch, "measured");
    expect(measured.map((p) => p.grams)).toEqual([210, 105]);
    expect(batchRemaining(measured[0], measured)).toBe(105);
    for (const nutrient of ["calories", "protein", "carbs", "fat", "fibre"] as const) {
      expect(planTotals(measured)[nutrient]).toBeCloseTo(planTotals(batch)[nutrient]);
      const density = recipeFood(recipe)[nutrient];
      if (density !== null)
        expect(recipeFood(measured[0].recipe)[nutrient]).toBeCloseTo(density * 560 / 420);
    }
    const groceries = groceryList(measured);
    groceryList(batch).forEach((item, index) => {
      expect(groceries[index].grams).toBeCloseTo(item.grams);
      if (item.cost === null) expect(groceries[index].cost).toBeNull();
      else expect(groceries[index].cost).toBeCloseTo(item.cost);
    });
    measured.forEach((p) => expect(p.recipe).toEqual(measured[0].recipe));
    expect(batch).toEqual(before);
    expect(diarySnapshot).toEqual(plannedLog(plan));
    expect(diarySnapshot.grams).toBe(280);
    expect(plannedLog(measured[0]).id).toBe(diarySnapshot.id);
  });
  it("scales ingredients and portions once, then keeps measurements idempotent", () => {
    const batch = [plan, { ...plan, id: "next", grams: 140 }];
    const scaled = preparedBatch(plan, 1120, batch, "scale");
    expect(scaled.map((p) => p.grams)).toEqual([560, 280]);
    expect(batchRemaining(scaled[0], scaled)).toBe(280);
    expect(planTotals(scaled).calories).toBeCloseTo(planTotals(batch).calories * 2);
    groceryList(scaled).forEach((item, index) =>
      expect(item.grams).toBeCloseTo(groceryList(batch)[index].grams * 2),
    );
    expect(preparedBatch(scaled[0], 1120, scaled, "scale")).toEqual(scaled);
    const measured = preparedBatch(scaled[0], 840, scaled, "measured");
    expect(preparedBatch(measured[0], 840, measured, "measured")).toEqual(measured);
    const corrected = preparedBatch(measured[0], 700, measured, "measured");
    expect(planTotals(corrected).calories).toBeCloseTo(planTotals(scaled).calories);
    groceryList(corrected).forEach((item, index) =>
      expect(item.grams).toBeCloseTo(groceryList(scaled)[index].grams),
    );
    const retry = preparedBatch(plan, 420, batch, "measured");
    const partial = [retry[0], batch[1]];
    expect(preparedBatch(retry[0], 420, partial, "measured")).toEqual(retry);
    expect(preparedBatch(batch[1], 420, partial, "measured")).toEqual(retry);
    const saved = new Map(partial.map((p) => [p.id, p]));
    // Persistence retries upsert the retained result, not a second scale operation.
    retry.forEach((p) => saved.set(p.id, p));
    retry.forEach((p) => saved.set(p.id, p));
    expect([...saved.values()]).toEqual(retry);
  });
  it("retains measured density for generated slots and leftover portion edits", () => {
    const week = generateWeek("2026-11-26", profile, []);
    const first = week[0];
    const measured = preparedBatch(first, first.batchGrams * 0.8, [first], "measured");
    const filled = generateWeek("2026-11-26", profile, [], measured);
    const batch = [...measured, ...filled.filter((p) => p.batchId === first.batchId)];
    expect(batch.every((p) => p.recipe === measured[0].recipe)).toBe(true);
    expect(batchRemaining(measured[0], batch)).toBeCloseTo(0);
    const smaller = resizedPortion(measured[0], measured[0].grams / 2, batch);
    expect(batchRemaining(smaller[0], smaller)).toBeCloseTo(measured[0].grams / 2);
    expect(groceryList(smaller)).toEqual(groceryList(batch));
  });
  it("rejects invalid batch totals and oversize allocated portions", () => {
    for (const grams of [0, -1, NaN, Infinity, 100001])
      expect(() => preparedBatch(plan, grams, [plan], "measured")).toThrow();
    expect(() => preparedBatch(plan, 100000, [plan], "scale")).toThrow();
    const huge = { ...plan, batchGrams: 100000, grams: 1000 };
    const measured = preparedBatch(huge, 90000, [huge], "measured");
    expect(mealPlanSchema.safeParse(measured[0]).success).toBe(true);
    groceryList(measured).forEach((item, index) =>
      expect(item.grams).toBeCloseTo(groceryList([huge])[index].grams),
    );
  });
  it("expands a batch once when increasing portions and retains leftovers when shrinking", () => {
    const next = { ...plan, id: "next", date: "2026-11-27" };
    const resized = resizedPortion(plan, 400, [plan, next]);
    expect(resized.every((p) => p.batchGrams === 680)).toBe(true);
    expect(batchRemaining(resized[0], resized)).toBe(0);
    expect(resizedPortion(resized[0], 400, resized)).toEqual(resized);
    const smaller = resizedPortion(resized[0], 200, resized);
    expect(batchRemaining(smaller[0], smaller)).toBe(200);
    expect(groceryList(resized)).toEqual(groceryList(smaller));
    expect(() => resizedPortion(plan, NaN, [plan])).toThrow();
  });
  it("finishes a partial generation using the saved batch snapshot", () => {
    const week = generateWeek("2026-11-26", profile, []);
    const first = week[0];
    const override = {
      ...first.recipe.ingredients[0].food,
      pricePerKg: 100,
      calories: 1,
    };
    const remainder = generateWeek("2026-11-26", profile, [override], [first]);
    const paired = remainder.find((p) => p.batchId === first.batchId)!;
    expect(paired.recipe).toEqual(first.recipe);
    expect(paired.batchGrams).toBe(first.batchGrams);
    expect(batchRemaining(first, [first, paired])).toBe(0);
  });
  it("counts one cooking batch once across days, not each portion", () => {
    const next = { ...plan, id: "next", date: "2026-11-27" };
    const once = groceryList([plan]);
    expect(groceryList([plan, next])).toEqual(once);
    expect(batchRemaining(plan, [plan, next])).toBe(0);
    expect(groceryList([plan, { ...next, batchId: "second" }])[0].grams).toBe(
      once[0].grams * 2,
    );
  });
  it("uses current BAM price overrides without mutating recipe snapshots", () => {
    const food = recipe.ingredients[0].food;
    const groceries = groceryList([plan], [{ ...food, pricePerKg: 10 }]);
    const item = groceries.find((i) => i.food.id === food.id)!;
    expect(item.cost).toBeCloseTo((item.grams / 1000) * 10);
    expect(recipe.ingredients[0].food.pricePerKg).not.toBe(10);
    expect(
      groceryList([plan], [{ ...food, pricePerKg: null }]).find(
        (i) => i.food.id === food.id,
      )!.cost,
    ).toBeNull();
  });
  it("scales cooked portions and totals rather than treating dry grams as cooked", () => {
    const food = recipeFood(recipe);
    const grams = portionGrams(recipe, 400);
    expect((food.calories * grams) / 100).toBeCloseTo(400, -1);
    expect(portionGrams(recipe, 100000)).toBe(1000);
    expect(planTotals([plan, { ...plan, id: "second" }]).calories).toBeCloseTo(
      (food.calories * 560) / 100,
    );
  });
  it("fails closed for unrecognized allergies and respects aliases, dislikes and diets", () => {
    expect(unknownAllergies({ ...profile, allergies: "celery" })).toBe(true);
    expect(
      generateWeek("2026-11-26", { ...profile, allergies: "celery" }, []),
    ).toEqual([]);
    expect(allowedRecipe(recipe, { ...profile, allergies: "mlijeko" })).toBe(
      false,
    );
    expect(allowedRecipe(recipe, { ...profile, dislikes: "banana" })).toBe(
      false,
    );
    const chicken = curatedRecipes().find(
      (r) => r.recipe.id === "weekly:chicken",
    )!.recipe;
    expect(allowedRecipe(chicken, { ...profile, diet: "vegetarian" })).toBe(
      false,
    );
    expect(allowedRecipe(chicken, { ...profile, diet: "halal" })).toBe(false);
    expect(
      allowedRecipe(
        { ...recipe, id: "custom:sausage" },
        { ...profile, diet: "vegetarian" },
      ),
    ).toBe(false);
    expect(
      allowedRecipe(
        {
          ...recipe,
          ingredients: [
            {
              food: {
                ...recipe.ingredients[0].food,
                id: "custom:pork",
                name: "Sausage",
              },
              grams: 100,
            },
          ],
        },
        profile,
      ),
    ).toBe(false);
  });
  it("makes deterministic retry-safe IDs and preserves existing planned dates", () => {
    const week = generateWeek("2026-11-26", profile, []);
    expect(week).toHaveLength(21);
    expect(generateWeek("2026-11-26", profile, [])).toEqual(week);
    expect(generateWeek("2026-11-26", profile, [], week)).toEqual([]);
    expect(
      generateWeek("2026-11-26", profile, [], [plan]).every(
        (p) => p.date !== plan.date,
      ),
    ).toBe(true);
    expect(new Set(week.map((p) => p.id)).size).toBe(21);
    week.forEach((p) => expect(mealPlanSchema.safeParse(p).success).toBe(true));
    expect(
      week
        .filter((p) => p.date === "2026-11-27")
        .every((p) => p.cookDate === "2026-11-26"),
    ).toBe(true);
  });
  it("keeps actual main dishes and counts cooking batches once with next-day leftovers", () => {
    const week = generateWeek(
      "2026-11-26",
      { ...profile, cookingMinutes: 30 },
      [],
    );
    const day = week.filter((p) => p.date === "2026-11-26");
    const hot = day.filter((p) => p.meal === "lunch" || p.meal === "dinner");
    expect(hot.every((p) => curatedRecipes().some((entry) => entry.meal === "main" && entry.recipe.id === p.recipe.id))).toBe(true);
    expect(new Set(hot.map((p) => p.recipe.id)).size).toBe(1);
    expect(hot[0].batchId).toBe(hot[1].batchId);
    const batch = week.filter((p) => p.batchId === hot[0].batchId);
    expect(batch).toHaveLength(4);
    expect(batchRemaining(hot[0], batch)).toBe(0);
    const firstDayRecipes = curatedRecipes().filter((entry) => new Set(day.map((p) => p.recipe.id)).has(entry.recipe.id));
    expect(cookingTime(day, "2026-11-26", curatedRecipes())).toEqual({
      minutes: firstDayRecipes.reduce((sum, entry) => sum + entry.minutes, 0),
      unknown: false,
    });
    expect(
      cookingTime(
        week.filter((p) => p.date === "2026-11-27"),
        "2026-11-27",
        curatedRecipes(),
      ),
    ).toEqual({ minutes: 0, unknown: false });
    expect(new Set(week.filter((p) => p.meal === "lunch").map((p) => p.recipe.id)).size).toBe(4);
    expect(week.filter((p) => p.meal === "breakfast").every((p) =>
      curatedRecipes().some((entry) => entry.meal === "breakfast" && entry.recipe.id === p.recipe.id),
    )).toBe(true);
    expect(
      cookingTime(
        [{ ...plan, recipe: { ...recipe, id: "custom" } }],
        plan.date,
        curatedRecipes(),
      ).unknown,
    ).toBe(true);
  });
  it("fails closed when strict exclusions leave no main dish", () => {
    expect(
      generateWeek(
        "2026-11-26",
        {
          ...profile,
          dislikes: curatedRecipes().filter((entry) => entry.meal === "main").map((entry) => entry.recipe.ingredients[0].food.name).join(", "),
        },
        [],
      ),
    ).toEqual([]);
  });
  it("lets every main dish, including Bosnian and library recipes, enter weekly plans", () => {
    const seen = new Set(Array.from({ length: curatedRecipes().length }, (_, day) =>
      generateWeek(`2026-11-${String(day % 28 + 1).padStart(2, "0")}`, profile, []),
    ).flat().map((entry) => entry.recipe.id));
    curatedRecipes().filter((entry) => entry.meal === "main").forEach((entry) =>
      expect(seen.has(entry.recipe.id), entry.recipe.name).toBe(true),
    );
  });
  it("logs a stable cooked-food snapshot id that can be deduplicated on retries", () => {
    const first = plannedLog(plan),
      retry = plannedLog(plan);
    expect(retry).toEqual(first);
    expect(first.food).toEqual(recipeFood(recipe));
    const map = new Map([first, retry].map((log) => [log.id, log]));
    expect(map.size).toBe(1);
    expect(first.grams).toBe(280);
  });
});
describe("food diary protein hints", () => {
  it("only hints on nonempty breakfast, lunch or dinner below 25 g", () => {
    expect(needsProteinHint("breakfast", 1, 24.9)).toBe(true);
    expect(needsProteinHint("lunch", 1, 25)).toBe(false);
    expect(needsProteinHint("dinner", 0, 0)).toBe(false);
    expect(needsProteinHint("snack", 1, 0)).toBe(false);
  });
});
describe("Bosnian curated recipes", () => {
  it("adds local dishes and filters meat dishes for vegetarian and halal diets", () => {
    const recipes = curatedRecipes();
    for (const key of ["bosanski-lonac", "cevapi-somun", "krompirusa", "musaka", "sataras"])
      expect(recipes.some((item) => item.recipe.id === `weekly:${key}`)).toBe(true);
    for (const item of recipes.filter((item) => ["bosanski-lonac", "cevapi-somun", "musaka"].includes(item.recipe.id.slice(7)))) {
      expect(allowedRecipe(item.recipe, { ...profile, diet: "vegetarian" })).toBe(false);
      expect(allowedRecipe(item.recipe, { ...profile, diet: "halal" })).toBe(false);
    }
    expect(allowedRecipe(recipes.find((item) => item.recipe.id === "weekly:sataras")!.recipe, { ...profile, diet: "vegetarian" })).toBe(true);
  });
});



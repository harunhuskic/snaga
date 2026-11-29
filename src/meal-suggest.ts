import { localDate, nutrition, recipeFood, totals, type Food, type FoodLog, type Profile } from "./domain";
import { allowedRecipe, curatedRecipes, portionGrams, type PlannedRecipe } from "./meal-planner";

const mainMeals = ["breakfast", "lunch", "dinner"] as const;
export function nextMeal(logs: FoodLog[], date: string, now = new Date()): FoodLog["meal"] {
  const hour = localDate(now) === date ? now.getHours() : 8;
  return mainMeals.find((meal, index) =>
    index >= (hour < 11 ? 0 : hour < 17 ? 1 : 2) &&
    !logs.some((log) => log.date === date && log.meal === meal),
  ) ?? "snack";
}
export interface MealSuggestion {
  recipe: PlannedRecipe;
  grams: number;
  calories: number | null;
  protein: number | null;
  reason: [string, string];
}
export function suggestMeals({ profile, logs, date, meal, overrides = [], now = new Date() }: {
  profile: Profile | null; logs: FoodLog[]; date: string; meal: FoodLog["meal"];
  overrides?: Food[]; now?: Date;
}): { status: "ideas" | "on-target" | "unavailable"; suggestions: MealSuggestion[] } {
  if (!profile) return { status: "unavailable", suggestions: [] };
  const target = nutrition(profile);
  const dayLogs = logs.filter((log) => log.date === date);
  const total = totals(dayLogs);
  const remaining = target ? target.calories - total.calories : null;
  if (remaining !== null && remaining <= 0) return { status: "on-target", suggestions: [] };
  const hour = localDate(now) === date ? now.getHours() : 8;
  const kind = meal === "breakfast" ? "breakfast" : meal === "snack" ? "snack" : "main";
  const remainingMeals = Math.max(1, mainMeals.filter((slot, index) =>
    index >= Math.max(0, mainMeals.indexOf(meal as typeof mainMeals[number])) &&
    !dayLogs.some((log) => log.meal === slot),
  ).length);
  // One meal never absorbs a whole unlogged day: cap at a normal meal share of the daily target.
  const mealCap = target ? (target.calories / Math.max(3, profile.meals)) * (meal === "snack" ? 0.5 : 1.15) : null;
  const calories = remaining === null || mealCap === null ? null : Math.min(mealCap, remaining / (meal === "snack" ? Math.max(4, remainingMeals + 1) : remainingMeals));
  const proteinBehind = !!target && (target.protein - total.protein) / Math.max(1, remaining!) > target.protein / target.calories;
  const seed = [...date].reduce((sum, char) => sum * 31 + char.charCodeAt(0) >>> 0, 0);
  const allowed = curatedRecipes(overrides).filter((entry) => allowedRecipe(entry.recipe, profile));
  const matching = allowed.filter((entry) => entry.meal === kind);
  // Snacks can use a small breakfast portion when no dedicated snack meets exclusions.
  const pool = matching.length ? matching : kind === "snack" ? allowed.filter((entry) => entry.meal === "breakfast") : [];
  const ranked = pool.map((entry, index) => {
    const food = recipeFood(entry.recipe);
    const proteinScore = proteinBehind ? food.protein / Math.max(1, food.calories) * 100 : 0;
    return { entry, score: proteinScore + (hour >= 17 && entry.tags.includes("quick") ? 10 : 0) + ((index + seed) % Math.max(1, pool.length)) / Math.max(1, pool.length) };
  }).sort((a, b) => b.score - a.score);
  const suggestions = ranked.slice(0, 3).map(({ entry }): MealSuggestion => {
    const food = recipeFood(entry.recipe);
    const portion = calories === null ? Math.min(400, entry.recipe.cookedGrams / 2) : portionGrams(entry.recipe, calories);
    // Rounding/minimum portions must not turn a small remaining allowance into a larger recommendation.
    const grams = remaining === null ? portion : Math.min(portion, Math.floor(remaining / Math.max(1, food.calories) * 100));
    return {
      recipe: entry, grams,
      calories: target ? food.calories * grams / 100 : null,
      protein: target ? food.protein * grams / 100 : null,
      reason: hour >= 17 && entry.tags.includes("quick")
        ? ["A quick idea for later in the day.", "Brza ideja za kasniji dio dana."]
        : proteinBehind && entry.tags.includes("high-protein")
          ? ["Adds protein towards your daily target.", "Doprinosi vašem dnevnom cilju proteina."]
          : ["An idea for this meal, matched to your preferences.", "Ideja za ovaj obrok, prilagođena vašim željama."],
    };
  }).filter((entry) => entry.grams > 0);
  return { status: suggestions.length ? "ideas" : "unavailable", suggestions };
}

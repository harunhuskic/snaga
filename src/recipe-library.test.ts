import { describe, expect, it } from "vitest";
import { foods } from "./foods";
import { libraryRecipes } from "./recipe-library";

const existingKeys = [
  "oats", "eggs", "grah", "lentils", "chicken", "polenta", "salad",
  "yogurt", "potato", "bosanski-lonac", "cevapi-somun", "krompirusa",
  "musaka", "sataras",
];
const meatOrFish = new Set(["chicken", "beef", "turkey", "tuna", "sardines", "trout", "cevapi"]);
const foodIds = new Set(foods.map((food) => food.id.replace(/^builtin:/, "")));

describe("recipe library", () => {
  it("uses known ingredients, unique new keys, and complete bilingual recipes", () => {
    const keys = new Set<string>();
    for (const recipe of libraryRecipes) {
      expect(keys.has(recipe.key), `${recipe.key} is duplicated`).toBe(false);
      expect(existingKeys, `${recipe.key} clashes with curated recipes`).not.toContain(recipe.key);
      keys.add(recipe.key);
      expect(recipe.minutes).toBeGreaterThan(0);
      expect(recipe.yieldGrams).toBeGreaterThan(0);
      expect(recipe.method[0].trim()).not.toBe("");
      expect(recipe.method[1].trim()).not.toBe("");
      for (const [id, grams] of recipe.items) {
        expect(foodIds, `${recipe.key} references missing food ${id}`).toContain(id);
        expect(grams).toBeGreaterThan(0);
      }
      if (recipe.tags.includes("vegetarian"))
        expect(recipe.items.some(([id]) => meatOrFish.has(id)), recipe.key).toBe(false);
      if (recipe.source) expect(recipe.source.url).toMatch(/^https:\/\//);
    }
  });
});

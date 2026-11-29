import { useState } from "react";
import { foodName, number, nutrition, recipeFood, today, tr, type AppData, type FoodLog, type Lang } from "./domain";
import { allowedRecipe, curatedRecipes, portionGrams } from "./meal-planner";
import { nextMeal, suggestMeals, type MealSuggestion } from "./meal-suggest";
import type { RecipeTag } from "./recipe-library";

export const mealLabel = (meal: FoodLog["meal"], lang: Lang) => ({
  breakfast: tr(lang, "Breakfast", "Doručak"), lunch: tr(lang, "Lunch", "Ručak"),
  dinner: tr(lang, "Dinner", "Večera"), snack: tr(lang, "Snack", "Užina"),
})[meal];
const tagLabels: Record<RecipeTag, [string, string]> = {
  "high-protein": ["High-protein", "Više proteina"], quick: ["Quick", "Brzo"],
  bosnian: ["Bosnian", "Bosansko"], vegetarian: ["Vegetarian", "Vegetarijansko"], budget: ["Budget", "Povoljno"],
};
function recipeName(name: string, lang: Lang) {
  const [en, bs] = name.split(" / ");
  return lang === "bs" ? bs ?? en : en;
}
export function MealSuggestionCard({ suggestion, lang, onLog, busy }: {
  suggestion: MealSuggestion; lang: Lang; onLog: (suggestion: MealSuggestion) => void; busy: boolean;
}) {
  const { recipe: entry, grams, calories, protein, reason } = suggestion;
  const t = (en: string, bs: string) => tr(lang, en, bs);
  return <article className="meal-idea stack">
    <h3>{recipeName(entry.recipe.name, lang)}</h3>
    <p className="meal-idea-meta">{number(grams, lang)} g{calories !== null && <> · {number(calories, lang)} kcal · {number(protein ?? 0, lang)} g {t("protein", "proteina")}</>} · {entry.minutes} min</p>
    <div className="row meal-idea-tags">{entry.tags.map((tag) => <span className="chip" key={tag}>{t(...tagLabels[tag])}</span>)}</div>
    {reason[0] && <p className="muted">{t(...reason)}</p>}
    <button className="btn secondary small" disabled={busy} onClick={() => onLog(suggestion)}>{t("Log this portion", "Zabilježite ovu porciju")}</button>
    <details>
      <summary>{t("See recipe", "Pogledajte recept")}</summary>
      <p>{t(...entry.method)}</p>
      <p className="muted">{t("Ingredients for the full recipe", "Sastojci za cijeli recept")} · {number(entry.recipe.cookedGrams, lang)} g {t("cooked yield", "gotovog jela")}</p>
      <ul>{entry.recipe.ingredients.map(({ food, grams: amount }) => <li key={food.id}>{foodName(food, lang)} · {number(amount, lang)} g</li>)}</ul>
      {entry.source && <a href={entry.source.url} target="_blank" rel="noopener noreferrer">{t("Recipe idea", "Ideja za recept")}: {entry.source.name} ↗</a>}
      <small>{t("Nutrition is estimated; weigh your cooked portion.", "Nutritivne vrijednosti su procjena; izvažite svoju gotovu porciju.")}</small>
    </details>
  </article>;
}
export function RecipeIdeas({ state, lang, busy, onLog }: {
  state: AppData; lang: Lang; busy: boolean; onLog: (suggestion: MealSuggestion) => void;
}) {
  const [filter, setFilter] = useState<RecipeTag | "all">("all");
  const target = nutrition(state.profile);
  const entries = curatedRecipes(state.foods).filter((entry) => state.profile && allowedRecipe(entry.recipe, state.profile));
  return <section className="panel stack recipe-ideas">
    <h2>{tr(lang, "Recipe ideas", "Ideje za recepte")}</h2>
    <div className="row" aria-label={tr(lang, "Recipe filters", "Filteri recepata")}>{(["all", "high-protein", "quick", "bosnian", "vegetarian", "budget"] as const).map((tag) => <button key={tag} className={`chip ${filter === tag ? "active" : ""}`} aria-pressed={filter === tag} onClick={() => setFilter(tag)}>{tag === "all" ? tr(lang, "All", "Sve") : tr(lang, ...tagLabels[tag])}</button>)}</div>
    <div className="meal-idea-grid">{entries.filter((entry) => filter === "all" || entry.tags.includes(filter)).map((entry) => {
      const grams = target ? portionGrams(entry.recipe, target.calories / (state.profile?.meals ?? 3)) : Math.min(400, entry.recipe.cookedGrams / 2);
      const food = recipeFood(entry.recipe);
      return <MealSuggestionCard key={entry.recipe.id} lang={lang} busy={busy} onLog={onLog} suggestion={{ recipe: entry, grams, calories: target ? food.calories * grams / 100 : null, protein: target ? food.protein * grams / 100 : null, reason: ["", ""] }} />;
    })}</div>
    {!entries.length && <p className="notice">{tr(lang, "No recipes match your current food preferences. Check your allergy and dislike entries in your profile.", "Nema recepata koji odgovaraju vašim prehrambenim željama. Provjerite alergije i namirnice koje ne volite u svom profilu.")}</p>}
  </section>;
}
export function TodayMealSuggestion({ state, lang }: { state: AppData; lang: Lang }) {
  const date = today();
  const meal = nextMeal(state.foodLogs, date);
  const result = suggestMeals({ profile: state.profile, logs: state.foodLogs, date, meal, overrides: state.foods });
  const first = result.suggestions[0];
  return <aside className="today-meal-strip">
    <p>{result.status === "on-target" ? tr(lang, "You're on target for today. Recipe ideas are here whenever you need them.", "Danas ste dostigli svoj cilj. Ideje za recepte su tu kad vam zatrebaju.") : first ? <><strong>{tr(lang, "Next", "Sljedeće")}: {mealLabel(meal, lang)}</strong> — {recipeName(first.recipe.recipe.name, lang)}{first.calories !== null && <> · {number(first.calories, lang)} kcal · {number(first.protein ?? 0, lang)} g {tr(lang, "protein", "proteina")}</>}</> : tr(lang, "Find meal ideas that suit you.", "Pronađite ideje za obroke koji vam odgovaraju.")}</p>
    <a className="btn secondary small" href="#food">{tr(lang, "See ideas", "Pogledajte ideje")}</a>
  </aside>;
}

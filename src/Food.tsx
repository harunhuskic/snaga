import { needsProteinHint } from "./food-hints";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Utensils,
  Copy,
  Barcode,
} from "lucide-react";
import {
  foodName,
  foodSchema,
  foodLogSchema,
  recipeSchema,
  recipeFood,
  nutrition,
  totals,
  today,
  localDate,
  uid,
  tr,
  number,
  type Food as FoodItem,
  type FoodLog,
  type Recipe,
  type ViewProps,
} from "./domain";
import { foods } from "./foods";
import MealPlanner from "./MealPlanner";
import BarcodeScanner from "./BarcodeScanner";
import NutritionLabelPhoto from "./NutritionLabelPhoto";
import { reviewEntries, isDayComplete } from "./weekly-review";
import { useTabIndicator } from "./fluid-ui";
import { MealSuggestionCard, RecipeIdeas } from "./MealSuggestions";
import { nextMeal, suggestMeals, type MealSuggestion } from "./meal-suggest";
import { AdaptiveEnergyCard } from "./WeeklyCheckIn";
import { importedRecipeSchema, matchIngredient, type ImportedRecipe } from "./recipe-import";
import Sheet from "./Sheet";

const meals = ["breakfast", "lunch", "dinner", "snack"] as const;
const macroKeys = ["calories", "protein", "carbs", "fat", "fibre"] as const;
type FoodDraft = {
  id: string;
  name: string;
  nameBs: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fibre: string;
  pricePerKg: string;
  allergens: string;
  source: string;
  estimated: boolean;
  photoImported?: boolean;
  labelReviewed?: boolean;
};
const blankFood = (): FoodDraft => ({
  id: uid(),
  name: "",
  nameBs: "",
  calories: "",
  protein: "",
  carbs: "",
  fat: "",
  fibre: "",
  pricePerKg: "",
  allergens: "",
  source: "User-entered / Korisnički unos",
  estimated: true,
});
const draftOf = (food: FoodItem): FoodDraft => ({
  ...food,
  calories: String(food.calories),
  protein: String(food.protein),
  carbs: String(food.carbs),
  fat: String(food.fat),
  fibre: food.fibre === null ? "" : String(food.fibre),
  pricePerKg: food.pricePerKg === null ? "" : String(food.pricePerKg),
});
const numeric = (value: string) => (value.trim() === "" ? NaN : Number(value));

export default function Food({ state, lang, save, remove, notify }: ViewProps) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const n = (value: number, digits = 0) => number(value, lang, digits);
  const mealName = (meal: FoodLog["meal"]) =>
    ({
      breakfast: t("Breakfast", "Doručak"),
      lunch: t("Lunch", "Ručak"),
      dinner: t("Dinner", "Večera"),
      snack: t("Snack", "Užina"),
    })[meal];
  const macroName = (key: (typeof macroKeys)[number]) =>
    ({
      calories: "kcal",
      protein: t("Protein", "Proteini"),
      carbs: t("Carbs", "Ugljikohidrati"),
      fat: t("Fat", "Masti"),
      fibre: t("Fibre", "Vlakna"),
    })[key];
  const [tab, setTab] = useState<"diary" | "foods" | "recipes" | "ideas">(
    "diary",
  );
  const tabsBar = useRef<HTMLDivElement>(null);
  useTabIndicator(tabsBar, tab);
  const [date, setDate] = useState(today);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [grams, setGrams] = useState("100");
  const [meal, setMeal] = useState<FoodLog["meal"]>("breakfast");
  const [snapshot, setSnapshot] = useState<FoodItem | null>(null);
  const [editingLog, setEditingLog] = useState<FoodLog | null>(null);
  const [draft, setDraft] = useState<FoodDraft | null>(null);
  const [labelPhoto, setLabelPhoto] = useState(false);
  const [recipe, setRecipe] = useState<{
    id: string;
    name: string;
    cookedGrams: string;
    sourceUrl?: string;
    ingredients: { food: FoodItem; grams: string }[];
  } | null>(null);
  const [ingredient, setIngredient] = useState("");
  const [ingredientGrams, setIngredientGrams] = useState("100");
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState("");
  const [imported, setImported] = useState<ImportedRecipe | null>(null);
  const [importRows, setImportRows] = useState<{ line: string; foodId: string; grams: string; skip: boolean; approximate: boolean }[]>([]);
  const importRequest = useRef<AbortController | null>(null);
  const [barcode, setBarcode] = useState("");
  const [camera, setCamera] = useState(false);
  const [lookup, setLookup] = useState(false);
  const [lookupMessage, setLookupMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const lock = useRef(false);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => () => importRequest.current?.abort(), []);
  useEffect(() => { if (recipe) document.getElementById("recipe-editor")?.scrollIntoView({ block: "start" }); }, [recipe?.id]);
  useEffect(() => {
    if (draft) document.getElementById("food-editor")?.scrollIntoView({ block: "start" });
  }, [draft?.id]);
  const catalogue = [
    ...new Map(
      [...foods, ...state.foods].map((food) => [food.id, food]),
    ).values(),
  ];
  const recipeFoods = state.recipes.map(recipeFood);
  const allFoods = [...catalogue, ...recipeFoods];
  const selectedFood =
    editingLog?.food ??
    snapshot ??
    allFoods.find((food) => food.id === selected);
  const dayLogs = state.foodLogs.filter((log) => log.date === date);
  const total = totals(dayLogs);
  const target = nutrition(state.profile);
  const suggestedMeal = nextMeal(state.foodLogs, date);
  const mealIdeas = suggestMeals({
    profile: state.profile, logs: state.foodLogs, date,
    meal: suggestedMeal, overrides: state.foods,
  });
  const recent = [
    ...new Map(
      [...state.foodLogs]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((log) => [log.food.id, log.food]),
    ).values(),
  ].slice(0, 8);
  const filtered = allFoods.filter((food) =>
    `${food.name} ${food.nameBs}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );

  async function action(work: () => Promise<void>, success?: string) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
      if (success) notify(success);
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t(
              "Could not save. Your draft is still here. Try again.",
              "Spremanje nije uspjelo. Unos je sačuvan u obrascu. Pokušajte ponovo.",
            ),
      );
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function validation(message: string) {
    setError(message);
  }
  async function logFood(event: FormEvent) {
    event.preventDefault();
    const parsed = foodLogSchema.safeParse({
      id: editingLog?.id ?? uid(),
      date,
      meal,
      food: selectedFood,
      grams: numeric(grams),
    });
    if (!parsed.success)
      return validation(
        t(
          "Choose food, a valid date and 0–10,000 g (greater than zero).",
          "Odaberite namirnicu, ispravan datum i količinu veću od 0 do 10.000 g.",
        ),
      );
    if (
      await action(
        () => save("foodLog", parsed.data),
        t("Food logged", "Hrana zabilježena"),
      )
    ) {
      setEditingLog(null);
      setGrams("100");
    }
  }
  async function saveFood(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    if (draft.photoImported && !draft.labelReviewed)
      return validation(t(
        "Review the completed per-100 g values against the label and tick the review checkbox before saving.",
        "Provjerite dopunjene vrijednosti na 100 g s deklaracijom i označite potvrdu provjere prije spremanja.",
      ));
    const parsed = foodSchema.safeParse({
      ...draft,
      name: draft.name.trim(),
      nameBs: draft.nameBs.trim(),
      calories: numeric(draft.calories),
      protein: numeric(draft.protein),
      carbs: numeric(draft.carbs),
      fat: numeric(draft.fat),
      fibre: draft.fibre.trim() === "" ? null : numeric(draft.fibre),
      pricePerKg:
        draft.pricePerKg.trim() === "" ? null : numeric(draft.pricePerKg),
    });
    if (!parsed.success)
      return validation(
        t(
          "Check names and per-100 g values: kcal 0–1,000; macros/fibre 0–100 g; price 0–1,000 BAM/kg. Blank fibre/price means unknown.",
          "Provjerite nazive i vrijednosti na 100 g: kcal 0–1.000; makronutrijenti/vlakna 0–100 g; cijena 0–1.000 BAM/kg. Prazna vlakna/cijena znači nepoznato.",
        ),
      );
    if (
      await action(
        () => save("food", parsed.data),
        t("Food saved", "Namirnica spremljena"),
      )
    ) {
      setSelected(parsed.data.id);
      setSnapshot(null);
      setEditingLog(null);
      setDraft(null);
    }
  }
  async function saveRecipe(event: FormEvent) {
    event.preventDefault();
    if (!recipe) return;
    const mapped = importRows.filter(row => !row.skip);
    if (mapped.some(row => !catalogue.some(food => food.id === row.foodId) || !Number.isFinite(numeric(row.grams)) || numeric(row.grams) <= 0 || numeric(row.grams) > 10000))
      return validation(t("Choose a food and valid grams for each imported ingredient, or explicitly skip it.", "Odaberite namirnicu i ispravnu masu za svaki uvezeni sastojak ili ga izričito preskočite."));
    const parsed = recipeSchema.safeParse({
      ...recipe,
      name: recipe.name.trim(),
      cookedGrams: numeric(recipe.cookedGrams),
      ingredients: [
        ...recipe.ingredients.map(item => ({ food: item.food, grams: numeric(item.grams) })),
        ...mapped.map(row => ({ food: catalogue.find(food => food.id === row.foodId), grams: numeric(row.grams) })),
      ],
    });
    if (!parsed.success)
      return validation(
        t(
          "Add a name, 1–100 ingredients (each >0 to 10,000 g) and cooked yield >0 to 100,000 g.",
          "Unesite naziv, 1–100 sastojaka (svaki >0 do 10.000 g) i kuhanu masu >0 do 100.000 g.",
        ),
      );
    if (!foodSchema.safeParse(recipeFood(parsed.data)).success)
      return validation(
        t(
          "The calculated per-100 g values exceed food limits. Check ingredient weights and cooked yield.",
          "Izračunate vrijednosti na 100 g prelaze granice. Provjerite mase sastojaka i kuhanu masu.",
        ),
      );
    if (
      await action(
        () => save("recipe", parsed.data),
        t("Recipe saved", "Recept spremljen"),
      )
    ) {
      setRecipe(null);
      setImported(null);
      setImportRows([]);
    }
  }
  async function copyPrevious() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const previous = new Date(`${date}T12:00:00`);
    previous.setDate(previous.getDate() - 1);
    const previousLogs = state.foodLogs.filter(
      (log) => log.date === localDate(previous),
    );
    if (!previousLogs.length)
      return notify(
        t("No entries on the previous day.", "Nema unosa prethodnog dana."),
      );
    if (
      !window.confirm(
        t(
          "Add the previous day’s entries to this date? Existing entries stay.",
          "Dodati unose prethodnog dana na ovaj datum? Postojeći unosi ostaju.",
        ),
      )
    )
      return;
    await action(
      async () => {
        for (const log of previousLogs) {
          // Stable copy IDs make retry after a partial storage failure safe.
          const digest = await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(log.id),
          );
          const id = `copy:${date}:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
          if (!state.foodLogs.some((item) => item.id === id))
            await save("foodLog", { ...log, id, date });
        }
      },
      t("Previous day copied", "Prethodni dan kopiran"),
    );
  }
  async function barcodeLookup(event?: FormEvent, scanned?: string) {
    event?.preventDefault();
    if (lookup) return;
    const code = scanned ?? barcode;
    if (!/^\d{8,14}$/.test(code)) {
      setLookupMessage(
        t("Enter 8–14 barcode digits.", "Unesite 8–14 cifara barkoda."),
      );
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 10000);
    setLookup(true);
    setLookupMessage("");
    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_bs,nutriments,allergens_tags`,
        { signal: controller.signal },
      );
      if (!response.ok)
        throw new Error(
          t(
            "Lookup failed. Try again or enter the label manually.",
            "Pretraga nije uspjela. Pokušajte ponovo ili prepišite deklaraciju.",
          ),
        );
      const data = await response.json();
      if (data.status !== 1 || !data.product) {
        setLookupMessage(
          t(
            "No product found. Use “New food” to enter the label.",
            "Proizvod nije pronađen. Koristite „Nova namirnica“ za ručni unos.",
          ),
        );
        return;
      }
      const product = data.product;
      const values = product.nutriments;
      const keys = [
        "energy-kcal_100g",
        "proteins_100g",
        "carbohydrates_100g",
        "fat_100g",
      ];
      if (
        !values ||
        keys.some(
          (key) =>
            typeof values[key] !== "number" || !Number.isFinite(values[key]),
        )
      ) {
        setLookupMessage(
          t(
            "Incomplete per-100 g macros. Nothing imported: use “New food” and enter kcal, protein, carbs and fat from the label.",
            "Nepotpuni podaci na 100 g. Ništa nije uvezeno: kroz „Nova namirnica“ unesite kcal, proteine, ugljikohidrate i masti s deklaracije.",
          ),
        );
        return;
      }
      const parsed = foodSchema.safeParse({
        id: `off:${code}`,
        name: product.product_name,
        nameBs: product.product_name_bs || product.product_name,
        calories: values["energy-kcal_100g"],
        protein: values.proteins_100g,
        carbs: values.carbohydrates_100g,
        fat: values.fat_100g,
        fibre: typeof values.fiber_100g === "number" ? values.fiber_100g : null,
        pricePerKg: null,
        estimated: false,
        allergens: Array.isArray(product.allergens_tags)
          ? product.allergens_tags
              .filter((value: unknown) => typeof value === "string")
              .join(", ")
          : "",
        source: `Open Food Facts (community data), https://world.openfoodfacts.org/product/${code}`,
      });
      if (!parsed.success) {
        setLookupMessage(
          t(
            "Invalid product values. Enter the package label manually.",
            "Neispravne vrijednosti proizvoda. Unesite deklaraciju ručno.",
          ),
        );
        return;
      }
      setDraft(draftOf(parsed.data));
      setLookupMessage(
        t(
          "Found. Check the package, allergens and per-100 g units before saving.",
          "Pronađeno. Prije spremanja provjerite pakovanje, alergene i jedinice na 100 g.",
        ),
      );
    } catch (cause) {
      setLookupMessage(
        controller.signal.aborted
          ? t(
              "Lookup timed out or was cancelled. Try again or enter manually.",
              "Pretraga je istekla ili je otkazana. Pokušajte ponovo ili unesite ručno.",
            )
          : cause instanceof Error && !(cause instanceof TypeError)
            ? cause.message
            : t(
                "Network unavailable. Enter the label manually.",
                "Mreža nije dostupna. Unesite deklaraciju ručno.",
              ),
      );
    } finally {
      window.clearTimeout(timer);
      if (request.current === controller) {
        setLookup(false);
        request.current = null;
      }
    }
  }
  async function importRecipe(event: FormEvent) {
    event.preventDefault();
    if (importBusy) return;
    let source: URL;
    try {
      source = new URL(importUrl);
      if (source.protocol !== "https:" || source.username || source.password) throw new Error();
    } catch {
      setImportError(t("Enter a valid HTTPS recipe link.", "Unesite ispravnu HTTPS poveznicu recepta."));
      return;
    }
    const controller = new AbortController();
    importRequest.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 8000);
    setImportBusy(true);
    setImportError("");
    try {
      const response = await fetch(`/api/import-recipe?url=${encodeURIComponent(source.href)}`, { signal: controller.signal });
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error(t("Recipe import needs the deployed Vercel API (or vercel dev). Vite dev alone cannot serve /api.", "Uvoz recepata zahtijeva objavljeni Vercel API (ili vercel dev). Sam Vite dev ne podržava /api."));
      const data: unknown = await response.json();
      if (!response.ok) throw new Error(t("The site could not be imported. It may block access, exceed the size/time limit, or lack supported recipe data. Try another link or enter the recipe manually.", "Stranicu nije moguće uvesti. Možda blokira pristup, prelazi ograničenje veličine/vremena ili nema podržane podatke recepta. Pokušajte drugu poveznicu ili unesite recept ručno."));
      const parsed = importedRecipeSchema.parse(data);
      setImported(parsed);
      setImportRows(parsed.recipeIngredient.map(line => {
        const match = matchIngredient(line, catalogue);
        return { line, foodId: match.food?.id ?? "", grams: match.grams === null ? "" : String(match.grams), skip: false, approximate: match.approximate };
      }));
      setRecipe({ id: uid(), name: parsed.name, sourceUrl: source.href, cookedGrams: "", ingredients: [] });
      setError("");
      setImportOpen(false);
    } catch (cause) {
      if (!controller.signal.aborted)
        setImportError(cause instanceof Error && !(cause instanceof TypeError) ? cause.message : t("Network unavailable. Nothing was saved. Try again or enter the recipe manually. In local development use vercel dev, not Vite alone.", "Mreža nije dostupna. Ništa nije spremljeno. Pokušajte ponovo ili unesite recept ručno. Pri lokalnom razvoju koristite vercel dev, ne samo Vite."));
      else setImportError(t("Import timed out or was cancelled. Nothing was saved.", "Uvoz je istekao ili je otkazan. Ništa nije spremljeno."));
    } finally {
      window.clearTimeout(timer);
      if (importRequest.current === controller) { setImportBusy(false); importRequest.current = null; }
    }
  }
  const beginLog = (food: FoodItem) => {
    setEditingLog(null);
    setSnapshot(food);
    setSelected(food.id);
    setTab("diary");
  };
  async function toggleFavorite(food: FoodItem, amount = 100) {
    const existing = state.favorites.find((item) => item.food.id === food.id);
    await action(() =>
      existing
        ? remove("favorite", existing.id)
        : save("favorite", { id: `favorite:${food.id}`, food, grams: amount }),
    );
  }
  async function logSuggestion(suggestion: MealSuggestion, slot = suggestedMeal) {
    const parsed = foodLogSchema.safeParse({
      id: uid(), date, meal: slot,
      food: recipeFood(suggestion.recipe.recipe), grams: suggestion.grams,
    });
    if (!parsed.success) {
      validation(t("This portion could not be logged. Check the recipe values.", "Ovu porciju nije moguće zabilježiti. Provjerite vrijednosti recepta."));
      return;
    }
    await action(() => save("foodLog", parsed.data), t("Food logged", "Hrana zabilježena"));
  }

  return (
    <div className="stack food-view">
      <div className="panel-head">
        <div>
          <p className="eyebrow">
            {t("NOURISH & RECOVER", "PREHRANA I OPORAVAK")}
          </p>
          <h1>{t("Your food, your rhythm.", "Tvoja hrana, tvoj ritam.")}</h1>
          <p className="muted">
            {t(
              "A little consistency. Nothing off the menu.",
              "Malo dosljednosti. Ništa nije zabranjeno.",
            )}
          </p>
        </div>
        <Utensils size={32} aria-hidden="true" />
      </div>
      <div
        ref={tabsBar}
        className="tabs fluid-tabs"
        aria-label={t("Nutrition sections", "Odjeljci prehrane")}
      >
        {(["diary", "foods", "recipes", "ideas"] as const).map(
          (value, index) => (
            <button
              key={value}
              className={`chip ${tab === value ? "active" : ""}`}
              aria-label={
                [
                  t("Diary", "Dnevnik"),
                  t("Food library", "Namirnice"),
                  t("Saved meals", "Spremljena jela"),
                  t("Weekly plan", "Sedmični plan"),
                ][index]
              }
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
            >
              {
                [
                  t("Diary", "Dnevnik"),
                  t("Foods", "Namirnice"),
                  t("Meals", "Jela"),
                  t("Plan", "Plan"),
                ][index]
              }
            </button>
          ),
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {draft && (
        <section className="panel stack" id="food-editor">
          <form onSubmit={saveFood} className="stack" onChange={(event) => {
            if (draft.photoImported && !(event.target instanceof HTMLInputElement && event.target.name === "labelReview"))
              setDraft(current => current ? { ...current, labelReviewed: false } : null);
          }}>
            <div className="panel-head">
              <h2>
                {t("Food editor · per 100 g", "Uredi namirnicu · na 100 g")}
              </h2>
              <button
                type="button"
                className="btn secondary"
                onClick={() => setDraft(null)}
              >
                {t("Close", "Zatvori")}
              </button>
            </div>
            <p className="muted">
              {t(
                "Use grams, not servings or millilitres. For liquids weigh 100 g or convert using the product’s density. Blank fibre or price means unknown, not zero.",
                "Koristite grame, ne porcije ili mililitre. Tečnosti izvažite ili koristite gustoću proizvoda za pretvaranje. Prazna vlakna ili cijena znači nepoznato, ne nula.",
              )}
            </p>
            <div className="form-grid">
              {(["name", "nameBs"] as const).map((key, index) => (
                <label className="field" key={key}>
                  {index
                    ? t("Bosnian name", "Bosanski naziv")
                    : t("English name", "Engleski naziv")}
                  <input
                    required
                    maxLength={150}
                    value={draft[key]}
                    onChange={(event) =>
                      setDraft({ ...draft, [key]: event.target.value })
                    }
                  />
                </label>
              ))}
              {[...macroKeys, "pricePerKg" as const].map((key) => (
                <label className="field" key={key}>
                  {key === "pricePerKg"
                    ? t(
                        "Illustrative price (BAM/kg)",
                        "Ilustrativna cijena (BAM/kg)",
                      )
                    : `${macroName(key)} ${key === "calories" ? "" : "(g)"} / 100 g`}
                  <input
                    type="number"
                    min="0"
                    max={
                      key === "calories" || key === "pricePerKg" ? 1000 : 100
                    }
                    step="any"
                    required={key !== "fibre" && key !== "pricePerKg"}
                    value={draft[key]}
                    onChange={(event) =>
                      setDraft({ ...draft, [key]: event.target.value })
                    }
                  />
                </label>
              ))}
            </div>
            <label className="field">
              {t(
                "Allergens (blank = unknown; check package)",
                "Alergeni (prazno = nepoznato; provjerite pakovanje)",
              )}
              <input
                maxLength={500}
                value={draft.allergens}
                onChange={(event) =>
                  setDraft({ ...draft, allergens: event.target.value })
                }
              />
            </label>
            <label className="field">
              {t("Source / label notes", "Izvor / bilješke s deklaracije")}
              <textarea
                maxLength={500}
                value={draft.source}
                onChange={(event) =>
                  setDraft({ ...draft, source: event.target.value })
                }
              />
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={draft.estimated}
                onChange={(event) =>
                  setDraft({ ...draft, estimated: event.target.checked })
                }
              />
              {t(
                "Nutrition is estimated",
                "Nutritivne vrijednosti su procjena",
              )}
            </label>
            <p className="muted">
              {t(
                "Changing a food never rewrites earlier diary entries or recipe ingredients.",
                "Izmjena namirnice ne mijenja ranije unose dnevnika ni sastojke recepata.",
              )}
            </p>
            {draft.photoImported && <label className="row">
              <input
                type="checkbox"
                name="labelReview"
                required
                checked={draft.labelReviewed ?? false}
                onChange={event => setDraft({ ...draft, labelReviewed: event.target.checked })}
              />
              {t(
                "I reviewed these final values against the package, confirmed the per-100 g conversion, and manually filled missing required nutrients. Blank fibre means unknown.",
                "Provjerio/la sam konačne vrijednosti s pakovanjem, potvrdio/la pretvaranje na 100 g i ručno dopunio/la obavezne nutrijente koji nedostaju. Prazna vlakna znači nepoznato.",
              )}
            </label>}
            <button className="btn primary" disabled={busy}>
              {t("Save food", "Spremi namirnicu")}
            </button>
          </form>
        </section>
      )}
      {tab === "diary" && (
        <>
          <div className="panel"><AdaptiveEnergyCard state={state} lang={lang} save={save} notify={notify} /></div>
          <section className="panel stack meal-suggestions" aria-label={t("Meal suggestions", "Prijedlozi obroka")}>
            <div>
              <p className="eyebrow">{t("A little inspiration", "Malo inspiracije")} · {date}</p>
              <h2>{t("Suggested for", "Prijedlozi za")} {mealName(suggestedMeal).toLocaleLowerCase()}</h2>
            </div>
            {mealIdeas.status === "on-target" ? <p className="notice">{t("You're on target for today. Recipe ideas are here whenever you need them.", "Danas ste dostigli svoj cilj. Ideje za recepte su tu kad vam zatrebaju.")}</p>
              : mealIdeas.suggestions.length ? <div className="meal-idea-grid">{mealIdeas.suggestions.map((suggestion) => <MealSuggestionCard key={suggestion.recipe.recipe.id} suggestion={suggestion} lang={lang} busy={busy} onLog={(item) => void logSuggestion(item)} />)}</div>
                : <p className="muted">{t("No matching ideas right now. Check your food preferences in your profile.", "Trenutno nema odgovarajućih ideja. Provjerite prehrambene želje u svom profilu.")}</p>}
          </section>
          <section className="panel stack">
            <div className="row between">
              <label className="field">
                {t("Diary date", "Datum dnevnika")}
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setEditingLog(null);
                  }}
                />
              </label>
              <button
                className="btn secondary"
                disabled={busy || !date}
                onClick={copyPrevious}
              >
                <Copy size={16} />
                {t("Copy previous day", "Kopiraj prethodni dan")}
              </button>
              <button
                className="btn secondary"
                disabled={busy || !dayLogs.length || isDayComplete(state, date)}
                onClick={() => {
                  if (
                    window.confirm(
                      t(
                        "I confirm that all meals, drinks and snacks for this day are logged. Mark complete?",
                        "Potvrđujem da su svi obroci, pića i užine za ovaj dan zabilježeni. Označiti završenim?",
                      ),
                    )
                  )
                    void action(() =>
                      save("dayReview", {
                        id: `day:${date}`,
                        date,
                        confirmedAt: new Date().toISOString(),
                        entries: reviewEntries(dayLogs),
                      }),
                    );
                }}
              >
                {isDayComplete(state, date)
                  ? t("Day complete", "Dan završen")
                  : t(
                      "All meals logged — complete day",
                      "Svi obroci zabilježeni — završi dan",
                    )}
              </button>
            </div>
            <div className="nutrition-stats">
              {macroKeys.map((key) => (
                <div className="stat" key={key}>
                  <span className="stat-label">{macroName(key)}</span>
                  <div className="stat-value">
                    {key === "fibre" && total.unknownFibre ? "≥ " : ""}
                    {n(total[key])}
                    <small>
                      {target ? ` / ${n(target[key])}` : ""}
                      {key !== "calories" ? " g" : ""}
                    </small>
                  </div>
                  {target && (
                    <progress
                      max={target[key] || 1}
                      value={Math.min(total[key], target[key])}
                      aria-label={macroName(key)}
                    />
                  )}
                </div>
              ))}
            </div>
            {total.unknownFibre && (
              <p className="muted">
                {t(
                  "Fibre is a known subtotal; some entries have unknown fibre.",
                  "Vlakna su poznati podzbir; nekim unosima nedostaju podaci o vlaknima.",
                )}
              </p>
            )}
            <p className="muted">
              {target
                ? t(
                    "Targets are estimates, not medical advice.",
                    "Ciljevi su procjene, ne medicinski savjet.",
                  )
                : t(
                    "No automatic targets for this profile. You can still keep a diary; ask a qualified professional for individual guidance.",
                    "Ovaj profil nema automatske ciljeve. Možete voditi dnevnik; za individualne smjernice obratite se stručnjaku.",
                  )}
            </p>
          </section>
          <form className="panel stack" onSubmit={logFood}>
            <h2>
              {editingLog
                ? t("Correct entry", "Ispravi unos")
                : t("Add to your day", "Dodaj u svoj dan")}
            </h2>
            <div className="form-grid">
              <label className="field">
                {t("Food / saved meal", "Namirnica / spremljeno jelo")}
                <select
                  required
                  value={editingLog ? editingLog.food.id : selected}
                  disabled={Boolean(editingLog)}
                  onChange={(event) => {
                    setSelected(event.target.value);
                    setSnapshot(null);
                  }}
                >
                  <option value="">
                    {t("Choose food", "Odaberite namirnicu")}
                  </option>
                  {editingLog ? (
                    <option value={editingLog.food.id}>
                      {foodName(editingLog.food, lang)}
                    </option>
                  ) : (
                    <>
                      {snapshot &&
                        !allFoods.some((food) => food.id === snapshot.id) && (
                          <option value={snapshot.id}>
                            {foodName(snapshot, lang)}
                          </option>
                        )}
                      {allFoods.map((food) => (
                        <option key={food.id} value={food.id}>
                          {foodName(food, lang)}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </label>
              <label className="field">
                {t("Weight (g)", "Masa (g)")}
                <input
                  type="number"
                  min="0.1"
                  max="10000"
                  step="any"
                  required
                  value={grams}
                  onChange={(event) => setGrams(event.target.value)}
                />
              </label>
              <label className="field">
                {t("Meal", "Obrok")}
                <select
                  value={meal}
                  onChange={(event) =>
                    setMeal(event.target.value as FoodLog["meal"])
                  }
                >
                  {meals.map((value) => (
                    <option key={value} value={value}>
                      {mealName(value)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {selectedFood && (
              <p className="muted">
                {n(selectedFood.calories)} kcal · {n(selectedFood.protein, 1)} g{" "}
                {t("protein", "proteina")} / 100 g ·{" "}
                {selectedFood.estimated
                  ? t("Estimated", "Procjena")
                  : t("Label data — verify", "Deklaracija — provjerite")}
                <br />
                {t("Allergens:", "Alergeni:")}{" "}
                {selectedFood.allergens || t("Unknown", "Nepoznato")}
              </p>
            )}
            <div className="row">
              <button className="btn primary" disabled={busy}>
                <Plus size={16} />
                {editingLog
                  ? t("Save correction", "Spremi ispravku")
                  : t("Log food", "Zabilježi hranu")}
              </button>
              {editingLog && (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setEditingLog(null)}
                >
                  {t("Cancel", "Otkaži")}
                </button>
              )}
              <button
                type="button"
                className="btn secondary"
                onClick={() => {
                  setTab("foods");
                  setDraft(blankFood());
                }}
              >
                {t("New food", "Nova namirnica")}
              </button>
            </div>
            {selectedFood && (
              <button
                type="button"
                className="btn secondary"
                disabled={
                  busy ||
                  !Number.isFinite(Number(grams)) ||
                  Number(grams) <= 0 ||
                  Number(grams) > 10000
                }
                onClick={() => void toggleFavorite(selectedFood, Number(grams))}
              >
                {state.favorites.some((f) => f.food.id === selectedFood.id)
                  ? t("Unfavorite", "Ukloni iz omiljenih")
                  : t("Favorite food / meal", "Omiljena namirnica / jelo")}
              </button>
            )}
            {state.favorites.length > 0 && (
              <div className="stack">
                <h3>{t("Favorites — quick log", "Omiljeno — brzi unos")}</h3>
                {state.favorites.map((favorite) => (
                  <div className="row wrap" key={favorite.id}>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => {
                        beginLog(favorite.food);
                        setGrams(String(favorite.grams));
                      }}
                    >
                      {foodName(favorite.food, lang)} · {n(favorite.grams)} g
                    </button>
                    <button
                      type="button"
                      className="btn small secondary"
                      disabled={busy}
                      onClick={() =>
                        void action(() => remove("favorite", favorite.id))
                      }
                    >
                      {t("Unfavorite", "Ukloni iz omiljenih")}
                    </button>
                  </div>
                ))}
                <p className="muted">
                  {t(
                    "Choose a favorite, adjust grams and meal, then press Log food.",
                    "Odaberite omiljeno, prilagodite grame i obrok, zatim pritisnite Zabilježi hranu.",
                  )}
                </p>
              </div>
            )}
            {recent.length > 0 && (
              <div className="row">
                <span className="muted">{t("Recent", "Nedavno")}</span>
                {recent.map((food) => (
                  <button
                    type="button"
                    key={food.id}
                    className="chip"
                    onClick={() => beginLog(food)}
                  >
                    {foodName(food, lang)}
                  </button>
                ))}
              </div>
            )}
          </form>
          {meals.map((value) => {
            const mealLogs = dayLogs.filter((log) => log.meal === value);
            const protein = totals(mealLogs).protein;
            return (
              <section className="panel stack" key={value}>
                <div className="row between">
                  <h2>{mealName(value)}</h2>
                  <span className="muted">
                    {n(totals(mealLogs).calories)} kcal · {n(protein, 1)} g {t("protein", "proteina")}
                  </span>
                </div>
                {needsProteinHint(value, mealLogs.length, protein) && (
                  <p className="notice food-protein-hint">
                    {t(
                      "Under 25 g protein — consider adding eggs, yogurt or beans?",
                      "Ispod 25 g proteina — razmislite o jajima, jogurtu ili grahu?",
                    )}
                  </p>
                )}
                {mealLogs.length === 0 ? (
                  <p className="empty">
                    {t("Nothing logged yet.", "Još nema unosa.")}
                  </p>
                ) : (
                  mealLogs.map((log) => (
                    <div className="list-item row between" key={log.id}>
                      <div>
                        <strong>{foodName(log.food, lang)}</strong>
                        <p className="muted">
                          {n(log.grams, 1)} g ·{" "}
                          {n((log.food.calories * log.grams) / 100)} kcal
                        </p>
                      </div>
                      <div className="row">
                        <button
                          className="icon-btn"
                          aria-label={t("Correct entry", "Ispravi unos")}
                          onClick={() => {
                            setEditingLog(log);
                            setGrams(String(log.grams));
                            setMeal(log.meal);
                          }}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-btn"
                          disabled={busy}
                          aria-label={t("Delete entry", "Obriši unos")}
                          onClick={() => {
                            if (
                              window.confirm(
                                t(
                                  "Delete this diary entry?",
                                  "Obrisati ovaj unos dnevnika?",
                                ),
                              )
                            )
                              void action(() => remove("foodLog", log.id));
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </section>
            );
          })}
        </>
      )}
      {tab === "foods" && (
        <>
          <section className="panel stack tools-strip" aria-label={t("Food tools", "Alati za namirnice")}>
            <div>
              <h2>{t("Add or identify food", "Dodaj ili prepoznaj namirnicu")}</h2>
              <p className="muted">{t("Create a food, read a package label, or scan a barcode before browsing the library.", "Dodajte namirnicu, pročitajte deklaraciju ili skenirajte barkod prije pregleda liste.")}</p>
            </div>
            <div className="row wrap">
              <button type="button" className="btn primary" onClick={() => setDraft(blankFood())}><Plus size={16} />{t("New food", "Nova namirnica")}</button>
              <button type="button" className="btn secondary" onClick={() => setLabelPhoto(true)}>{t("Read label photo", "Pročitaj fotografiju deklaracije")}</button>
              <button type="button" className="btn secondary" disabled={lookup} onClick={() => setCamera(true)}>{t("Scan barcode", "Skeniraj barkod")}</button>
            </div>
          </section>
          {labelPhoto && <NutritionLabelPhoto
            lang={lang}
            onClose={() => setLabelPhoto(false)}
            onReview={(values) => {
              const next = blankFood();
              for (const key of macroKeys) next[key] = values[key] === null ? "" : String(values[key]);
              setDraft({ ...next, source: "Package label photo OCR — manually reviewed / OCR fotografije deklaracije — ručno provjereno", photoImported: true, labelReviewed: false });
              setLabelPhoto(false);
              setError("");
            }}
          />}
          <details className="panel" id="barcode-tools" open={camera || lookup || !!lookupMessage}>
            <summary>{t("Barcode lookup", "Pretraga barkoda")}</summary>
          <form className="stack" onSubmit={barcodeLookup}>
            <h2>
              <Barcode size={20} />{" "}
              {t("Packaged food lookup", "Pretraga pakovanih proizvoda")}
            </h2>
            <p className="muted">
              {t(
                "Only searching sends this barcode to Open Food Facts. Community data can be incomplete; verify the label. Nothing is saved automatically.",
                "Tek pretraga šalje barkod na Open Food Facts. Podaci zajednice mogu biti nepotpuni; provjerite deklaraciju. Ništa se ne sprema automatski.",
              )}
            </p>
            <div className="row">
              <label className="field">
                {t("Barcode", "Barkod")}
                <input
                  inputMode="numeric"
                  pattern="[0-9]{8,14}"
                  required
                  value={barcode}
                  onChange={(event) => setBarcode(event.target.value.trim())}
                />
              </label>
              <button className="btn secondary" disabled={lookup}>
                {lookup
                  ? t("Searching…", "Pretraživanje…")
                  : t("Search Open Food Facts", "Pretraži Open Food Facts")}
              </button>
            </div>
            <button
              type="button"
              className="btn secondary"
              disabled={lookup}
              onClick={() => setCamera(true)}
            >
              {t("Scan with camera", "Skeniraj kamerom")}
            </button>
            {camera && (
              <BarcodeScanner
                lang={lang}
                onClose={() => setCamera(false)}
                onDecode={(code) => {
                  setBarcode(code);
                  setCamera(false);
                  void barcodeLookup(undefined, code);
                }}
              />
            )}
            {lookupMessage && (
              <p role="status" className="notice">
                {lookupMessage}
              </p>
            )}
          </form>
          </details>
          <section className="panel stack">
            <div className="row between">
              <h2>{t("Food library", "Namirnice")}</h2>
            </div>
            <p className="notice">
              {t(
                "All nutrition is per 100 g of the stated food (raw, dry or cooked). Generic values and BAM/kg prices are illustrative, not live store prices. Edit them to match your package or receipt. Allergens and cross-contact are not guaranteed.",
                "Sve vrijednosti su na 100 g navedene hrane (sirove, suhe ili kuhane). Opće vrijednosti i cijene BAM/kg su ilustrativne, nisu aktuelne cijene. Uredite ih prema deklaraciji ili računu. Alergeni i unakrsni kontakt nisu garantovani.",
              )}
            </p>
            <label className="field">
              <span>
                <Search size={15} />
                {t("Search foods and meals", "Pretraži namirnice i jela")}
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {filtered.length === 0 && (
              <p className="empty">
                {t(
                  "No matching foods. Create your own above.",
                  "Nema rezultata. Dodajte svoju namirnicu iznad.",
                )}
              </p>
            )}
            {filtered.map((food) => (
              <div className="list-item row between" key={food.id}>
                <div>
                  <strong>{foodName(food, lang)}</strong>
                  <p className="muted">
                    {n(food.calories)} kcal · P {n(food.protein, 1)} · C{" "}
                    {n(food.carbs, 1)} · F {n(food.fat, 1)} g / 100 g<br />
                    {t("Fibre", "Vlakna")}:{" "}
                    {food.fibre === null
                      ? t("unknown", "nepoznato")
                      : `${n(food.fibre, 1)} g`}{" "}
                    ·{" "}
                    {food.pricePerKg === null
                      ? t("Price unknown", "Cijena nepoznata")
                      : `≈ ${n(food.pricePerKg, 2)} BAM/kg`}
                  </p>
                </div>
                <div className="row">
                  <button
                    className="btn small secondary"
                    disabled={busy}
                    onClick={() => void toggleFavorite(food)}
                  >
                    {state.favorites.some((f) => f.food.id === food.id)
                      ? t("Unfavorite", "Ukloni iz omiljenih")
                      : t("Favorite", "Omiljeno")}
                  </button>
                  <button className="btn small" onClick={() => beginLog(food)}>
                    {t("Log", "Dodaj")}
                  </button>
                  {!food.id.startsWith("recipe:") && (
                    <button
                      className="icon-btn"
                      aria-label={`${t("Edit", "Uredi")} ${foodName(food, lang)}`}
                      onClick={() => setDraft(draftOf(food))}
                    >
                      <Pencil size={16} />
                    </button>
                  )}
                  {state.foods.some((item) => item.id === food.id) && (
                    <button
                      className="icon-btn"
                      disabled={busy}
                      aria-label={t(
                        "Remove custom food or override",
                        "Ukloni vlastitu namirnicu ili izmjenu",
                      )}
                      onClick={() => {
                        if (
                          window.confirm(
                            t(
                              "Remove this saved food? Diary and recipe snapshots stay. Built-in foods revert to their original values.",
                              "Ukloniti spremljenu namirnicu? Dnevnik i recepti ostaju nepromijenjeni. Ugrađene namirnice vraćaju izvorne vrijednosti.",
                            ),
                          )
                        )
                          void action(() => remove("food", food.id));
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </section>
        </>
      )}
      {tab === "recipes" && (
        <>
          <section className="panel stack">
            <div className="row between">
              <h2>{t("Your repeat favourites", "Jela kojima se vraćaš")}</h2>
              <button
                className="btn primary"
                onClick={() => {
                  setImported(null);
                  setImportRows([]);
                  setRecipe({ id: uid(), name: "", cookedGrams: "", ingredients: [] });
                }}
              >
                <Plus size={16} />
                {t("Create recipe", "Novi recept")}
              </button>
            </div>
            <p className="muted">
              {t(
                "Save your own meals. Weigh the finished batch after cooking; water changes weight, not total macros. All ingredients are stored as snapshots.",
                "Spremite svoja jela. Izvažite cijelo gotovo jelo; voda mijenja masu, ne ukupne makronutrijente. Sastojci se spremaju kao snimci podataka.",
              )}
            </p>
            <button type="button" className="btn secondary" onClick={() => { setImportError(""); setImportOpen(true); }}>{t("Import from link", "Uvezi s poveznice")}</button>
            {state.recipes.length === 0 && (
              <p className="empty">
                {t(
                  "No saved meals yet. Add ingredients to make your first.",
                  "Još nema spremljenih jela. Dodajte sastojke za svoj prvi recept.",
                )}
              </p>
            )}
            {state.recipes.map((item) => (
              <div className="list-item row between" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <p className="muted">
                    {n(item.cookedGrams)} g · {n(recipeFood(item).calories)}{" "}
                    kcal / 100 g
                  </p>
                  {item.sourceUrl?.startsWith("https://") && <a className="text-button recipe-source" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">{t("Recipe source", "Izvor recepta")} ↗</a>}
                </div>
                <div className="row">
                  <button
                    className="btn small secondary"
                    disabled={busy}
                    onClick={() =>
                      void toggleFavorite(
                        recipeFood(item),
                        item.cookedGrams / 2,
                      )
                    }
                  >
                    {state.favorites.some(
                      (f) => f.food.id === recipeFood(item).id,
                    )
                      ? t("Unfavorite", "Ukloni iz omiljenih")
                      : t("Favorite", "Omiljeno")}
                  </button>
                  <button
                    className="btn small"
                    onClick={() => beginLog(recipeFood(item))}
                  >
                    {t("Log", "Dodaj")}
                  </button>
                  <button
                    className="icon-btn"
                    aria-label={t("Edit recipe", "Uredi recept")}
                    onClick={() => {
                      setImported(null);
                      setImportRows([]);
                      setRecipe({
                        ...item,
                        cookedGrams: String(item.cookedGrams),
                        ingredients: item.ingredients.map(row => ({ ...row, grams: String(row.grams) })),
                      });
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="icon-btn"
                    disabled={busy}
                    aria-label={t("Delete recipe", "Obriši recept")}
                    onClick={() => {
                      if (
                        window.confirm(
                          t(
                            "Delete saved recipe? Logged meals stay unchanged.",
                            "Obrisati recept? Zabilježeni obroci ostaju nepromijenjeni.",
                          ),
                        )
                      )
                        void action(() => remove("recipe", item.id));
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </section>
          {importOpen && <Sheet labelledBy="recipe-import-title" onClose={() => { importRequest.current?.abort(); setImportOpen(false); }} header={dismiss => <div className="panel-head"><h2 id="recipe-import-title">{t("Import from link", "Uvezi s poveznice")}</h2><button type="button" className="btn secondary" onClick={dismiss}>{t("Close", "Zatvori")}</button></div>}>
            <form className="stack" onSubmit={importRecipe}>
              <p className="muted">{t("Only importing sends this public link to our server and the recipe website. Nothing is saved until you review and save. Do not use private or signed links.", "Tek uvoz šalje ovu javnu poveznicu našem serveru i stranici recepta. Ništa se ne sprema dok ne provjerite i spremite. Ne koristite privatne ili potpisane poveznice.")}</p>
              <label className="field">{t("Public recipe URL (HTTPS)", "Javna poveznica recepta (HTTPS)")}<input type="url" required maxLength={2048} value={importUrl} disabled={importBusy} onChange={event => setImportUrl(event.target.value)} /></label>
              <button className="btn primary" disabled={importBusy}>{importBusy ? t("Importing…", "Uvoz…") : t("Preview recipe", "Pregledaj recept")}</button>
              {importError && <p className="error" role="alert">{importError}</p>}
            </form>
          </Sheet>}
          {recipe && (
            <form className="panel stack" id="recipe-editor" onSubmit={saveRecipe}>
              <h2>{t("Recipe editor", "Uredi recept")}</h2>
              <div className="form-grid">
                <label className="field">
                  {t("Meal name", "Naziv jela")}
                  <input
                    required
                    maxLength={150}
                    value={recipe.name}
                    onChange={(event) =>
                      setRecipe({ ...recipe, name: event.target.value })
                    }
                  />
                </label>
                <label className="field">
                  {t("Total cooked yield (g)", "Ukupna masa gotovog jela (g)")}
                  <input
                    required
                    type="number"
                    min="0.1"
                    max="100000"
                    step="any"
                    value={recipe.cookedGrams}
                    onChange={(event) =>
                      setRecipe({ ...recipe, cookedGrams: event.target.value })
                    }
                  />
                </label>
              </div>
              {recipe.sourceUrl?.startsWith("https://") && <a className="text-button recipe-source" href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer">{t("Recipe source", "Izvor recepta")} ↗</a>}
              {imported && <section className="stack recipe-import-preview">
                <h3>{t("Review imported ingredients", "Provjerite uvezene sastojke")}</h3>
                <p>{t("Original servings / yield:", "Izvorne porcije / količina:")} {imported.recipeYield || t("Not provided", "Nije navedeno")} {imported.totalTime && ` · ${imported.totalTime}`}</p>
                <p className="notice">{t("Matches and volume/piece conversions are estimates. Verify every food, raw/cooked state and weight. Unknown conversions stay blank. Skipping ingredients makes nutrition incomplete. Weigh the final cooked batch above; servings alone do not determine grams.", "Povezivanja i pretvaranja zapremine/komada su procjene. Provjerite svaku namirnicu, sirovo/kuhano stanje i masu. Nepoznata pretvaranja ostaju prazna. Preskakanje sastojaka čini nutritivne podatke nepotpunim. Gore unesite izmjerenu masu gotovog jela; broj porcija ne određuje grame.")}</p>
                {importRows.map((row, index) => <div key={index} className={`stack recipe-import-row ${!row.skip && (!row.foodId || !row.grams) ? "unmatched" : ""}`}>
                  <strong>{row.line}</strong>
                  {!row.skip && (!row.foodId || !row.grams) && <span className="notice">{t("Needs your choice or grams", "Potreban je vaš odabir ili masa")}</span>}
                  {row.approximate && row.grams && <small>{t("Approximate conversion — verify weight", "Približno pretvaranje — provjerite masu")}</small>}
                  <div className="form-grid">
                    <label className="field">{t("Mapped food", "Povezana namirnica")}<select disabled={row.skip} required={!row.skip} value={row.foodId} onChange={event => setImportRows(rows => rows.map((entry, i) => i === index ? { ...entry, foodId: event.target.value } : entry))}><option value="">{t("Choose food", "Odaberite namirnicu")}</option>{catalogue.map(food => <option key={food.id} value={food.id}>{foodName(food, lang)}</option>)}</select></label>
                    <label className="field">{t("Grams", "Grami")}<input type="number" min="0.1" max="10000" step="any" disabled={row.skip} required={!row.skip} value={row.grams} onChange={event => setImportRows(rows => rows.map((entry, i) => i === index ? { ...entry, grams: event.target.value } : entry))} /></label>
                  </div>
                  <label className="row"><input type="checkbox" checked={row.skip} onChange={event => setImportRows(rows => rows.map((entry, i) => i === index ? { ...entry, skip: event.target.checked } : entry))} />{t("Skip this ingredient", "Preskoči ovaj sastojak")}</label>
                </div>)}
                {imported.recipeInstructions.length > 0 && <details><summary>{t("Original instructions", "Izvorne upute")}</summary><ol>{imported.recipeInstructions.map((step, index) => <li key={index}>{step}</li>)}</ol></details>}
              </section>}
              <div className="form-grid">
                <label className="field">
                  {t(
                    "Ingredient (check raw/cooked state)",
                    "Sastojak (provjerite sirovo/kuhano)",
                  )}
                  <select
                    value={ingredient}
                    onChange={(event) => setIngredient(event.target.value)}
                  >
                    <option value="">
                      {t("Choose ingredient", "Odaberite sastojak")}
                    </option>
                    {catalogue.map((food) => (
                      <option key={food.id} value={food.id}>
                        {foodName(food, lang)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  {t("Ingredient grams", "Masa sastojka (g)")}
                  <input
                    type="number"
                    min="0.1"
                    max="10000"
                    step="any"
                    value={ingredientGrams}
                    onChange={(event) => setIngredientGrams(event.target.value)}
                  />
                </label>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    const food = catalogue.find(
                      (item) => item.id === ingredient,
                    );
                    const amount = numeric(ingredientGrams);
                    if (
                      !food ||
                      !Number.isFinite(amount) ||
                      amount <= 0 ||
                      amount > 10000 ||
                      recipe.ingredients.length >= 100
                    )
                      return validation(
                        t(
                          "Choose a food and a weight >0 to 10,000 g; maximum 100 ingredients.",
                          "Odaberite namirnicu i masu >0 do 10.000 g; najviše 100 sastojaka.",
                        ),
                      );
                    setRecipe({
                      ...recipe,
                      ingredients: [
                        ...recipe.ingredients,
                        { food, grams: ingredientGrams },
                      ],
                    });
                  }}
                >
                  {t("Add ingredient", "Dodaj sastojak")}
                </button>
              </div>
              {recipe.ingredients.map((item, index) => (
                <div className="list-item row" key={index}>
                  <span>{foodName(item.food, lang)}</span>
                  <label className="field">
                    {t("Grams", "Grami")}
                    <input
                      required
                      type="number"
                      min="0.1"
                      max="10000"
                      step="any"
                      value={item.grams}
                      onChange={(event) =>
                        setRecipe({
                          ...recipe,
                          ingredients: recipe.ingredients.map((row, i) =>
                            i === index
                              ? { ...row, grams: event.target.value }
                              : row,
                          ),
                        })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={t("Remove ingredient", "Ukloni sastojak")}
                    onClick={() =>
                      setRecipe({
                        ...recipe,
                        ingredients: recipe.ingredients.filter(
                          (_, i) => i !== index,
                        ),
                      })
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <p className="muted">
                {t(
                  "Editing this recipe does not change meals already logged.",
                  "Izmjena recepta ne mijenja već zabilježene obroke.",
                )}
              </p>
              <div className="row">
                <button className="btn primary" disabled={busy}>
                  {t("Save recipe", "Spremi recept")}
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => { setRecipe(null); setImported(null); setImportRows([]); }}
                >
                  {t("Cancel", "Otkaži")}
                </button>
              </div>
            </form>
          )}
        </>
      )}
      {tab === "ideas" && (
        <>
          <RecipeIdeas state={state} lang={lang} busy={busy} onLog={(item) => {
            setTab("diary");
            void logSuggestion(item, item.recipe.meal === "breakfast" ? "breakfast" : item.recipe.meal === "snack" ? "snack" : suggestedMeal === "breakfast" || suggestedMeal === "snack" ? "lunch" : suggestedMeal);
          }} />
          <MealPlanner
            state={state}
            lang={lang}
            save={save}
            remove={remove}
            notify={notify}
          />
        </>
      )}
    </div>
  );
}

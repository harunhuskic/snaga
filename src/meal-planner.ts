import {
  mealPlanSchema,
  localDate,
  nutrition,
  recipeFood,
  totals,
  type Food,
  type FoodLog,
  type MealPlan,
  type Profile,
  type Recipe,
} from "./domain";
import { foods } from "./foods";
import { libraryRecipes, type RecipeTag, type RecipeDef } from "./recipe-library";

export const allergyGroups = [
  ["milk", "mlijeko", "dairy", "lactose", "laktoza", "sir", "jogurt"],
  ["egg", "eggs", "jaja", "jaje"],
  ["wheat", "pšenica", "psenica", "gluten"],
  ["fish", "riba", "ribe"],
  ["nuts", "nut", "orasi", "orašasti", "orasasti", "orašasti plodovi"],
  ["peanut", "peanuts", "kikiriki"],
  ["soy", "soja"],
  ["sesame", "susam"],
];
const tokens = (text: string) =>
  text
    .toLocaleLowerCase()
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
export const unknownAllergies = (profile: Profile) =>
  tokens(profile.allergies).some(
    (t) => !allergyGroups.some((g) => g.includes(t)),
  );
export function allowedRecipe(recipe: Recipe, profile: Profile) {
  if (
    !recipe.id.startsWith("weekly:") ||
    !curatedRecipeIds.has(recipe.id) ||
    recipe.ingredients.some((i) => !foods.some((f) => f.id === i.food.id))
  )
    return false;
  if (unknownAllergies(profile)) return false;
  const text = recipe.ingredients
    .map((i) => `${i.food.name} ${i.food.nameBs} ${i.food.allergens}`)
    .join(" ")
    .toLocaleLowerCase();
  if (tokens(profile.dislikes).some((t) => text.includes(t))) return false;
  if (
    tokens(profile.allergies).some((t) =>
      allergyGroups.find((g) => g.includes(t))!.some((a) => text.includes(a)),
    )
  )
    return false;
  if (
    profile.diet === "vegetarian" &&
    /chicken|beef|turkey|tuna|sardines|trout|pork|lamb|sausage|bacon|ham\b|svinjet|janjet|kobasic|slanina/.test(text)
  )
    return false;
  // No certification is available for generic meat, so halal suggestions omit it.
  return !(
    profile.diet === "halal" &&
    /chicken|beef|turkey|pork|lamb|sausage|bacon|ham\b|svinjet|janjet|kobasic|slanina/.test(text)
  );
}
export const shiftDate = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
};
export type PlannedRecipe = {
  recipe: Recipe;
  minutes: number;
  method: [string, string];
  meal: RecipeDef["meal"];
  tags: RecipeTag[];
  source?: RecipeDef["source"];
};
export function curatedRecipes(overrides: Food[] = []): PlannedRecipe[] {
  const catalogue = new Map([...foods, ...overrides].map((f) => [f.id, f]));
  const make = (
    key: string,
    name: string,
    yieldGrams: number,
    minutes: number,
    items: [string, number][],
    method: [string, string],
    meal: RecipeDef["meal"],
    tags: RecipeTag[],
    source?: RecipeDef["source"],
  ): PlannedRecipe => ({
    recipe: {
      id: `weekly:${key}`,
      name,
      cookedGrams: yieldGrams,
      ingredients: items.map(([id, grams]) => ({
        food: catalogue.get(`builtin:${id}`)!,
        grams,
      })),
    },
    minutes,
    method,
    meal,
    tags,
    source,
  });
  return [
    make(
      "oats",
      "Banana oats / Zob s bananom",
      560,
      10,
      [
        ["oats", 100],
        ["milk", 300],
        ["banana", 160],
      ],
      [
        "Simmer oats in milk; add sliced banana. Weigh the final yield.",
        "Kuhajte zob u mlijeku; dodajte bananu. Izvažite gotovo jelo.",
      ],
      "breakfast", ["quick", "budget", "vegetarian"],
    ),
    make(
      "eggs",
      "Eggs, bread and tomato / Jaja, hljeb i paradajz",
      500,
      15,
      [
        ["eggs", 200],
        ["bread", 160],
        ["tomato", 160],
        ["sunflower-oil", 5],
      ],
      [
        "Cook eggs thoroughly in oil; serve with bread and tomato.",
        "Ispecite jaja na ulju; poslužite s hljebom i paradajzom.",
      ],
      "breakfast", ["quick", "high-protein", "vegetarian"],
    ),
    make(
      "grah",
      "Quick bean pot / Brzi grah",
      1200,
      30,
      [
        ["beans", 700],
        ["carrot", 150],
        ["onion", 100],
        ["tomato", 200],
        ["sunflower-oil", 20],
      ],
      [
        "Soften onion and carrot in oil. Add cooked drained beans, tomato and water; simmer 20 minutes.",
        "Dinstajte luk i mrkvu na ulju. Dodajte kuhani ocijeđeni grah, paradajz i vodu; kuhajte 20 minuta.",
      ],
      "main", ["budget", "vegetarian", "bosnian"],
    ),
    make(
      "lentils",
      "Lentil rice pot / Leća s rižom",
      1200,
      30,
      [
        ["lentils", 600],
        ["rice", 180],
        ["carrot", 150],
        ["onion", 100],
        ["sunflower-oil", 20],
      ],
      [
        "Cook rice with water. Simmer vegetables in oil, add cooked lentils and mix with rice.",
        "Skuhajte rižu u vodi. Dinstajte povrće na ulju, dodajte kuhanu leću i pomiješajte s rižom.",
      ],
      "main", ["budget", "vegetarian"],
    ),
    make(
      "chicken",
      "Chicken rice / Piletina s rižom",
      1100,
      35,
      [
        ["chicken", 500],
        ["rice", 200],
        ["peas", 250],
        ["sunflower-oil", 20],
      ],
      [
        "Cook rice. Cook chicken to 74°C throughout, add cooked peas; combine.",
        "Skuhajte rižu. Piletinu termički obradite do 74°C u sredini, dodajte kuhani grašak i pomiješajte.",
      ],
      "main", ["high-protein"],
    ),
    make(
      "polenta",
      "Polenta with fresh cheese / Palenta s mladim sirom",
      1000,
      15,
      [
        ["polenta", 200],
        ["cottage", 400],
        ["yogurt", 200],
      ],
      [
        "Cook cornmeal in water following its package; serve with cheese and yogurt.",
        "Skuhajte kukuruzno brašno u vodi prema pakovanju; poslužite sa sirom i jogurtom.",
      ],
      "breakfast", ["quick", "high-protein", "vegetarian", "budget"],
    ),
    make(
      "salad",
      "Chickpea salad / Salata od slanutka",
      950,
      10,
      [
        ["chickpeas", 600],
        ["tomato", 150],
        ["cucumber", 150],
        ["sunflower-oil", 15],
      ],
      [
        "Mix cooked chickpeas and chopped vegetables with oil. Keep chilled.",
        "Pomiješajte kuhani slanutak i narezano povrće s uljem. Čuvajte u frižideru.",
      ],
      "main", ["quick", "vegetarian", "budget"],
    ),
    make(
      "yogurt",
      "Yogurt oats / Jogurt sa zobi",
      700,
      5,
      [
        ["greek-yogurt", 400],
        ["oats", 120],
        ["apple", 180],
      ],
      [
        "Mix oats, yogurt and chopped apple; refrigerate until serving.",
        "Pomiješajte zob, jogurt i narezanu jabuku; držite u frižideru do posluživanja.",
      ],
      "breakfast", ["quick", "high-protein", "vegetarian"],
    ),
    make(
      "potato",
      "Potato and sardine plate / Krompir sa sardinom",
      1000,
      30,
      [
        ["potato", 650],
        ["sardines", 240],
        ["cabbage", 200],
      ],
      [
        "Boil potatoes until tender. Serve with drained canned sardines and sliced cabbage.",
        "Skuhajte krompir. Poslužite s ocijeđenom sardinom iz konzerve i narezanim kupusom.",
      ],
      "main", ["high-protein", "budget"],
    ),
    make(
      "bosanski-lonac",
      "Bosnian pot / Bosanski lonac",
      1400,
      90,
      [["beef", 400], ["potato", 300], ["cabbage", 250], ["carrot", 150], ["onion", 100], ["tomato", 200]],
      ["Layer beef and chopped vegetables in a pot, add water and simmer gently until tender.", "Slažite junetinu i narezano povrće u lonac, dodajte vodu i lagano kuhajte dok ne omekša."],
      "main", ["bosnian"],
    ),
    make(
      "cevapi-somun",
      "Ćevapi with somun / Ćevapi sa somunom",
      700,
      30,
      [["beef", 400], ["onion", 50], ["somun", 250]],
      ["Shape seasoned beef into small patties and cook through on a hot pan; serve with somun and onion.", "Začinjenu junetinu oblikujte u male pljeskavice i dobro ispecite na vrućoj tavi; poslužite sa somunom i lukom."],
      "main", ["bosnian", "high-protein"],
    ),
    make(
      "krompirusa",
      "Potato pita bake / Krompiruša",
      1000,
      55,
      [["potato", 650], ["flour", 250], ["onion", 80], ["sunflower-oil", 20]],
      ["Mix grated potato and onion with flour and water; bake in an oiled dish until golden.", "Pomiješajte naribani krompir i luk s brašnom i vodom; pecite u nauljenoj posudi dok ne porumeni."],
      "main", ["bosnian", "vegetarian", "budget"],
    ),
    make(
      "musaka",
      "Potato and beef moussaka / Musaka s krompirom i junetinom",
      1200,
      65,
      [["potato", 700], ["beef", 350], ["onion", 100], ["eggs", 100], ["yogurt", 100]],
      ["Layer sliced potatoes with browned beef and onion; pour over beaten egg and yogurt, then bake until tender.", "Slažite krompir narezan na kriške s proprženom junetinom i lukom; prelijte umućenim jajetom i jogurtom pa pecite dok ne omekša."],
      "main", ["bosnian", "high-protein"],
    ),
    make(
      "sataras",
      "Sataraš with eggs / Sataraš s jajima",
      800,
      30,
      [["tomato", 350], ["pepper", 250], ["onion", 100], ["eggs", 100], ["sunflower-oil", 15]],
      ["Soften onion and pepper in oil, add tomato and simmer; stir in eggs and cook through.", "Dinstajte luk i papriku na ulju, dodajte paradajz i kuhajte; umiješajte jaja i dobro ih termički obradite."],
      "main", ["bosnian", "vegetarian", "budget"],
    ),
    ...libraryRecipes
      .filter((entry) => entry.items.every(([id]) => catalogue.has(`builtin:${id}`)))
      .map((entry) => make(entry.key, entry.name, entry.yieldGrams, entry.minutes,
        entry.items, entry.method, entry.meal, entry.tags, entry.source)),
  ];
}
const curatedRecipeIds = new Set(curatedRecipes().map((entry) => entry.recipe.id));
export function cookingTime(
  plans: MealPlan[],
  date: string,
  recipes: PlannedRecipe[],
) {
  const batches = new Map(
    plans.filter((p) => p.cookDate === date).map((p) => [p.batchId, p]),
  );
  let minutes = 0,
    unknown = false;
  for (const batch of batches.values()) {
    const recipe = recipes.find((r) => r.recipe.id === batch.recipe.id);
    if (recipe) minutes += recipe.minutes;
    else unknown = true;
  }
  return { minutes, unknown };
}
export function portionGrams(recipe: Recipe, calories: number) {
  const per100 = recipeFood(recipe).calories;
  return Math.max(
    50,
    Math.min(
      1000,
      Math.round(((calories / Math.max(1, per100)) * 100) / 10) * 10,
    ),
  );
}
export function generateWeek(
  start: string,
  profile: Profile,
  overrides: Food[],
  existing: MealPlan[] = [],
): MealPlan[] {
  const choices = curatedRecipes(overrides).filter((r) =>
    allowedRecipe(r.recipe, profile),
  );
  const breakfasts = choices.filter((r) => r.meal === "breakfast");
  const mains = choices.filter((r) => r.meal === "main");
  const snacks = choices.filter((r) => r.meal === "snack");
  const rotation = Math.floor(new Date(`${start}T12:00:00`).getTime() / 86400000);
  const target = nutrition(profile);
  const perMeal = target ? target.calories / profile.meals : null;
  const slots: MealPlan["meal"][] =
    profile.meals === 1
      ? ["lunch"]
      : profile.meals === 2
        ? ["breakfast", "dinner"]
        : [
            "breakfast",
            "lunch",
            "dinner",
            ...Array<MealPlan["meal"]>(profile.meals - 3).fill("snack"),
          ];
  if (!mains.length || (profile.meals > 1 && !breakfasts.length)) return [];
  const result: MealPlan[] = [];
  const occupied = new Set(existing.map((p) => p.id));
  for (let day = 0; day < 7; day++)
    for (const [slot, meal] of slots.entries()) {
      const date = shiftDate(start, day),
        id = `plan:${start}:${day}:${slot}`;
      if (
        occupied.has(id) ||
        existing.some(
          (p) => p.date === date && !p.id.startsWith(`plan:${start}:`),
        )
      )
        continue;
      const cookDay = day - (day % 2);
      const main = meal === "lunch" || meal === "dinner";
      const pool = main ? mains : meal === "snack" && snacks.length ? snacks : breakfasts;
      // Rotate actual main dishes; time overages remain visible instead of replacing every hot meal with oats.
      let preferred =
        pool[(rotation + Math.floor(day / 2) + (main ? 0 : slot)) % pool.length];
      if (
        !main &&
        (meal === "snack" ||
          preferred.minutes +
            mains[(rotation + Math.floor(day / 2)) % mains.length].minutes >
            profile.cookingMinutes)
      )
        preferred = pool.reduce((quickest, candidate) =>
          candidate.minutes < quickest.minutes ? candidate : quickest,
        );
      const grams =
        perMeal === null
          ? preferred.recipe.cookedGrams / 2
          : portionGrams(preferred.recipe, perMeal);
      const count =
        (cookDay === 6 ? 1 : 2) *
        (main
          ? slots.filter((m) => m === "lunch" || m === "dinner").length
          : 1);
      const batchId = `batch:${start}:${cookDay}:${main ? "main" : slot}`;
      const savedBatch = [...existing, ...result].find(
        (p) => p.batchId === batchId,
      );
      if (savedBatch && !allowedRecipe(savedBatch.recipe, profile)) continue;
      const available = savedBatch
        ? Math.min(
            savedBatch.batchGrams / count,
            batchRemaining(savedBatch, [...existing, ...result]),
          )
        : grams;
      if (available <= 0) continue;
      result.push({
        id,
        date,
        meal,
        recipe: savedBatch?.recipe ?? preferred.recipe,
        grams: available,
        batchId,
        batchGrams: savedBatch?.batchGrams ?? grams * count,
        cookDate: shiftDate(start, cookDay),
      });
    }
  return result;
}
export function groceryList(plans: MealPlan[], overrides: Food[] = []) {
  const batches = new Map<string, MealPlan>();
  for (const plan of plans)
    if (
      !batches.has(plan.batchId) ||
      batches.get(plan.batchId)!.batchGrams < plan.batchGrams
    )
      batches.set(plan.batchId, plan);
  const prices = new Map(overrides.map((f) => [f.id, f]));
  const items = new Map<
    string,
    { food: Food; grams: number; cost: number | null }
  >();
  for (const plan of batches.values())
    for (const ingredient of plan.recipe.ingredients) {
      const food = prices.get(ingredient.food.id) ?? ingredient.food;
      const grams =
        (ingredient.grams * plan.batchGrams) / plan.recipe.cookedGrams;
      const previous = items.get(food.id)?.grams ?? 0;
      items.set(food.id, {
        food,
        grams: previous + grams,
        cost:
          food.pricePerKg === null
            ? null
            : ((previous + grams) * food.pricePerKg) / 1000,
      });
    }
  return [...items.values()];
}
export const batchRemaining = (plan: MealPlan, plans: MealPlan[]) =>
  plan.batchGrams -
  plans
    .filter((p) => p.batchId === plan.batchId)
    .reduce((sum, p) => sum + p.grams, 0);
export const plannedLog = (plan: MealPlan): FoodLog => ({
  id: `logged:${plan.id}`,
  date: plan.date,
  meal: plan.meal,
  food: recipeFood(plan.recipe),
  grams: plan.grams,
});
export const planTotals = (plans: MealPlan[]) => totals(plans.map(plannedLog));
export function resizedPortion(
  plan: MealPlan,
  grams: number,
  plans: MealPlan[],
): MealPlan[] {
  if (!Number.isFinite(grams) || grams <= 0 || grams > 10000)
    throw new Error("Invalid portion / Neispravna porcija");
  const batch = plans.filter((p) => p.batchId === plan.batchId);
  const required = batch.reduce(
    (sum, p) => sum + (p.id === plan.id ? grams : p.grams),
    0,
  );
  const batchGrams = Math.max(required, ...batch.map((p) => p.batchGrams));
  if (batchGrams > 100000)
    throw new Error("Batch too large / Tura je prevelika");
  return batch.map((p) => ({
    ...p,
    grams: p.id === plan.id ? grams : p.grams,
    batchGrams,
  }));
}

export function preparedBatch(
  plan: MealPlan,
  batchGrams: number,
  plans: MealPlan[],
  mode: "scale" | "measured",
): MealPlan[] {
  if (!Number.isFinite(batchGrams) || batchGrams <= 0 || batchGrams > 100000)
    throw new Error("Batch must be greater than 0 up to 100,000 g / Tura mora biti veća od 0 do 100.000 g");
  const batch = plans.filter((p) => p.batchId === plan.batchId);
  let recipe = plan.recipe;
  if (mode === "measured" && batchGrams !== plan.batchGrams) {
    const ingredients = recipe.ingredients.map((i) => ({
      ...i,
      grams: i.grams * plan.batchGrams / recipe.cookedGrams,
    }));
    // Keep the batch snapshot within recipe limits without changing its density.
    const divisor = Math.max(1, ...ingredients.map((i) => i.grams / 10000));
    recipe = {
      ...recipe,
      cookedGrams: batchGrams / divisor,
      ingredients: ingredients.map((i) => ({ ...i, grams: i.grams / divisor })),
    };
  }
  return batch.map((p) => {
    const parsed = mealPlanSchema.safeParse({
      ...p,
      recipe,
      grams: p.grams * (batchGrams / p.batchGrams),
      batchGrams,
    });
    if (!parsed.success)
      throw new Error("Each allocated portion must stay above 0 and at most 10,000 g / Svaka raspoređena porcija mora ostati veća od 0 i najviše 10.000 g");
    return parsed.data;
  });
}

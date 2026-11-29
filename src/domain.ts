import { z } from "zod";
import { muscleNames, type Muscle } from "./muscles";

export type Lang = "en" | "bs";
export const tr = (lang: Lang, en: string, bs: string) =>
  lang === "bs" ? bs : en;
const id = z.string().min(1).max(120);
const finite = z.number().finite();
export const profileSchema = z.preprocess(
  (value) => {
    // Migrate existing journals and backups without retaining the single-goal field.
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      !("goals" in value) &&
      "goal" in value
    ) {
      return { ...value, goals: [value.goal] };
    }
    return value;
  },
  z.object({
    id: z.literal("profile"),
    name: z.string().min(1).max(80),
    lang: z.enum(["en", "bs"]),
    age: finite.min(13).max(100),
    height: finite.min(100).max(250),
    weight: finite.min(25).max(350),
    sex: z.enum(["male", "female", "manual"]),
    goals: z
      .array(z.enum(["muscle", "fat", "maintain", "strength"]))
      .min(1)
      .max(4)
      .refine(
        (goals) => new Set(goals).size === goals.length,
        "Choose each goal once",
      ),
    activity: z.enum(["low", "moderate", "high"]),
    experience: z.enum(["beginner", "intermediate"]),
    days: z.number().int().min(2).max(6),
    minutes: finite.min(15).max(120),
    location: z.enum(["gym", "home"]),
    planStyle: z.enum(["standard", "ranked"]).optional(),
    equipment: z.array(
      z.enum(["machines", "dumbbells", "barbell", "bands", "bodyweight"]),
    ),
    homeEquipment: z
      .array(z.enum(["dumbbells", "barbell", "bands", "bodyweight"]))
      .optional(),
    gymEquipment: z
      .array(
        z.enum(["machines", "dumbbells", "barbell", "bands", "bodyweight"]),
      )
      .optional(),
    restrictions: z.string().max(1000),
    allergies: z.string().max(1000),
    dislikes: z.string().max(1000),
    diet: z.enum(["mixed", "vegetarian", "halal"]),
    budget: finite.min(0).max(2000),
    meals: z.number().int().min(1).max(8),
    cookingMinutes: finite.min(5).max(180),
    usualFoods: z.string().max(1000),
    specialNutrition: z.boolean(),
    manualCalories: finite.min(800).max(6000).nullable(),
    manualProtein: finite.min(20).max(350).nullable(),
    loadIncrement: finite.min(0.25).max(20).optional(),
  }),
);
export type Profile = z.infer<typeof profileSchema>;
export const foodSchema = z.object({
  id,
  name: z.string().min(1).max(150),
  nameBs: z.string().min(1).max(150),
  calories: finite.min(0).max(1000),
  protein: finite.min(0).max(100),
  carbs: finite.min(0).max(100),
  fat: finite.min(0).max(100),
  fibre: finite.min(0).max(100).nullable(),
  source: z.string().max(500),
  estimated: z.boolean(),
  allergens: z.string().max(500),
  pricePerKg: finite.min(0).max(1000).nullable(),
});
export type Food = z.infer<typeof foodSchema>;
export const recipeSchema = z.object({
  id,
  name: z.string().min(1).max(150),
  cookedGrams: finite.positive().max(100000),
  sourceUrl: z.string().url().max(2048).optional(),
  ingredients: z
    .array(z.object({ food: foodSchema, grams: finite.positive().max(10000) }))
    .min(1)
    .max(100),
});
export type Recipe = z.infer<typeof recipeSchema>;
export const foodLogSchema = z.object({
  id,
  date: z.string().date(),
  meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  food: foodSchema,
  grams: finite.positive().max(10000),
});
export type FoodLog = z.infer<typeof foodLogSchema>;
export const setSchema = z.object({
  id,
  reps: finite.min(0).max(500),
  load: finite.min(0).max(1000),
  seconds: finite.min(0).max(7200),
  rir: finite.min(0).max(10).nullable(),
  warmup: z.boolean(),
  type: z.enum(["normal", "drop", "failure"]).optional(),
  done: z.boolean(),
});
export type WorkoutSet = z.infer<typeof setSchema>;
export const sessionSchema = z.object({
  id,
  date: z.string().date(),
  title: z.string().max(150),
  location: z.enum(["gym", "home"]),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  notes: z.string().max(3000),
  restUntil: finite.nullable(),
  routineId: id.optional(),
  exercises: z
    .array(
      z.object({
        exerciseId: id,
        name: z.string().max(150),
        nameBs: z.string().max(150),
        convention: z.string().max(150),
        target: z.string().max(150),
        sets: z.array(setSchema).max(30),
        skipped: z.boolean(),
        group: id.optional(),
        min: finite.int().min(1).max(7200).optional(),
        max: finite.int().min(1).max(7200).optional(),
        rest: finite.int().min(0).max(3600).optional(),
      }),
    )
    .max(30),
});
export type WorkoutSession = z.infer<typeof sessionSchema>;
export const measurementSchema = z.object({
  id,
  date: z.string().date(),
  weight: finite.min(25).max(350),
  waist: finite.min(30).max(250).nullable(),
});
export type Measurement = z.infer<typeof measurementSchema>;
export const scheduleSchema = z.object({
  id,
  date: z.string().date(),
  dayIndex: z.number().int().min(0).max(5),
  location: z.enum(["gym", "home"]),
  sessionId: id.nullable(),
});
export type Schedule = z.infer<typeof scheduleSchema>;
export const favoriteSchema = z.object({
  id,
  food: foodSchema,
  grams: finite.positive().max(10000),
});
export type Favorite = z.infer<typeof favoriteSchema>;
export const mealPlanSchema = z.object({
  id,
  date: z.string().date(),
  meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  recipe: recipeSchema,
  grams: finite.positive().max(10000),
  batchId: id,
  batchGrams: finite.positive().max(100000),
  cookDate: z.string().date(),
});
export type MealPlan = z.infer<typeof mealPlanSchema>;
export const dayReviewSchema = z.object({
  id,
  date: z.string().date(),
  confirmedAt: z.string().datetime(),
  entries: z
    .array(
      z.object({
        id,
        grams: finite.positive(),
        calories: finite.min(0),
        protein: finite.min(0),
        carbs: finite.min(0),
        fat: finite.min(0),
        fibre: finite.min(0).nullable(),
      }),
    )
    .min(1)
    .max(200),
});
export type DayReview = z.infer<typeof dayReviewSchema>;
export const checkInSchema = z.object({
  id,
  weekStart: z.string().date(),
  reviewedAt: z.string().datetime(),
  fatigue: z.number().int().min(1).max(5),
  hunger: z.number().int().min(1).max(5),
  notes: z.string().max(2000),
  caloriesBefore: finite.min(0).nullable(),
  caloriesSuggested: finite.min(0).nullable(),
  accepted: z.boolean(),
});
export type CheckIn = z.infer<typeof checkInSchema>;
export const customExerciseSchema = z.object({
  id: id.refine((value) => value.startsWith("custom:")),
  name: z.string().trim().min(1).max(150),
  nameBs: z.string().trim().max(150).optional(),
  equipment: z.enum(["bodyweight", "dumbbells", "barbell", "bands", "machines"]),
  pattern: z.enum(["squat", "hinge", "push", "pull", "shoulders", "arms", "calves", "core"]),
  muscles: z.array(z.enum(Object.keys(muscleNames) as [Muscle, ...Muscle[]])).min(1).max(10),
  timed: z.boolean(),
});
export type CustomExercise = z.infer<typeof customExerciseSchema>;
export const routineSchema = z.object({
  id,
  name: z.string().trim().min(1).max(150),
  exercises: z.array(z.object({
    exerciseId: id,
    sets: finite.int().min(1).max(30),
    min: finite.int().min(1).max(7200),
    max: finite.int().min(1).max(7200),
    rest: finite.int().min(0).max(3600),
    group: id.optional(),
  }).refine((entry) => entry.max >= entry.min, { message: "Maximum must not be below minimum" })).min(1).max(30),
});
export type Routine = z.infer<typeof routineSchema>;
export const preferencesSchema = z.object({
  id: z.literal("preferences"),
  customExercises: z.array(customExerciseSchema).max(300).optional(),
  routines: z.array(routineSchema).max(100).optional(),
  trainingReminders: z.boolean(),
  weighInReminders: z.boolean(),
  trainingTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  weighInTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  weighInDay: z.number().int().min(0).max(6),
  timezone: z
    .string()
    .min(1)
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }),
});
export type Preferences = z.infer<typeof preferencesSchema>;
export const schemas = {
  profile: profileSchema,
  workout: sessionSchema,
  foodLog: foodLogSchema,
  recipe: recipeSchema,
  food: foodSchema,
  measurement: measurementSchema,
  schedule: scheduleSchema,
  favorite: favoriteSchema,
  mealPlan: mealPlanSchema,
  dayReview: dayReviewSchema,
  checkIn: checkInSchema,
  preferences: preferencesSchema,
};
export interface EntityMap {
  profile: Profile;
  workout: WorkoutSession;
  foodLog: FoodLog;
  recipe: Recipe;
  food: Food;
  measurement: Measurement;
  schedule: Schedule;
  favorite: Favorite;
  mealPlan: MealPlan;
  dayReview: DayReview;
  checkIn: CheckIn;
  preferences: Preferences;
}
export type EntityKind = keyof EntityMap;
export interface AppData {
  profile: Profile | null;
  workouts: WorkoutSession[];
  foodLogs: FoodLog[];
  recipes: Recipe[];
  foods: Food[];
  measurements: Measurement[];
  schedules: Schedule[];
  favorites: Favorite[];
  mealPlans: MealPlan[];
  dayReviews: DayReview[];
  checkIns: CheckIn[];
  preferences: Preferences | null;
}
export const emptyData = (): AppData => ({
  profile: null,
  workouts: [],
  foodLogs: [],
  recipes: [],
  foods: [],
  measurements: [],
  schedules: [],
  favorites: [],
  mealPlans: [],
  dayReviews: [],
  checkIns: [],
  preferences: null,
});
export interface ViewProps {
  state: AppData;
  lang: Lang;
  save: <K extends EntityKind>(kind: K, data: EntityMap[K]) => Promise<void>;
  remove: (kind: EntityKind, id: string) => Promise<void>;
  notify: (message: string) => void;
}
export const uid = () => crypto.randomUUID();
export const today = () => localDate(new Date());
export function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export const foodName = (food: Food, lang: Lang) =>
  lang === "bs" ? food.nameBs : food.name;
export const number = (value: number, lang: Lang, digits = 0) =>
  new Intl.NumberFormat(lang === "bs" ? "hr-HR" : "en-GB", {
    maximumFractionDigits: digits,
  }).format(value);
export function nutrition(profile: Profile | null) {
  if (!profile) return null;
  const protectedGroup = profile.age < 18 || profile.specialNutrition;
  if (protectedGroup) return null;
  let calories = profile.manualCalories;
  if (calories === null) {
    if (profile.sex === "manual") return null;
    const bmr =
      10 * profile.weight +
      6.25 * profile.height -
      5 * profile.age +
      (profile.sex === "male" ? 5 : -161);
    const activity = { low: 1.3, moderate: 1.5, high: 1.7 }[profile.activity];
    const adjustment = profile.goals.includes("maintain")
      ? 0
      : profile.goals.includes("fat")
        ? profile.goals.includes("muscle")
          ? -150
          : -300
        : profile.goals.includes("muscle")
          ? 150
          : 100;
    calories = Math.round((bmr * activity + adjustment) / 10) * 10;
    if (calories < 1500) return null;
  }
  const protein =
    profile.manualProtein ??
    Math.round(profile.weight * (profile.goals.includes("fat") ? 1.8 : 1.6));
  const fat = Math.round((calories * 0.28) / 9);
  const carbs = Math.round((calories - protein * 4 - fat * 9) / 4);
  if (carbs < 0) return null;
  return { calories, protein, carbs, fat, fibre: 30 };
}
export function totals(logs: FoodLog[]) {
  return logs.reduce(
    (sum, log) => {
      const scale = log.grams / 100;
      return {
        calories: sum.calories + log.food.calories * scale,
        protein: sum.protein + log.food.protein * scale,
        carbs: sum.carbs + log.food.carbs * scale,
        fat: sum.fat + log.food.fat * scale,
        fibre: sum.fibre + (log.food.fibre ?? 0) * scale,
        unknownFibre: sum.unknownFibre || log.food.fibre === null,
      };
    },
    {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fibre: 0,
      unknownFibre: false,
    },
  );
}
export function recipeFood(recipe: Recipe): Food {
  const values = totals(
    recipe.ingredients.map((i) => ({ id: "", date: "", meal: "lunch", ...i })),
  );
  const scale = 100 / recipe.cookedGrams;
  return {
    id: `recipe:${recipe.id}`,
    name: recipe.name,
    nameBs: recipe.name,
    calories: values.calories * scale,
    protein: values.protein * scale,
    carbs: values.carbs * scale,
    fat: values.fat * scale,
    fibre: values.unknownFibre ? null : values.fibre * scale,
    source: "Homemade recipe / Domaći recept",
    estimated: true,
    allergens: recipe.ingredients
      .map((i) => i.food.allergens)
      .filter(Boolean)
      .join(", "),
    pricePerKg: recipe.ingredients.every((i) => i.food.pricePerKg !== null)
      ? (recipe.ingredients.reduce(
          (sum, i) => sum + (i.grams / 1000) * i.food.pricePerKg!,
          0,
        ) /
          recipe.cookedGrams) *
        1000
      : null,
  };
}
export function weightTrend(measurements: Measurement[]) {
  const ordered = [...measurements].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  return ordered.map((entry, index) => {
    const end = new Date(`${entry.date}T12:00:00`).getTime();
    const recent = ordered
      .slice(0, index + 1)
      .filter(
        (m) => end - new Date(`${m.date}T12:00:00`).getTime() <= 6 * 86400000,
      );
    return {
      ...entry,
      trend: recent.reduce((sum, m) => sum + m.weight, 0) / recent.length,
    };
  });
}

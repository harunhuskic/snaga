import { describe, it, expect } from "vitest";
import { emptyData, profileSchema } from "./domain";
import {
  isDayComplete,
  reviewEntries,
  reviewWindow,
  weeklyReview,
} from "./weekly-review";
const end = new Date("2026-11-26T12:00:00");
function fixture() {
  const state = emptyData();
  state.profile = profileSchema.parse({
    id: "profile",
    name: "Test",
    lang: "en",
    age: 30,
    height: 175,
    weight: 80,
    sex: "male",
    goals: ["fat"],
    activity: "moderate",
    experience: "intermediate",
    days: 3,
    minutes: 45,
    location: "gym",
    equipment: [],
    restrictions: "",
    allergies: "",
    dislikes: "",
    diet: "mixed",
    budget: 80,
    meals: 3,
    cookingMinutes: 30,
    usualFoods: "",
    specialNutrition: false,
    manualCalories: 2200,
    manualProtein: null,
  });
  for (const [index, date] of reviewWindow(end).entries()) {
    const log = {
      id: `log-${index}`,
      date,
      meal: "lunch" as const,
      grams: 1000,
      food: {
        id: "food",
        name: "Full day test",
        nameBs: "Test",
        calories: 220,
        protein: 13,
        carbs: 25,
        fat: 7,
        fibre: 2.5,
        source: "test",
        estimated: true,
        allergens: "",
        pricePerKg: null,
      },
    };
    state.foodLogs.push(log);
    state.dayReviews.push({
      id: `day:${date}`,
      date,
      confirmedAt: end.toISOString(),
      entries: reviewEntries([log]),
    });
    if (index % 2 === 0)
      state.measurements.push({
        id: `w${index}`,
        date,
        weight: index < 7 ? 80 : 80,
        waist: index < 7 ? 90 : 90,
      });
  }
  return state;
}
describe("weekly review only uses confirmed complete data", () => {
  it("does not treat edited, deleted or additional meals as a confirmed day", () => {
    const state = fixture();
    const date = state.foodLogs[0].date;
    expect(isDayComplete(state, date)).toBe(true);
    state.foodLogs[0] = { ...state.foodLogs[0], grams: 150 };
    expect(isDayComplete(state, date)).toBe(false);
    expect(weeklyReview(state, 2, 2, end).reason).toBe("incomplete");
    state.foodLogs = [];
    expect(isDayComplete(state, date)).toBe(false);
  });
  it("suggests only a small change, with enough distinct weigh-ins and full logged days", () => {
    const review = weeklyReview(fixture(), 2, 2, end);
    expect(review.reason).toBe("decrease");
    expect(review.suggested).toBe(2100);
    expect(review.completeDates).toHaveLength(14);
  });
  it("blocks adjustments during high fatigue, after recent acceptance or with sparse weigh-ins", () => {
    const state = fixture();
    expect(weeklyReview(state, 4, 2, end).suggested).toBeNull();
    state.checkIns.push({
      id: "review",
      weekStart: "2026-11-23",
      reviewedAt: "2026-11-25T12:00:00Z",
      fatigue: 2,
      hunger: 2,
      notes: "",
      caloriesBefore: 2300,
      caloriesSuggested: 2200,
      accepted: true,
    });
    expect(weeklyReview(state, 2, 2, end).reason).toBe("recent-change");
    state.checkIns = [];
    state.measurements = state.measurements.slice(0, 2);
    expect(weeklyReview(state, 2, 2, end).reason).toBe("weigh-ins");
  });
  it("does not lower below the calorie boundary or change targets for protected profiles", () => {
    const state = fixture();
    state.profile!.manualCalories = 1500;
    state.foodLogs.forEach(
      (log) => (log.food = { ...log.food, calories: 150 }),
    );
    state.dayReviews = state.dayReviews.map((row) => ({
      ...row,
      entries: reviewEntries(
        state.foodLogs.filter((log) => log.date === row.date),
      ),
    }));
    expect(weeklyReview(state, 2, 2, end).suggested).toBeNull();
    state.profile!.age = 17;
    expect(weeklyReview(state, 2, 2, end).reason).toBe("ineligible");
  });
});

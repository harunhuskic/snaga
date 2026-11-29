import { describe, expect, it } from "vitest";
import { adaptiveTarget, estimateExpenditure, type Expenditure } from "./adaptive-energy";
import { foodSchema, profileSchema, type CheckIn, type DayReview, type FoodLog, type Measurement } from "./domain";
import { reviewEntries } from "./weekly-review";

const today = "2026-11-29";
const food = foodSchema.parse({ id: "test", name: "Test", nameBs: "Test", calories: 100, protein: 5, carbs: 10, fat: 2, fibre: null, source: "test", estimated: true, allergens: "", pricePerKg: null });
const profile = profileSchema.parse({ id: "profile", name: "Test", lang: "en", age: 30, height: 175, weight: 80, sex: "male", goals: ["maintain"], activity: "moderate", experience: "beginner", days: 3, minutes: 45, location: "gym", equipment: ["bodyweight"], restrictions: "", allergies: "", dislikes: "", diet: "mixed", budget: 80, meals: 3, cookingMinutes: 30, usualFoods: "", specialNutrition: false, manualCalories: 2400, manualProtein: null });
function series(change = 0, count = 28) {
  const measurements: Measurement[] = [], foodLogs: FoodLog[] = [], dayReviews: DayReview[] = [];
  for (let i = 0; i < count; i++) {
    const date = `2026-11-${String(i + 1).padStart(2, "0")}`;
    measurements.push({ id: `m${i}`, date, weight: 80 + change * i, waist: null });
    const log: FoodLog = { id: `f${i}`, date, meal: "dinner", food, grams: 2400 };
    foodLogs.push(log);
    dayReviews.push({ id: `day:${date}`, date, confirmedAt: `${date}T23:00:00Z`, entries: reviewEntries([log]) });
  }
  return { measurements, foodLogs, dayReviews };
}
function estimate(change = 0) {
  const data = series(change);
  return estimateExpenditure(data.measurements, data.foodLogs, data.dayReviews, today);
}
const ready: Expenditure = { status: "ready", expenditure: 2400, confidence: "high", completeDays: 28, weighIns: 28, span: 27, missing: [] };
describe("adaptive expenditure", () => {
  it("estimates maintenance intake and gives higher confidence for sustained data", () => {
    expect(estimate()).toMatchObject({ status: "ready", expenditure: 2400, confidence: "high" });
  });
  it("estimates above intake during loss and below intake during gain", () => {
    expect(estimate(-0.05).expenditure!).toBeGreaterThan(2600);
    expect(estimate(0.05).expenditure!).toBeLessThan(2200);
  });
  it("reports each missing prerequisite without treating unlogged days as zero", () => {
    const data = series(0, 9);
    expect(estimateExpenditure(data.measurements.slice(0, 2), data.foodLogs, data.dayReviews, today)).toMatchObject({ status: "insufficient", expenditure: null, missing: ["food", "weight", "span"] });
    expect(estimateExpenditure(data.measurements, data.foodLogs, undefined, today).completeDays).toBe(0);
  });
  it("accepts 10 complete days and three distinct weigh-ins spanning 10 days", () => {
    const data = series(0, 14);
    expect(estimateExpenditure([data.measurements[0], data.measurements[6], data.measurements[13]], data.foodLogs.slice(0, 10).concat(data.foodLogs[13]), data.dayReviews, today)).toMatchObject({ status: "ready", confidence: "moderate", completeDays: 11, span: 13 });
  });
  it("invalidates edited complete days, excludes today and old entries, and deduplicates weigh-ins", () => {
    const data = series();
    data.foodLogs[0] = { ...data.foodLogs[0], grams: 2500 };
    data.foodLogs.push({ ...data.foodLogs[1], id: "today", date: today });
    data.measurements.push({ ...data.measurements[0], id: "duplicate" });
    const result = estimateExpenditure(data.measurements, data.foodLogs, data.dayReviews, today);
    expect(result.completeDays).toBe(27);
    expect(result.weighIns).toBe(27);
    expect(result.expenditure).toBe(2400);
    expect(estimateExpenditure(data.measurements, data.foodLogs, data.dayReviews, "2027-01-01").completeDays).toBe(0);
  });
});
describe("adaptive target guardrails", () => {
  it("limits weekly changes to 150 calories and honors the selected goal", () => {
    expect(adaptiveTarget({ ...ready, expenditure: 2800 }, profile, [], today).suggested).toBe(2550);
    expect(adaptiveTarget({ ...ready, expenditure: 2200 }, profile, [], today).suggested).toBe(2250);
    expect(adaptiveTarget(ready, { ...profile, goals: ["fat"] }, [], today).suggested).toBe(2250);
    expect(adaptiveTarget(ready, profile, [], today).reason).toBe("steady");
  });
  it("never goes below the BMR-based floor or 1200", () => {
    const result = adaptiveTarget({ ...ready, expenditure: 1200 }, { ...profile, manualCalories: 1700, goals: ["fat"] }, [], today);
    expect(result.suggested).toBe(1749);
    const small = { ...profile, sex: "female" as const, weight: 40, height: 150, age: 70, manualCalories: 1250, goals: ["fat" as const] };
    expect(adaptiveTarget({ ...ready, expenditure: 1000 }, small, [], today).suggested).toBe(1200);
  });
  it("does not recommend a deficit exceeding roughly one percent bodyweight weekly", () => {
    const small = { ...profile, weight: 25, height: 150, sex: "female" as const, manualCalories: 2400, goals: ["fat" as const] };
    const result = adaptiveTarget(ready, small, [], today).suggested!;
    expect(2400 - result).toBeLessThanOrEqual(25 * 0.01 * 7700 / 7);
  });
  it("withholds unsafe targets and changes within seven days", () => {
    expect(adaptiveTarget({ ...ready, expenditure: 5000 }, profile, [], today).reason).toBe("floor");
    expect(adaptiveTarget(ready, { ...profile, age: 17 }, [], today).reason).toBe("ineligible");
    expect(adaptiveTarget(ready, { ...profile, specialNutrition: true }, [], today).reason).toBe("ineligible");
    expect(adaptiveTarget(ready, { ...profile, sex: "manual" }, [], today).reason).toBe("ineligible");
    const checkIn: CheckIn = { id: "test", weekStart: "2026-11-25", reviewedAt: "2026-11-25T12:00:00Z", fatigue: 3, hunger: 3, notes: "", caloriesBefore: 2300, caloriesSuggested: 2400, accepted: true };
    expect(adaptiveTarget(ready, profile, [checkIn], today).reason).toBe("recent");
    expect(adaptiveTarget(ready, profile, [{ ...checkIn, reviewedAt: "2026-11-20T12:00:00Z" }], today).reason).toBe("steady");
  });
});

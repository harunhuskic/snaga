import { nutrition, type CheckIn, type DayReview, type FoodLog, type Measurement, type Profile } from "./domain";
import { reviewEntries } from "./weekly-review";

const day = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86400000;
export type Expenditure = {
  status: "ready" | "insufficient";
  expenditure: number | null;
  confidence: "low" | "moderate" | "high";
  completeDays: number;
  weighIns: number;
  span: number;
  missing: ("food" | "weight" | "span")[];
};

export function estimateExpenditure(
  measurements: Measurement[], foodLogs: FoodLog[], dayReviews: DayReview[] = [], today: string,
): Expenditure {
  const end = day(today);
  const logs = new Map<string, FoodLog[]>();
  for (const log of foodLogs) {
    const age = end - day(log.date);
    if (age >= 1 && age <= 28) logs.set(log.date, [...(logs.get(log.date) ?? []), log]);
  }
  const complete = [...logs].filter(([date, entries]) => dayReviews.some(review =>
    review.date === date && JSON.stringify(review.entries) === JSON.stringify(reviewEntries(entries)),
  )).sort(([a], [b]) => a.localeCompare(b));
  const weights = [...new Map(measurements.filter(m =>
    complete.length && m.date >= complete[0][0] && m.date <= complete.at(-1)![0],
  ).map(m => [m.date, m])).values()].sort((a, b) => a.date.localeCompare(b.date));
  const span = weights.length > 1 ? day(weights.at(-1)!.date) - day(weights[0].date) : 0;
  const missing: Expenditure["missing"] = [];
  if (complete.length < 10) missing.push("food");
  if (weights.length < 3) missing.push("weight");
  if (span < 10) missing.push("span");
  const base = { completeDays: complete.length, weighIns: weights.length, span, missing };
  if (missing.length) return { ...base, status: "insufficient", expenditure: null, confidence: "low" };
  let trend = weights[0].weight;
  for (let i = 1; i < weights.length; i++) {
    // Daily alpha also gives sparse weigh-ins their elapsed-day smoothing weight.
    const alpha = 1 - Math.pow(0.9, day(weights[i].date) - day(weights[i - 1].date));
    trend += alpha * (weights[i].weight - trend);
  }
  const intake = complete.reduce((sum, [, entries]) => sum + entries.reduce((kcal, log) => kcal + log.food.calories * log.grams / 100, 0), 0) / complete.length;
  return {
    ...base, status: "ready", expenditure: Math.round(intake - (trend - weights[0].weight) * 7700 / span),
    confidence: complete.length >= 21 && weights.length >= 10 && span >= 21 ? "high" : "moderate",
  };
}

export function adaptiveTarget(estimate: Expenditure, profile: Profile | null, checkIns: CheckIn[], today: string) {
  const current = nutrition(profile)?.calories;
  if (!profile || !current || profile.age < 18 || profile.specialNutrition || profile.sex === "manual")
    return { suggested: null, reason: "ineligible" as const };
  if (estimate.expenditure === null) return { suggested: null, reason: "insufficient" as const };
  if (checkIns.some(c => c.accepted && day(today) - day(c.reviewedAt.slice(0, 10)) < 7))
    return { suggested: null, reason: "recent" as const };
  const floor = Math.max(1200, 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + (profile.sex === "male" ? 5 : -161));
  const deficit = Math.min(profile.goals.includes("muscle") ? 150 : 300, profile.weight * 0.01 * 7700 / 7);
  const adjustment = profile.goals.includes("maintain") ? 0 : profile.goals.includes("fat") ? -deficit : profile.goals.includes("muscle") ? 150 : 100;
  const lower = Math.ceil(Math.max(floor, estimate.expenditure - profile.weight * 0.01 * 7700 / 7, current - 150));
  const upper = Math.min(6000, current + 150);
  // Do not trade a safety floor for a weekly-change limit when they cannot both hold.
  if (lower > upper) return { suggested: null, reason: "floor" as const };
  const suggested = Math.min(upper, Math.max(lower, Math.round(estimate.expenditure + adjustment)));
  return { suggested: suggested === current ? null : suggested, reason: suggested === current ? "steady" as const : "ready" as const };
}

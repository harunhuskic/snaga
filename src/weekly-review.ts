import { localDate, nutrition } from "./domain";
import type {
  AppData,
  DayReview,
  FoodLog,
  Measurement,
  WorkoutSession,
} from "./domain";

export function reviewEntries(logs: FoodLog[]): DayReview["entries"] {
  return logs
    .map((log) => ({
      id: log.id,
      grams: log.grams,
      calories: log.food.calories,
      protein: log.food.protein,
      carbs: log.food.carbs,
      fat: log.food.fat,
      fibre: log.food.fibre,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}
export function isDayComplete(state: AppData, date: string) {
  const review = state.dayReviews.find((row) => row.date === date);
  const logs = state.foodLogs.filter((log) => log.date === date);
  return Boolean(
    review &&
      logs.length &&
      JSON.stringify(review.entries) === JSON.stringify(reviewEntries(logs)),
  );
}
export function reviewWindow(end = new Date()) {
  const dates: string[] = [];
  for (let offset = 14; offset >= 1; offset--) {
    const day = new Date(end);
    day.setDate(day.getDate() - offset);
    dates.push(localDate(day));
  }
  return dates;
}
function averageMeasurements(
  entries: Measurement[],
  dates: string[],
  field: "weight" | "waist",
) {
  const daily = new Map<string, number>();
  for (const entry of [...entries].sort((a, b) => a.id.localeCompare(b.id))) {
    const value = entry[field];
    if (value !== null && dates.includes(entry.date))
      daily.set(entry.date, value);
  }
  const values = [...daily.values()];
  return {
    count: values.length,
    value: values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null,
  };
}
export interface StrengthChange {
  id: string;
  name: string;
  nameBs: string;
  convention: string;
  before: { load: number; reps: number };
  after: { load: number; reps: number };
  percent: number;
}
export function compareStrength(
  workouts: WorkoutSession[],
  beforeDates: string[],
  afterDates: string[],
) {
  const periods = [beforeDates, afterDates].map((dates) => {
    const best = new Map<
      string,
      {
        id: string;
        name: string;
        nameBs: string;
        convention: string;
        load: number;
        reps: number;
        estimate: number;
      }
    >();
    for (const workout of workouts)
      if (workout.finishedAt && dates.includes(workout.date))
        for (const exercise of workout.exercises) {
          if (exercise.skipped) continue;
          const key = JSON.stringify([
            exercise.exerciseId,
            exercise.convention,
          ]);
          for (const set of exercise.sets)
            if (
              set.done &&
              !set.warmup &&
              set.seconds === 0 &&
              set.load > 0 &&
              set.reps >= 1 &&
              set.reps <= 12
            ) {
              const estimate = set.load * (1 + set.reps / 30);
              if (estimate > (best.get(key)?.estimate ?? 0))
                best.set(key, {
                  id: exercise.exerciseId,
                  name: exercise.name,
                  nameBs: exercise.nameBs,
                  convention: exercise.convention,
                  load: set.load,
                  reps: set.reps,
                  estimate,
                });
            }
        }
    return best;
  });
  const results: StrengthChange[] = [];
  for (const [key, after] of periods[1]) {
    const before = periods[0].get(key);
    if (!before) continue;
    results.push({
      id: after.id,
      name: after.name,
      nameBs: after.nameBs,
      convention: after.convention,
      before: { load: before.load, reps: before.reps },
      after: { load: after.load, reps: after.reps },
      percent: (after.estimate / before.estimate - 1) * 100,
    });
  }
  return results.sort((a, b) => b.percent - a.percent);
}
export function weeklyReview(
  state: AppData,
  fatigue: number,
  hunger: number,
  end = new Date(),
) {
  const dates = reviewWindow(end),
    beforeDates = dates.slice(0, 7),
    afterDates = dates.slice(7);
  const beforeWeight = averageMeasurements(
    state.measurements,
    beforeDates,
    "weight",
  );
  const afterWeight = averageMeasurements(
    state.measurements,
    afterDates,
    "weight",
  );
  const beforeWaist = averageMeasurements(
    state.measurements,
    beforeDates,
    "waist",
  );
  const afterWaist = averageMeasurements(
    state.measurements,
    afterDates,
    "waist",
  );
  const weightChange =
    beforeWeight.value !== null && afterWeight.value !== null
      ? (afterWeight.value / beforeWeight.value - 1) * 100
      : null;
  const waistChange =
    beforeWaist.value !== null && afterWaist.value !== null
      ? afterWaist.value - beforeWaist.value
      : null;
  const completeDates = dates.filter((date) => isDayComplete(state, date));
  const intake = completeDates.length
    ? state.foodLogs
        .filter((log) => completeDates.includes(log.date))
        .reduce((sum, log) => sum + (log.food.calories * log.grams) / 100, 0) /
      completeDates.length
    : null;
  const strength = compareStrength(state.workouts, beforeDates, afterDates);
  const target = nutrition(state.profile);
  let suggested: number | null = null;
  let reason:
    | "ineligible"
    | "recent-change"
    | "incomplete"
    | "weigh-ins"
    | "recovery"
    | "intake"
    | "recomposition"
    | "steady"
    | "increase"
    | "decrease" = "steady";
  if (!target || !state.profile) reason = "ineligible";
  else if (
    state.checkIns.some(
      (entry) =>
        entry.accepted &&
        Number.isFinite(Date.parse(entry.reviewedAt)) &&
        end.getTime() - Date.parse(entry.reviewedAt) < 7 * 86400000,
    )
  )
    reason = "recent-change";
  else if (completeDates.length < 14) reason = "incomplete";
  else if (
    beforeWeight.count < 3 ||
    afterWeight.count < 3 ||
    weightChange === null
  )
    reason = "weigh-ins";
  else if (fatigue >= 4 || hunger >= 4) reason = "recovery";
  else if (
    intake === null ||
    Math.abs(intake - target.calories) / target.calories > 0.15
  )
    reason = "intake";
  else if (
    Math.abs(weightChange) < 0.25 &&
    waistChange !== null &&
    waistChange <= -0.5 &&
    strength.some((s) => s.percent >= 0)
  )
    reason = "recomposition";
  else {
    const goals = state.profile.goals;
    const range = goals.includes("maintain")
      ? [-0.25, 0.25]
      : goals.includes("fat")
        ? [-0.75, -0.25]
        : goals.includes("muscle")
          ? [0.1, 0.25]
          : [0, 0.2];
    if (weightChange < range[0]) {
      suggested = target.calories + 100;
      reason = "increase";
    } else if (weightChange > range[1]) {
      suggested = target.calories - 100;
      reason = "decrease";
    }
    if (suggested !== null && (suggested < 1500 || suggested > 6000)) {
      suggested = null;
      reason = "ineligible";
    }
  }
  return {
    dates,
    completeDates,
    beforeWeight,
    afterWeight,
    weightChange,
    waistChange,
    beforeWaist,
    afterWaist,
    strength,
    intake,
    target,
    suggested,
    reason,
  };
}

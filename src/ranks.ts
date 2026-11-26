import { today, type WorkoutSession } from "./domain";

export const ranks = [
  { id: "rookie", en: "Rookie", bs: "Početnik", days: 0 },
  { id: "iron", en: "Iron", bs: "Željezo", days: 3 },
  { id: "bronze", en: "Bronze", bs: "Bronza", days: 10 },
  { id: "silver", en: "Silver", bs: "Srebro", days: 25 },
  { id: "gold", en: "Gold", bs: "Zlato", days: 50 },
  { id: "platinum", en: "Platinum", bs: "Platina", days: 100 },
  { id: "diamond", en: "Diamond", bs: "Dijamant", days: 200 },
  { id: "legend", en: "Legend", bs: "Legenda", days: 365 },
] as const;
export type TrainingRank = (typeof ranks)[number];

export function trainingRank(workouts: WorkoutSession[], asOf = today()) {
  const lastMoment = new Date(`${asOf}T23:59:59.999`).getTime();
  const dates = new Set<string>();
  for (const workout of workouts) {
    const finished = workout.finishedAt ? Date.parse(workout.finishedAt) : NaN;
    if (!Number.isFinite(finished) || finished > lastMoment || workout.date > asOf) continue;
    if (workout.exercises.some(exercise => !exercise.skipped && exercise.sets.some(set => set.done && !set.warmup && (set.reps > 0 || set.seconds > 0)))) dates.add(workout.date);
  }
  const days = dates.size;
  let level = 0;
  for (let index = 1; index < ranks.length && days >= ranks[index].days; index++) level = index;
  const rank = ranks[level];
  const next = ranks[level + 1] as TrainingRank | undefined;
  return {
    rank, next, level: level + 1, days, xp: days * 100,
    remainingDays: next ? next.days - days : 0,
    progress: next ? (days - rank.days) / (next.days - rank.days) : 1,
  };
}

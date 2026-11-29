import { localDate } from "./domain";
import type { AppData } from "./domain";

export function weeklyChallenges(state: AppData, weekStart: string) {
  const end = new Date(`${weekStart}T12:00:00`);
  end.setDate(end.getDate() + 7);
  const weekEnd = localDate(end);
  const trainingDays = new Set(state.workouts.filter(workout =>
    workout.finishedAt && workout.date >= weekStart && workout.date < weekEnd && workout.exercises.some(exercise =>
      !exercise.skipped && exercise.sets.some(set => set.done && !set.warmup),
    ),
  ).map(workout => workout.date)).size;
  return [
    { id: "training", progress: trainingDays, target: state.profile?.days ?? 0 },
    { id: "food", progress: new Set(state.foodLogs.filter(log => log.date >= weekStart && log.date < weekEnd).map(log => log.date)).size, target: 5 },
    { id: "check-in", progress: Number(state.checkIns.some(checkIn => checkIn.weekStart === weekStart)), target: 1 },
  ].map(challenge => ({ ...challenge, done: challenge.target > 0 && challenge.progress >= challenge.target }));
}

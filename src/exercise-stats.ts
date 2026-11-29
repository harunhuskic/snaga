import type { WorkoutSession, WorkoutSet } from "./domain";

type ExerciseEntry = WorkoutSession["exercises"][number];
export type ExerciseHistorySession = Omit<WorkoutSession, "exercises"> & {
  exercise: ExerciseEntry;
  sets: WorkoutSet[];
};
export type ExerciseTrendPoint = {
  date: string;
  bestLoad: number;
  best1RM: number | null;
  volume: number;
  reps: number;
};

export function estimate1RM(load: number, reps: number): number | null {
  return Number.isFinite(load) && Number.isFinite(reps) && reps >= 1 && reps <= 12
    ? load * (1 + reps / 30)
    : null;
}

export function exerciseHistory(workouts: WorkoutSession[], exerciseId: string): ExerciseHistorySession[] {
  return workouts
    .filter((session) => session.finishedAt)
    .flatMap((session) => {
      const exercise = session.exercises.find((entry) => entry.exerciseId === exerciseId && !entry.skipped);
      if (!exercise) return [];
      const sets = exercise.sets.filter((set) => set.done && !set.warmup);
      return sets.length ? [{ ...session, exercise, sets }] : [];
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt.localeCompare(a.startedAt));
}

export function exerciseTrend(workouts: WorkoutSession[], exerciseId: string): ExerciseTrendPoint[] {
  return exerciseHistory(workouts, exerciseId).map(({ date, sets }) => {
    const loads = sets.map((set) => set.load);
    const estimates = sets.map((set) => estimate1RM(set.load, set.reps)).filter((value): value is number => value !== null);
    return {
      date,
      bestLoad: loads.length ? Math.max(...loads) : 0,
      best1RM: estimates.length ? Math.max(...estimates) : null,
      volume: sets.reduce((total, set) => total + set.load * set.reps, 0),
      reps: sets.reduce((total, set) => total + set.reps, 0),
    };
  }).reverse();
}

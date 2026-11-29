import { localDate } from "./domain";
import type { Preferences, WorkoutSession } from "./domain";
import { exerciseMuscles, muscleNames } from "./muscles";
import type { Muscle } from "./muscles";

export function weeklyVolume(workouts: WorkoutSession[], weekStartDate: string, preferences?: Pick<Preferences, "customExercises"> | null): Record<Muscle, number> {
  const end = new Date(`${weekStartDate}T12:00:00`);
  end.setDate(end.getDate() + 7);
  const weekEnd = localDate(end);
  const volume = Object.fromEntries(Object.keys(muscleNames).map(muscle => [muscle, 0])) as Record<Muscle, number>;
  const customMuscles = new Map(preferences?.customExercises?.map(exercise => [exercise.id, exercise.muscles]));
  for (const workout of workouts) {
    if (!workout.finishedAt || workout.date < weekStartDate || workout.date >= weekEnd) continue;
    for (const exercise of workout.exercises) {
      if (exercise.skipped) continue;
      const sets = exercise.sets.filter(set => set.done && !set.warmup).length;
      for (const muscle of customMuscles.get(exercise.exerciseId) ?? exerciseMuscles[exercise.exerciseId] ?? []) volume[muscle] += sets;
    }
  }
  return volume;
}

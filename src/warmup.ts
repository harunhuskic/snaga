import type { WorkoutSession, WorkoutSet } from "./domain";
import type { Exercise } from "./exercises";
import { emptySet } from "./progression";

type Entry = WorkoutSession["exercises"][number];
type Preparation = Pick<WorkoutSet, "load" | "reps" | "seconds">;

export function suggestedWarmups(exercise: Exercise, entry: Entry): Preparation[] {
  if (
    entry.skipped ||
    entry.convention !== exercise.convention ||
    entry.sets.some((set) => set.warmup) ||
    entry.sets.length >= 30
  ) return [];
  const first = entry.sets.find((set) => !set.warmup);
  if (!first) return [];
  if (exercise.timed) {
    return [{ load: 0, reps: 0, seconds: first.seconds > 0 ? Math.max(1, Math.min(10, Math.floor(first.seconds / 2))) : 10 }];
  }
  if (exercise.equipment === "bodyweight" || exercise.equipment === "bands") {
    return [{ load: 0, reps: first.reps > 0 ? Math.max(1, Math.min(5, Math.floor(first.reps / 2))) : 5, seconds: 0 }];
  }
  if (!Number.isFinite(first.load) || first.load <= 0 || first.load > 1000) return [];
  // Keep the entered convention: per dumbbell, one dumbbell, total bar or displayed machine kg.
  const suggestions = [0.5, 0.7].map((fraction, index) => ({
    load: Math.floor(first.load * fraction * 4) / 4,
    reps: index === 0 ? 8 : 5,
    seconds: 0,
  }));
  return suggestions.filter((set, index) =>
    set.load > 0 && set.load < first.load &&
    (index === 0 || set.load !== suggestions[index - 1].load),
  ).slice(0, 30 - entry.sets.length);
}

export function addSuggestedWarmups(exercise: Exercise, entry: Entry): WorkoutSet[] {
  const suggestions = suggestedWarmups(exercise, entry);
  return suggestions.length
    ? [...suggestions.map((set) => ({ ...emptySet(), ...set, warmup: true })), ...entry.sets]
    : entry.sets;
}

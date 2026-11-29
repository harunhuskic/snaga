import type { WorkoutSession, WorkoutSet } from "./domain";

export function isPersonalRecord(history: WorkoutSession[], exerciseId: string, set: WorkoutSet, timed: boolean) {
  if (!set.done || set.warmup) return false;
  const previous = history.filter(session => session.finishedAt).flatMap(session =>
    session.exercises.filter(entry => !entry.skipped && entry.exerciseId === exerciseId)
      .flatMap(entry => entry.sets.filter(item => item.done && !item.warmup && (timed ? item.seconds > 0 : item.reps > 0))),
  );
  if (!previous.length) return false;
  if (timed) return set.seconds > Math.max(...previous.map(item => item.seconds));
  const bestLoad = Math.max(...previous.map(item => item.load));
  return set.reps > 0 && (set.load > bestLoad ||
    (set.load >= bestLoad && set.reps > Math.max(...previous.filter(item => item.load === bestLoad).map(item => item.reps))));
}

export function calculatePlates(total: number, bar: number) {
  if (!Number.isFinite(total) || !Number.isFinite(bar) || total < bar || bar <= 0 || total > 1000) return null;
  let remaining = (total - bar) / 2;
  const plates: number[] = [];
  for (const plate of [25, 20, 15, 10, 5, 2.5, 1.25]) {
    while (remaining >= plate) {
      plates.push(plate);
      remaining -= plate;
    }
  }
  return { plates, remainder: remaining * 2 };
}

export function sessionHighlights(session: WorkoutSession) {
  const entries = session.exercises.filter(entry => !entry.skipped);
  const sets = entries.flatMap(entry => entry.sets.filter(set => set.done && !set.warmup)
    .map(set => ({ entry, set })));
  const best = sets.reduce<(typeof sets)[number] | null>((best, item) =>
    !best || item.set.load > best.set.load ||
    (item.set.load === best.set.load && item.set.reps > best.set.reps) ? item : best, null);
  return { sets: sets.length, exercises: entries.filter(entry => entry.sets.some(set => set.done && !set.warmup)).length, best };
}

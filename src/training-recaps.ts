import { localDate, today } from "./domain";
import type { Preferences, WorkoutSession } from "./domain";
import { exerciseMuscles, muscleNames } from "./muscles";
import type { Muscle } from "./muscles";

function monday(date: string) {
  const day = new Date(`${date}T12:00:00`);
  day.setDate(day.getDate() - (day.getDay() + 6) % 7);
  return localDate(day);
}
function previousWeek(date: string) {
  const day = new Date(`${date}T12:00:00`);
  day.setDate(day.getDate() - 7);
  return localDate(day);
}
const working = (session: WorkoutSession) => session.exercises.filter(exercise => !exercise.skipped)
  .flatMap(exercise => exercise.sets.filter(set => set.done && !set.warmup).map(set => ({ exercise, set })));

/** Distinct training days meeting the current plan (minimum 1), Mon–Sun.
 * An incomplete current week preserves last week's streak; rest weeks never erase history.
 * Pass 1 for a gentle one-day goal. Future sessions do not count.
 */
export function weekStreak(workouts: WorkoutSession[], plannedDays: number, asOf = today()) {
  const goal = Math.max(1, Math.min(7, Math.floor(plannedDays) || 1));
  const weeks = new Map<string, Set<string>>();
  for (const session of workouts) {
    if (!session.finishedAt || session.date > asOf || !working(session).length) continue;
    const week = monday(session.date);
    if (!weeks.has(week)) weeks.set(week, new Set());
    weeks.get(week)!.add(session.date);
  }
  let week = monday(asOf);
  if ((weeks.get(week)?.size ?? 0) < goal) week = previousWeek(week);
  let streak = 0;
  while ((weeks.get(week)?.size ?? 0) >= goal) {
    streak++;
    week = previousWeek(week);
  }
  return streak;
}

/** Period is YYYY or YYYY-MM. PRs count exercise/session improvements over earlier
 * sessions, not first-ever entries: load then reps, or duration for timed sets.
 * Volume is logged external kg × reps, without guessing bodyweight or per-hand multipliers.
 */
export function periodRecap(workouts: WorkoutSession[], period: string, asOf = today(), preferences?: Pick<Preferences, "customExercises"> | null) {
  const muscles = Object.fromEntries(Object.keys(muscleNames).map(key => [key, 0])) as Record<Muscle, number>;
  const exercises = new Map<string, { id: string; name: string; nameBs: string; sets: number }>();
  const records = new Map<string, { load: number; reps: number; seconds: number }>();
  const customMuscles = new Map(preferences?.customExercises?.map(exercise => [exercise.id, exercise.muscles]));
  const days = new Set<string>();
  let sessions = 0, sets = 0, volume = 0, prs = 0;
  const ordered = workouts.filter(session => session.finishedAt && session.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id));
  for (const session of ordered) {
    const included = session.date.startsWith(period) && /^\d{4}(-\d{2})?$/.test(period);
    const entries = working(session);
    if (included && entries.length) { sessions++; days.add(session.date); }
    const improved = new Set<string>();
    const next = new Map<string, { load: number; reps: number; seconds: number }>();
    for (const { exercise, set } of entries) {
      if (included) {
        sets++;
        volume += set.load * set.reps;
        const entry = exercises.get(exercise.exerciseId) ?? { id: exercise.exerciseId, name: exercise.name, nameBs: exercise.nameBs, sets: 0 };
        entry.sets++;
        exercises.set(entry.id, entry);
        for (const muscle of customMuscles.get(exercise.exerciseId) ?? exerciseMuscles[exercise.exerciseId] ?? []) muscles[muscle]++;
      }
      if (set.reps <= 0 && set.seconds <= 0) continue;
      const key = `${exercise.exerciseId}:${set.seconds > 0 && set.reps === 0 ? "timed" : "reps"}`;
      const better = (old: { load: number; reps: number; seconds: number }) => key.endsWith(":timed")
        ? set.seconds > old.seconds : set.load > old.load || (set.load === old.load && set.reps > old.reps);
      const previous = records.get(key);
      if (included && previous && better(previous)) improved.add(exercise.exerciseId);
      const best = next.get(key) ?? previous;
      if (!best || better(best)) next.set(key, { load: set.load, reps: set.reps, seconds: set.seconds });
    }
    for (const [key, best] of next) records.set(key, best);
    prs += improved.size;
  }
  const topMuscle = (Object.keys(muscles) as Muscle[]).filter(muscle => muscles[muscle] > 0)
    .sort((a, b) => muscles[b] - muscles[a] || a.localeCompare(b))[0] ?? null;
  return { trainingDays: days.size, workouts: sessions, workingSets: sets, volume, prs, topMuscle,
    topExercises: [...exercises.values()].sort((a, b) => b.sets - a.sets || a.id.localeCompare(b.id)).slice(0, 3) };
}

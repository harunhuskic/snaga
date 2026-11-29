import { routineSchema, sessionSchema, today, uid, type Lang, type Preferences, type Routine, type WorkoutSession } from "./domain";
import { allExercises, type Exercise, type ProgramExercise } from "./exercises";
import { emptySet, nextProposal, targetFor } from "./progression";

type Grouped = { group?: string };
export function toggleExerciseLink<T extends Grouped>(entries: T[], index: number): T[] {
  if (index < 0 || index >= entries.length - 1) return entries;
  const links = entries.slice(0, -1).map((entry, i) => !!entry.group && entry.group === entries[i + 1].group);
  links[index] = !links[index];
  let group: string | undefined;
  return entries.map((entry, i) => {
    if (!links[i - 1]) group = links[i] ? uid() : undefined;
    return { ...entry, group };
  });
}

export function groupSize(entries: Grouped[], index: number): number {
  const group = entries[index]?.group;
  if (!group) return 1;
  let first = index, last = index;
  while (first > 0 && entries[first - 1].group === group) first--;
  while (last + 1 < entries.length && entries[last + 1].group === group) last++;
  return last - first + 1;
}

export function shouldStartGroupRest(entries: WorkoutSession["exercises"], index: number, setId: string): boolean {
  const entry = entries[index];
  const work = entry.sets.filter(set => !set.warmup);
  const round = work.findIndex(set => set.id === setId);
  if (entry.skipped || round < 0 || !work[round].done) return false;
  if (!entry.group) return true;
  let first = index, last = index;
  while (first > 0 && entries[first - 1].group === entry.group) first--;
  while (last + 1 < entries.length && entries[last + 1].group === entry.group) last++;
  return entries.slice(first, last + 1).every(item => {
    const set = item.sets.filter(set => !set.warmup)[round];
    return item.skipped || !set || set.done;
  });
}

export function defaultPrescription(exercise: Exercise): Routine["exercises"][number] {
  return { exerciseId: exercise.id, sets: 3, min: exercise.timed ? 20 : 8, max: exercise.timed ? 40 : 12, rest: 90 };
}

export function routinePlan(entry: Routine["exercises"][number], exercise: Exercise): ProgramExercise {
  return { ...entry, exercise, rir: 3 };
}

export function routineSession(routine: Routine, preferences: Preferences | null, workouts: WorkoutSession[], location: WorkoutSession["location"], increment = 2.5, lang: Lang = "en"): WorkoutSession {
  const parsed = routineSchema.parse(routine);
  const catalogue = allExercises(preferences);
  return sessionSchema.parse({
    id: uid(), date: today(), title: parsed.name, routineId: parsed.id, location,
    startedAt: new Date().toISOString(), finishedAt: null, notes: "", restUntil: null,
    exercises: parsed.exercises.map(entry => {
      const exercise = catalogue.find(item => item.id === entry.exerciseId);
      if (!exercise) throw new Error(lang === "bs" ? "Vježba iz rutine više nije dostupna. Uredite rutinu." : "A routine exercise is no longer available. Edit the routine.");
      const plan = routinePlan(entry, exercise);
      return { exerciseId: exercise.id, name: exercise.name, nameBs: exercise.nameBs, convention: exercise.convention,
        target: targetFor(plan), min: entry.min, max: entry.max, rest: entry.rest, group: entry.group,
        sets: nextProposal(workouts, plan, increment, lang).sets, skipped: false };
    }),
  });
}

export function sessionRoutine(session: WorkoutSession, preferences: Preferences | null): Routine {
  const catalogue = allExercises(preferences);
  return routineSchema.parse({
    id: session.routineId ?? uid(), name: session.title,
    exercises: session.exercises.filter(entry => !entry.skipped).map(entry => {
      const exercise = catalogue.find(item => item.id === entry.exerciseId);
      if (!exercise) throw new Error("Exercise unavailable / Vježba nije dostupna");
      const work = entry.sets.filter(set => !set.warmup);
      const values = work.map(set => exercise.timed ? set.seconds : set.reps).filter(value => value > 0);
      const defaults = defaultPrescription(exercise);
      return { ...defaults, sets: Math.max(1, work.length), min: entry.min ?? (values.length ? Math.min(...values) : defaults.min),
        max: entry.max ?? (values.length ? Math.max(...values) : defaults.max), rest: entry.rest ?? 90, group: entry.group };
    }),
  });
}

export function addedExercise(exercise: Exercise): WorkoutSession["exercises"][number] {
  const prescription = defaultPrescription(exercise);
  return { exerciseId: exercise.id, name: exercise.name, nameBs: exercise.nameBs, convention: exercise.convention,
    target: targetFor(routinePlan(prescription, exercise)), min: prescription.min, max: prescription.max, rest: prescription.rest,
    sets: Array.from({ length: prescription.sets }, emptySet), skipped: false };
}

import {
  today,
  uid,
  type Lang,
  type WorkoutSession,
  type WorkoutSet,
} from "./domain";
import type { ProgramExercise } from "./exercises";

type Entry = WorkoutSession["exercises"][number];
export interface Proposal {
  sets: WorkoutSet[];
  explanation: string;
}
export const targetFor = ({ exercise, min, max, rest, rir }: ProgramExercise) =>
  `${min}–${max} ${exercise.timed ? "s" : "reps / pon."} · ${rest}s rest / odmor · ${rir} RIR`;
export const emptySet = (): WorkoutSet => ({
  id: uid(),
  reps: 0,
  load: 0,
  seconds: 0,
  rir: null,
  warmup: false,
  done: false,
});

export function nextProposal(
  sessions: WorkoutSession[],
  plan: ProgramExercise,
  increment = 2.5,
  lang: Lang = "en",
): Proposal {
  const { exercise, sets: count, min, max, rir } = plan;
  const text = (en: string, bs: string) => (lang === "bs" ? bs : en);
  const records = sessions
    .filter((s) => s.finishedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .flatMap((s) => s.exercises.filter((e) => e.exerciseId === exercise.id))
    .slice(0, 2);
  const latest = records[0];
  const comparable = (e: Entry) =>
    !e.skipped &&
    e.convention === exercise.convention &&
    e.target === targetFor(plan);
  if (!latest || !comparable(latest))
    return {
      sets: Array.from({ length: count }, emptySet),
      explanation: text(
        "No comparable completed log. Choose a comfortable starting effort; no load is assumed.",
        "Nema uporedivog završenog dnevnika. Odaberite ugodan početni napor; težina se ne pretpostavlja.",
      ),
    };
  const work = latest.sets.filter((s) => !s.warmup);
  const proposals = Array.from({ length: count }, (_, i) => {
    const set = work[i];
    return set?.done
      ? { ...set, id: uid(), rir: null, done: false, warmup: false }
      : emptySet();
  });
  const complete = (e: Entry) => {
    const group = e.sets.filter((s) => !s.warmup);
    return (
      comparable(e) &&
      group.length === count &&
      group.every(
        (s) =>
          s.done &&
          s.rir !== null &&
          s.rir >= rir &&
          (exercise.timed
            ? s.seconds >= min && s.reps === 0 && s.load === 0
            : s.reps >= min && s.seconds === 0),
      ) &&
      group.every((s) => s.load === group[0].load)
    );
  };
  const weighted =
    !exercise.timed &&
    ["dumbbells", "barbell", "machines"].includes(exercise.equipment);
  const validLoad = weighted
    ? work.every((s) => s.load > 0)
    : work.every((s) => s.load === 0);
  const previous = records[1];
  const consistent =
    !previous ||
    (complete(previous) &&
      previous.sets
        .filter((s) => !s.warmup)
        .every(
          (s, i) =>
            s.load === work[i]?.load &&
            (exercise.timed
              ? work[i].seconds >= s.seconds
              : work[i].reps >= s.reps),
        ));
  if (!complete(latest) || !validLoad || !consistent)
    return {
      sets: proposals,
      explanation: text(
        "Repeat completed values only: partial work, changing loads, unknown effort or fatigue does not justify an increase. Edit down if recovery is poor.",
        "Ponovite samo završene vrijednosti: nepotpun rad, promjenjiva težina, nepoznat napor ili umor ne opravdavaju povećanje. Smanjite ako oporavak nije dobar.",
      ),
    };
  const atTop = (e: Entry) =>
    e.sets
      .filter((s) => !s.warmup)
      .every((s) => (exercise.timed ? s.seconds : s.reps) >= max);
  if (
    weighted &&
    previous &&
    complete(previous) &&
    atTop(latest) &&
    atTop(previous)
  ) {
    const step =
      Number.isFinite(increment) && increment >= 0.25 && increment <= 20
        ? increment
        : 2.5;
    const delta = exercise.convention.startsWith("kg per dumbbell")
      ? step / 2
      : step;
    const load = Math.round((work[0].load + delta) * 1000) / 1000;
    if (load <= 1000)
      return {
        sets: proposals.map((s) => ({ ...s, reps: min, load })),
        explanation: text(
          `Two complete comparable sessions at the top with ${rir}+ RIR: try ${min} reps at ${load} kg (${delta} kg per logged load; ${step} kg total increase).`,
          `Dva potpuna uporediva treninga na vrhu uz ${rir}+ RIR: pokušajte ${min} ponavljanja sa ${load} kg (${delta} kg po upisanoj težini; ukupno +${step} kg).`,
        ),
      };
  }
  return {
    sets: proposals.map((s) =>
      exercise.timed
        ? { ...s, seconds: Math.min(max, s.seconds + 5), load: 0 }
        : {
            ...s,
            reps: Math.min(max, s.reps + 1),
            load: weighted ? s.load : 0,
          },
    ),
    explanation: text(
      exercise.timed
        ? "Complete work at known effort: try 5 more seconds per set, up to the target. No kg increase."
        : "Complete work at known effort: try one more rep per set, up to the target, with the same load/setup. Load increases need two comparable top-range sessions.",
      exercise.timed
        ? "Potpun rad uz poznat napor: pokušajte još 5 sekundi po seriji, do cilja. Bez povećanja kg."
        : "Potpun rad uz poznat napor: pokušajte još jedno ponavljanje po seriji, do cilja, uz istu težinu/postavku. Povećanje težine traži dva uporediva treninga na vrhu raspona.",
    ),
  };
}

export function repeatWorkout(source: WorkoutSession): WorkoutSession {
  return {
    ...source,
    id: uid(),
    date: today(),
    startedAt: new Date().toISOString(),
    finishedAt: null,
    restUntil: null,
    notes: "",
    exercises: source.exercises.map((e) => ({
      ...e,
      skipped: false,
      sets: e.sets.map((s) => ({ ...s, id: uid(), done: false, rir: null })),
    })),
  };
}

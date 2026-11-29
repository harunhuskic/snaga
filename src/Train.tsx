import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Dumbbell,
  Play,
  Plus,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import {
  type ViewProps,
  type WorkoutSession,
  type WorkoutSet,
  type Routine,
  type CustomExercise,
  type Preferences,
  preferencesSchema,
  sessionSchema,
  tr,
  uid,
  today,
} from "./domain";
import {
  allExercises,
  exerciseName,
  equipmentName,
  availableExercises,
  buildProgram,
  previousExercise,
  type Exercise,
  type ProgramDay,
} from "./exercises";
import WorkoutCalendar from "./WorkoutCalendar";
import MoveDemo from "./MoveDemo";
import Sheet from "./Sheet";
import { useTabIndicator } from "./fluid-ui";
import {
  emptySet,
  nextProposal,
  repeatWorkout,
  targetFor,
} from "./progression";
import { addSuggestedWarmups, suggestedWarmups } from "./warmup";
import { trainingRank } from "./ranks";
import PlateCalculator from "./PlateCalculator";
import SessionRecap, { type RecapData } from "./SessionRecap";
import { isPersonalRecord } from "./training-features";
import RoutineBuilder, { CustomExerciseForm, ExercisePicker } from "./RoutineBuilder";
import { ExerciseHistory } from "./ExerciseHistory";
import { addedExercise, groupSize, routinePlan, routineSession, sessionRoutine, shouldStartGroupRest, toggleExerciseLink } from "./custom-training";
import useWorkoutWakeLock from "./useWorkoutWakeLock";

const newSet = emptySet;
export default function Train({
  state,
  lang,
  save,
  remove,
  notify,
}: ViewProps) {
  const profile = state.profile;
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [tab, setTab] = useState<"plan" | "calendar" | "library" | "history">(
    "plan",
  );
  const tabsNav = useRef<HTMLElement>(null);
  useTabIndicator(tabsNav, tab);
  const [location, setLocation] = useState(profile?.location ?? "home");
  const [query, setQuery] = useState("");
  const [equipment, setEquipment] = useState("all");
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [draft, setDraft] = useState<WorkoutSession | null>(
    () =>
      state.workouts
        .filter((s) => !s.finishedAt)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null,
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [restDuration, setRestDuration] = useState(120);
  const completedRest = useRef<number | null>(null);
  const [prBurst, setPrBurst] = useState<{ name: string } | null>(null);
  const [recap, setRecap] = useState<RecapData | null>(null);
  const [routineEditor, setRoutineEditor] = useState<Routine | null>(null);
  const [addingExercise, setAddingExercise] = useState(false);
  const wakeLock = useWorkoutWakeLock(!!draft && !draft.finishedAt);
  const catalogue = allExercises(state.preferences);
  const preferences: Preferences = state.preferences ?? {
    id: "preferences", trainingReminders: false, weighInReminders: false,
    trainingTime: "18:00", weighInTime: "08:00", weighInDay: 1,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  const savePreferences = async (patch: Partial<Preferences>) => {
    await save("preferences", preferencesSchema.parse({ ...preferences, ...patch }));
  };
  const saveCustom = async (exercise: CustomExercise) => {
    await savePreferences({ customExercises: [...(preferences.customExercises ?? []), exercise] });
  };
  const serial = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(draft);
  latest.current = draft;
  const persist = (session: WorkoutSession) => {
    const operation = serial.current
      .catch(() => {})
      .then(async () => {
        sessionSchema.parse(session);
        await save("workout", session);
      });
    serial.current = operation;
    return operation;
  };
  useEffect(() => {
    if (!draft?.restUntil) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [draft?.restUntil]);
  useEffect(() => {
    const deadline = draft?.restUntil;
    if (!deadline || draft.finishedAt || now < deadline || completedRest.current === deadline) return;
    completedRest.current = deadline;
    navigator.vibrate?.([200, 100, 200]);
  }, [draft?.restUntil, draft?.finishedAt, now]);
  useEffect(() => {
    if (!prBurst) return;
    const timer = window.setTimeout(() => setPrBurst(null), 2500);
    return () => window.clearTimeout(timer);
  }, [prBurst]);
  useEffect(() => {
    if (draft)
      document
        .getElementById("active-session")
        ?.scrollIntoView({ block: "start" });
  }, [draft?.id]);
  if (!profile) return null;
  const program = buildProgram(profile, location);
  const available = availableExercises(profile, draft?.location ?? location, preferences);
  const update = (next: WorkoutSession) => {
    latest.current = next;
    setDraft(next);
    setDirty(true);
    setStatus(t("Saving…", "Spremanje…"));
    void persist(next)
      .then(() => {
        if (latest.current === next) {
          setDirty(false);
          setError("");
          setStatus(t("Saved on this device", "Spremljeno na ovom uređaju"));
        }
      })
      .catch(() => {
        setStatus("");
        setError(
          t(
            "Could not save. Your edits are still here. Retry saving before leaving.",
            "Spremanje nije uspjelo. Izmjene su sačuvane u obrascu. Pokušajte ponovo prije izlaska.",
          ),
        );
      });
  };
  const updateExercise = (
    index: number,
    change: Partial<WorkoutSession["exercises"][number]>,
  ) => {
    if (draft)
      update({
        ...draft,
        exercises: draft.exercises.map((e, i) =>
          i === index ? { ...e, ...change } : e,
        ),
      });
  };
  const updateSet = (
    exerciseIndex: number,
    setId: string,
    change: Partial<WorkoutSet>,
  ) => {
    if (draft)
      updateExercise(exerciseIndex, {
        sets: draft.exercises[exerciseIndex].sets.map((s) => {
          if (s.id !== setId) return s;
          const next = { ...s, ...change };
          return next.reps === 0 && next.seconds === 0
            ? { ...next, done: false }
            : next;
        }),
      });
  };
  const commitSession = async (next: WorkoutSession, message?: string) => {
    setBusy(true);
    if (
      next.finishedAt === null &&
      state.workouts.some((s) => s.id !== next.id && !s.finishedAt)
    ) {
      setError(
        t(
          "Resume or finish your other active session before reopening this one.",
          "Nastavite ili završite drugi aktivni trening prije ponovnog otvaranja ovog.",
        ),
      );
      setBusy(false);
      return;
    }
    try {
      await persist(next);
      setDraft(next);
      setDirty(false);
      setError("");
      setStatus(t("Saved on this device", "Spremljeno na ovom uređaju"));
      if (message) {
        const before = trainingRank(state.workouts);
        const after = trainingRank([...state.workouts.filter(workout => workout.id !== next.id), next]);
        notify(after.level > before.level
          ? `${message} ${t("Rank up", "Novi rang")}: ${after.rank[lang]}!`
          : message);
        if (next.finishedAt && !state.workouts.find(workout => workout.id === next.id)?.finishedAt) {
          setRecap({ session: next, before, after });
        }
      }
    } catch {
      setError(
        t(
          "Could not save. Your session and edits are still here; retry.",
          "Spremanje nije uspjelo. Trening i izmjene su još ovdje; pokušajte ponovo.",
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  const start = async (
    day: ProgramDay,
    selectedLocation = location,
    showPlan = true,
  ): Promise<string | null> => {
    const active =
      (draft && !draft.finishedAt ? draft : null) ??
      state.workouts.find((s) => !s.finishedAt);
    if (active) {
      setDraft(active);
      setTab("plan");
      setError(
        t(
          "Resume or finish the active workout first. The planned session is unchanged.",
          "Prvo nastavite ili završite aktivni trening. Planirani trening ostaje nepromijenjen.",
        ),
      );
      return null;
    }
    const next: WorkoutSession = {
      id: uid(),
      date: today(),
      title: lang === "bs" ? day.nameBs : day.name,
      location: selectedLocation,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      notes: "",
      restUntil: null,
      exercises: day.exercises.map((plan) => ({
        exerciseId: plan.exercise.id,
        name: plan.exercise.name,
        nameBs: plan.exercise.nameBs,
        convention: plan.exercise.convention,
        target: targetFor(plan),
        min: plan.min,
        max: plan.max,
        rest: plan.rest,
        sets: nextProposal(state.workouts, plan, profile.loadIncrement, lang)
          .sets,
        skipped: false,
      })),
    };
    setDraft(next);
    setDirty(true);
    setBusy(true);
    try {
      await persist(next);
      setDirty(false);
      setError("");
      setStatus(
        t(
          "Proposed values only — edit freely and mark each set after doing it.",
          "Samo predložene vrijednosti — slobodno izmijenite i označite seriju tek nakon izvođenja.",
        ),
      );
      if (showPlan) setTab("plan");
      return next.id;
    } catch {
      setError(
        t(
          "Could not save the new workout. Retry saving before leaving.",
          "Novi trening nije spremljen. Ponovite spremanje prije izlaska.",
        ),
      );
      return null;
    } finally {
      setBusy(false);
    }
  };
  const repeat = async (source: WorkoutSession) => {
    const active =
      (draft && !draft.finishedAt ? draft : null) ??
      state.workouts.find((s) => !s.finishedAt);
    if (active) {
      setDraft(active);
      setTab("plan");
      setError(
        t(
          "Finish or resume the active workout before repeating.",
          "Završite ili nastavite aktivni trening prije ponavljanja.",
        ),
      );
      return;
    }
    const compatible = availableExercises(profile, location, preferences);
    const missing = source.exercises.filter(
      (e) =>
        !compatible.some(
          (a) => a.id === e.exerciseId && a.convention === e.convention,
        ),
    );
    const next = repeatWorkout(source);
    next.location = location;
    const adaptations: string[] = [];
    next.exercises = next.exercises.flatMap((entry) => {
      if (
        compatible.some(
          (e) => e.id === entry.exerciseId && e.convention === entry.convention,
        )
      )
        return [entry];
      const original = catalogue.find((e) => e.id === entry.exerciseId);
      const replacement =
        original &&
        compatible.find(
          (e) => e.pattern === original.pattern && e.timed === original.timed,
        );
      adaptations.push(
        `${exerciseName(entry, lang)} → ${replacement ? exerciseName(replacement, lang) : t("omitted — no compatible movement", "izostavljeno — nema kompatibilnog pokreta")}`,
      );
      return replacement
        ? [
            {
              ...entry,
              exerciseId: replacement.id,
              name: replacement.name,
              nameBs: replacement.nameBs,
              convention: replacement.convention,
              target: targetFor({
                exercise: replacement,
                sets: entry.sets.length,
                min: replacement.timed ? 20 : 8,
                max: replacement.timed ? 40 : 12,
                rest: 120,
                rir: 3,
              }),
              min: replacement.timed ? 20 : 8,
              max: replacement.timed ? 40 : 12,
              rest: 120,
              sets: entry.sets.map(() => newSet()),
            },
          ]
        : [];
    });
    if (!next.exercises.length) {
      setError(
        t(
          "No compatible movements. Update equipment or use the current program.",
          "Nema kompatibilnih pokreta. Ažurirajte opremu ili koristite trenutni program.",
        ),
      );
      return;
    }
    if (
      missing.length &&
      !window.confirm(
        `${t("Equipment from this historical workout is unavailable at the selected location. Accept these compatible alternatives? Replacements start blank; omitted movements mean this is not the full historical workout.", "Oprema iz ovog historijskog treninga nije dostupna na odabranoj lokaciji. Prihvatiti ove kompatibilne zamjene? Zamjene počinju prazne; izostavljeni pokreti znače da ovo nije puni historijski trening.")}\n\n${adaptations.join("\n")}`,
      )
    )
      return;
    setDraft(next);
    setDirty(true);
    await commitSession(
      next,
      t(
        "Repeated with proposed values only. No sets are completed.",
        "Ponovljeno samo s predloženim vrijednostima. Nijedna serija nije završena.",
      ),
    );
    setTab("plan");
  };
  const deleteSession = async (session: WorkoutSession) => {
    if (
      !window.confirm(
        t(
          `Delete “${session.title}” (${session.date}) permanently?`,
          `Trajno obrisati „${session.title}” (${session.date})?`,
        ),
      )
    )
      return;
    setBusy(true);
    try {
      await serial.current.catch(() => {});
      await remove("workout", session.id);
      if (draft?.id === session.id) {
        setDirty(false);
        setDraft(null);
      }
      setError("");
    } catch {
      setError(
        t(
          "Could not delete the session. Nothing has been cleared.",
          "Trening nije obrisan. Podaci nisu uklonjeni.",
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  const startRoutine = async (routine: Routine) => {
    const active = (draft && !draft.finishedAt ? draft : null) ?? state.workouts.find(session => !session.finishedAt);
    if (active) {
      setDraft(active);
      setError(t("Resume or finish the active workout first.", "Prvo nastavite ili završite aktivni trening."));
      return;
    }
    try {
      const next = routineSession(routine, preferences, state.workouts, location, profile.loadIncrement, lang);
      setDraft(next);
      setDirty(true);
      setTab("plan");
      await commitSession(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Could not start routine.", "Rutina nije pokrenuta."));
    }
  };
  const editSessionRoutine = () => {
    if (!draft) return;
    try { setRoutineEditor(sessionRoutine(draft, preferences)); }
    catch { setError(t("Add at least one available exercise before saving a routine.", "Dodajte najmanje jednu dostupnu vježbu prije spremanja rutine.")); }
  };
  const rest = draft?.restUntil
    ? Math.max(0, Math.ceil((draft.restUntil - now) / 1000))
    : 0;

  return (
    <div className="stack training-view">
      <div className="training-pr-announcement" role="status" aria-live="polite" aria-atomic="true">
        {prBurst && <div className="training-pr-burst"><strong>{t("NEW PR!", "NOVI REKORD!")}</strong><span>{prBurst.name}</span></div>}
      </div>
      {recap && <SessionRecap data={recap} lang={lang} close={() => setRecap(null)} />}
      <header className="panel-head">
        <div>
          <p className="eyebrow">
            {t("BUILD YOUR STRENGTH", "IZGRADITE SNAGU")}
          </p>
          <h1>{t("Your training.", "Tvoj trening.")}</h1>
          <p className="muted">
            {t(
              "A clear plan. Honest effort. One set at a time.",
              "Jasan plan. Iskren trud. Seriju po seriju.",
            )}
          </p>
        </div>
        <Dumbbell size={36} aria-hidden="true" />
      </header>
      <nav
        ref={tabsNav}
        className="tabs fluid-tabs"
        aria-label={t("Training sections", "Sekcije treninga")}
      >
        {(["plan", "calendar", "library", "history"] as const).map((key) => (
          <button
            key={key}
            className={`chip ${tab === key ? "active" : ""}`}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {key === "plan"
              ? t("Plan", "Plan")
              : key === "calendar"
                ? t("Calendar", "Kalendar")
                : key === "library"
                  ? t("Exercises", "Vježbe")
                  : t("History", "Historija")}
          </button>
        ))}
      </nav>
      {error && (
        <div role="alert" className="error">
          {error}{" "}
          {draft && (
            <button
              className="btn small"
              disabled={busy}
              onClick={() => void commitSession(draft)}
            >
              {t("Retry save", "Ponovi spremanje")}
            </button>
          )}
        </div>
      )}
      {draft && (
        <section
          id="active-session"
          className="panel stack session-panel"
          aria-label={t("Session log", "Dnevnik treninga")}
        >
          <div className="panel-head">
            <div>
              <p className="eyebrow">
                {draft.finishedAt
                  ? t("COMPLETED SESSION", "ZAVRŠEN TRENING")
                  : t("SESSION IN PROGRESS", "TRENING U TOKU")}
              </p>
              <h2>{draft.title}</h2>
              <p className="muted">
                {draft.date} ·{" "}
                {draft.location === "gym"
                  ? t("Gym", "Teretana")
                  : t("Home", "Kuća")}{" "}
                · {t("Loads in kg", "Opterećenje u kg")}
              </p>
            </div>
            <button
              className="icon-btn"
              aria-label={t("Delete this session", "Obriši ovaj trening")}
              disabled={busy}
              onClick={() => void deleteSession(draft)}
            >
              <Trash2 size={18} />
            </button>
          </div>
          {!draft.finishedAt && wakeLock.supported && <label className="row training-wake-lock"><input type="checkbox" checked={wakeLock.enabled} onChange={event => wakeLock.setEnabled(event.target.checked)} />{t("Keep screen on", "Zadržite ekran uključenim")}</label>}
          <div className="session-progress">
            <span>{draft.exercises.filter(entry => !entry.skipped).length} {t("exercises", "vježbi")}</span>
            <strong>{draft.exercises.filter(entry => !entry.skipped).reduce((sum, entry) => sum + entry.sets.filter(set => set.done && !set.warmup).length, 0)} / {draft.exercises.filter(entry => !entry.skipped).reduce((sum, entry) => sum + entry.sets.filter(set => !set.warmup).length, 0)} {t("working sets", "radnih serija")}</strong>
          </div>
          <fieldset
            disabled={busy}
            className="stack"
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            {!draft.finishedAt && (
              <div className="notice row between comic-rest">
                <div>
                  <Timer size={18} aria-hidden="true" />{" "}
                  <strong className="comic-rest-digits" aria-live="off">
                    {draft.restUntil
                      ? rest > 0
                        ? `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`
                        : t("Rest complete", "Odmor završen")
                      : t("Rest timer", "Mjerač odmora")}
                  </strong>
                  <p role="status">{draft.restUntil && rest === 0 ? t("Rest complete", "Odmor završen") : ""}</p>
                  {draft.restUntil && <div className="comic-rest-track" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(1, rest / restDuration)})` }} /></div>}
                  <p className="muted">
                    {t(
                      "Deadline is saved. Keep the app open to see it; no background alerts.",
                      "Vrijeme završetka se sprema. Otvorite aplikaciju da ga vidite; nema upozorenja u pozadini.",
                    )}
                  </p>
                </div>
                <div className="row">
                  {[60, 90, 120].map((seconds) => (
                    <button
                      key={seconds}
                      className="btn small"
                      onClick={() => {
                        setNow(Date.now());
                        setRestDuration(seconds);
                        update({
                          ...draft,
                          restUntil: Date.now() + seconds * 1000,
                        });
                      }}
                    >
                      {seconds}s
                    </button>
                  ))}
                  {draft.restUntil && (
                    <button
                      className="btn small"
                      onClick={() => update({ ...draft, restUntil: null })}
                    >
                      {t("Clear", "Ukloni")}
                    </button>
                  )}
                </div>
              </div>
            )}
            {draft.exercises.map((entry, index) => {
              const exercise = catalogue.find((e) => e.id === entry.exerciseId);
              const previous = previousExercise(
                state.workouts,
                draft,
                entry.exerciseId,
              );
              const plan = buildProgram(profile, draft.location)
                .flatMap(day => day.exercises)
                .find(p => p.exercise.id === entry.exerciseId && p.exercise.convention === entry.convention && targetFor(p) === entry.target)
                ?? (exercise && entry.min !== undefined && entry.max !== undefined && entry.rest !== undefined
                  ? routinePlan({ exerciseId: exercise.id, sets: entry.sets.filter(set => !set.warmup).length, min: entry.min, max: entry.max, rest: entry.rest }, exercise)
                  : undefined);
              const proposal =
                plan &&
                nextProposal(
                  state.workouts.filter(
                    (s) => s.id !== draft.id && s.startedAt < draft.startedAt,
                  ),
                  plan,
                  profile.loadIncrement,
                  lang,
                );
              const warmups = exercise ? suggestedWarmups(exercise, entry) : [];
              return (
                <article
                  className={`stack session-exercise ${groupSize(draft.exercises, index) > 1 ? "training-group" : ""}`}
                  key={`${index}-${entry.exerciseId}`}
                  style={{ opacity: entry.skipped ? 0.6 : 1 }}
                >
                  {groupSize(draft.exercises, index) > 1 && <p className="eyebrow">{groupSize(draft.exercises, index) === 2 ? t("Superset", "Superserija") : t("Circuit", "Kružni trening")} · {t("Rest after the round", "Odmor nakon kruga")}</p>}
                  <div className="row between">
                    <div>
                      <h3>
                        {index + 1}. {exerciseName(entry, lang)}{" "}
                        {entry.skipped && (
                          <span className="badge">
                            {t("Skipped", "Preskočeno")}
                          </span>
                        )}
                      </h3>
                      <p className="muted">{plan
                        ? `${plan.min}–${plan.max} ${plan.exercise.timed ? t("sec", "sek") : t("reps", "ponavljanja")} · ${t("rest", "odmor")} ${plan.rest / 60} min · ${t(`stop ${plan.rir} reps short`, `stanite ${plan.rir} ponavljanja prije otkaza`)}`
                        : entry.target.replace(/(\d+) RIR/g, (_, reps: string) => t(`stop ${reps} reps short`, `stanite ${reps} ponavljanja prije otkaza`))}</p>
                      <small>{entry.convention}</small>
                    </div>
                    {exercise && (
                      <button
                        className="icon-btn"
                        aria-label={t("Exercise technique", "Tehnika vježbe")}
                        onClick={() => setDetail(exercise)}
                      >
                        <BookOpen size={18} />
                      </button>
                    )}
                  </div>
                  {previous && (
                    <p className="notice">
                      {t(
                        "Previous completed session: ",
                        "Prethodni završen trening: ",
                      )}
                      {previous.sets
                        .filter((s) => s.done && !s.warmup)
                        .map((s) =>
                          s.seconds
                            ? `${s.seconds}s`
                            : `${s.reps} × ${s.load}kg`,
                        )
                        .join(" · ")}
                    </p>
                  )}
                  {proposal && !draft.finishedAt && (
                    <p className="notice">
                      {proposal.explanation}{" "}
                      {t(
                        "Values are proposals, not completed work.",
                        "Vrijednosti su prijedlozi, ne završen rad.",
                      )}
                    </p>
                  )}
                  {exercise && !draft.finishedAt && !entry.skipped && (
                    <details className="notice">
                      <summary>{t("Warm-up guidance", "Vodič za zagrijavanje")}</summary>
                      <div className="stack">
                        <p>
                          {t(
                            "Start with 3–5 minutes of easy walking or marching and comfortable joint movements. You should still be able to talk easily.",
                            "Počnite s 3–5 minuta laganog hodanja ili marširanja i ugodnih pokreta zglobova. Trebali biste moći lako razgovarati.",
                          )}
                        </p>
                        <p>
                          {exercise.timed
                            ? t(
                                "Practise a short, easy hold, using more support if needed. Stop well before fatigue; do not test your maximum.",
                                "Probajte kratko, lagano zadržavanje uz dodatni oslonac po potrebi. Stanite prije umora; ne testirajte maksimum.",
                              )
                            : exercise.equipment === "bodyweight"
                              ? t(
                                  "Practise a few easy repetitions with support or a smaller comfortable range if needed. Keep plenty of repetitions in reserve.",
                                  "Probajte nekoliko laganih ponavljanja uz oslonac ili manji ugodan raspon po potrebi. Ostavite dosta ponavljanja u rezervi.",
                                )
                              : exercise.equipment === "bands"
                                ? t(
                                    "Practise a few easy repetitions with a lighter band or less tension. Keep kg at 0 and record the band in session notes.",
                                    "Probajte nekoliko laganih ponavljanja s lakšom trakom ili manjom napetošću. Ostavite kg na 0 i upišite traku u bilješke treninga.",
                                  )
                                : t(
                                    "Suggested loads use about 50% and 70% of your first working-set kg, rounded down. Use the same load convention shown above, not combined dumbbell weight. These are starting points, not equipment guarantees: adjust to available light weights, including the bar, or practise unloaded instead.",
                                    "Predložene težine koriste oko 50% i 70% kg prve radne serije, zaokruženo naniže. Koristite gore navedeni način unosa, ne zbir težina bučica. To su početni prijedlozi, ne garancija dostupne opreme: prilagodite laganim težinama, uključujući šipku, ili vježbajte bez opterećenja.",
                                  )}
                        </p>
                        <p className="muted">
                          {t(
                            "Move comfortably, rest as needed, and stop if you feel pain or dizziness. Edit preparation sets below; mark Done only after doing them. Warm-ups do not count toward working-set progress.",
                            "Krećite se ugodno, odmorite po potrebi i stanite ako osjetite bol ili vrtoglavicu. Prilagodite serije zagrijavanja ispod; označite Gotovo tek nakon izvođenja. Zagrijavanje se ne računa u napredak radnih serija.",
                          )}
                        </p>
                        {entry.sets.some((set) => set.warmup) ? (
                          <p>{t("Warm-up sets are already in this log; adjust them below.", "Serije zagrijavanja su već u dnevniku; prilagodite ih ispod.")}</p>
                        ) : warmups.length > 0 ? (
                          <>
                            <p>
                              {t("Suggested preparation: ", "Predloženo zagrijavanje: ")}
                              {warmups.map((set) => set.seconds
                                ? `${set.seconds}s`
                                : `${set.reps} × ${set.load}kg`).join(" · ")}
                            </p>
                            <button
                              className="btn small"
                              onClick={() => {
                                const current = latest.current?.exercises[index];
                                if (!current || current.exerciseId !== exercise.id) return;
                                const sets = addSuggestedWarmups(exercise, current);
                                if (sets !== current.sets) updateExercise(index, { sets });
                              }}
                            >
                              {t("Add suggested warm-up sets", "Dodaj predložene serije zagrijavanja")}
                            </button>
                          </>
                        ) : (
                          <p>
                            {entry.sets.length >= 30
                              ? t("This exercise has reached the 30-set limit.", "Ova vježba je dostigla ograničenje od 30 serija.")
                              : t(
                                  "Enter a positive first working-set load to see lighter suggestions. If no suitable lighter weight is available, practise easy movements and log a warm-up manually with Add set.",
                                  "Unesite pozitivno opterećenje prve radne serije za lakše prijedloge. Ako nema prikladne lakše težine, probajte lagane pokrete i ručno dodajte zagrijavanje kroz Dodaj seriju.",
                                )}
                          </p>
                        )}
                      </div>
                    </details>
                  )}
                  {exercise?.equipment === "barbell" && !entry.skipped && (
                    <PlateCalculator key={`${draft.id}-${entry.exerciseId}`} load={entry.sets.find(set => !set.done && !set.warmup)?.load ?? entry.sets.find(set => !set.warmup)?.load ?? 0} lang={lang} />
                  )}
                  {!entry.skipped && (
                    <div
                      className="table-wrap"
                      tabIndex={0}
                      role="region"
                      aria-label={`${exerciseName(entry, lang)} ${t("sets; scroll horizontally", "serije; pomjerite vodoravno")}`}
                    >
                      <table className="data-table set-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>{t("Reps", "Pon.")}</th>
                            <th>kg</th>
                            <th>{t("Seconds", "Sekunde")}</th>
                            <th>
                              <abbr
                                title={t(
                                  "Reps you could still do with good form; optional (RIR)",
                                  "Ponavljanja koja biste još mogli pravilno izvesti; neobavezno (RIR)",
                                )}
                              >
                                {t("Reps left", "Preostala pon.")}
                              </abbr>
                            </th>
                            <th>{t("Warm-up", "Zagrijavanje")}</th>
                            <th>{t("Set type", "Vrsta serije")}</th>
                            <th>{t("Done", "Gotovo")}</th>
                            <th>
                              <span className="muted">
                                {t("Remove", "Ukloni")}
                              </span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {entry.sets.map((set, setIndex) => (
                            <tr key={set.id}>
                              <td>{setIndex + 1}</td>
                              {(
                                ["reps", "load", "seconds", "rir"] as const
                              ).map((field) => (
                                <td key={field}>
                                  <input
                                    style={{
                                      width: field === "load" ? 80 : 64,
                                    }}
                                    aria-label={`${exerciseName(entry, lang)}, ${t("set", "serija")} ${setIndex + 1}, ${field === "reps" ? t("reps", "ponavljanja") : field === "load" ? "kg" : field === "seconds" ? t("seconds", "sekunde") : "RIR"}`}
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    max={
                                      field === "reps"
                                        ? 500
                                        : field === "load"
                                          ? 1000
                                          : field === "seconds"
                                            ? 7200
                                            : 10
                                    }
                                    step={field === "load" ? "0.25" : 1}
                                    disabled={!!draft.finishedAt}
                                    value={set[field] ?? ""}
                                    onChange={(event) => {
                                      const value = event.target.value;
                                      const numeric = Number(value);
                                      if (
                                        Number.isFinite(numeric) &&
                                        numeric >= 0 &&
                                        numeric <=
                                          (field === "reps"
                                            ? 500
                                            : field === "load"
                                              ? 1000
                                              : field === "seconds"
                                                ? 7200
                                                : 10)
                                      )
                                        updateSet(index, set.id, {
                                          [field]:
                                            field === "rir" && value === ""
                                              ? null
                                              : numeric,
                                        });
                                    }}
                                  />
                                </td>
                              ))}
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={t(
                                    "Warm-up set",
                                    "Serija zagrijavanja",
                                  )}
                                  checked={set.warmup}
                                  disabled={!!draft.finishedAt}
                                  onChange={(e) =>
                                    updateSet(index, set.id, {
                                      warmup: e.target.checked,
                                    })
                                  }
                                />
                              </td>
                              <td><select aria-label={`${exerciseName(entry, lang)}, ${t("set type", "vrsta serije")} ${setIndex + 1}`} disabled={!!draft.finishedAt || set.warmup} value={set.type ?? "normal"} onChange={event => updateSet(index, set.id, { type: event.target.value as NonNullable<WorkoutSet["type"]> })}><option value="normal">{t("Normal", "Normalna")}</option><option value="drop">{t("Drop", "Padajuća")}</option><option value="failure">{t("Failure", "Do otkaza")}</option></select></td>
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={t(
                                    "Set completed",
                                    "Serija završena",
                                  )}
                                  checked={set.done}
                                  disabled={!!draft.finishedAt}
                                  onChange={(e) => {
                                    if (
                                      e.target.checked &&
                                      set.reps === 0 &&
                                      set.seconds === 0
                                    ) {
                                      setError(
                                        t(
                                          "Enter repetitions or seconds before completing a set.",
                                          "Unesite ponavljanja ili sekunde prije završetka serije.",
                                        ),
                                      );
                                      return;
                                    }
                                    setError("");
                                    const done = e.target.checked;
                                    const workingDone = done && !set.warmup;
                                    const record = workingDone && isPersonalRecord(
                                      state.workouts.filter(session => session.id !== draft.id),
                                      entry.exerciseId,
                                      { ...set, done },
                                      exercise?.timed ?? false,
                                    );
                                    // Haptic fires with the tick itself: a light tap for a set, a double beat for a PR.
                                    if (done) navigator.vibrate?.(record ? [18, 60, 28] : 10);
                                    if (record) setPrBurst({ name: exerciseName(entry, lang) });
                                    const seconds = entry.rest ?? plan?.rest ?? 90;
                                    const entries = draft.exercises.map((item, entryIndex) => entryIndex === index
                                      ? { ...item, sets: item.sets.map(itemSet => itemSet.id === set.id ? { ...itemSet, done } : itemSet) }
                                      : item);
                                    const startRest = workingDone && shouldStartGroupRest(entries, index, set.id);
                                    if (startRest) {
                                      setNow(Date.now());
                                      setRestDuration(seconds);
                                    }
                                    update({
                                      ...draft,
                                      restUntil: startRest ? (seconds > 0 ? Date.now() + seconds * 1000 : null) : workingDone ? null : draft.restUntil,
                                      exercises: entries,
                                    });
                                  }}
                                />
                              </td>
                              <td>
                                <button
                                  className="icon-btn"
                                  disabled={!!draft.finishedAt}
                                  aria-label={t("Remove set", "Ukloni seriju")}
                                  onClick={() =>
                                    updateExercise(index, {
                                      sets: entry.sets.filter(
                                        (s) => s.id !== set.id,
                                      ),
                                    })
                                  }
                                >
                                  <X size={16} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {!draft.finishedAt && (
                    <div className="row">
                      <button
                        className="btn small"
                        disabled={entry.sets.length >= 30 || entry.skipped}
                        onClick={() =>
                          updateExercise(index, {
                            sets: [...entry.sets, newSet()],
                          })
                        }
                      >
                        <Plus size={15} />
                        {t("Add set", "Dodaj seriju")}
                      </button>
                      <button
                        className="btn small secondary"
                        onClick={() =>
                          updateExercise(index, { skipped: !entry.skipped })
                        }
                      >
                        {entry.skipped
                          ? t("Restore exercise", "Vrati vježbu")
                          : t("Skip exercise", "Preskoči vježbu")}
                      </button>
                      {index < draft.exercises.length - 1 && <button className={`chip ${entry.group && entry.group === draft.exercises[index + 1].group ? "active" : ""}`} aria-pressed={!!entry.group && entry.group === draft.exercises[index + 1].group} onClick={() => update({ ...draft, restUntil: null, exercises: toggleExerciseLink(draft.exercises, index) })}>{entry.group && entry.group === draft.exercises[index + 1].group ? t("Unlink from next", "Odvojite od sljedeće") : t("Link with next", "Povežite sa sljedećom")}</button>}
                      <button className="btn small secondary" onClick={() => {
                        if (entry.sets.some(set => set.done || set.load || set.reps || set.seconds) && !window.confirm(t("Remove this exercise and its logged sets?", "Ukloniti ovu vježbu i njene zabilježene serije?"))) return;
                        update({ ...draft, restUntil: null, exercises: draft.exercises.filter((_, i) => i !== index).map(item => ({ ...item, group: undefined })) });
                      }}>{t("Remove exercise", "Uklonite vježbu")}</button>
                      {exercise && (
                        <label className="field">
                          {t("Substitute", "Zamijeni")}
                          <select
                            value=""
                            onChange={(event) => {
                              const replacement = catalogue.find(
                                (e) => e.id === event.target.value,
                              );
                              if (!replacement) return;
                              if (
                                entry.sets.some(
                                  (s) =>
                                    s.done || s.load || s.reps || s.seconds,
                                ) &&
                                !window.confirm(
                                  t(
                                    "Replace this exercise and clear its entered sets?",
                                    "Zamijeniti ovu vježbu i ukloniti unesene serije?",
                                  ),
                                )
                              )
                                return;
                              updateExercise(index, {
                                exerciseId: replacement.id,
                                name: replacement.name,
                                nameBs: replacement.nameBs,
                                convention: replacement.convention,
                                skipped: false,
                                sets: entry.sets.map(() => newSet()),
                              });
                            }}
                          >
                            <option value="">
                              {t(
                                "Choose compatible exercise",
                                "Odaberite odgovarajuću vježbu",
                              )}
                            </option>
                            {available
                              .filter(
                                (e) =>
                                  e.pattern === exercise.pattern &&
                                  e.timed === exercise.timed &&
                                  e.id !== exercise.id,
                              )
                              .map((e) => (
                                <option key={e.id} value={e.id}>
                                  {exerciseName(e, lang)}
                                </option>
                              ))}
                          </select>
                        </label>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {!draft.finishedAt && <button className="btn secondary" disabled={draft.exercises.length >= 30} onClick={() => setAddingExercise(true)}><Plus size={16} />{t("Add exercise", "Dodajte vježbu")}</button>}
            {draft.finishedAt && <button className="btn secondary" onClick={editSessionRoutine}>{t("Save as routine", "Spremite kao rutinu")}</button>}
            <label className="field">
              {t("Session notes", "Bilješke treninga")}
              <textarea
                maxLength={3000}
                rows={3}
                disabled={!!draft.finishedAt}
                value={draft.notes}
                onChange={(e) => update({ ...draft, notes: e.target.value })}
                placeholder={t(
                  "Band colour, setup, effort, how you felt…",
                  "Boja trake, postavke, napor, kako ste se osjećali…",
                )}
              />
            </label>
            <div className="row between session-actions">
              <p className="muted" role="status">
                {status || t("Saved session", "Spremljen trening")}
              </p>
              <div className="row">
                {!draft.finishedAt && <button className="btn secondary" onClick={() => {
                  if (dirty) { setError(t("Save changes before closing.", "Spremite izmjene prije zatvaranja.")); return; }
                  setDraft(null);
                }}>{t("Close", "Zatvorite")}</button>}
                <button
                  className="btn secondary"
                  onClick={() => void commitSession(draft)}
                >
                  {t("Save now", "Spremi sada")}
                </button>
                {draft.finishedAt ? (
                  <>
                    <button
                      className="btn"
                      onClick={() =>
                        void commitSession(
                          { ...draft, finishedAt: null },
                          t("Session reopened", "Trening ponovo otvoren"),
                        )
                      }
                    >
                      {t("Reopen", "Ponovo otvori")}
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() => {
                        if (dirty) {
                          setError(
                            t(
                              "Save changes before closing.",
                              "Spremite izmjene prije zatvaranja.",
                            ),
                          );
                          return;
                        }
                        setDraft(null);
                      }}
                    >
                      {t("Close", "Zatvori")}
                    </button>
                  </>
                ) : (
                  <button
                    className="btn primary"
                    onClick={() => {
                      if (
                        !draft.exercises.some(
                          (e) =>
                            !e.skipped &&
                            e.sets.some((s) => s.done && !s.warmup),
                        )
                      ) {
                        setError(
                          t(
                            "Complete at least one working set before finishing.",
                            "Završite najmanje jednu radnu seriju prije završetka treninga.",
                          ),
                        );
                        return;
                      }
                      void commitSession(
                        {
                          ...draft,
                          finishedAt: new Date().toISOString(),
                          restUntil: null,
                        },
                        t(
                          "Session finished. Well done.",
                          "Trening završen. Bravo.",
                        ),
                      );
                    }}
                  >
                    {t("Finish session", "Završi trening")}
                  </button>
                )}
              </div>
            </div>
          </fieldset>
        </section>
      )}
      <div hidden={tab !== "calendar"}>
        <WorkoutCalendar
          state={state}
          lang={lang}
          save={save}
          remove={remove}
          notify={notify}
          busy={busy || dirty}
          startDay={async (index, selectedLocation) => {
            const day = buildProgram(profile, selectedLocation)[index];
            return day ? start(day, selectedLocation, false) : null;
          }}
          resume={(session) => {
            if (dirty) {
              setError(
                t(
                  "Save changes before switching.",
                  "Spremite izmjene prije promjene.",
                ),
              );
              return;
            }
            setDraft(session);
            setTab("plan");
          }}
        />
      </div>
      {tab === "plan" && (
        <>
          <div className="program-grid">
            {program.map((day, index) => (
              <section key={index} className="panel stack">
                <div className="row between">
                  <span className="eyebrow">
                    {t("DAY", "DAN")} {index + 1}
                  </span>
                  <span className="badge">
                    ~{day.estimatedMinutes} min · {day.exercises.length}{" "}
                    {t("exercises", "vježbi")}
                  </span>
                </div>
                <h2>{lang === "bs" ? day.nameBs : day.name}</h2>
                <button
                  className={`btn ${index === 0 ? "primary" : "secondary"}`}
                  disabled={busy || (!!draft && !draft.finishedAt)}
                  onClick={() => void start(day)}
                >
                  <Play size={16} />
                  {draft && !draft.finishedAt
                    ? t("Resume session above", "Nastavite trening iznad")
                    : t("Start this session", "Započnite ovaj trening")}
                </button>
                <details className="plan-exercises">
                  <summary>{t("View exercises", "Pogledajte vježbe")}</summary>
                {day.missingPull && (
                  <p className="notice">
                    {t(
                      "No supported pulling equipment. Floor drills are not a substitute for loaded rows or pulldowns. Add dumbbells, an intact band with a safe setup, or gym machines in your profile; this day is incomplete without pulling.",
                      "Nema opreme za povlačenje. Vježbe na podu ne zamjenjuju veslanje ili lat povlačenje. U profil dodajte bučice, neoštećenu traku sa sigurnom postavkom ili sprave; ovaj dan nije potpun bez povlačenja.",
                    )}
                  </p>
                )}
                {day.exercises.map(
                  ({ exercise: e, sets, min, max, rest, rir }) => (
                    <button
                      key={e.id}
                      className="list-item row between"
                      onClick={() => setDetail(e)}
                    >
                      <span>
                        <strong>{exerciseName(e, lang)}</strong>
                        <small className="muted" style={{ display: "block" }}>
                          {sets} {t("sets", "serije")} · {min}–{max}{" "}
                          {e.timed ? t("sec", "sek") : t("reps", "ponavljanja")} · {t("rest", "odmor")} {rest / 60} min · {t(`stop ${rir} reps short`, `stanite ${rir} ponavljanja prije otkaza`)}
                        </small>
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  ),
                )}
                </details>
              </section>
            ))}
          </div>
          <section className="panel stack">
            <div className="panel-head"><div><p className="eyebrow">{t("YOUR WORKOUT, YOUR ORDER", "VAŠ TRENING, VAŠ REDOSLIJED")}</p><h2>{t("My routines", "Moje rutine")}</h2></div></div>
            <div className="row">
              <button className="btn secondary" disabled={busy || dirty || (!!draft && !draft.finishedAt)} onClick={async () => {
                const id = await start({ name: "Empty workout", nameBs: "Prazan trening", exercises: [], missingPull: false, estimatedMinutes: 0 });
                if (id) setAddingExercise(true);
              }}>{t("Start empty workout", "Započnite prazan trening")}</button>
              <button className="btn secondary" onClick={() => setRoutineEditor({ id: uid(), name: "", exercises: [] })}>{t("Create routine", "Kreirajte rutinu")}</button>
            </div>
            {!(preferences.routines?.length) && <p className="muted">{t("Build a repeatable workout, or save one after your session.", "Sastavite trening za ponavljanje ili ga spremite nakon treninga.")}</p>}
            {preferences.routines?.map(routine => <div className="list-item stack" key={routine.id}>
              <div><h3>{routine.name}</h3><p className="muted">{routine.exercises.length} {t("exercises", "vježbi")} · {routine.exercises.reduce((sum, entry) => sum + entry.sets, 0)} {t("sets", "serija")}</p></div>
              <div className="row"><button className="btn secondary" disabled={busy || dirty || (!!draft && !draft.finishedAt)} onClick={() => void startRoutine(routine)}><Play size={16} />{t("Start routine", "Započnite rutinu")}</button><button className="btn small" onClick={() => setRoutineEditor(routine)}>{t("Edit", "Uredite")}</button><button className="btn small secondary" disabled={busy} onClick={async () => {
                if (!window.confirm(t(`Delete routine “${routine.name}”? Your sessions stay saved.`, `Obrisati rutinu „${routine.name}”? Vaši treninzi ostaju spremljeni.`))) return;
                setBusy(true);
                try { await savePreferences({ routines: preferences.routines?.filter(item => item.id !== routine.id) }); }
                catch { setError(t("Could not delete routine. Nothing was removed.", "Rutina nije obrisana. Ništa nije uklonjeno.")); }
                finally { setBusy(false); }
              }}>{t("Delete", "Obrišite")}</button></div>
            </div>)}
          </section>
          <details className="panel plan-settings">
            <summary>{t("Plan settings ⚙", "Postavke plana ⚙")}</summary>
            <div className="stack">
              <div className="row">
                {(["home", "gym"] as const).map((value) => (
                  <button
                    key={value}
                    className={`chip ${location === value ? "active" : ""}`}
                    onClick={() => setLocation(value)}
                  >
                    {value === "gym" ? t("Gym", "Teretana") : t("Home", "Kuća")}
                  </button>
                ))}
              </div>
            <div className="row wrap" role="group" aria-label={t("Plan style", "Vrsta plana")}>
              {(["standard", "ranked"] as const).map(planStyle => (
                <button key={planStyle} className={`chip ${(profile.planStyle ?? "standard") === planStyle ? "active" : ""}`}
                  aria-pressed={(profile.planStyle ?? "standard") === planStyle} disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    void save("profile", { ...profile, planStyle })
                      .then(() => { setError(""); notify(t("Plan style saved. Active sessions are unchanged.", "Vrsta plana spremljena. Aktivni treninzi ostaju nepromijenjeni.")); })
                      .catch(() => setError(t("Could not save plan style.", "Vrsta plana nije spremljena.")))
                      .finally(() => setBusy(false));
                  }}>
                  {planStyle === "ranked" ? t("Top-ranked", "Najbolje rangirane") : t("Standard", "Standardni")}
                </button>
              ))}
            </div>
            <form
              className="row wrap"
              onSubmit={(event) => {
                event.preventDefault();
                const value = Number(
                  new FormData(event.currentTarget).get("increment"),
                );
                if (!Number.isFinite(value) || value < 0.25 || value > 20)
                  return;
                setBusy(true);
                void save("profile", { ...profile, loadIncrement: value })
                  .then(() =>
                    notify(
                      t("Load increment saved", "Povećanje težine spremljeno"),
                    ),
                  )
                  .catch(() =>
                    setError(
                      t(
                        "Could not save the increment.",
                        "Povećanje nije spremljeno.",
                      ),
                    ),
                  )
                  .finally(() => setBusy(false));
              }}
            >
              <label className="field">
                {t(
                  "Available total load increase (kg)",
                  "Dostupno ukupno povećanje (kg)",
                )}
                <input
                  key={profile.loadIncrement}
                  name="increment"
                  type="number"
                  min="0.25"
                  max="20"
                  step="0.25"
                  required
                  defaultValue={profile.loadIncrement ?? 2.5}
                />
              </label>
              <button className="btn secondary" disabled={busy}>
                {t("Save increment", "Spremi povećanje")}
              </button>
              <small>
                {t(
                  "Pairs: half per dumbbell. Single dumbbell, barbell and machine: full increment. No kg increase for bands, bodyweight or timed work.",
                  "Par: pola po bučici. Jedna bučica, šipka i sprava: cijelo povećanje. Bez povećanja kg za trake, vlastitu težinu ili vremenske serije.",
                )}
              </small>
            </form>
            </div>
          </details>
          <details className="panel plan-rules">
            <summary>{t("How this plan works", "Kako ovaj plan funkcionira")} <span aria-hidden="true">ⓘ</span></summary>
            <div className="stack">
              <p>{t("Reps left (RIR) means how many more good repetitions you could do. “Stop 3 reps short” means finish while you could still do 3 with good form.", "Preostala ponavljanja (RIR) označavaju koliko biste pravilnih ponavljanja još mogli izvesti. „Stanite 3 ponavljanja prije otkaza” znači završiti dok biste još mogli pravilno izvesti 3 ponavljanja.")}</p>
            <p>
              {t(
                "Built around your selected equipment, experience and available days. Not a copied coach program. Location does not add equipment: update your profile if your setup changes.",
                "Prema odabranoj opremi, iskustvu i dostupnim danima. Nije kopirani program trenera. Lokacija ne dodaje opremu: ažurirajte profil ako se oprema promijeni.",
              )}
            </p>
            <p className="muted">
              {t(
                "Leave the prescribed good repetitions in reserve (RIR); never force painful movement. Begin with 3 minutes of easy movement, then lighter practice sets for each movement; take longer if you need it. Rest 48 hours before repeating a muscle group where possible. For 5 full-length days, alternate upper/lower order next week. Take a rest day after a 6-day cycle or sooner if needed.",
                "Ostavite propisani broj pravilnih ponavljanja u rezervi (RIR); ne forsirajte bolan pokret. Počnite s 3 minute laganog kretanja, pa lakšim pripremnim serijama za svaki pokret; produžite ako je potrebno. Po mogućnosti odmorite mišićnu grupu 48 sati. Za 5 punih dana naredne sedmice zamijenite redoslijed gornjeg/donjeg dijela. Odmorite nakon ciklusa od 6 dana ili ranije po potrebi.",
              )}
            </p>
            {profile.goals.includes("strength") && (
              <p className="notice">
                {t(
                  "Strength: lower reps and longer rests for supported loaded compound movements, with moderate-rep accessories. Keep 3 reps in reserve during fat loss or as a beginner; otherwise 2.",
                  "Snaga: manje ponavljanja i duži odmori za dostupne višezglobne vježbe s opterećenjem, uz umjerena ponavljanja za pomoćne vježbe. Ostavite 3 ponavljanja u rezervi pri gubitku masnog tkiva ili kao početnik; inače 2.",
                )}
              </p>
            )}
            {profile.goals.includes("muscle") && (
              <p className="notice">
                {t(
                  "Muscle building: progressively increase reps or load when your logs justify it. Most work uses 8–12 reps; selecting strength also lowers rep ranges on loaded compound movements.",
                  "Izgradnja mišića: postepeno povećavajte ponavljanja ili težinu kada to opravdava dnevnik. Većina rada koristi 8–12 ponavljanja; izbor snage smanjuje raspon za višezglobne vježbe s opterećenjem.",
                )}
              </p>
            )}
            {profile.goals.includes("fat") && (
              <p className="notice">
                {t(
                  "Fat loss: resistance training helps preserve strength and muscle. Keep 3 reps in reserve and prioritize recovery. Training cannot choose where fat is lost; results depend on nutrition and consistency.",
                  "Gubitak masnog tkiva: trening otpora pomaže očuvanju snage i mišića. Ostavite 3 ponavljanja u rezervi i dajte prednost oporavku. Trening ne bira mjesto gubitka masnog tkiva; rezultati zavise od prehrane i dosljednosti.",
                )}
              </p>
            )}
            {profile.goals.includes("maintain") && (
              <p className="notice">
                {t(
                  "Weight maintenance keeps estimated calories steady, even with other goals selected. Body composition can change without a lower scale weight; no result is guaranteed.",
                  "Održavanje težine zadržava procijenjene kalorije na nivou održavanja, čak i uz druge ciljeve. Sastav tijela se može promijeniti bez manje težine na vagi; rezultat nije garantovan.",
                )}
              </p>
            )}
            <p className="muted">
              {t(
                "For unilateral exercises, log reps or seconds per side, not the sum. Dumbbell load is per dumbbell, barbell load includes the bar. Band resistance is not comparable kg: log 0 kg and the band/setup in notes. Choose a load that allows the lower end of the range; build reps before adding load. Timed sets use seconds and 0 reps.",
                "Za jednostrane vježbe upisujte ponavljanja ili sekunde po strani, ne zbir. Težina bučice je po jednoj bučici, šipka uključuje vlastitu težinu. Otpor trake nije uporediv s kg: upišite 0 kg i traku/postavke u bilješke. Birajte težinu za donju granicu raspona; povećajte ponavljanja prije težine. Vremenske serije koriste sekunde i 0 ponavljanja.",
              )}
            </p>
            {profile.restrictions && (
              <p className="notice">
                {t("Your restrictions: ", "Vaša ograničenja: ")}
                {profile.restrictions}
                <br />
                {t(
                  "This template does not diagnose or automatically accommodate injuries. Ask a qualified clinician or coach to adapt movements before training.",
                  "Ovaj predložak ne dijagnosticira niti automatski prilagođava povrede. Prije treninga tražite prilagodbu od kvalifikovanog zdravstvenog stručnjaka ili trenera.",
                )}
              </p>
            )}
            {profile.minutes < 30 && (
              <p className="notice">
                {t(
                  "Express sessions: two working sets for 2–3 movements, rotating patterns across your selected days. Estimates include a brief warm-up, practice/setup and prescribed rests; allow extra time if you need more preparation. Do not rush a warm-up to meet the clock.",
                  "Kratki treninzi: dvije radne serije za 2–3 pokreta koji se smjenjuju tokom odabranih dana. Procjene uključuju kratko zagrijavanje, pripremu i propisane odmore; dodajte vrijeme ako vam treba više pripreme. Ne žurite sa zagrijavanjem zbog sata.",
                )}
              </p>
            )}
            </div>
          </details>
        </>
      )}
      {tab === "library" && (
        <section className="panel stack">
          <div className="panel-head">
            <div>
              <h2>{t("Know the movement.", "Upoznajte pokret.")}</h2>
              <p className="muted">
                {catalogue.length}{" "}
                {t("exercises, including your custom movements.", "vježbi, uključujući vaše vlastite pokrete.")}
              </p>
            </div>
          </div>
          <details className="notice"><summary>{t("Create custom exercise", "Kreirajte vlastitu vježbu")}</summary><CustomExerciseForm lang={lang} saveCustom={saveCustom} /></details>
          <div className="form-grid">
            <label className="field">
              {t("Search exercises", "Pretraži vježbe")}
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Name or equipment…", "Naziv ili oprema…")}
              />
            </label>
            <label className="field">
              {t("Equipment filter", "Filter opreme")}
              <select
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
              >
                <option value="all">{t("All equipment", "Sva oprema")}</option>
                {(
                  [
                    "bodyweight",
                    "dumbbells",
                    "barbell",
                    "bands",
                    "machines",
                  ] as const
                ).map((e) => (
                  <option key={e} value={e}>
                    {equipmentName(e, lang)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {catalogue
            .filter(
              (e) =>
                (equipment === "all" || e.equipment === equipment) &&
                `${e.name} ${e.nameBs} ${equipmentName(e.equipment, lang)}`
                  .toLocaleLowerCase()
                  .includes(query.toLocaleLowerCase()),
            )
            .map((e) => (
              <button
                key={e.id}
                className="list-item row between"
                onClick={() => setDetail(e)}
              >
                <span>
                  <strong>{exerciseName(e, lang)}</strong>
                  <small className="muted" style={{ display: "block" }}>
                    {equipmentName(e.equipment, lang)}
                  </small>
                </span>
                <span className="row">
                  {e.tier && (
                    <span className={`tier-badge${e.tier.rank.startsWith("S") ? " top" : ""}`}>
                      {e.tier.rank} {t("tier", "rang")}
                    </span>
                  )}
                  <ChevronRight size={18} />
                </span>
              </button>
            ))}
          {!catalogue.some(
            (e) =>
              (equipment === "all" || e.equipment === equipment) &&
              `${e.name} ${e.nameBs} ${equipmentName(e.equipment, lang)}`
                .toLocaleLowerCase()
                .includes(query.toLocaleLowerCase()),
          ) && (
            <p className="empty">
              {t(
                "No matches. Try another name or equipment filter.",
                "Nema rezultata. Pokušajte drugi naziv ili filter opreme.",
              )}
            </p>
          )}
        </section>
      )}
      {tab === "library" && (
        <section className="panel stack">
          <h3>
            {t("Official technique resources", "Zvanični izvori za tehniku")}
          </h3>
          <p className="muted">
            {t(
              "Selected guides have direct official video links; other exercises use clearly labelled searches. These creators are not affiliated with Snaga.",
              "Odabrani vodiči imaju direktne zvanične videozapise; ostale vježbe koriste jasno označene pretrage. Ovi autori nisu povezani sa Snagom.",
            )}
          </p>
          <div className="row">
            <a
              className="btn secondary"
              href="https://www.youtube.com/playlist?list=PLp4G6oBUcv8yGQifkb4p_ZOoACPnYslx9"
              target="_blank"
              rel="noopener noreferrer"
            >
              Jeff Nippard — Technique Tuesday ↗
            </a>
            <a
              className="btn secondary"
              href="https://www.youtube.com/@JeffNippard"
              target="_blank"
              rel="noopener noreferrer"
            >
              Jeff Nippard — {t("official channel", "zvanični kanal")} ↗
            </a>
            <a
              className="btn secondary"
              href="https://www.youtube.com/@NovakSudarOfficial"
              target="_blank"
              rel="noopener noreferrer"
            >
              Novak Šudar — {t("official channel", "zvanični kanal")} ↗
            </a>
          </div>
        </section>
      )}
      {tab === "history" && (
        <section className="panel stack">
          <h2>{t("Your training, recorded.", "Vaš zabilježeni trening.")}</h2>
          {state.workouts.length === 0 ? (
            <p className="empty">
              {t(
                "No sessions yet. Start a day from your program.",
                "Još nema treninga. Započnite dan iz svog programa.",
              )}
            </p>
          ) : (
            [...state.workouts]
              .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
              .map((session) => (
                <div className="list-item row between" key={session.id}>
                  <div>
                    <strong>{session.title}</strong>
                    <p className="muted">
                      {session.date} ·{" "}
                      {session.finishedAt
                        ? t("Completed", "Završen")
                        : t("In progress", "U toku")}{" "}
                      ·{" "}
                      {session.exercises.reduce(
                        (sum, e) =>
                          sum +
                          (e.skipped
                            ? 0
                            : e.sets.filter((s) => s.done && !s.warmup).length),
                        0,
                      )}{" "}
                      {t("working sets", "radnih serija")}
                    </p>
                  </div>
                  <div className="row">
                    {session.finishedAt && (
                      <button
                        className="btn small secondary"
                        disabled={busy || dirty}
                        onClick={() => void repeat(session)}
                      >
                        {t(
                          "Repeat as new · proposals",
                          "Ponovi kao novi · prijedlozi",
                        )}
                      </button>
                    )}
                    <button
                      className="btn small"
                      disabled={busy}
                      onClick={() => {
                        if (dirty) {
                          setError(
                            t(
                              "Save the open session before switching.",
                              "Spremite otvoreni trening prije promjene.",
                            ),
                          );
                          return;
                        }
                        setDraft(session);
                        setStatus("");
                      }}
                    >
                      {session.finishedAt
                        ? t("View", "Pogledaj")
                        : t("Resume", "Nastavi")}
                    </button>
                    <button
                      className="icon-btn"
                      disabled={busy}
                      aria-label={`${t("Delete", "Obriši")} ${session.title}`}
                      onClick={() => void deleteSession(session)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))
          )}
        </section>
      )}
      {detail && (
        <Sheet
          labelledBy="exercise-title"
          onClose={() => setDetail(null)}
          header={(dismiss) => (
            <div className="panel-head">
              <div>
                <p className="eyebrow">
                  {equipmentName(detail.equipment, lang)}
                </p>
                <h2 id="exercise-title">{exerciseName(detail, lang)}</h2>
              </div>
              <button
                autoFocus
                className="icon-btn"
                aria-label={t("Close guide", "Zatvori vodič")}
                onClick={dismiss}
              >
                <X />
              </button>
            </div>
          )}
        >
            <MoveDemo
              id={detail.id}
              lang={lang}
              name={exerciseName(detail, lang)}
            />
            {detail.id.startsWith("custom:") && <p className="notice">{t("No demo for custom exercises.", "Nema prikaza za vlastite vježbe.")}</p>}
            <ExerciseHistory workouts={state.workouts} exerciseId={detail.id} lang={lang} />
            {detail.tier && (
              <p className="small-text">
                <span className={`tier-badge${detail.tier.rank.startsWith("S") ? " top" : ""}`}>
                  {detail.tier.rank} {t("tier", "rang")}
                </span>{" "}
                {t("Jeff Nippard's ranking in", "Rang Jeffa Nipparda u videu")}{" "}
                <a target="_blank" rel="noopener noreferrer" href={detail.tier.url}>
                  {detail.tier.title} ↗
                </a>
                . {t(
                  "A hypertrophy ranking for most lifters, not a rule for you.",
                  "Rang za rast mišića za većinu vježbača, ne pravilo za vas.",
                )}
              </p>
            )}
            {!detail.auto && (
              <p className="muted small-text">
                {t(
                  "Library extra: included in Top-ranked plans when suitable, or choose Substitute during a session.",
                  "Dodatna vježba: ulazi u najbolje rangirane planove kada odgovara ili odaberite Zamijeni tokom treninga.",
                )}
              </p>
            )}
            <h3>{t("Technique essentials", "Osnove tehnike")}</h3>
            <p>{lang === "bs" ? detail.cueBs : detail.cue}</p>
            <p className="notice">{detail.convention}</p>
            <p>
              {t(
                "Move with control, breathe throughout and use a pain-free range. Stop for sharp pain, dizziness or chest discomfort. Check equipment and machine setup; ask staff if unsure.",
                "Krećite se kontrolisano, dišite i koristite bezbolan opseg. Stanite pri oštrom bolu, vrtoglavici ili nelagodi u prsima. Provjerite opremu i postavke sprava; pitajte osoblje ako niste sigurni.",
              )}
            </p>
            {detail.video && (
              <p className="muted small-text">
                {t("Prefer a real person?", "Više volite stvarnu osobu?")}{" "}
                <a target="_blank" rel="noopener noreferrer" href={detail.video}>
                  {detail.videoCreator} · {detail.videoTitle} ↗
                </a>
                <br />
                {t(
                  "External video; no affiliation. Internet access required.",
                  "Vanjski video; bez povezanosti. Potreban internet.",
                )}
              </p>
            )}
        </Sheet>
      )}
      {addingExercise && draft && !draft.finishedAt && <Sheet labelledBy="add-exercise-title" onClose={() => setAddingExercise(false)} header={dismiss => <div className="panel-head"><h2 id="add-exercise-title">{t("Add exercise", "Dodajte vježbu")}</h2><button className="icon-btn" aria-label={t("Close exercise picker", "Zatvorite izbor vježbi")} onClick={dismiss}><X /></button></div>}>
        <ExercisePicker catalogue={catalogue} lang={lang} saveCustom={saveCustom} onSelect={exercise => { if (draft.exercises.length >= 30) return; update({ ...draft, exercises: [...draft.exercises, addedExercise(exercise)] }); setAddingExercise(false); }} />
      </Sheet>}
      {routineEditor && <RoutineBuilder initial={routineEditor} catalogue={catalogue} lang={lang} saveCustom={saveCustom} onClose={() => setRoutineEditor(null)} onSave={async routine => {
        const routines = preferences.routines ?? [];
        await savePreferences({ routines: routines.some(item => item.id === routine.id) ? routines.map(item => item.id === routine.id ? routine : item) : [...routines, routine] });
        notify(t("Routine saved", "Rutina spremljena"));
      }} />}
    </div>
  );
}
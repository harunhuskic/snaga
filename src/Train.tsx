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
  sessionSchema,
  tr,
  uid,
  today,
} from "./domain";
import {
  exercises,
  exerciseName,
  equipmentName,
  availableExercises,
  buildProgram,
  previousExercise,
  readyToProgress,
  type Exercise,
  type ProgramDay,
} from "./exercises";

const newSet = (): WorkoutSet => ({
  id: uid(),
  reps: 0,
  load: 0,
  seconds: 0,
  rir: null,
  warmup: false,
  done: false,
});
export default function Train({
  state,
  lang,
  save,
  remove,
  notify,
}: ViewProps) {
  const profile = state.profile;
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [tab, setTab] = useState<"plan" | "library" | "history">("plan");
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
    if (!detail) return;
    const previous = document.activeElement;
    const dialog = document.querySelector<HTMLElement>(
      '[aria-labelledby="exercise-title"]',
    );
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialog) return;
      const controls = Array.from(
        dialog.querySelectorAll<HTMLElement>("button, a[href]"),
      );
      const first = controls[0],
        last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [detail]);
  useEffect(() => {
    if (draft)
      document
        .getElementById("active-session")
        ?.scrollIntoView({ block: "start" });
  }, [draft?.id]);
  if (!profile) return null;
  const program = buildProgram(profile, location);
  const available = availableExercises(profile, draft?.location ?? location);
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
      if (message) notify(message);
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
  const start = async (day: ProgramDay) => {
    if (draft && !draft.finishedAt) return;
    const active = state.workouts.find((s) => !s.finishedAt);
    if (active) {
      setDraft(active);
      setDirty(false);
      setTab("plan");
      return;
    }
    const next: WorkoutSession = {
      id: uid(),
      date: today(),
      title: lang === "bs" ? day.nameBs : day.name,
      location,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      notes: "",
      restUntil: null,
      exercises: day.exercises.map(
        ({ exercise: e, sets, min, max, rest, rir }) => ({
          exerciseId: e.id,
          name: e.name,
          nameBs: e.nameBs,
          convention: e.convention,
          target: `${min}–${max} ${e.timed ? "s" : "reps / pon."} · ${rest}s rest / odmor · ${rir} RIR`,
          sets: Array.from({ length: sets }, newSet),
          skipped: false,
        }),
      ),
    };
    setDraft(next);
    setDirty(true);
    await commitSession(next);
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
  const rest = draft?.restUntil
    ? Math.max(0, Math.ceil((draft.restUntil - now) / 1000))
    : 0;

  return (
    <div className="stack training-view">
      <header className="panel-head">
        <div>
          <p className="eyebrow">
            {t("BUILD YOUR STRENGTH", "IZGRADITE SNAGU")}
          </p>
          <h1>{t("Your next good session.", "Vaš sljedeći dobar trening.")}</h1>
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
        className="tabs"
        aria-label={t("Training sections", "Sekcije treninga")}
      >
        {(["plan", "library", "history"] as const).map((key) => (
          <button
            key={key}
            className={`chip ${tab === key ? "active" : ""}`}
            onClick={() => setTab(key)}
          >
            {key === "plan"
              ? t("My program", "Moj program")
              : key === "library"
                ? t("Exercise library", "Biblioteka vježbi")
                : t("Session history", "Historija treninga")}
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
          className="panel stack"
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
          <fieldset
            disabled={busy}
            className="stack"
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            {!draft.finishedAt && (
              <div className="notice row between">
                <div>
                  <Timer size={18} aria-hidden="true" />{" "}
                  <strong aria-live="off">
                    {draft.restUntil
                      ? rest > 0
                        ? `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`
                        : t("Rest complete", "Odmor završen")
                      : t("Rest timer", "Mjerač odmora")}
                  </strong>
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
              const exercise = exercises.find((e) => e.id === entry.exerciseId);
              const previous = previousExercise(
                state.workouts,
                draft,
                entry.exerciseId,
              );
              const maxReps = Number(entry.target.match(/–(\d+)/)?.[1]);
              const progress =
                !!exercise &&
                !exercise.timed &&
                readyToProgress(
                  state.workouts.filter((s) => s.startedAt < draft.startedAt),
                  entry.exerciseId,
                  entry.convention,
                  entry.target,
                  maxReps,
                );
              return (
                <article
                  className="stack session-exercise"
                  key={`${index}-${entry.exerciseId}`}
                  style={{ opacity: entry.skipped ? 0.6 : 1 }}
                >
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
                      <p className="muted">{entry.target}</p>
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
                  {progress && (
                    <p className="notice">
                      {t(
                        "Both last comparable sessions reached the top of the rep range with at least 2 reps in reserve. Consider the smallest available load increase; return to the lower rep target.",
                        "Oba prethodna uporediva treninga dostigla su vrh raspona s najmanje 2 ponavljanja u rezervi. Razmotrite najmanje dostupno povećanje težine; vratite se donjoj granici ponavljanja.",
                      )}
                    </p>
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
                                  "Repetitions in reserve (optional)",
                                  "Ponavljanja u rezervi (neobavezno)",
                                )}
                              >
                                RIR
                              </abbr>
                            </th>
                            <th>{t("Warm-up", "Zagrijavanje")}</th>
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
                                    updateSet(index, set.id, {
                                      done: e.target.checked,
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
                      {exercise && (
                        <label className="field">
                          {t("Substitute", "Zamijeni")}
                          <select
                            value=""
                            onChange={(event) => {
                              const replacement = exercises.find(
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
            <div className="row between">
              <p className="muted" role="status">
                {status || t("Saved session", "Spremljen trening")}
              </p>
              <div className="row">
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
      {tab === "plan" && (
        <>
          <section className="panel stack">
            <div className="panel-head">
              <div>
                <p className="eyebrow">
                  {t("YOUR ORIGINAL SNAGA PLAN", "VAŠ ORIGINALNI SNAGA PLAN")}
                </p>
                <h2>
                  {profile.days}{" "}
                  {t("days. A sustainable rhythm.", "dana. Održiv ritam.")}
                </h2>
              </div>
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
            </div>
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
          </section>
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
                          {sets} × {min}–{max}{" "}
                          {e.timed ? "s" : t("reps", "pon.")} · {rest}s{" "}
                          {t("rest", "odmor")} · {rir} RIR
                        </small>
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  ),
                )}
                <button
                  className="btn primary"
                  disabled={busy || (!!draft && !draft.finishedAt)}
                  onClick={() => void start(day)}
                >
                  <Play size={16} />
                  {draft && !draft.finishedAt
                    ? t("Resume session above", "Nastavite trening iznad")
                    : t("Start this session", "Započni ovaj trening")}
                </button>
              </section>
            ))}
          </div>
        </>
      )}
      {tab === "library" && (
        <section className="panel stack">
          <div className="panel-head">
            <div>
              <h2>{t("Know the movement.", "Upoznajte pokret.")}</h2>
              <p className="muted">
                {exercises.length}{" "}
                {t(
                  "exercise guides with technique cues and labelled video references.",
                  "vodiča za vježbe s uputama za tehniku i označenim videoizvorima.",
                )}
              </p>
            </div>
          </div>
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
          {exercises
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
                <ChevronRight size={18} />
              </button>
            ))}
          {!exercises.some(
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
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetail(null);
          }}
        >
          <section
            className="modal stack"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exercise-title"
            onKeyDown={(e) => {
              if (e.key === "Escape") setDetail(null);
            }}
          >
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
                onClick={() => setDetail(null)}
              >
                <X />
              </button>
            </div>
            <h3>{t("Technique essentials", "Osnove tehnike")}</h3>
            <p>{lang === "bs" ? detail.cueBs : detail.cue}</p>
            <p className="notice">{detail.convention}</p>
            <p>
              {t(
                "Move with control, breathe throughout and use a pain-free range. Stop for sharp pain, dizziness or chest discomfort. Check equipment and machine setup; ask staff if unsure.",
                "Krećite se kontrolisano, dišite i koristite bezbolan opseg. Stanite pri oštrom bolu, vrtoglavici ili nelagodi u prsima. Provjerite opremu i postavke sprava; pitajte osoblje ako niste sigurni.",
              )}
            </p>
            <a
              className="btn secondary"
              target="_blank"
              rel="noopener noreferrer"
              href={detail.video}
            >
              {detail.videoTitle
                ? t(
                    "Watch official technique video",
                    "Pogledaj zvanični video tehnike",
                  )
                : t(
                    "Search YouTube: Jeff Nippard technique",
                    "Pretraži YouTube: Jeff Nippard tehnika",
                  )}{" "}
              ↗
            </a>
            {detail.videoTitle ? (
              <>
                <p className="muted">
                  Jeff Nippard · {detail.videoTitle}
                  <br />
                  {t(
                    "Public official upload; no affiliation or paid content. Internet access required.",
                    "Javna zvanična objava; bez povezanosti ili plaćenog sadržaja. Potreban internet.",
                  )}
                </p>
                {detail.id === "db-rdl" && (
                  <p className="notice">
                    {t(
                      "The video demonstrates a BARBELL Romanian deadlift. The hip hinge applies, but hold dumbbells at your sides as described above; the setup is not identical.",
                      "Video prikazuje rumunsko mrtvo dizanje ŠIPKOM. Pokret iz kukova je primjenjiv, ali bučice držite uz tijelo prema gornjim uputama; postavka nije identična.",
                    )}
                  </p>
                )}
              </>
            ) : (
              <p className="muted">
                {t(
                  "Search results may include other creators. Choose the official Jeff Nippard channel; this is a search reference, not an individually verified video. External video requires internet access.",
                  "Rezultati mogu uključiti druge autore. Odaberite zvanični kanal Jeff Nippard; ovo je referenca pretrage, ne pojedinačno provjeren videozapis. Za video je potreban internet.",
                )}
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

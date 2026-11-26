import { useState } from "react";
import {
  localDate,
  today,
  tr,
  uid,
  type Schedule,
  type ViewProps,
  type WorkoutSession,
} from "./domain";
import { buildProgram } from "./exercises";

export function scheduleStatus(
  schedule: Schedule,
  sessions: WorkoutSession[],
  date = today(),
) {
  const session = sessions.find((s) => s.id === schedule.sessionId);
  return session?.finishedAt
    ? "completed"
    : session
      ? "active"
      : schedule.sessionId
        ? "missing"
        : schedule.date < date
          ? "missed"
          : "planned";
}
export function weekDates(date: string, offset = 0) {
  const start = new Date(`${date}T12:00:00`);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start);
    day.setDate(day.getDate() + i);
    return localDate(day);
  });
}
export function moveSchedule(
  schedule: Schedule,
  date: string,
  dayIndex: number,
  location: Schedule["location"],
  programDays: number,
): Schedule {
  return {
    ...schedule,
    date,
    dayIndex: schedule.sessionId
      ? schedule.dayIndex
      : Math.max(0, Math.min(dayIndex, programDays - 1)),
    location: schedule.sessionId ? schedule.location : location,
  };
}
interface Props extends ViewProps {
  startDay: (
    dayIndex: number,
    location: Schedule["location"],
  ) => Promise<string | null>;
  resume: (session: WorkoutSession) => void;
  busy: boolean;
}
export default function WorkoutCalendar({
  state,
  lang,
  save,
  remove,
  startDay,
  resume,
  busy,
}: Props) {
  const [week, setWeek] = useState(0);
  const [date, setDate] = useState(today());
  const [location, setLocation] = useState<Schedule["location"]>(
    state.profile?.location ?? "home",
  );
  const [dayIndex, setDayIndex] = useState(0);
  const [editing, setEditing] = useState<Schedule | null>(null);
  const [pendingLink, setPendingLink] = useState<Schedule | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const t = (en: string, bs: string) => tr(lang, en, bs);
  if (!state.profile) return null;
  const program = buildProgram(state.profile, location);
  const dates = weekDates(today(), week);
  const act = async (action: () => Promise<void>) => {
    setWorking(true);
    setError("");
    try {
      await action();
    } catch {
      setError(
        t(
          "Could not save. Your entries and workout log are retained; retry.",
          "Spremanje nije uspjelo. Unosi i dnevnik treninga su sačuvani; pokušajte ponovo.",
        ),
      );
    } finally {
      setWorking(false);
    }
  };
  return (
    <section className="panel stack" id="workout-calendar">
      <div className="row between">
        <h2>
          {t("Flexible training calendar", "Fleksibilni kalendar treninga")}
        </h2>
        <div className="row">
          <button className="btn secondary" onClick={() => setWeek(week - 1)}>
            {t("Previous week", "Prethodna sedmica")}
          </button>
          <button className="btn secondary" onClick={() => setWeek(0)}>
            {t("This week", "Ova sedmica")}
          </button>
          <button className="btn secondary" onClick={() => setWeek(week + 1)}>
            {t("Next week", "Sljedeća sedmica")}
          </button>
        </div>
      </div>
      <p>
        {dates[0]} – {dates[6]}
      </p>
      <p className="muted">
        {t(
          "Missed sessions remain movable. Completion comes only from the linked workout, never a calendar checkbox. Moving a plan does not alter its workout log.",
          "Propušteni treninzi ostaju pomjerljivi. Završetak dolazi samo iz povezanog treninga, nikad iz kvačice kalendara. Pomjeranje plana ne mijenja dnevnik treninga.",
        )}
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {pendingLink && (
        <button
          disabled={working}
          className="btn primary"
          onClick={() =>
            void act(async () => {
              await save("schedule", pendingLink);
              setPendingLink(null);
            })
          }
        >
          {t("Retry linking saved workout", "Ponovo poveži spremljeni trening")}
        </button>
      )}
      <fieldset
        disabled={working || busy || !!pendingLink}
        className="stack"
        style={{ border: 0, padding: 0, minWidth: 0 }}
      >
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            void act(async () => {
              await save(
                "schedule",
                moveSchedule(
                  editing ?? {
                    id: uid(),
                    date,
                    location,
                    dayIndex,
                    sessionId: null,
                  },
                  date,
                  dayIndex,
                  location,
                  program.length,
                ),
              );
              setEditing(null);
            });
          }}
        >
          <label className="field">
            {t("Date", "Datum")}
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="field">
            {t("Location", "Lokacija")}
            <select
              disabled={!!editing?.sessionId}
              value={location}
              onChange={(e) =>
                setLocation(e.target.value as Schedule["location"])
              }
            >
              <option value="home">{t("Home", "Kuća")}</option>
              <option value="gym">{t("Gym", "Teretana")}</option>
            </select>
          </label>
          <label className="field">
            {t("Program day", "Dan programa")}
            <select
              disabled={!!editing?.sessionId}
              value={Math.min(dayIndex, program.length - 1)}
              onChange={(e) => setDayIndex(Number(e.target.value))}
            >
              {program.map((day, i) => (
                <option key={i} value={i}>
                  {lang === "bs" ? day.nameBs : day.name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn primary" type="submit">
            {editing
              ? t("Move / update plan", "Pomjeri / izmijeni plan")
              : t("Add planned session", "Dodaj planirani trening")}
          </button>
          {editing && (
            <button
              type="button"
              className="btn secondary"
              onClick={() => setEditing(null)}
            >
              {t("Cancel edit", "Otkaži izmjenu")}
            </button>
          )}
        </form>
        {dates.map((day) => (
          <section className="stack" key={day}>
            <h3>
              {
                (lang === "bs"
                  ? [
                      "Nedjelja",
                      "Ponedjeljak",
                      "Utorak",
                      "Srijeda",
                      "Četvrtak",
                      "Petak",
                      "Subota",
                    ]
                  : [
                      "Sunday",
                      "Monday",
                      "Tuesday",
                      "Wednesday",
                      "Thursday",
                      "Friday",
                      "Saturday",
                    ])[new Date(`${day}T12:00:00`).getDay()]
              }{" "}
              · {day}
            </h3>
            {state.schedules
              .filter((s) => s.date === day)
              .map((schedule) => {
                const status = scheduleStatus(schedule, state.workouts);
                const linked = state.workouts.find(
                  (s) => s.id === schedule.sessionId,
                );
                const plan = buildProgram(state.profile!, schedule.location)[
                  schedule.dayIndex
                ];
                return (
                  <article className="list-item stack" key={schedule.id}>
                    <strong>
                      {plan
                        ? lang === "bs"
                          ? plan.nameBs
                          : plan.name
                        : t(
                            "Program day no longer available",
                            "Dan programa više nije dostupan",
                          )}{" "}
                      ·{" "}
                      {schedule.location === "gym"
                        ? t("Gym", "Teretana")
                        : t("Home", "Kuća")}
                    </strong>
                    <span className="badge">
                      {
                        {
                          completed: t("Completed", "Završen"),
                          active: t("In progress", "U toku"),
                          missing: t(
                            "Linked log deleted",
                            "Povezani dnevnik obrisan",
                          ),
                          missed: t(
                            "Missed — move anytime",
                            "Propušten — pomjerite bilo kada",
                          ),
                          planned: t("Planned", "Planiran"),
                        }[status]
                      }
                    </span>
                    {linked && (
                      <p className="muted">
                        {t("Actual log: ", "Stvarni dnevnik: ")}
                        {linked.title} · {linked.date} ·{" "}
                        {linked.location === "gym"
                          ? t("Gym", "Teretana")
                          : t("Home", "Kuća")}
                      </p>
                    )}
                    <div className="row">
                      <button
                        className="btn secondary"
                        onClick={() => {
                          setEditing(schedule);
                          setDate(schedule.date);
                          setLocation(schedule.location);
                          setDayIndex(schedule.dayIndex);
                        }}
                      >
                        {t("Move / edit", "Pomjeri / izmijeni")}
                      </button>
                      {linked ? (
                        <button
                          className="btn primary"
                          onClick={() => resume(linked)}
                        >
                          {linked.finishedAt
                            ? t("View log", "Pogledaj dnevnik")
                            : t("Resume log", "Nastavi dnevnik")}
                        </button>
                      ) : (
                        !schedule.sessionId && (
                          <button
                            className="btn primary"
                            disabled={!plan}
                            onClick={() =>
                              void act(async () => {
                                const sessionId = await startDay(
                                  schedule.dayIndex,
                                  schedule.location,
                                );
                                if (!sessionId) return;
                                const linkedSchedule = {
                                  ...schedule,
                                  sessionId,
                                };
                                setPendingLink(linkedSchedule);
                                await save("schedule", linkedSchedule);
                                setPendingLink(null);
                              })
                            }
                          >
                            {t("Start selected day", "Započni odabrani dan")}
                          </button>
                        )
                      )}
                      <button
                        className="btn secondary"
                        onClick={() => {
                          if (
                            window.confirm(
                              t(
                                "Remove this calendar entry? Its workout log is kept.",
                                "Ukloniti ovaj unos kalendara? Dnevnik treninga ostaje.",
                              ),
                            )
                          )
                            void act(() => remove("schedule", schedule.id));
                        }}
                      >
                        {t("Remove plan", "Ukloni plan")}
                      </button>
                    </div>
                  </article>
                );
              })}
            {!state.schedules.some((s) => s.date === day) && (
              <p className="muted">
                {t("No planned sessions", "Nema planiranih treninga")}
              </p>
            )}
          </section>
        ))}
      </fieldset>
    </section>
  );
}

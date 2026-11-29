import { useState } from "react";
import { Flame } from "lucide-react";
import { number, today, tr } from "./domain";
import type { Lang, Preferences, WorkoutSession } from "./domain";
import { muscleNames } from "./muscles";
import { periodRecap, weekStreak } from "./training-recaps";

export function WeekStreak({ workouts, plannedDays, lang, compact = false }: { workouts: WorkoutSession[]; plannedDays: number; lang: Lang; compact?: boolean }) {
  const [gentle, setGentle] = useState(false);
  const goal = gentle ? 1 : plannedDays;
  const count = weekStreak(workouts, goal);
  const t = (en: string, bs: string) => tr(lang, en, bs);
  if (compact) return <span className="chip streak-chip" title={t(`Weeks meeting your ${goal}-day plan. The current week can still be in progress.`, `Sedmice s ostvarenim planom od ${goal} dana. Tekuća sedmica još može biti u toku.`)}><Flame size={15} aria-hidden="true" />{count} {t("week streak", "sedmica u nizu")}</span>;
  return <section className="panel stack"><div className="panel-head"><h2>{t("Your weekly rhythm", "Vaš sedmični ritam")}</h2><Flame aria-hidden="true" /></div>
    <strong>{count} {t("weeks in a row", "sedmica u nizu")}</strong>
    <label className="row"><input type="checkbox" checked={gentle} onChange={event => setGentle(event.target.checked)} />{t("Gentle goal: one training day a week", "Blagi cilj: jedan dan treninga sedmično")}</label>
    <p className="muted small-text">{t(`Counts Monday–Sunday weeks with at least ${goal} distinct finished training days. An unfinished current week keeps last week's streak. Rest is welcome; a break never removes your training history. This uses your current plan, not past schedules.`, `Broje se sedmice od ponedjeljka do nedjelje s najmanje ${goal} različitih završenih dana treninga. Tekuća sedmica u toku čuva niz iz prošle sedmice. Odmor je dobrodošao; pauza nikad ne briše vašu historiju. Koristi se trenutni plan, ne raniji rasporedi.`)}</p>
  </section>;
}

export default function Recaps({ workouts, lang, preferences }: { workouts: WorkoutSession[]; lang: Lang; preferences?: Pick<Preferences, "customExercises"> | null }) {
  const [mode, setMode] = useState<"month" | "year">("month");
  const [selectedMonth, setSelectedMonth] = useState(today().slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(today().slice(0, 4));
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const period = mode === "month" ? selectedMonth : selectedYear;
  const recap = periodRecap(workouts, period, today(), preferences);
  const years = [...new Set([today().slice(0, 4), ...workouts.filter(w => w.finishedAt && w.date <= today()).map(w => w.date.slice(0, 4))])].sort().reverse();
  return <section className="panel stack recap-card">
    <div><span className="eyebrow">{t("THE TRAINING REEL", "PREGLED TRENINGA")}</span><h2>{t("Your recap", "Vaš pregled")}</h2></div>
    <div className="row wrap"><label className="field">{t("Period", "Period")}<select value={mode} onChange={e => setMode(e.target.value as "month" | "year")}><option value="month">{t("Month", "Mjesec")}</option><option value="year">{t("Year", "Godina")}</option></select></label>
      {mode === "month" ? <label className="field">{t("Month", "Mjesec")}<input type="month" value={selectedMonth} max={today().slice(0, 7)} onChange={e => setSelectedMonth(e.target.value)} /></label> : <label className="field">{t("Year", "Godina")}<select value={selectedYear} onChange={e => setSelectedYear(e.target.value)}>{years.map(year => <option key={year}>{year}</option>)}</select></label>}
    </div>
    <dl className="recap-stats">{[
      [t("Training days", "Dani treninga"), recap.trainingDays], [t("Workouts", "Treninzi"), recap.workouts],
      [t("Working sets", "Radne serije"), recap.workingSets], [t("Volume · kg", "Volumen · kg"), number(recap.volume, lang)],
      [t("PRs", "Lični rekordi"), recap.prs], [t("Most-trained muscle", "Najčešće trenirani mišić"), recap.topMuscle ? muscleNames[recap.topMuscle][lang === "bs" ? 1 : 0] : "—"],
    ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {recap.volume > 0 && <p className="notice">{t(`That's about ${number(recap.volume / 1500, lang, 1)} cars of 1,500 kg each — added across all your reps, not lifted at once!`, `To je približno ${number(recap.volume / 1500, lang, 1)} automobila od po 1.500 kg — zbir svih ponavljanja, ne podignuto odjednom!`)}</p>}
    <h3>{t("Top exercises · working sets", "Najčešće vježbe · radne serije")}</h3>
    {recap.topExercises.length ? <ol>{recap.topExercises.map(exercise => <li key={exercise.id}>{lang === "bs" ? exercise.nameBs : exercise.name} · {exercise.sets}</li>)}</ol> : <p className="muted">{t("No completed working sets in this period. Your next chapter is waiting.", "Nema završenih radnih serija u ovom periodu. Vaše sljedeće poglavlje vas čeka.")}</p>}
    <p className="muted small-text">{t("Only finished workouts with completed working sets count. Volume = logged kg × reps, without guessed bodyweight or per-hand multipliers. PRs count exercise/session improvements over earlier sessions (load then reps, or duration), not first entries. Ties for most-trained muscle are alphabetical.", "Broje se samo završeni treninzi sa završenim radnim serijama. Volumen = uneseni kg × ponavljanja, bez procjene tjelesne težine ili množenja po ruci. Rekordi broje poboljšanja po vježbi i treningu naspram ranijih treninga (opterećenje pa ponavljanja, ili trajanje), ne prve unose. Izjednačeni mišići poredani su abecedno.")}</p>
  </section>;
}

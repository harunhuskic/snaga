import { useState } from "react";
import { number, tr, type Lang, type WorkoutSession } from "./domain";
import { exerciseHistory, exerciseTrend, estimate1RM } from "./exercise-stats";

type Metric = "oneRM" | "weight" | "volume";
const dateLabel = (date: string, lang: Lang) => new Date(`${date}T00:00:00`).toLocaleDateString(lang === "bs" ? "bs-BA" : "en-GB", { day: "numeric", month: "short", year: "numeric" });

export function ExerciseHistory({ workouts, exerciseId, lang }: { workouts: WorkoutSession[]; exerciseId: string; lang: Lang }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const history = exerciseHistory(workouts, exerciseId);
  const trend = exerciseTrend(workouts, exerciseId);
  const [metric, setMetric] = useState<Metric>("oneRM");
  if (!history.length) return <p className="exercise-history-empty">{t("No completed history for this exercise yet.", "Još nema završenih treninga za ovu vježbu.")}</p>;
  const timed = history[0]?.exercise.convention.startsWith("Seconds") ?? false;
  const allSets = history.flatMap((session) => session.sets.map((set) => ({ set, date: session.date })));
  const peak = (value: (set: typeof allSets[number]["set"]) => number) => allSets.reduce<typeof allSets[number] | null>((best, item) => !best || value(item.set) > value(best.set) ? item : best, null);
  const formatLoad = (value: number) => `${number(value, lang, 1)} kg`;
  const bestWeight = peak((set) => timed ? set.seconds : set.load);
  const bestEstimate = peak((set) => estimate1RM(set.load, set.reps) ?? 0);
  const bestVolume = peak((set) => set.load * set.reps);
  const mostReps = peak((set) => set.reps);
  const records = Array.from({ length: 12 }, (_, i) => i + 1).map((reps) => ({ reps, record: allSets.filter(({ set }) => set.reps === reps).reduce<typeof allSets[number] | null>((best, item) => !best || item.set.load > best.set.load ? item : best, null) })).filter((row) => row.record);
  const values = trend.map((point) => metric === "oneRM" ? point.best1RM ?? 0 : metric === "weight" ? point.bestLoad : point.volume);
  const metricLabel = metric === "oneRM" ? t("Estimated 1RM", "1RM procjena") : metric === "weight" ? t("Best weight", "Najveća težina") : t("Volume", "Volumen");
  const max = Math.max(...values, 1);
  const chartSummary = `${metricLabel}: ${values.length > 1 && values[values.length - 1] > values[0] ? t("increasing", "u porastu") : values.length > 1 && values[values.length - 1] < values[0] ? t("decreasing", "u padu") : t("steady", "stabilno")}, ${values.length} ${t("sessions", "treninga")}.`;
  const points = values.map((value, i) => `${trend.length === 1 ? 50 : 8 + i * 84 / (trend.length - 1)},${92 - value / max * 78}`).join(" ");

  return <section className="exercise-history stack" aria-label={t("Exercise history", "Historija vježbe")}>
    <div className="exercise-history-stats">
      <div><small>{timed ? t("Longest hold", "Najduže zadržavanje") : t("Heaviest weight", "Najveća težina")}</small><strong>{bestWeight ? `${number(timed ? bestWeight.set.seconds : bestWeight.set.load, lang)} ${timed ? "s" : "kg"}` : "—"}</strong>{bestWeight && <time dateTime={bestWeight.date}>{dateLabel(bestWeight.date, lang)}</time>}</div>
      {!timed && <><div><small>{t("Best estimated 1RM", "Najbolja procjena 1RM")}</small><strong>{bestEstimate && estimate1RM(bestEstimate.set.load, bestEstimate.set.reps) !== null ? formatLoad(estimate1RM(bestEstimate.set.load, bestEstimate.set.reps)!) : "—"}</strong>{bestEstimate && <time dateTime={bestEstimate.date}>{dateLabel(bestEstimate.date, lang)}</time>}</div><div><small>{t("Best set volume", "Najveći volumen serije")}</small><strong>{bestVolume ? `${number(bestVolume.set.load * bestVolume.set.reps, lang)} kg` : "—"}</strong>{bestVolume && <time dateTime={bestVolume.date}>{dateLabel(bestVolume.date, lang)}</time>}</div><div><small>{t("Most reps", "Najviše ponavljanja")}</small><strong>{number(mostReps?.set.reps ?? 0, lang)}</strong>{mostReps && <time dateTime={mostReps.date}>{dateLabel(mostReps.date, lang)}</time>}</div></>}
      {timed && <div><small>{t("Total hold time", "Ukupno vrijeme zadržavanja")}</small><strong>{number(allSets.reduce((sum, { set }) => sum + set.seconds, 0), lang)} s</strong></div>}
    </div>
    <div className="exercise-history-chart-head"><h3>{t("Progress", "Napredak")}</h3><label>{t("Chart metric", "Metrika grafikona")}<select value={metric} onChange={(event) => setMetric(event.target.value as Metric)}><option value="oneRM">{t("Est. 1RM", "1RM procjena")}</option><option value="weight">{t("Best weight", "Najveća težina")}</option><option value="volume">{t("Volume", "Volumen")}</option></select></label></div>
    <svg className="exercise-history-chart" viewBox="0 0 100 100" role="img" aria-label={chartSummary}>
      <title>{chartSummary}</title><line x1="5" y1="92" x2="95" y2="92" /><polyline points={points} />{values.map((value, i) => <circle key={`${trend[i].date}-${i}`} cx={trend.length === 1 ? 50 : 8 + i * 84 / (trend.length - 1)} cy={92 - value / max * 78} r="2" />)}
    </svg>
    <details className="exercise-history-data"><summary>{t("View chart data", "Prikaži podatke grafikona")}</summary><table><caption>{metricLabel}</caption><thead><tr><th>{t("Date", "Datum")}</th><th>{metricLabel}</th></tr></thead><tbody>{trend.map((point) => <tr key={point.date}><td>{dateLabel(point.date, lang)}</td><td>{number(metric === "oneRM" ? point.best1RM ?? 0 : metric === "weight" ? point.bestLoad : point.volume, lang, 1)} kg</td></tr>)}</tbody></table></details>
    {!timed && <div><h3>{t("Rep records", "Rekordi po ponavljanjima")}</h3>{records.length ? <table className="exercise-history-records"><thead><tr><th>{t("Reps", "Ponavljanja")}</th><th>{t("Best weight", "Najveća težina")}</th><th>{t("Date", "Datum")}</th></tr></thead><tbody>{records.map(({ reps, record }) => <tr key={reps}><td>{reps}</td><td>{formatLoad(record!.set.load)}</td><td>{dateLabel(record!.date, lang)}</td></tr>)}</tbody></table> : <p>{t("No recorded sets in the 1–12 rep range.", "Nema zabilježenih serija u rasponu 1–12 ponavljanja.")}</p>}</div>}
    <div><h3>{t("History", "Historija")}</h3><ol className="exercise-history-list">{history.map((session) => <li key={session.id}><time dateTime={session.date}>{dateLabel(session.date, lang)}</time><span>{session.sets.map((set, i) => <span key={set.id}>{i > 0 ? " · " : ""}{timed ? `${number(set.seconds, lang)} s` : `${number(set.load, lang, 1)} kg × ${number(set.reps, lang)}`}</span>)}</span></li>)}</ol></div>
  </section>;
}

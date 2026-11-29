import { Trophy } from "lucide-react";
import { localDate, tr } from "./domain";
import type { ViewProps } from "./domain";
import { muscleNames } from "./muscles";
import type { Muscle } from "./muscles";
import { weeklyVolume } from "./volume";
import { weeklyChallenges } from "./challenges";
import MuscleHeatmap from "./MuscleHeatmap";

function currentWeekStart() {
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return localDate(monday);
}

type Props = Pick<ViewProps, "state" | "lang">;

export function WeeklyChallenges({ state, lang, compact = false }: Props & { compact?: boolean }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const challenges = weeklyChallenges(state, currentWeekStart());
  const labels: Record<string, string> = {
    training: t("Complete your planned training days", "Završite planirane dane treninga"),
    food: t("Log food on 5 days", "Unesite hranu tokom 5 dana"),
    "check-in": t("Complete this week’s check-in", "Završite ovosedmični pregled"),
  };
  if (compact) return <section className="today-stamps" aria-label={t("This week's stamps", "Ovosedmični pečati")}>
    {challenges.map(challenge => <div key={challenge.id} className={challenge.done ? "stamp-earned" : ""} title={`${labels[challenge.id]} · ${Math.min(challenge.progress, challenge.target)} / ${challenge.target}`}>
      <Trophy size={21} aria-hidden="true" />
      <span>{challenge.id === "training" ? t("Training", "Trening") : challenge.id === "food" ? t("Food diary", "Dnevnik hrane") : t("Check-in", "Pregled")}</span>
      <small>{challenge.done ? t("Stamped", "Pečat") : t("In progress", "U toku")}</small>
    </div>)}
  </section>;
  return <section className="panel stack weekly-challenges" aria-labelledby="weekly-challenges-title">
    <div className="panel-head">
      <div><span className="eyebrow">{t("THIS WEEK · MON–SUN", "OVA SEDMICA · PON–NED")}</span><h2 id="weekly-challenges-title">{t("Collect your stamps", "Sakupite svoje pečate")}</h2></div>
      <Trophy size={24} aria-hidden="true" />
    </div>
    <ul className="challenge-list">
      {challenges.map(challenge => <li key={challenge.id}>
        <div><strong>{labels[challenge.id]}</strong><p className="muted">{Math.min(challenge.progress, challenge.target)} / {challenge.target} {challenge.id === "check-in" ? t("check-in", "pregled") : t("days", "dana")}</p></div>
        {challenge.done ? <span className="challenge-stamp">{t("STAMPED!", "PEČAT!")}</span> : <span className="challenge-pending">{t("In progress", "U toku")}</span>}
      </li>)}
    </ul>
    <p className="muted small-text">{t("Challenges never reward eating less or training more than planned. Stamps do not change XP or ranks.", "Izazovi nikada ne nagrađuju manji unos hrane ni više treninga od planiranog. Pečati ne mijenjaju XP ni rang.")}</p>
  </section>;
}

export function WeeklyVolume({ state, lang }: Props) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const weekStart = currentWeekStart();
  const volume = weeklyVolume(state.workouts, weekStart, state.preferences);
  const scale = Math.max(30, ...Object.values(volume));
  return <section className="panel stack weekly-volume" id="weekly-volume" aria-labelledby="weekly-volume-title">
    <div><span className="eyebrow">{t("WORKING SETS · MON–SUN", "RADNE SERIJE · PON–NED")} · {weekStart}</span><h2 id="weekly-volume-title">{t("Weekly muscle volume", "Sedmični volumen po mišićima")}</h2></div>
    <p className="muted">{t("10–20 sets per muscle per week: a general hypertrophy guideline from Jeff Nippard-style evidence summaries, not a rule or a personal target. Build gradually within your plan and allow recovery.", "10–20 serija po mišiću sedmično: opća smjernica za hipertrofiju iz pregleda dokaza u stilu Jeffa Nipparda, a ne pravilo ni lični cilj. Napredujte postepeno unutar svog plana i ostavite vrijeme za oporavak.")}</p>
    <p className="small-text">{t("Striped zone = 10–20 sets. Only completed, non-warm-up sets in finished sessions count; each primary muscle gets one set.", "Prugasta zona = 10–20 serija. Broje se samo završene radne serije iz završenih treninga, bez zagrijavanja; svaki primarni mišić dobija jednu seriju.")}</p>
    <MuscleHeatmap volume={volume} lang={lang} />
    <ul className="volume-list">
      {(Object.keys(muscleNames) as Muscle[]).map(muscle => {
        const sets = volume[muscle];
        const status = sets < 10 ? t("build up", "gradite postepeno") : sets <= 20 ? t("in the zone", "u zoni") : t("plenty — recover well", "dovoljno — dobro se oporavite");
        return <li key={muscle}>
          <div className="row between wrap"><strong>{muscleNames[muscle][lang === "bs" ? 1 : 0]}</strong><span>{sets} {t("sets", "serija")} · {status}</span></div>
          <div className="volume-bar" aria-hidden="true"><span className="volume-fill" style={{ width: `${sets / scale * 100}%` }} /><span className="volume-zone" style={{ left: `${10 / scale * 100}%`, width: `${10 / scale * 100}%` }} /></div>
        </li>;
      })}
    </ul>
  </section>;
}

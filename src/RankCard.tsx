import { Check, LockKeyhole, Trophy } from "lucide-react";
import { number, tr, type Lang, type WorkoutSession } from "./domain";
import { ranks, trainingRank } from "./ranks";

function RankBadge({ level }: { level: number }) {
  return <svg className="rank-emblem" viewBox="0 0 120 132" aria-hidden="true">
    <path d="m60 5 48 24-8 65-40 33-40-33-8-65Z" fill="var(--rank-color)" stroke="var(--ink)" strokeWidth="5" strokeLinejoin="round" />
    <path d="m60 16 36 19-6 53-30 25-30-25-6-53Z" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
    <path d="m60 28 8 16 18 3-13 13 3 18-16-9-16 9 3-18-13-13 18-3Z" fill="var(--rank-color)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
    <path d="m42 91 18 10 18-10" fill="none" stroke="var(--ink)" strokeWidth="4" />
    <text x="60" y="90" textAnchor="middle" className="rank-level">{level}</text>
  </svg>;
}

export default function RankCard({ workouts, lang, compact = false }: { workouts: WorkoutSession[]; lang: Lang; compact?: boolean }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const result = trainingRank(workouts);
  const name = result.rank[lang];
  if (compact) return <div className={`rank-mini rank-${result.rank.id}`}>
    <RankBadge level={result.level} />
    <div><strong>{name}</strong><small>{number(result.xp, lang)} XP</small></div>
    <progress max={1} value={result.progress} aria-label={t("Progress to next rank", "Napredak do sljedećeg ranga")} />
  </div>;
  return <section id="training-rank" className={`rank-card panel rank-${result.rank.id}`} aria-label={t("Training rank", "Rang treninga")}>
    <div className="rank-summary">
      <RankBadge level={result.level} />
      <div className="rank-copy">
        <span className="eyebrow">{t("Your training arc", "Tvoj put napretka")} · {t("Rank", "Rang")} {result.level}/{ranks.length}</span>
        <h2>{name}<span className="rank-xp">{number(result.xp, lang)} XP</span></h2>
        <p>{result.next
          ? t(`${result.remainingDays} more training ${result.remainingDays === 1 ? "day" : "days"} to ${result.next.en}.`, `Još ${result.remainingDays} ${result.remainingDays === 1 ? "dan" : "dana"} treninga do ranga ${result.next.bs}.`)
          : t("Legend reached. Keep training at your own pace.", "Dostignut rang Legenda. Nastavi svojim tempom.")}</p>
        <label className="rank-progress-label">{result.next ? t("Progress to next rank", "Napredak do sljedećeg ranga") : t("Highest rank unlocked", "Najviši rang otključan")}
          <progress max={1} value={result.progress} />
        </label>
        <small>{result.next ? `${number((result.days - result.rank.days) * 100, lang)} / ${number((result.next.days - result.rank.days) * 100, lang)} XP` : t("Highest rank unlocked", "Najviši rang otključan")} · {result.days} {t(result.days === 1 ? "training day" : "training days", result.days === 1 ? "dan treninga" : "dana treninga")}</small>
      </div>
    </div>
    <p className="rank-rule">{t("+100 XP per completed training day. Rest days never cost XP. Your journal, not a competition.", "+100 XP po završenom danu treninga. Odmor ne oduzima XP. Tvoj dnevnik, ne takmičenje.")}</p>
    <details className="rank-ladder">
      <summary><Trophy size={17} aria-hidden="true" /> {t("Rank ladder & XP rules", "Rangovi i pravila za XP")}</summary>
      <ol>
        {ranks.map((rank, index) => <li key={rank.id} className={`rank-${rank.id} ${index === result.level - 1 ? "current" : ""}`} aria-current={index === result.level - 1 ? "step" : undefined}>
          <span className="rank-step">{index + 1}</span>
          <span><strong>{rank[lang]}</strong><small>{number(rank.days * 100, lang)} XP · {rank.days} {t("training days", "dana treninga")}</small></span>
          {index < result.level ? <Check size={18} aria-label={t("Unlocked", "Otključano")} /> : <LockKeyhole size={17} aria-label={t("Locked", "Zaključano")} />}
        </li>)}
      </ol>
      <p className="muted">{t("A day counts after finishing a workout with at least one completed working set (repetitions or a timed hold). Warm-ups, skipped exercises, unfinished and future sessions do not count. Multiple workouts on the same date still earn only 100 XP. Ranks reflect self-reported consistency, not strength, health or body composition. XP is recalculated from saved logs: deleting, reopening or correcting a workout can change it. Backup and sync restore ranks with your journal.", "Dan se računa nakon završetka treninga s barem jednom završenom radnom serijom (ponavljanja ili vremensko zadržavanje). Zagrijavanje, preskočene vježbe, nedovršeni i budući treninzi se ne računaju. Više treninga istog datuma i dalje donosi samo 100 XP. Rangovi odražavaju zabilježenu dosljednost, ne snagu, zdravlje ili sastav tijela. XP se računa iz spremljenih unosa: brisanje, ponovno otvaranje ili ispravka treninga ga može promijeniti. Kopije i sinhronizacija vraćaju rang s dnevnikom.")}</p>
    </details>
  </section>;
}

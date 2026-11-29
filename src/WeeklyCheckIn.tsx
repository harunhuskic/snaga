import { useState } from "react";
import { ClipboardCheck, Scale, Ruler, TrendingUp } from "lucide-react";
import { localDate, number, nutrition, today, tr } from "./domain";
import type { ViewProps } from "./domain";
import { weeklyReview } from "./weekly-review";
import { adaptiveTarget, estimateExpenditure } from "./adaptive-energy";

export function ProgressSummary({
  state,
  lang,
}: Pick<ViewProps, "state" | "lang">) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const review = weeklyReview(state, 3, 3);
  const increased = review.strength.filter((s) => s.percent > 1).length;
  return (
    <section className="panel stack">
      <div className="panel-head">
        <div>
          <span className="eyebrow">
            {t("MORE THAN A NUMBER", "VIŠE OD BROJA")}
          </span>
          <h2>{t("Weight, waist & strength", "Težina, struk i snaga")}</h2>
        </div>
        <TrendingUp size={20} />
      </div>
      <p className="muted">
        {review.dates[0]} — {review.dates.at(-1)} ·{" "}
        {t(
          "Comparing the last two completed seven-day periods. A scale alone cannot measure body composition.",
          "Poređenje posljednja dva završena sedmodnevna perioda. Vaga sama ne mjeri sastav tijela.",
        )}
      </p>
      <div className="stats-grid">
        <div className="stat">
          <Scale size={19} />
          <span className="stat-label">
            {t("Weight trend", "Trend težine")}
          </span>
          <strong className="stat-value">
            {review.weightChange === null
              ? "—"
              : `${review.weightChange > 0 ? "+" : ""}${number(review.weightChange, lang, 2)}%`}
          </strong>
          <small className="muted">
            {review.beforeWeight.count} / {review.afterWeight.count}{" "}
            {t("weigh-in days per period", "dana mjerenja po periodu")}
          </small>
        </div>
        <div className="stat">
          <Ruler size={19} />
          <span className="stat-label">
            {t("Average waist change", "Promjena prosječnog struka")}
          </span>
          <strong className="stat-value">
            {review.waistChange === null
              ? "—"
              : `${review.waistChange > 0 ? "+" : ""}${number(review.waistChange, lang, 1)}`}{" "}
            <small>cm</small>
          </strong>
          <small className="muted">
            {t(
              "Same measuring position and conditions.",
              "Isto mjesto mjerenja i isti uslovi.",
            )}
          </small>
        </div>
        <div className="stat">
          <TrendingUp size={19} />
          <span className="stat-label">
            {t("Comparable lifts improved", "Poboljšane uporedive vježbe")}
          </span>
          <strong className="stat-value">
            {increased} / {review.strength.length}
          </strong>
          <small className="muted">
            {t(
              "Estimated strength, not a tested maximum.",
              "Procjena snage, ne testirani maksimum.",
            )}
          </small>
        </div>
      </div>
      {review.waistChange !== null &&
        review.waistChange < 0 &&
        review.strength.some((s) => s.percent >= 0) &&
        review.weightChange !== null &&
        Math.abs(review.weightChange) < 0.25 && (
          <p className="notice">
            {t(
              "A stable weight, smaller waist and stable/improving lifts may be encouraging. They do not prove a specific change in body fat.",
              "Stabilna težina, manji struk i stabilna ili bolja snaga mogu biti dobar znak. Ne dokazuju određenu promjenu masnog tkiva.",
            )}
          </p>
        )}
      {review.strength.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t("Exercise", "Vježba")}</th>
                <th>{t("Earlier week", "Ranija sedmica")}</th>
                <th>{t("Recent week", "Novija sedmica")}</th>
                <th>{t("Estimated change", "Procijenjena promjena")}</th>
              </tr>
            </thead>
            <tbody>
              {review.strength.map((item) => (
                <tr key={item.id}>
                  <td>
                    {lang === "bs" ? item.nameBs : item.name}
                    <small className="muted" style={{ display: "block" }}>
                      {item.convention}
                    </small>
                  </td>
                  <td>
                    {item.before.load} kg × {item.before.reps}
                  </td>
                  <td>
                    {item.after.load} kg × {item.after.reps}
                  </td>
                  <td>
                    {item.percent > 0 ? "+" : ""}
                    {number(item.percent, lang, 1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small-text">
            {t(
              "Epley estimate: load × (1 + reps / 30), working sets of 1–12 reps only. Comparisons require the same exercise and load convention. No cross-exercise comparisons.",
              "Epley procjena: težina × (1 + ponavljanja / 30), samo radne serije od 1–12 ponavljanja. Poređenje zahtijeva istu vježbu i način unosa opterećenja. Različite vježbe se ne porede.",
            )}
          </p>
        </div>
      ) : (
        <p className="empty">
          {t(
            "Log the same weighted exercise in both weeks to compare strength. Bodyweight and band work are not assigned invented kg values.",
            "Zabilježi istu vježbu s opterećenjem u obje sedmice za poređenje. Vlastitoj težini i trakama se ne izmišljaju kilogrami.",
          )}
        </p>
      )}
    </section>
  );
}

export default function WeeklyCheckIn({
  state,
  lang,
  save,
  notify,
}: ViewProps) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekStart = localDate(monday);
  const saved = state.checkIns.find((entry) => entry.weekStart === weekStart);
  const [fatigue, setFatigue] = useState(saved?.fatigue ?? 3),
    [hunger, setHunger] = useState(saved?.hunger ?? 3),
    [notes, setNotes] = useState(saved?.notes ?? "");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const review = weeklyReview(state, fatigue, hunger);
  async function record() {
    if (!state.profile || busy) return;
    setBusy(true);
    setError("");
    try {
      await save("checkIn", {
        id: saved?.id ?? `check-in:${weekStart}`, weekStart,
        reviewedAt: new Date().toISOString(), fatigue, hunger, notes,
        caloriesBefore: review.target?.calories ?? null,
        caloriesSuggested: null, accepted: saved?.accepted ?? false,
      });
      notify(t("Weekly check-in saved", "Sedmični pregled sačuvan"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Could not save. Your notes are still here.", "Spremanje nije uspjelo. Vaše bilješke su još ovdje."));
    } finally { setBusy(false); }
  }
  return (
    <section className="panel stack">
      <div className="panel-head">
        <div>
          <span className="eyebrow">
            {t("A MOMENT TO REFLECT", "TRENUTAK ZA PREGLED")}
          </span>
          <h2>{t("Your weekly check-in", "Tvoj sedmični pregled")}</h2>
        </div>
        <ClipboardCheck size={22} />
      </div>
      <p className="muted">
        {t(
          "Reflect on your recovery and review an optional target estimate below. Nothing changes without your approval.",
          "Razmotrite oporavak i opcionalnu procjenu cilja ispod. Ništa se ne mijenja bez vašeg odobrenja.",
        )}
      </p>
      <div className="form-grid">
        <label className="field">
          {t("Fatigue · 1 low, 5 high", "Umor · 1 nizak, 5 visok")}
          <select value={fatigue} onChange={(e) => setFatigue(+e.target.value)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t("Hunger · 1 low, 5 high", "Glad · 1 niska, 5 visoka")}
          <select value={hunger} onChange={(e) => setHunger(+e.target.value)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row wrap">
        <span className="badge">
          {review.completeDates.length}/14{" "}
          {t("complete food days", "potpunih dana prehrane")}
        </span>
        <span className="badge">
          {review.beforeWeight.count} / {review.afterWeight.count}{" "}
          {t("weigh-in days", "dana mjerenja")}
        </span>
        {review.intake !== null && (
          <span className="badge">
            ≈ {number(review.intake, lang)} kcal/
            {t("complete day", "potpun dan")}
          </span>
        )}
      </div>
      <AdaptiveEnergyCard state={state} lang={lang} save={save} notify={notify} recovery={fatigue >= 4 || hunger >= 4} />
      <label className="field">
        {t("Notes (optional)", "Bilješke (opcionalno)")}
        <textarea
          value={notes}
          maxLength={2000}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="row wrap">
        <button
          className="btn secondary"
          disabled={busy}
          onClick={() => void record()}
        >
          {t("Save check-in", "Sačuvaj pregled")}
        </button>
        <a className="text-button" href="#food">
          {t("Review food diary", "Pregledaj dnevnik hrane")} ↗
        </a>
      </div>
      {state.checkIns.length > 0 && (
        <details>
          <summary>{t("Previous check-ins", "Prethodni pregledi")}</summary>
          {[...state.checkIns]
            .sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt))
            .slice(0, 6)
            .map((entry) => (
              <div className="list-item" key={entry.id}>
                <div>
                  <strong>{entry.weekStart}</strong>
                  <p className="muted">
                    {t("Fatigue", "Umor")} {entry.fatigue}/5 ·{" "}
                    {t("Hunger", "Glad")} {entry.hunger}/5 ·{" "}
                    {entry.accepted
                      ? t("Target applied", "Cilj primijenjen")
                      : t("Review saved", "Pregled sačuvan")}
                  </p>
                  {entry.notes && <p>{entry.notes}</p>}
                </div>
              </div>
            ))}
        </details>
      )}
    </section>
  );
}

export function AdaptiveEnergyCard({
  state, lang, save, notify, recovery = false,
}: Pick<ViewProps, "state" | "lang" | "save" | "notify"> & { recovery?: boolean }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [kept, setKept] = useState(false);
  const date = today();
  const estimate = estimateExpenditure(state.measurements, state.foodLogs, state.dayReviews, date);
  const target = adaptiveTarget(estimate, state.profile, state.checkIns, date);
  const suggested = recovery ? null : target.suggested;
  async function apply() {
    if (!state.profile || suggested === null || busy) return;
    setBusy(true);
    setError("");
    try {
      // Reserve the weekly change before saving, so partial failure cannot cause repeated adjustments.
      await save("checkIn", {
        id: `adaptive:${date}`, weekStart: date, reviewedAt: new Date().toISOString(),
        fatigue: 3, hunger: 3, notes: t("Adaptive expenditure target", "Cilj na osnovu procijenjene potrošnje"),
        caloriesBefore: nutrition(state.profile)?.calories ?? null, caloriesSuggested: suggested, accepted: true,
      });
      await save("profile", { ...state.profile, manualCalories: suggested });
      notify(t("New calorie target saved", "Novi kalorijski cilj sačuvan"));
    } catch {
      setError(t("Saving did not finish. Check your manual target in Settings. To prevent repeated changes, another suggestion may wait seven days.", "Spremanje nije završeno. Provjerite ručni cilj u postavkama. Radi sprečavanja ponovljenih promjena, sljedeći prijedlog može čekati sedam dana."));
    } finally { setBusy(false); }
  }
  return <section className="adaptive-energy stack" aria-label={t("Adaptive calorie target", "Prilagodljivi kalorijski cilj")}>
    <h3>{t("Estimated expenditure", "Procijenjena potrošnja")}</h3>
    {estimate.expenditure !== null ? <>
      <p><strong>≈ {number(estimate.expenditure, lang)} kcal/{t("day", "dan")}</strong> · {t("Confidence:", "Pouzdanost:")} {estimate.confidence === "high" ? t("higher", "viša") : t("moderate", "umjerena")}</p>
      <p className="muted">{t("Uses average intake on confirmed complete days and a smoothed weight trend over the last 28 days. Water changes and logging gaps can affect the estimate; this is not a direct measurement or medical advice.", "Koristi prosječan unos u potvrđenim potpunim danima i izglađeni trend težine tokom posljednjih 28 dana. Promjene vode i propusti u dnevniku mogu utjecati na procjenu; ovo nije direktno mjerenje ni medicinski savjet.")}</p>
    </> : <p className="notice">{t("Not enough data yet.", "Još nema dovoljno podataka.")} {estimate.missing.includes("food") && t("Confirm at least 10 complete food days.", "Potvrdite najmanje 10 potpunih dana prehrane.")} {estimate.missing.includes("weight") && ` ${t("Add at least 3 distinct weigh-in days.", "Dodajte najmanje 3 različita dana mjerenja težine.")}`} {estimate.missing.includes("span") && ` ${t("Weigh-ins must span at least 10 days.", "Mjerenja težine moraju obuhvatati najmanje 10 dana.")}`}</p>}
    <small className="muted">{estimate.completeDays}/28 {t("complete food days", "potpunih dana prehrane")} · {estimate.weighIns} {t("weigh-in days", "dana mjerenja težine")} · {estimate.span} {t("days between first and last", "dana između prvog i posljednjeg mjerenja")}</small>
    {recovery ? <p className="notice">{t("High hunger or fatigue: keep the current target and review recovery first.", "Jaka glad ili umor: zadržite trenutni cilj i prvo razmotrite oporavak.")}</p>
      : target.reason === "ineligible" ? <p className="muted">{t("No adaptive target for this profile. Tracking remains available.", "Za ovaj profil nema prilagodljivog cilja. Praćenje ostaje dostupno.")}</p>
        : target.reason === "recent" ? <p className="notice">{t("A target was applied in the last seven days. Keep collecting data.", "Cilj je primijenjen u posljednjih sedam dana. Nastavite prikupljati podatke.")}</p>
          : target.reason === "floor" ? <p className="notice">{t("No suggestion fits both the safety floor and the weekly change limit. Review your current target with qualified guidance.", "Nijedan prijedlog ne zadovoljava i donju granicu i sedmično ograničenje promjene. Razmotrite trenutni cilj uz stručne smjernice.")}</p>
            : target.reason === "steady" ? <p>{t("Keep the current target.", "Zadržite trenutni cilj.")}</p> : null}
    {suggested !== null && !kept && <>
      <p><strong>{t("Suggested new target:", "Predloženi novi cilj:")} {suggested} kcal/{t("day", "dan")}</strong></p>
      <p className="muted">{t("Based on your selected goal, with a BMR-based floor, a deficit capped at roughly 1% of bodyweight per week, and a maximum change of 150 kcal/day once every seven days. Apply sets your manual calorie target; protein settings stay unchanged.", "Prema vašem odabranom cilju, uz donju granicu zasnovanu na bazalnom metabolizmu, deficit ograničen na približno 1% tjelesne težine sedmično i promjenu do 150 kcal dnevno jednom u sedam dana. Primjena postavlja ručni kalorijski cilj; postavke proteina ostaju nepromijenjene.")}</p>
      <div className="row wrap">
        <button type="button" className="btn primary" disabled={busy} onClick={() => void apply()}>{t("Apply", "Primijeni")}</button>
        <button type="button" className="btn secondary" disabled={busy} onClick={() => setKept(true)}>{t("Keep current", "Zadrži trenutni")}</button>
      </div>
    </>}
    {kept && <p role="status">{t("Current target kept. Nothing changed.", "Trenutni cilj je zadržan. Ništa nije promijenjeno.")}</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}

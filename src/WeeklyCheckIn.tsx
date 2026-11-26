import { useState } from "react";
import { ClipboardCheck, Scale, Ruler, TrendingUp } from "lucide-react";
import { localDate, number, tr } from "./domain";
import type { ViewProps } from "./domain";
import { weeklyReview } from "./weekly-review";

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
  const messages = {
    ineligible: t(
      "No automated calorie change for this profile. Tracking remains available; get individual guidance where appropriate.",
      "Za ovaj profil nema automatske promjene kalorija. Praćenje ostaje dostupno; po potrebi potraži individualni savjet.",
    ),
    "recent-change": t(
      "A target change was accepted within the last seven days. Collect a full week of data before changing it again.",
      "Promjena cilja je prihvaćena u posljednjih sedam dana. Prikupi punu sedmicu podataka prije nove promjene.",
    ),
    incomplete: t(
      "Confirm all food is logged for each of the previous 14 days in Food → Diary. Missing or edited days are not counted as complete, and never count as zero calories.",
      "Potvrdi sve obroke za svaki od prethodnih 14 dana u Hrana → Dnevnik. Dani koji nedostaju ili su izmijenjeni ne smatraju se potpunim i nikada ne znače nula kalorija.",
    ),
    "weigh-ins": t(
      "Add at least three distinct weigh-in days in each seven-day period before reviewing calories.",
      "Dodaj barem tri različita dana mjerenja težine u svakom sedmodnevnom periodu prije pregleda kalorija.",
    ),
    recovery: t(
      "High hunger or fatigue: no automatic adjustment. Review recovery, training load and food quality; seek qualified advice if symptoms persist.",
      "Jaka glad ili umor: nema automatske promjene. Pregledaj oporavak, opterećenje i prehranu; potraži stručni savjet ako tegobe traju.",
    ),
    intake: t(
      "Your complete-day intake differs substantially from the current target. Review logging and the target before changing calories.",
      "Unos u potpunim danima znatno odstupa od trenutnog cilja. Provjeri dnevnik i cilj prije promjene kalorija.",
    ),
    recomposition: t(
      "Weight is fairly stable while waist and comparable strength are encouraging. Keep calories steady for now; these are trends, not a body-fat measurement.",
      "Težina je prilično stabilna, a struk i uporediva snaga pokazuju dobar smjer. Za sada zadrži kalorije; ovo su trendovi, ne mjerenje masnog tkiva.",
    ),
    steady: t(
      "No change suggested. Keep the current target and collect another week of consistent data.",
      "Ne predlaže se promjena. Zadrži trenutni cilj i prikupi još sedmicu dosljednih podataka.",
    ),
    increase: t(
      "Your weight trend is below the selected goal range. Consider a small increase of 100 kcal/day, not a guaranteed correction.",
      "Trend težine je ispod raspona odabranog cilja. Razmotri malo povećanje od 100 kcal dnevno; to nije garantovana korekcija.",
    ),
    decrease: t(
      "Your weight trend is above the selected goal range. Consider a small decrease of 100 kcal/day, not a guaranteed correction.",
      "Trend težine je iznad raspona odabranog cilja. Razmotri malo smanjenje od 100 kcal dnevno; to nije garantovana korekcija.",
    ),
  };
  async function record(accept: boolean) {
    if (!state.profile || busy) return;
    setBusy(true);
    setError("");
    const entry = {
      id: saved?.id ?? `check-in:${weekStart}`,
      weekStart,
      reviewedAt: new Date().toISOString(),
      fatigue,
      hunger,
      notes,
      caloriesBefore: review.target?.calories ?? null,
      caloriesSuggested: review.suggested,
      accepted: saved?.accepted ?? false,
    };
    try {
      await save("checkIn", entry);
      if (accept && review.suggested !== null) {
        await save("profile", {
          ...state.profile,
          manualCalories: review.suggested,
        });
        await save("checkIn", { ...entry, accepted: true });
      }
      notify(
        accept
          ? t("New calorie target saved", "Novi kalorijski cilj sačuvan")
          : t("Weekly check-in saved", "Sedmični pregled sačuvan"),
      );
    } catch (cause) {
      setError(
        t(
          "Could not finish saving. Check your target in Settings before retrying. ",
          "Čuvanje nije završeno. Prije ponovnog pokušaja provjeri cilj u postavkama. ",
        ) + (cause instanceof Error ? cause.message : String(cause)),
      );
    } finally {
      setBusy(false);
    }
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
          "Suggestions use the previous 14 complete days, not today’s unfinished diary. Nothing changes without your approval.",
          "Prijedlozi koriste prethodnih 14 potpunih dana, ne današnji nezavršeni dnevnik. Ništa se ne mijenja bez tvog odobrenja.",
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
      <p className="notice">{messages[review.reason]}</p>
      {review.suggested !== null && (
        <p>
          <strong>
            {review.target?.calories} → {review.suggested} kcal/
            {t("day", "dan")}
          </strong>
          <br />
          <small className="muted">
            {t(
              "Applying this sets an explicit manual calorie target. Protein stays governed by your existing settings.",
              "Primjena postavlja izričit ručni kalorijski cilj. Proteini ostaju određeni postojećim postavkama.",
            )}
          </small>
        </p>
      )}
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
          onClick={() => void record(false)}
        >
          {t("Save check-in", "Sačuvaj pregled")}
        </button>
        {review.suggested !== null && (
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  t(
                    `Apply ${review.suggested} kcal/day to your profile?`,
                    `Primijeniti ${review.suggested} kcal dnevno na profil?`,
                  ),
                )
              )
                void record(true);
            }}
          >
            {t("Apply suggested target", "Primijeni predloženi cilj")}
          </button>
        )}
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

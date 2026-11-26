import { useRef, useState } from "react";
import {
  foodName,
  mealPlanSchema,
  nutrition,
  number,
  recipeFood,
  today,
  tr,
  type MealPlan,
  type ViewProps,
} from "./domain";
import {
  allowedRecipe,
  batchRemaining,
  cookingTime,
  curatedRecipes,
  generateWeek,
  groceryList,
  plannedLog,
  planTotals,
  portionGrams,
  preparedBatch,
  resizedPortion,
  shiftDate,
  unknownAllergies,
} from "./meal-planner";

export default function MealPlanner({
  state,
  lang,
  save,
  remove,
  notify,
}: ViewProps) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const n = (v: number, digits = 0) => number(v, lang, digits);
  const [start, setStart] = useState(today);
  const [error, setError] = useState("");
  const [saving, setBusy] = useState(false);
  const [manualRecipe, setManualRecipe] = useState("");
  const [manualDate, setManualDate] = useState(today);
  const [manualMeal, setManualMeal] = useState<MealPlan["meal"]>("lunch");
  const [manualGrams, setManualGrams] = useState("400");
  const pending = useRef<MealPlan[] | null>(null);
  const manualId = useRef(crypto.randomUUID());
  const lock = useRef(false);
  const pendingBatch = useRef<MealPlan[] | null>(null);
  const busy = saving || pendingBatch.current !== null;
  const recipes = curatedRecipes(state.foods);
  const choices = [...recipes.map((r) => r.recipe), ...state.recipes];
  const plans = state.mealPlans
    .filter((p) => p.date >= start && p.date <= shiftDate(start, 6))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const batches = [...new Map(plans.map((p) => [p.batchId, p])).values()];
  // Batches cooked before this window are already bought, not a new grocery purchase.
  const groceries = groceryList(
    state.mealPlans.filter(
      (p) => p.cookDate >= start && p.cookDate <= shiftDate(start, 6),
    ),
    state.foods,
  );
  const cost = groceries.reduce((sum, item) => sum + (item.cost ?? 0), 0);
  const target = nutrition(state.profile);
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t(
              "Could not save; your plan is retained. Retry.",
              "Spremanje nije uspjelo; plan je zadržan. Pokušajte ponovo.",
            ),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function generate() {
    if (!state.profile) return;
    if (!pending.current) {
      if (
        plans.length &&
        (!plans.every((p) => p.id.startsWith(`plan:${start}:`)) ||
          !window.confirm(
            t(
              "Only fill missing generated slots? Existing entries and portions stay unchanged.",
              "Popuniti samo nedostajuća generisana mjesta? Postojeći unosi i porcije ostaju nepromijenjeni.",
            ),
          ))
      ) {
        setError(
          t(
            "Existing plans were kept. Choose an empty week or edit meals individually.",
            "Postojeći planovi su zadržani. Odaberite praznu sedmicu ili uredite pojedine obroke.",
          ),
        );
        return;
      }
      pending.current = generateWeek(
        start,
        state.profile,
        state.foods,
        state.mealPlans,
      );
      if (!pending.current.length) {
        pending.current = null;
        setError(
          t(
            "No complete recipe selection fits the dietary and allergy filters, or no slots remain. Existing entries stay. Use manual planning after checking ingredients.",
            "Nema potpunog izbora recepata za prehrambene i alergijske filtere ili nema slobodnih mjesta. Postojeći unosi ostaju. Nakon provjere sastojaka planirajte ručno.",
          ),
        );
        return;
      }
    }
    await run(async () => {
      for (const plan of pending.current!)
        if (!state.mealPlans.some((p) => p.id === plan.id))
          await save("mealPlan", plan);
      pending.current = null;
      notify(t("Seven-day plan saved", "Sedmodnevni plan spremljen"));
    });
  }
  async function manualAdd() {
    const recipe = choices.find((r) => r.id === manualRecipe);
    const parsed = mealPlanSchema.safeParse({
      id: `manual:${manualId.current}`,
      date: manualDate,
      meal: manualMeal,
      recipe,
      grams: Number(manualGrams),
      batchId: `manual-batch:${manualId.current}`,
      batchGrams: Math.max(recipe?.cookedGrams ?? 0, Number(manualGrams)),
      cookDate: manualDate,
    });
    if (!parsed.success) {
      setError(
        t(
          "Choose a recipe, date and portion greater than 0 up to 10,000 g.",
          "Odaberite recept, datum i porciju veću od 0 do 10.000 g.",
        ),
      );
      return;
    }
    if (
      !window.confirm(
        t(
          "I checked ingredients, dietary restrictions, allergens and cross-contact. Add this meal?",
          "Provjerio/la sam sastojke, prehrambena ograničenja, alergene i unakrsni kontakt. Dodati obrok?",
        ),
      )
    )
      return;
    await run(async () => {
      await save("mealPlan", parsed.data);
      manualId.current = crypto.randomUUID();
    });
  }
  async function savePreparedBatch() {
    await run(async () => {
      for (const entry of pendingBatch.current ?? [])
        await save("mealPlan", entry);
      pendingBatch.current = null;
      notify(t("Meal-prep batch saved", "Tura pripreme obroka spremljena"));
    });
  }
  function prepare(plan: MealPlan, grams: number, mode: "scale" | "measured") {
    if (lock.current || pendingBatch.current) return;
    try {
      pendingBatch.current = preparedBatch(plan, grams, state.mealPlans, mode);
      void savePreparedBatch();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }
  return (
    <div className="stack">
      <nav className="section-links" aria-label={t("Weekly plan sections", "Odjeljci sedmičnog plana")} onClick={event => {
        const link = (event.target as HTMLElement).closest("a");
        if (!link) return;
        event.preventDefault();
        document.getElementById(link.hash.slice(1))?.scrollIntoView({ block: "start" });
      }}>
        <a href="#week-days">{t("Days", "Dani")}</a>
        <a href="#meal-prep">{t("Meal prep", "Priprema")}</a>
        <a href="#batch-groceries">{t("Groceries", "Kupovina")}</a>
      </nav>
      <section className="panel stack">
        <h2>{t("Affordable weekly meals", "Povoljni sedmični obroci")}</h2>
        <p className="notice">
          {t(
            "Original everyday recipes. Ingredient weights use the stated raw/dry/cooked state; cooked yields, nutrients and BAM prices are estimates, not a nutritionally complete prescription. Water changes cooked weight. Weigh your finished batch and adjust portions. Edit prices in Food library; existing recipe nutrient snapshots stay unchanged.",
            "Originalni svakodnevni recepti. Mase sastojaka odnose se na navedeno sirovo/suho/kuhano stanje; gotova masa, nutrijenti i BAM cijene su procjene, ne nutritivno potpuna preporuka. Voda mijenja gotovu masu. Izvažite gotovo jelo i prilagodite porcije. Cijene uredite među namirnicama; raniji nutritivni podaci recepata ostaju nepromijenjeni.",
          )}
        </p>
        <p className="notice">
          {t(
            "No guarantee of allergen safety. Check packages and cross-contact. Unknown allergy terms pause generation; manual planning remains available. Halal suggestions omit uncertified meat. Refrigerate cooked food promptly (within 2 hours), use next-day leftovers only when safely stored, and reheat thoroughly. Rice needs especially prompt cooling. Do not reuse unsafe leftovers.",
            "Nema garancije sigurnosti od alergena. Provjerite deklaracije i unakrsni kontakt. Nepoznati nazivi alergija zaustavljaju generisanje; ručno planiranje ostaje dostupno. Halal prijedlozi izostavljaju necertificirano meso. Gotovu hranu brzo ohladite (unutar 2 sata), ostatke koristite sutradan samo ako su sigurno čuvani i dobro podgrijani. Rižu posebno brzo ohladite. Ne koristite nesigurne ostatke.",
          )}
        </p>
        <label className="field">
          {t("Week starts", "Početak sedmice")}
          <input
            type="date"
            required
            value={start}
            disabled={busy || !!pending.current}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        {state.profile && (
          <p>
            {t("Preferences", "Želje")}: {state.profile.meals}{" "}
            {t("meals/day", "obroka/dan")} · {state.profile.cookingMinutes}{" "}
            {t(
              "cooking minutes/day (before reheating)",
              "minuta kuhanja/dan (bez podgrijavanja)",
            )}{" "}
            · {n(state.profile.budget, 2)} BAM/{t("week", "sedmica")}
          </p>
        )}
        <p className="notice">
          {t(
            "Automatic choices use curated recipes only, not your custom recipes. Hot meals share a two-day cooking batch; next-day reheating takes extra time. If your daily time or budget cannot cover the selected dishes, the plan shows the overage rather than claiming it fits. Custom meals require manual ingredient checks.",
            "Automatski izbor koristi samo pripremljene recepte, ne vaše vlastite recepte. Topli obroci dijele dvodnevnu turu kuhanja; podgrijavanje sutradan traži dodatno vrijeme. Ako dnevno vrijeme ili budžet nisu dovoljni, plan prikazuje prekoračenje, ne tvrdi da odgovara. Vlastita jela zahtijevaju ručnu provjeru sastojaka.",
          )}
        </p>
        <button
          className="btn primary"
          disabled={
            busy || !start || !state.profile || unknownAllergies(state.profile)
          }
          onClick={() => void generate()}
        >
          {pending.current
            ? t("Retry saving plan", "Ponovi spremanje plana")
            : t("Generate 7 days", "Generiši 7 dana")}
        </button>
        {(!state.profile ||
          (state.profile && unknownAllergies(state.profile))) && (
          <p className="notice">
            {t(
              "Set your profile and use recognized allergy names for generation. For other allergies, plan manually with professional guidance.",
              "Postavite profil i prepoznate nazive alergija za generisanje. Za druge alergije planirajte ručno uz stručne smjernice.",
            )}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>
      <section className="panel stack">
        <h3>{t("Manual meal planning", "Ručno planiranje obroka")}</h3>
        <p className="muted">
          {t(
            "Manual choices are not safety-filtered. Check every ingredient. Save your own recipes in Saved meals.",
            "Ručni izbor nije sigurnosno filtriran. Provjerite svaki sastojak. Vlastite recepte spremite u Spremljena jela.",
          )}
        </p>
        <div className="form-grid">
          <label className="field">
            {t("Recipe", "Recept")}
            <select
              value={manualRecipe}
              onChange={(e) => setManualRecipe(e.target.value)}
            >
              <option value="">{t("Choose", "Odaberite")}</option>
              {choices.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {t("Date", "Datum")}
            <input
              type="date"
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
            />
          </label>
          <label className="field">
            {t("Meal", "Obrok")}
            <select
              value={manualMeal}
              onChange={(e) =>
                setManualMeal(e.target.value as MealPlan["meal"])
              }
            >
              {(["breakfast", "lunch", "dinner", "snack"] as const).map(
                (m, i) => (
                  <option key={m} value={m}>
                    {
                      [
                        t("Breakfast", "Doručak"),
                        t("Lunch", "Ručak"),
                        t("Dinner", "Večera"),
                        t("Snack", "Užina"),
                      ][i]
                    }
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="field">
            {t("Portion g", "Porcija g")}
            <input
              type="number"
              min="1"
              max="10000"
              value={manualGrams}
              onChange={(e) => setManualGrams(e.target.value)}
            />
          </label>
        </div>
        <button
          className="btn secondary"
          disabled={busy}
          onClick={() => void manualAdd()}
        >
          {t("Add manual meal", "Dodaj ručni obrok")}
        </button>
      </section>
      {Array.from({ length: 7 }, (_, day) => {
        const date = shiftDate(start, day);
        const entries = plans.filter((p) => p.date === date);
        const total = planTotals(entries);
        const cooking = cookingTime(state.mealPlans, date, recipes);
        return (
          <section id={day === 0 ? "week-days" : undefined} className="panel stack day-card" key={date}>
            <h3>{date}</h3>
            <p>
              ≈ {n(total.calories)} kcal{" "}
              {target ? `/ ${n(target.calories)}` : ""} · {n(total.protein, 1)}{" "}
              g {t("protein", "proteina")}{" "}
              {target ? `/ ${n(target.protein)} g` : ""}
            </p>
            {target &&
              entries.length > 0 &&
              (Math.abs(total.calories - target.calories) >
                target.calories * 0.1 ||
                total.protein < target.protein * 0.9) && (
                <p className="notice">
                  {t(
                    "Target gap: adjust meals; this plan does not satisfy all targets.",
                    "Odstupanje od cilja: prilagodite obroke; ovaj plan ne ispunjava sve ciljeve.",
                  )}{" "}
                  {n(total.calories - target.calories)} kcal ·{" "}
                  {n(total.protein - target.protein, 1)} g{" "}
                  {t("protein vs target", "proteina u odnosu na cilj")}
                </p>
              )}
            {!target && entries.length > 0 && (
              <p className="notice">
                {t(
                  "No automatic targets for this profile. These are recipe portions, not personalized nutrition advice.",
                  "Ovaj profil nema automatske ciljeve. Ovo su porcije recepata, ne individualni prehrambeni savjet.",
                )}
              </p>
            )}
            {state.profile && entries.length > 0 && (
              <p className="muted">
                {t(
                  "Estimated new cooking time (reheating extra)",
                  "Procijenjeno novo kuhanje (podgrijavanje dodatno)",
                )}
                : {n(cooking.minutes)} / {n(state.profile.cookingMinutes)} min.{" "}
                {cooking.unknown &&
                  t(
                    "Saved recipe cooking times are unknown; check your time limit manually.",
                    "Vrijeme kuhanja vlastitih recepata nije poznato; ručno provjerite vremensko ograničenje.",
                  )}
              </p>
            )}
            {state.profile &&
              cooking.minutes > state.profile.cookingMinutes && (
                <p className="notice">
                  {t(
                    "Cooking time exceeds your daily limit by",
                    "Vrijeme kuhanja prelazi dnevno ograničenje za",
                  )}{" "}
                  {n(cooking.minutes - state.profile.cookingMinutes)} min.{" "}
                  {t(
                    "Replace meals or safely reuse next-day leftovers. This plan does not satisfy the time constraint.",
                    "Zamijenite obroke ili sigurno koristite ostatke sutradan. Ovaj plan ne ispunjava vremensko ograničenje.",
                  )}
                </p>
              )}
            {!entries.length && (
              <p className="empty">
                {t("No planned meals", "Nema planiranih obroka")}
              </p>
            )}
            <details className="day-meals" open={date === today()}>
              <summary>{t("Meals", "Obroci")} · {entries.length}</summary>
              <div className="stack">
            {entries.map((plan) => {
              const known = recipes.find((r) => r.recipe.id === plan.recipe.id);
              const logged = state.foodLogs.some(
                (l) => l.id === plannedLog(plan).id,
              );
              return (
                <div className="stack list-item" key={plan.id}>
                  <strong>
                    {plan.recipe.name} · {n(plan.grams)} g
                  </strong>
                  <p className="muted">
                    {t("Cook date", "Datum kuhanja")}: {plan.cookDate} ·{" "}
                    {t("Batch", "Tura")}: {n(plan.batchGrams)} g ·{" "}
                    {t("Unassigned leftovers", "Neraspoređeni ostaci")}:{" "}
                    {n(batchRemaining(plan, state.mealPlans))} g
                  </p>
                  <span className="badge">
                    {
                      {
                        breakfast: t("Breakfast", "Doručak"),
                        lunch: t("Lunch", "Ručak"),
                        dinner: t("Dinner", "Večera"),
                        snack: t("Snack", "Užina"),
                      }[plan.meal]
                    }
                  </span>
                  <details>
                    <summary>
                      {t("Ingredients and method", "Sastojci i priprema")}
                    </summary>
                    <p>
                      {t("Reference cooked yield", "Referentna gotova masa")}:{" "}
                      {n(plan.recipe.cookedGrams)} g
                    </p>
                    {plan.recipe.ingredients.map((i, index) => (
                      <p key={index}>
                        {foodName(i.food, lang)}: {n(i.grams)} g (
                        {t("for this batch", "za ovu turu")}:{" "}
                        {n(
                          (i.grams * plan.batchGrams) / plan.recipe.cookedGrams,
                        )}{" "}
                        g)
                      </p>
                    ))}
                    {known && (
                      <p>
                        {known.method[lang === "bs" ? 1 : 0]} · {known.minutes}{" "}
                        min
                      </p>
                    )}
                  </details>
                  <div className="row wrap">
                    <label className="field">
                      {t(
                        "Portion g (increases expand the batch)",
                        "Porcija g (povećanje proširuje turu)",
                      )}
                      <input
                        type="number"
                        min="1"
                        max="10000"
                        defaultValue={plan.grams}
                        key={`${plan.id}:${plan.grams}`}
                        disabled={busy}
                        onBlur={(e) => {
                          const grams = Number(e.target.value);
                          if (grams === plan.grams) return;
                          if (
                            !Number.isFinite(grams) ||
                            grams <= 0 ||
                            grams > 10000
                          ) {
                            e.target.value = String(plan.grams);
                            setError(
                              t(
                                "Enter a portion greater than 0 up to 10,000 g.",
                                "Unesite porciju veću od 0 do 10.000 g.",
                              ),
                            );
                            return;
                          }
                          void run(async () => {
                            for (const entry of resizedPortion(
                              plan,
                              grams,
                              state.mealPlans,
                            ))
                              await save("mealPlan", entry);
                          });
                        }}
                      />
                    </label>
                    <label className="field">
                      {t("Replace this meal only", "Zamijeni samo ovaj obrok")}
                      <select
                        value=""
                        disabled={busy}
                        onChange={(e) => {
                          const recipe = choices.find(
                            (r) => r.id === e.target.value,
                          );
                          if (!recipe) return;
                          if (
                            !window.confirm(
                              t(
                                "Replace this meal with a new cooking batch? The old batch remains for other portions; check ingredients first.",
                                "Zamijeniti obrok novom turom kuhanja? Stara tura ostaje za druge porcije; prvo provjerite sastojke.",
                              ),
                            )
                          )
                            return;
                          const grams = portionGrams(
                            recipe,
                            target
                              ? target.calories / (state.profile?.meals || 3)
                              : 600,
                          );
                          void run(() =>
                            save("mealPlan", {
                              ...plan,
                              recipe,
                              grams,
                              batchId: `replace:${plan.id}:${recipe.id}`,
                              batchGrams: Math.max(grams, recipe.cookedGrams),
                              cookDate: plan.date,
                            }),
                          );
                        }}
                      >
                        <option value="">
                          {t("Choose replacement", "Odaberite zamjenu")}
                        </option>
                        {choices
                          .filter(
                            (r) =>
                              !state.profile || allowedRecipe(r, state.profile),
                          )
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button
                      className="btn primary"
                      disabled={busy || logged}
                      onClick={() =>
                        void run(async () => {
                          if (
                            !state.foodLogs.some(
                              (l) => l.id === plannedLog(plan).id,
                            )
                          )
                            await save("foodLog", plannedLog(plan));
                        })
                      }
                    >
                      {logged
                        ? t(
                            "Logged (snapshot kept)",
                            "Zabilježeno (sačuvan snimak)",
                          )
                        : t(
                            "Log planned portion",
                            "Zabilježi planiranu porciju",
                          )}
                    </button>
                    {plan.date <= shiftDate(plan.cookDate, 1) &&
                      batchRemaining(plan, state.mealPlans) > 0 && (
                        <button
                          className="btn secondary"
                          disabled={
                            busy ||
                            state.mealPlans.some(
                              (p) => p.id === `leftover:${plan.batchId}`,
                            )
                          }
                          onClick={() => {
                            if (
                              !window.confirm(
                                t(
                                  "I have cooled and stored this batch safely. Plan the unassigned remainder for the day after cooking?",
                                  "Ova tura je sigurno ohlađena i čuvana. Planirati neraspoređeni ostatak za dan poslije kuhanja?",
                                ),
                              )
                            )
                              return;
                            void run(() =>
                              save("mealPlan", {
                                ...plan,
                                id: `leftover:${plan.batchId}`,
                                date: shiftDate(plan.cookDate, 1),
                                grams: Math.min(
                                  10000,
                                  batchRemaining(plan, state.mealPlans),
                                ),
                              }),
                            );
                          }}
                        >
                          {t(
                            "Use leftovers next day",
                            "Iskoristi ostatke sutradan",
                          )}
                        </button>
                      )}
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            t(
                              "Remove this planned portion? Diary entries stay.",
                              "Ukloniti ovu planiranu porciju? Dnevnik ostaje.",
                            ),
                          )
                        )
                          void run(() => remove("mealPlan", plan.id));
                      }}
                    >
                      {t("Remove", "Ukloni")}
                    </button>
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const favorite = state.favorites.find(
                            (f) => f.food.id === recipeFood(plan.recipe).id,
                          );
                          if (favorite) await remove("favorite", favorite.id);
                          else
                            await save("favorite", {
                              id: `favorite:${recipeFood(plan.recipe).id}`,
                              food: recipeFood(plan.recipe),
                              grams: plan.grams,
                            });
                        })
                      }
                    >
                      {state.favorites.some(
                        (f) => f.food.id === recipeFood(plan.recipe).id,
                      )
                        ? t("Unfavorite", "Ukloni iz omiljenih")
                        : t("Favorite meal", "Omiljeno jelo")}
                    </button>
                  </div>
                </div>
              );
            })}
              </div>
            </details>
          </section>
        );
      })}
      <section id="meal-prep" className="panel stack">
        <h3>{t("Meal-prep mode", "Priprema obroka unaprijed")}</h3>
        <p className="muted">
          {t(
            "First scale your planned batch, then weigh the complete cooked food without its container, before removing portions. Measured yield changes water-weight density, not ingredient totals or groceries. All allocated portions and unassigned leftovers keep their share. Saved diary snapshots never change; re-entering the same total does nothing.",
            "Prvo prilagodite planiranu turu, zatim izvagajte svu gotovu hranu bez posude, prije odvajanja porcija. Izmjerena masa mijenja nutritivnu gustoću zbog vode, ne ukupne sastojke ili kupovinu. Raspoređene porcije i neraspoređeni ostaci zadržavaju svoj udio. Sačuvani unosi dnevnika se ne mijenjaju; ponovni unos iste mase ništa ne mijenja.",
          )}
        </p>
        <p className="muted">
          {t(
            "Limits: batch above 0 to 100,000 g; each allocated portion above 0 to 10,000 g. A measurement is not a change in ingredients: use scaling if you cooked more or less food.",
            "Granice: tura veća od 0 do 100.000 g; svaka raspoređena porcija veća od 0 do 10.000 g. Mjerenje ne mijenja sastojke: koristite skaliranje ako kuhate više ili manje hrane.",
          )}
        </p>
        {pendingBatch.current && (
          <div className="notice">
            <p>{t("A batch save is incomplete. Retry the same snapshot before making other changes. Keep this page open.", "Spremanje ture nije dovršeno. Ponovite spremanje istog snimka prije drugih izmjena. Ostavite ovu stranicu otvorenom.")}</p>
            <button className="btn primary" disabled={saving} onClick={() => void savePreparedBatch()}>
              {t("Retry batch save", "Ponovi spremanje ture")}
            </button>
          </div>
        )}
        {batches.map((batch) => {
          const allocated = state.mealPlans.filter((p) => p.batchId === batch.batchId);
          return (
            <details className="list-item stack" key={batch.batchId}>
              <summary>{batch.recipe.name} · {batch.cookDate}</summary>
              <p>
                {t("Current yield used for portions (planned until measured)", "Trenutna masa za porcije (planirana do mjerenja)")}: {n(batch.batchGrams, 1)} g ·{" "}
                {allocated.length} {t("allocated portions", "raspoređenih porcija")} ·{" "}
                {n(batchRemaining(batch, state.mealPlans), 1)} g {t("unassigned", "neraspoređeno")}
              </p>
              <form className="row wrap" onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                prepare(batch, Number(data.get("grams")), "scale");
              }}>
                <label className="field">
                  {t("Planned batch total g (scales ingredients and portions)", "Planirana ukupna masa g (skalira sastojke i porcije)")}
                  <input name="grams" type="number" step="any" min="0.01" max="100000" required disabled={busy}
                    defaultValue={batch.batchGrams} key={`scale:${batch.batchId}:${batch.batchGrams}`} />
                </label>
                <button className="btn secondary" disabled={busy}>{t("Scale planned batch", "Prilagodi planiranu turu")}</button>
              </form>
              <form className="row wrap" onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                prepare(batch, Number(data.get("grams")), "measured");
              }}>
                <label className="field">
                  {t("Actual measured cooked total g (same ingredients)", "Stvarna izmjerena gotova masa g (isti sastojci)")}
                  <input name="grams" type="number" step="any" min="0.01" max="100000" required disabled={busy}
                    defaultValue={batch.batchGrams} key={`measured:${batch.batchId}:${batch.batchGrams}`} />
                </label>
                <button className="btn primary" disabled={busy}>{t("Apply measured yield", "Primijeni izmjerenu masu")}</button>
              </form>
              <p className="muted">
                ≈ {n(recipeFood(batch.recipe).calories, 1)} kcal / 100 g ·{" "}
                {n(recipeFood(batch.recipe).protein, 1)} g {t("protein / 100 g", "proteina / 100 g")}
              </p>
            </details>
          );
        })}
      </section>
      <section id="batch-groceries" className="panel stack">
        <h3>{t("Batch groceries", "Kupovina po turama")}</h3>
        <p className="muted">
          {t(
            "Each cooking batch is counted once, including unassigned leftovers. Quantities are edible ingredient weights, not package sizes. Cooked/drained legumes require cooked or canned purchases; raw purchases need conversion. Earlier batches are not bought again.",
            "Svaka tura računa se jednom, uključujući neraspoređene ostatke. Količine su jestive mase sastojaka, ne veličine pakovanja. Kuhane/ocijeđene mahunarke kupite kuhane ili konzervirane; za sirove treba preračun. Ranije ture se ne kupuju ponovo.",
          )}
        </p>
        {groceries.map((i) => (
          <p key={i.food.id}>
            {foodName(i.food, lang)} · {n(i.grams)} g ·{" "}
            {i.cost === null
              ? t("Price unknown", "Cijena nepoznata")
              : `≈ ${n(i.cost, 2)} BAM`}
          </p>
        ))}
        <strong>
          ≈ {n(cost, 2)} BAM{" "}
          {groceries.some((i) => i.cost === null)
            ? t("(known subtotal only)", "(samo poznati podzbir)")
            : ""}
        </strong>
        {state.profile && cost > state.profile.budget && (
          <p className="error">
            {t("Budget exceeded by", "Budžet prekoračen za")}{" "}
            {n(cost - state.profile.budget, 2)} BAM.{" "}
            {t(
              "Targets, filters and budget may be incompatible. Adjust preferences or portions.",
              "Ciljevi, filteri i budžet mogu biti neuskladivi. Prilagodite želje ili porcije.",
            )}
          </p>
        )}
        <p>
          {t("Batches in view", "Ture u pregledu")}: {batches.length}.{" "}
          {t(
            "Package sizes, spices, fuel and waste may add cost.",
            "Pakovanja, začini, energija i otpad mogu povećati trošak.",
          )}
        </p>
      </section>
    </div>
  );
}

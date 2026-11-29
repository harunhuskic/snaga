import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  House,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import { nutrition, profileSchema, tr } from "./domain";
import type { Lang, Profile } from "./domain";

const initial: Profile = {
  id: "profile",
  name: "",
  lang: "en",
  age: 0,
  height: 0,
  weight: 0,
  sex: "male",
  goals: ["muscle"],
  activity: "moderate",
  experience: "beginner",
  days: 3,
  minutes: 45,
  location: "gym",
  equipment: ["bodyweight", "dumbbells", "barbell", "machines"],
  homeEquipment: ["bodyweight"],
  gymEquipment: ["bodyweight", "dumbbells", "barbell", "machines"],
  restrictions: "",
  allergies: "",
  dislikes: "",
  diet: "mixed",
  budget: 80,
  meals: 3,
  cookingMinutes: 30,
  usualFoods: "",
  specialNutrition: false,
  manualCalories: null,
  manualProtein: null,
};
export default function Onboarding({
  profile,
  lang,
  setLang,
  onSave,
  onCancel,
  onRestore,
  scope,
}: {
  profile: Profile | null;
  lang: Lang;
  setLang: (l: Lang) => void;
  onSave: (p: Profile) => Promise<void>;
  onCancel?: () => void;
  onRestore: (text: string) => Promise<void>;
  scope: string;
}) {
  const draftKey = `snaga-setup:${scope}`;
  const [resume] = useState(() => {
    if (profile) return null;
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
      const parsed = profileSchema.safeParse(saved?.profile);
      return parsed.success &&
        Number.isInteger(saved.step) &&
        saved.step >= 0 &&
        saved.step <= 3
        ? { profile: parsed.data, step: saved.step as number }
        : null;
    } catch {
      return null;
    }
  });
  const [draft, setDraft] = useState<Profile>(
    profile ?? resume?.profile ?? { ...initial, lang },
  );
  const [step, setStep] = useState(resume?.step ?? 0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const t = (en: string, bs: string) => tr(lang, en, bs);
  useEffect(() => {
    if (resume) setLang(resume.profile.lang);
  }, [resume, setLang]);
  useEffect(() => {
    if (profile || !profileSchema.safeParse(draft).success) return;
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ profile: { ...draft, lang }, step }),
      );
    } catch {
      setError(
        "Setup draft could not be saved. Keep this tab open. / Nacrt nije sačuvan. Ne zatvaraj karticu.",
      );
    }
  }, [draft, step, lang, profile, draftKey]);
  const update = <K extends keyof Profile>(key: K, value: Profile[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const targets = nutrition(draft);
  const currentEquipment: Profile["equipment"] =
    draft.location === "home"
      ? (draft.homeEquipment ?? ["bodyweight"])
      : (draft.gymEquipment ?? draft.equipment);
  const labels = [
    t("Your starting point", "Tvoja početna tačka"),
    t("Your kind of training", "Trening po tvojoj mjeri"),
    t("Real food. Your food.", "Prava hrana. Tvoja hrana."),
    t("Make it yours", "Tvoj plan, tvoja pravila"),
  ];
  const goals = [
    ["muscle", "Build muscle", "Izgradi mišiće"],
    ["fat", "Lose fat", "Smanji masno tkivo"],
    ["maintain", "Maintain weight", "Održavaj težinu"],
    ["strength", "Get stronger", "Povećaj snagu"],
  ] as const;
  async function next(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (step === 0 && draft.goals.length === 0) {
      setError(t("Choose at least one goal.", "Odaberi barem jedan cilj."));
      return;
    }
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    const parsed = profileSchema.safeParse({ ...draft, lang });
    if (!parsed.success) {
      setError(
        t("Check your profile details: ", "Provjeri podatke: ") +
          parsed.error.issues.map((i) => i.path.join(".")).join(", "),
      );
      return;
    }
    setBusy(true);
    try {
      await onSave(parsed.data);
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        /* The completed profile is already saved durably. */
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="onboarding">
      <div className="onboard-story">
        <div className="brand">
          <span className="brand-symbol" aria-hidden="true">
            <img src="/icon.svg" alt="" width="40" height="40" />
          </span>
          snaga<span className="brand-dot">.</span>
        </div>
        <div className="story-copy">
          <span className="eyebrow">
            {t("A LITTLE EVERY DAY", "SVAKI DAN POMALO")}
          </span>
          <h1>
            {t("Stronger days.", "Snažniji dani.")}
            <br />
            <em>{t("Your way.", "Na tvoj način.")}</em>
          </h1>
          <p>
            {t(
              "Your training, familiar food, and a little progress. All in one place.",
              "Tvoj trening, poznata hrana i mali koraci naprijed. Sve na jednom mjestu.",
            )}
          </p>
          <div className="story-ledger">
            <span>
              <Dumbbell size={19} />
              {t("Gym or living room", "Teretana ili dnevni boravak")}
            </span>
            <span>
              <Sprout size={19} />
              {t("Everyday Bosnian food", "Svakodnevna bosanska hrana")}
            </span>
            <span>
              <ShieldCheck size={19} />
              {t("Your own private journal", "Tvoj privatni dnevnik")}
            </span>
          </div>
        </div>
        <small>
          {t("SNAGA / strength, one day at a time", "SNAGA / dan po dan")}
        </small>
      </div>
      <div className="onboard-form">
        <div className="onboard-top">
          <span className="eyebrow">
            {t("LET’S GET TO KNOW YOU", "UPOZNAJMO SE")}
          </span>
          <div className="language-switch">
            <button
              type="button"
              className={lang === "en" ? "selected" : ""}
              onClick={() => setLang("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={lang === "bs" ? "selected" : ""}
              onClick={() => setLang("bs")}
            >
              BS
            </button>
          </div>
        </div>
        <div
          className="step-track"
          aria-label={t("Setup progress", "Napredak postavljanja")}
        >
          {labels.map((_, i) => (
            <span key={i} className={i <= step ? "complete" : ""} />
          ))}
        </div>
        <span className="muted step-count">
          {t("STEP", "KORAK")} {step + 1} / 4
        </span>
        <h2>{labels[step]}</h2>
        <p className="muted">
          {step === 0
            ? t(
                "Not a generic plan. A starting point that fits you.",
                "Ne generički plan. Početak koji odgovara tebi.",
              )
            : t(
                "You can change all of this later in Settings.",
                "Sve ovo kasnije možeš promijeniti u postavkama.",
              )}
        </p>
        {!profile && (
          <label
            className="btn secondary file-button"
            style={{ marginBottom: 20 }}
          >
            <ShieldCheck size={16} />
            {t(
              "Restore an existing backup",
              "Vrati postojeću sigurnosnu kopiju",
            )}
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (
                  !file ||
                  !confirm(
                    t(
                      "Restore this private backup into the current journal? Signed-in journals will upload imported records.",
                      "Vratiti privatnu kopiju u trenutni dnevnik? Prijavljeni dnevnici šalju uvezene podatke u oblak.",
                    ),
                  )
                )
                  return;
                setBusy(true);
                setError("");
                try {
                  if (file.size > 10_000_000)
                    throw new Error(
                      t("Backup exceeds 10 MB.", "Kopija je veća od 10 MB."),
                    );
                  await onRestore(await file.text());
                  try {
                    sessionStorage.removeItem(draftKey);
                  } catch {
                    /* Restored records are already saved. */
                  }
                } catch (cause) {
                  setError(
                    cause instanceof Error ? cause.message : String(cause),
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
        )}
        <form onSubmit={next} className="stack" key={step}>
          {step === 0 && (
            <>
              <label className="field">
                {t("What should we call you?", "Kako da te zovemo?")}
                <input
                  autoComplete="given-name"
                  value={draft.name}
                  required
                  maxLength={80}
                  placeholder={t("Your first name", "Tvoje ime")}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <fieldset className="goal-picker">
                <legend>
                  {t(
                    "What brings you here? Choose all that apply.",
                    "Koji su tvoji ciljevi? Odaberi sve što želiš.",
                  )}
                </legend>
                {goals.map(([value, en, bs]) => (
                  <label
                    key={value}
                    className={
                      draft.goals.includes(value)
                        ? "goal-option selected"
                        : "goal-option"
                    }
                  >
                    <input
                      type="checkbox"
                      name="goals"
                      value={value}
                      checked={draft.goals.includes(value)}
                      onChange={(event) =>
                        update(
                          "goals",
                          event.target.checked
                            ? [...draft.goals, value]
                            : draft.goals.filter((goal) => goal !== value),
                        )
                      }
                    />
                    <span>{t(en, bs)}</span>
                    {draft.goals.includes(value) && <Check size={17} />}
                  </label>
                ))}
              </fieldset>
              <p className="muted small-text">
                {t(
                  "Pick one or several. Muscle + fat loss uses a modest calorie deficit; maintain weight keeps calories steady. Strength also adjusts your training.",
                  "Odaberi jedan ili više ciljeva. Mišići + gubitak masnog tkiva koriste umjeren kalorijski deficit; održavanje težine zadržava kalorije na nivou održavanja. Snaga prilagođava i trening.",
                )}
              </p>
              <div className="form-grid three">
                <label className="field">
                  {t("Age", "Godine")}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={13}
                    max={100}
                    required
                    value={draft.age || ""}
                    onChange={(e) => update("age", +e.target.value)}
                  />
                </label>
                <label className="field">
                  {t("Height · cm", "Visina · cm")}
                  <input
                    type="number"
                    inputMode="decimal"
                    min={100}
                    max={250}
                    step="0.1"
                    required
                    value={draft.height || ""}
                    onChange={(e) => update("height", +e.target.value)}
                  />
                </label>
                <label className="field">
                  {t("Weight · kg", "Težina · kg")}
                  <input
                    type="number"
                    inputMode="decimal"
                    min={25}
                    max={350}
                    step="0.1"
                    required
                    value={draft.weight || ""}
                    onChange={(e) => update("weight", +e.target.value)}
                  />
                </label>
              </div>
              <label className="field">
                {t("Energy equation input", "Podatak za procjenu energije")}
                <select
                  value={draft.sex}
                  onChange={(e) =>
                    update("sex", e.target.value as Profile["sex"])
                  }
                >
                  <option value="male">{t("Male", "Muški")}</option>
                  <option value="female">{t("Female", "Ženski")}</option>
                  <option value="manual">
                    {t("Prefer manual targets", "Želim ručni unos ciljeva")}
                  </option>
                </select>
                <small>
                  {t(
                    "Used only for the calorie estimate, not your identity or workout selection.",
                    "Koristi se samo za procjenu kalorija, ne za identitet ili izbor treninga.",
                  )}
                </small>
              </label>
              <label className="field">
                {t("Activity outside training", "Aktivnost izvan treninga")}
                <select
                  value={draft.activity}
                  onChange={(e) =>
                    update("activity", e.target.value as Profile["activity"])
                  }
                >
                  <option value="low">
                    {t("Mostly sitting", "Uglavnom sjedenje")}
                  </option>
                  <option value="moderate">
                    {t(
                      "Some walking / active errands",
                      "Šetnja i svakodnevne obaveze",
                    )}
                  </option>
                  <option value="high">
                    {t("Physically active work", "Fizički aktivan posao")}
                  </option>
                </select>
              </label>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={draft.specialNutrition}
                  onChange={(e) => update("specialNutrition", e.target.checked)}
                />
                <span>
                  {t(
                    "Pregnancy, breastfeeding, or a condition where standard nutrition targets may not be suitable.",
                    "Trudnoća, dojenje ili stanje za koje standardni nutritivni ciljevi možda nisu prikladni.",
                  )}
                </span>
              </label>
            </>
          )}
          {step === 1 && (
            <>
              <div className="location-picker">
                <button
                  type="button"
                  className={
                    "location-option " +
                    (draft.location === "gym" ? "selected" : "")
                  }
                  onClick={() => update("location", "gym")}
                >
                  <Dumbbell />
                  {t("At the gym", "U teretani")}
                </button>
                <button
                  type="button"
                  className={
                    "location-option " +
                    (draft.location === "home" ? "selected" : "")
                  }
                  onClick={() => update("location", "home")}
                >
                  <House />
                  {t("At home", "Kod kuće")}
                </button>
              </div>
              <div className="form-grid">
                <label className="field">
                  {t("Experience", "Iskustvo")}
                  <select
                    value={draft.experience}
                    onChange={(e) =>
                      update(
                        "experience",
                        e.target.value as Profile["experience"],
                      )
                    }
                  >
                    <option value="beginner">
                      {t("Building the basics", "Učim osnove")}
                    </option>
                    <option value="intermediate">
                      {t("Training consistently", "Treniram redovno")}
                    </option>
                  </select>
                </label>
                <label className="field">
                  {t("Days per week", "Dana sedmično")}
                  <select
                    value={draft.days}
                    onChange={(e) => update("days", +e.target.value)}
                  >
                    {[2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="field">
                {t("Minutes per session", "Minuta po treningu")}
                <select
                  value={draft.minutes}
                  onChange={(e) => update("minutes", +e.target.value)}
                >
                  {[15, 30, 45, 60, 90].map((n) => (
                    <option value={n} key={n}>
                      {n} {t("minutes", "minuta")}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend>
                  {draft.location === "home"
                    ? t("Your home equipment", "Tvoja kućna oprema")
                    : t("Your gym equipment", "Oprema u tvojoj teretani")}
                </legend>
                <div className="equipment-options">
                  {(
                    [
                      ["bodyweight", "Bodyweight", "Vlastita težina"],
                      ["dumbbells", "Dumbbells", "Bučice"],
                      ["barbell", "Barbell", "Šipka"],
                      ["machines", "Machines", "Sprave"],
                      ["bands", "Bands", "Elastične trake"],
                    ] as const
                  )
                    .filter(
                      ([key]) => draft.location === "gym" || key !== "machines",
                    )
                    .map(([key, en, bs]) => (
                      <label className="check-label" key={key}>
                        <input
                          type="checkbox"
                          checked={currentEquipment.includes(key)}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              [d.location === "home"
                                ? "homeEquipment"
                                : "gymEquipment"]: e.target.checked
                                ? [...currentEquipment, key]
                                : currentEquipment.filter((v) => v !== key),
                            }))
                          }
                        />
                        {t(en, bs)}
                      </label>
                    ))}
                </div>
                <small className="muted">
                  {t(
                    "Home and gym equipment are saved separately. Switch above to configure both.",
                    "Kućna i teretanska oprema se čuvaju odvojeno. Iznad promijeni lokaciju da podesiš obje.",
                  )}
                </small>
              </fieldset>
              <label className="field">
                {t(
                  "Any movements to avoid? (optional)",
                  "Pokreti koje izbjegavaš? (opcionalno)",
                )}
                <textarea
                  value={draft.restrictions}
                  maxLength={1000}
                  rows={3}
                  placeholder={t(
                    "For example: avoid jumping",
                    "Naprimjer: bez skokova",
                  )}
                  onChange={(e) => update("restrictions", e.target.value)}
                />
                <small>
                  {t(
                    "We cannot diagnose injuries or interpret medical restrictions. Review every exercise and use the skip/substitute controls.",
                    "Ne dijagnosticiramo povrede niti tumačimo medicinska ograničenja. Pregledaj vježbe i koristi preskakanje ili zamjenu.",
                  )}
                </small>
              </label>
            </>
          )}
          {step === 2 && (
            <>
              <label className="field">
                {t("How do you like to eat?", "Kako se hraniš?")}
                <select
                  value={draft.diet}
                  onChange={(e) =>
                    update("diet", e.target.value as Profile["diet"])
                  }
                >
                  <option value="mixed">
                    {t("A bit of everything", "Pomalo od svega")}
                  </option>
                  <option value="vegetarian">
                    {t("Vegetarian", "Vegetarijanski")}
                  </option>
                  <option value="halal">
                    {t("Halal preference", "Halal prehrana")}
                  </option>
                </select>
              </label>
              <div className="form-grid">
                <label className="field">
                  {t("Weekly budget · BAM", "Sedmični budžet · BAM")}
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    step="1"
                    required
                    value={draft.budget}
                    onChange={(e) => update("budget", +e.target.value)}
                  />
                </label>
                <label className="field">
                  {t("Meals per day", "Obroka dnevno")}
                  <input
                    type="number"
                    min={1}
                    max={8}
                    required
                    value={draft.meals}
                    onChange={(e) => update("meals", +e.target.value)}
                  />
                </label>
              </div>
              <label className="field">
                {t("Cooking time · minutes", "Vrijeme za kuhanje · minute")}
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={draft.cookingMinutes}
                  onChange={(e) => update("cookingMinutes", +e.target.value)}
                  required
                />
              </label>
              <label className="field">
                {t("Allergies (optional)", "Alergije (opcionalno)")}
                <input
                  value={draft.allergies}
                  maxLength={1000}
                  placeholder={t(
                    "For example: milk, nuts",
                    "Naprimjer: mlijeko, orašasti plodovi",
                  )}
                  onChange={(e) => update("allergies", e.target.value)}
                />
                <small>
                  {t(
                    "Always check labels. Generic dishes cannot guarantee allergen safety.",
                    "Uvijek provjeri deklaraciju. Generička jela ne garantuju odsustvo alergena.",
                  )}
                </small>
              </label>
              <label className="field">
                {t(
                  "Foods you dislike (optional)",
                  "Hrana koju ne voliš (opcionalno)",
                )}
                <input
                  value={draft.dislikes}
                  maxLength={1000}
                  onChange={(e) => update("dislikes", e.target.value)}
                />
              </label>
              <label className="field">
                {t(
                  "What do you normally eat? (optional)",
                  "Šta inače jedeš? (opcionalno)",
                )}
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={draft.usualFoods}
                  placeholder={t(
                    "Eggs, grah, chicken, pita…",
                    "Jaja, grah, piletina, pita…",
                  )}
                  onChange={(e) => update("usualFoods", e.target.value)}
                />
              </label>
            </>
          )}
          {step === 3 && (
            <>
              <div className="review-card">
                <span className="eyebrow">
                  {t("YOUR STARTING PLAN", "TVOJ POČETNI PLAN")}
                </span>
                <h3>
                  {draft.name},{" "}
                  {t("let’s build consistency.", "gradimo naviku.")}
                </h3>
                <p>
                  {goals
                    .filter(([goal]) => draft.goals.includes(goal))
                    .map(([, en, bs]) => t(en, bs))
                    .join(" + ")}
                  <br />
                  {draft.days} × {draft.minutes}{" "}
                  {t("minutes each week", "minuta sedmično")} ·{" "}
                  {draft.location === "gym"
                    ? t("Gym", "Teretana")
                    : t("Home", "Kuća")}
                </p>
                {targets ? (
                  <div className="review-numbers">
                    <span>
                      <strong>{targets.calories}</strong>kcal /{" "}
                      {t("day", "dan")}
                    </span>
                    <span>
                      <strong>{targets.protein} g</strong>
                      {t("protein", "proteina")}
                    </span>
                  </div>
                ) : (
                  <p className="notice">
                    {t(
                      "Tracking is available. Automatic targets are unavailable for this profile; seek qualified guidance or review your manual targets.",
                      "Praćenje je dostupno. Automatski ciljevi nisu dostupni za ovaj profil; potraži stručni savjet ili pregledaj ručne ciljeve.",
                    )}
                  </p>
                )}
                <small>
                  {t(
                    "Starting estimates, not measured needs or medical advice. No guarantees about results.",
                    "Početne procjene, ne izmjerene potrebe ili medicinski savjet. Bez garancije rezultata.",
                  )}
                </small>
              </div>
              <details>
                <summary>
                  {t(
                    "Set manual nutrition targets (optional)",
                    "Ručno postavi nutritivne ciljeve (opcionalno)",
                  )}
                </summary>
                <div className="form-grid">
                  <label className="field">
                    kcal / {t("day", "dan")}
                    <input
                      type="number"
                      min={800}
                      max={6000}
                      value={draft.manualCalories ?? ""}
                      onChange={(e) =>
                        update(
                          "manualCalories",
                          e.target.value === "" ? null : +e.target.value,
                        )
                      }
                    />
                  </label>
                  <label className="field">
                    {t("Protein · g", "Proteini · g")}
                    <input
                      type="number"
                      min={20}
                      max={350}
                      value={draft.manualProtein ?? ""}
                      onChange={(e) =>
                        update(
                          "manualProtein",
                          e.target.value === "" ? null : +e.target.value,
                        )
                      }
                    />
                  </label>
                </div>
              </details>
              <div className="notice">
                <ShieldCheck size={20} />
                <p>
                  {t(
                    "Saved privately on this browser first. Set up cloud sync in Settings to use another device. Export a backup regularly.",
                    "Prvo se privatno čuva u ovom pregledniku. Za druge uređaje podesi sinhronizaciju u postavkama. Redovno izvezi sigurnosnu kopiju.",
                  )}
                </p>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="row between onboard-actions">
            {step > 0 ? (
              <button
                type="button"
                className="btn secondary"
                onClick={() => setStep(step - 1)}
              >
                <ArrowLeft size={17} />
                {t("Back", "Nazad")}
              </button>
            ) : onCancel ? (
              <button
                type="button"
                className="btn secondary"
                onClick={onCancel}
              >
                {t("Cancel", "Odustani")}
              </button>
            ) : (
              <span />
            )}
            <button className="btn primary" disabled={busy}>
              {busy
                ? t("Saving…", "Čuvanje…")
                : step === 3
                  ? t("Start my journal", "Pokreni moj dnevnik")
                  : t("Continue", "Nastavi")}
              <ArrowRight size={17} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

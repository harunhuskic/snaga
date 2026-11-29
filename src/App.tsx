import { Component, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Check,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  Cloud,
  CloudOff,
  Dumbbell,
  Home,
  Languages,
  LogOut,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck,
  TrendingUp,
  Upload,
  Utensils,
  Users,
  X,
} from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";
import Onboarding from "./Onboarding";
import Train from "./Train";
import FoodView from "./Food";
import { useFitnessStore } from "./store";
import type { FitnessStore } from "./store";
import WeeklyCheckIn, { ProgressSummary } from "./WeeklyCheckIn";
import Reminders from "./Reminders";
import ProgressPhotos from "./ProgressPhotos";
import RankCard from "./RankCard";
import { WeeklyChallenges, WeeklyVolume } from "./WeeklyGoals";
import {
  localDate,
  measurementSchema,
  number,
  nutrition,
  today,
  totals,
  tr,
  uid,
  weightTrend,
} from "./domain";
import type { AppData, Lang, Profile, ViewProps } from "./domain";
import { buildProgram } from "./exercises";
import { weeklyChallenges } from "./challenges";
import { TodayMealSuggestion } from "./MealSuggestions";
import { useTabIndicator } from "./fluid-ui";
import Friends from "./Friends";
import Recaps, { WeekStreak } from "./Recaps";

type Tab = "today" | "train" | "food" | "progress" | "settings" | "friends";
const tabNames = ["today", "train", "food", "progress", "settings", "friends"] as const;
const tabIcons = {
  today: Home,
  train: Dumbbell,
  food: Utensils,
  progress: TrendingUp,
  settings: SettingsIcon,
  friends: Users,
};
function Today({
  state,
  lang,
  setTab,
}: {
  state: AppData;
  lang: Lang;
  setTab: (tab: Tab) => void;
}) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const p = state.profile!;
  const date = today();
  const targets = nutrition(p);
  const sum = totals(state.foodLogs.filter(log => log.date === date));
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const training = weeklyChallenges(state, localDate(monday))[0];
  const latestWeight = [...state.measurements].sort((a, b) => b.date.localeCompare(a.date))[0];
  const active = state.workouts.filter(w => !w.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const program = buildProgram(p, p.location);
  const scheduled = state.schedules.find(entry => entry.date === date && !entry.sessionId);
  const next = program[scheduled?.dayIndex ?? (state.workouts.filter(w => w.finishedAt).length % (program.length || 1))];
  const restDay = !active && (state.workouts.some(w => w.finishedAt && w.date === date) || (state.schedules.length > 0 && !scheduled));
  return (
    <div className="today-overview">
      <div className="page-heading">
        <div><span className="eyebrow">{new Intl.DateTimeFormat(lang === "bs" ? "bs-BA" : "en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</span>
          <h1>{t("Today", "Danas")}<span className="accent">.</span></h1>
        </div>
        <span className="muted">{p.name}</span>
      </div>
      <section className="workout-hero today-workout">
        <div className="hero-content">
          <span className="eyebrow">{t("Today's workout", "Današnji trening")}</span>
          <h2>{active ? active.title : restDay ? t("Rest day", "Dan odmora") : next ? (lang === "bs" ? next.nameBs : next.name) : t("Set up your plan", "Postavite svoj plan")}</h2>
          <p>{active
            ? t(`${active.exercises.length} exercises · continue where you left off`, `${active.exercises.length} vježbi · nastavite gdje ste stali`)
            : restDay ? t("Take time to recover. Your plan is here when you need it.", "Odvojite vrijeme za oporavak. Plan vas čeka kada vam zatreba.")
            : next ? `${next.exercises.length} ${t("exercises", "vježbi")} · ~${next.estimatedMinutes} min`
            : t("Choose your equipment and training days.", "Odaberite opremu i dane treninga.")}</p>
          <button className={`btn ${restDay ? "secondary" : "primary"}`} onClick={() => setTab(next || active ? "train" : "settings")}>
            {active ? t("Resume workout", "Nastavite trening") : restDay ? t("View plan", "Pogledajte plan") : next ? t("Start", "Počnite") : t("Set up your plan", "Postavite svoj plan")} <ArrowRight size={18} />
          </button>
        </div>
        <Dumbbell className="today-workout-icon" size={68} aria-hidden="true" />
      </section>
      <div className="today-summaries">
        <section className="panel today-tile">
          <button className="text-button" onClick={() => setTab("food")}>{t("Nutrition", "Prehrana")} ↗</button>
          <strong>{number(sum.calories, lang)} <small>{targets ? `/ ${number(targets.calories, lang)} kcal` : "kcal"}</small></strong>
          <progress aria-label={t("Calories logged", "Unesene kalorije")} value={sum.calories} max={targets?.calories ?? Math.max(1, sum.calories)} />
          <span>{number(sum.protein, lang)}{targets ? ` / ${targets.protein}` : ""} g {t("protein", "proteina")}</span>
          <progress aria-label={t("Protein logged", "Uneseni proteini")} value={sum.protein} max={targets?.protein ?? Math.max(1, sum.protein)} />
        </section>
        <section className="panel today-tile">
          <button className="text-button" onClick={() => setTab("train")}>{t("This week", "Ova sedmica")} ↗</button>
          <strong>{Math.min(training.progress, training.target)} / {training.target}</strong>
          <span>{t("training days", "dana treninga")}</span>
          <progress aria-label={t("Planned training days completed", "Završeni planirani dani treninga")} value={training.progress} max={training.target || 1} />
        </section>
        <section className="panel today-tile">
          <span>{t("Latest weight", "Posljednja težina")}</span>
          <strong>{number(latestWeight?.weight ?? p.weight, lang, 1)} <small>kg</small></strong>
          <small className="muted">{latestWeight?.date ?? t("From your profile", "Iz vašeg profila")}</small>
          <button className="text-button" onClick={() => setTab("progress")}>+ {t("Add weigh-in", "Dodajte mjerenje")}</button>
        </section>
      </div>
      <div className="row between wrap today-social-strip">
        <WeekStreak workouts={state.workouts} plannedDays={p.days} lang={lang} compact />
        <a className="text-button" href="#friends" onClick={() => setTab("friends")}><Users size={16} aria-hidden="true" />{t("Friends", "Prijatelji")}</a>
      </div>
      <TodayMealSuggestion state={state} lang={lang} />
      <a className="today-rank-link" href="#progress" onClick={() => setTab("progress")}><RankCard workouts={state.workouts} lang={lang} compact /></a>
      <WeeklyChallenges state={state} lang={lang} compact />
    </div>
  );
}

function Progress({ state, lang, save, remove, notify, photoOwner }: ViewProps & { photoOwner: string }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [section, setSection] = useState<"body" | "strength" | "week">("body");
  const progressTabs = useRef<HTMLElement>(null);
  useTabIndicator(progressTabs, section);
  const [date, setDate] = useState(today());
  const [weight, setWeight] = useState("");
  const [waist, setWaist] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const points = weightTrend(state.measurements);
  const completed = state.workouts.filter((w) => w.finishedAt);
  const min = points.length
    ? Math.min(...points.map((p) => Math.min(p.weight, p.trend))) - 1
    : 0;
  const max = points.length
    ? Math.max(...points.map((p) => Math.max(p.weight, p.trend))) + 1
    : 1;
  const first = points.length
    ? new Date(`${points[0].date}T12:00:00`).getTime()
    : 0;
  const last = points.length
    ? new Date(`${points.at(-1)!.date}T12:00:00`).getTime()
    : 0;
  const xy = (p: (typeof points)[number], value: number) =>
    `${40 + ((new Date(`${p.date}T12:00:00`).getTime() - first) / (last - first || 1)) * 580},${170 - ((value - min) / (max - min)) * 140}`;
  const records = new Map<
    string,
    { name: string; load: number; reps: number; convention: string }
  >();
  completed.forEach((w) =>
    w.exercises.forEach((e) =>
      e.sets
        .filter((s) => s.done && !s.warmup && s.load > 0)
        .forEach((s) => {
          const previous = records.get(e.exerciseId);
          if (!previous || s.load > previous.load)
            records.set(e.exerciseId, {
              name: lang === "bs" ? e.nameBs : e.name,
              load: s.load,
              reps: s.reps,
              convention: e.convention,
            });
        }),
    ),
  );
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const existing = state.measurements.find(
      (m) => m.date === date && m.id !== editId,
    );
    if (existing) {
      setError(
        t(
          "A weigh-in already exists on this date. Edit that entry instead.",
          "Mjerenje već postoji za ovaj datum. Uredi taj unos.",
        ),
      );
      return;
    }
    const parsed = measurementSchema.safeParse({
      id: editId ?? uid(),
      date,
      weight: +weight,
      waist: waist === "" ? null : +waist,
    });
    if (!parsed.success) {
      setError(
        t(
          "Enter a valid weight (25–350 kg) and waist (30–250 cm).",
          "Unesi valjanu težinu (25–350 kg) i obim struka (30–250 cm).",
        ),
      );
      return;
    }
    setBusy(true);
    try {
      await save("measurement", parsed.data);
      setWeight("");
      setWaist("");
      setEditId(null);
      notify(t("Weigh-in saved", "Mjerenje sačuvano"));
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {t("THE BIGGER PICTURE", "ŠIRA SLIKA")}
          </span>
          <h1>
            {t("Your progress", "Tvoj napredak")}
            <span className="accent">.</span>
          </h1>
          <p className="muted">
            {t(
              "One weigh-in is a moment. Your trend tells the story.",
              "Jedno mjerenje je trenutak. Trend priča cijelu priču.",
            )}
          </p>
        </div>
      </div>
      <a className="text-button progress-friends-link" href="#friends"><Users size={17} aria-hidden="true" />{t("Friends · share on your terms", "Prijatelji · dijelite po svom izboru")}</a>
      <nav ref={progressTabs} className="tabs fluid-tabs" aria-label={t("Progress sections", "Odjeljci napretka")}>
        {(["body", "strength", "week"] as const).map(key => <button key={key} className={`chip ${section === key ? "active" : ""}`} aria-pressed={section === key} onClick={() => setSection(key)}>
          {key === "body" ? t("Body", "Tijelo") : key === "strength" ? t("Strength", "Snaga") : t("Week", "Sedmica")}
        </button>)}
      </nav>
      <div className="progress-section" hidden={section !== "strength"}>
      <div className="stats-grid">
        <div className="panel stat">
          <span className="stat-label">
            {t("Completed workouts", "Završeni treninzi")}
          </span>
          <strong className="stat-value">{completed.length}</strong>
        </div>
        <div className="panel stat">
          <span className="stat-label">
            {t("Latest weight", "Posljednja težina")}
          </span>
          <strong className="stat-value">
            {points.length ? number(points.at(-1)!.weight, lang, 1) : "—"}{" "}
            <small>kg</small>
          </strong>
        </div>
        <div className="panel stat">
          <span className="stat-label">
            {t("Days with food logged", "Dana s unosom hrane")}
          </span>
          <strong className="stat-value">
            {new Set(state.foodLogs.map((l) => l.date)).size}
          </strong>
        </div>
      </div>
      <WeeklyVolume state={state} lang={lang} />
      </div>
      <div className="progress-section" hidden={section !== "body"}>
      <div className="progress-grid" id="weight-journal">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">
                {t("WEIGHT JOURNAL", "DNEVNIK TEŽINE")}
              </span>
              <h2>{t("Your weight over time", "Tvoja težina kroz vrijeme")}</h2>
            </div>
            <span className="badge">kg</span>
          </div>
          {points.length ? (
            <>
              <svg
                className="weight-chart"
                viewBox="0 0 660 215"
                role="img"
                aria-label={t(
                  "Weight and seven-day average chart",
                  "Grafikon težine i sedmodnevnog prosjeka",
                )}
              >
                {[0, 1, 2, 3].map((i) => (
                  <g key={i}>
                    <line
                      x1="40"
                      x2="620"
                      y1={30 + i * 46.7}
                      y2={30 + i * 46.7}
                      stroke="currentColor"
                      opacity=".1"
                    />
                    <text
                      x="0"
                      y={34 + i * 46.7}
                      fill="currentColor"
                      fontSize="11"
                    >
                      {number(max - ((max - min) * i) / 3, lang, 1)}
                    </text>
                  </g>
                ))}
                <polyline
                  points={points.map((p) => xy(p, p.weight)).join(" ")}
                  stroke="var(--muted)"
                  fill="none"
                  strokeWidth="2"
                />
                <polyline
                  points={points.map((p) => xy(p, p.trend)).join(" ")}
                  stroke="var(--red)"
                  fill="none"
                  strokeWidth="3"
                />
                {points.map((p) => (
                  <circle
                    key={p.id}
                    cx={xy(p, p.weight).split(",")[0]}
                    cy={xy(p, p.weight).split(",")[1]}
                    r="4"
                    fill="var(--red)"
                  >
                    <title>
                      {p.date}: {p.weight} kg
                    </title>
                  </circle>
                ))}
                <text x="40" y="205" fill="currentColor" fontSize="11">
                  {points[0].date}
                </text>
                <text
                  x="620"
                  y="205"
                  textAnchor="end"
                  fill="currentColor"
                  fontSize="11"
                >
                  {points.at(-1)!.date}
                </text>
              </svg>
              <p className="muted small-text">
                {t(
                  "Red: average of entries in the preceding 7 days. Grey: actual weigh-ins. Missing days are not filled in.",
                  "Crveno: prosjek unosa u posljednjih 7 dana. Sivo: stvarna mjerenja. Dani bez unosa se ne popunjavaju.",
                )}
              </p>
            </>
          ) : (
            <div className="empty">
              <TrendingUp size={35} />
              <h3>
                {t("Your story starts here", "Tvoja priča počinje ovdje")}
              </h3>
              <p>
                {t(
                  "Add a weigh-in to start seeing your trend.",
                  "Dodaj mjerenje da vidiš svoj trend.",
                )}
              </p>
            </div>
          )}
        </section>
        <section className="panel">
          <span className="eyebrow">
            {editId
              ? t("EDIT ENTRY", "UREDI UNOS")
              : t("CHECK IN WITH YOURSELF", "VRIJEME ZA MJERENJE")}
          </span>
          <h2>{t("Add a weigh-in", "Dodaj mjerenje")}</h2>
          <form className="stack" onSubmit={submit}>
            <label className="field">
              {t("Date", "Datum")}
              <input
                type="date"
                required
                max={today()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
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
                value={weight}
                placeholder="75.0"
                onChange={(e) => setWeight(e.target.value)}
              />
            </label>
            <label className="field">
              {t("Waist · cm (optional)", "Struk · cm (opcionalno)")}
              <input
                type="number"
                inputMode="decimal"
                min={30}
                max={250}
                step="0.1"
                value={waist}
                onChange={(e) => setWaist(e.target.value)}
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary" disabled={busy}>
              <Plus size={17} />
              {busy
                ? t("Saving…", "Čuvanje…")
                : t("Save weigh-in", "Sačuvaj mjerenje")}
            </button>
            {editId && (
              <button
                type="button"
                className="btn secondary"
                onClick={() => {
                  setEditId(null);
                  setWeight("");
                  setWaist("");
                }}
              >
                {t("Cancel edit", "Odustani od izmjene")}
              </button>
            )}
          </form>
        </section>
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>{t("Measurements", "Mjerenja")}</h2>
          <span className="badge">{points.length}</span>
        </div>
        {!points.length ? (
          <p className="muted">
            {t("No measurements yet.", "Još nema mjerenja.")}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("Date", "Datum")}</th>
                  <th>kg</th>
                  <th>{t("Waist · cm", "Struk · cm")}</th>
                  <th>{t("Actions", "Radnje")}</th>
                </tr>
              </thead>
              <tbody>
                {[...points].reverse().map((m) => (
                  <tr key={m.id}>
                    <td>{m.date}</td>
                    <td>{number(m.weight, lang, 1)}</td>
                    <td>{m.waist ?? "—"}</td>
                    <td>
                      <div className="row">
                        <button
                          className="text-button"
                          onClick={() => {
                            setDate(m.date);
                            setWeight(String(m.weight));
                            setWaist(m.waist === null ? "" : String(m.waist));
                            setEditId(m.id);
                          }}
                        >
                          {t("Edit", "Uredi")}
                        </button>
                        <button
                          className="text-button danger-text"
                          onClick={async () => {
                            if (
                              confirm(
                                t(
                                  "Delete this weigh-in?",
                                  "Obrisati ovo mjerenje?",
                                ),
                              )
                            )
                              try {
                                await remove("measurement", m.id);
                              } catch (e) {
                                notify(String(e));
                              }
                          }}
                        >
                          {t("Delete", "Obriši")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ProgressPhotos key={photoOwner} owner={photoOwner} lang={lang} />
      </div>
      <div className="progress-section" hidden={section !== "strength"}>
      <ProgressSummary state={state} lang={lang} />
      <section className="panel">
        <h2>{t("Strength milestones", "Koraci u snazi")}</h2>
        <p className="muted">
          {t(
            "Heaviest logged working sets, using each exercise’s load convention.",
            "Najteže zabilježene radne serije, prema načinu unosa opterećenja za svaku vježbu.",
          )}
        </p>
        {records.size ? (
          <div className="records-grid">
            {Array.from(records.entries()).map(([id, r]) => (
              <div key={id} className="list-item">
                <Dumbbell size={19} />
                <div>
                  <strong>{r.name}</strong>
                  <p className="muted small-text">{r.convention}</p>
                </div>
                <span className="badge">
                  {r.load} kg × {r.reps}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty small-empty">
            {t(
              "Complete your first weighted workout to see records here.",
              "Završi prvi trening s opterećenjem da vidiš rezultate.",
            )}
          </p>
        )}
      </section>
      </div>
      <div className="progress-section" hidden={section !== "week"}>
      <RankCard workouts={state.workouts} lang={lang} />
      <WeekStreak workouts={state.workouts} plannedDays={state.profile?.days ?? 1} lang={lang} />
      <Recaps workouts={state.workouts} lang={lang} preferences={state.preferences} />
      <WeeklyChallenges state={state} lang={lang} />
      <section id="weekly-review" aria-label={t("Weekly review", "Sedmični pregled")}>
        <WeeklyCheckIn state={state} lang={lang} save={save} remove={remove} notify={notify} />
      </section>
      </div>
    </>
  );
}

/** Second step of email sign-in: type the emailed code. Installed iPhone apps can't open the link themselves. */
function SignInCode({ email, lang, verify }: { email: string; lang: Lang; verify: (email: string, code: string) => Promise<void> }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="stack compact sign-in-code"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        try {
          await verify(email, code);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setPending(false);
        }
      }}
    >
      <label className="field">
        {t("Or type the code from the email", "Ili upišite kod iz e-maila")}
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6,10}"
          required
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
        />
      </label>
      <small className="muted">
        {t(
          "Using Snaga from your home screen? Type the code here instead of tapping the link.",
          "Koristite Snagu s početnog ekrana? Upišite kod ovdje umjesto da otvarate link.",
        )}
      </small>
      <button className="btn secondary" disabled={pending}>
        {pending ? t("Checking…", "Provjera…") : t("Sign in with code", "Prijavite se kodom")}
      </button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
function SettingsView({
  store,
  lang,
  editProfile,
  notify,
}: {
  store: FitnessStore;
  lang: Lang;
  editProfile: () => void;
  notify: (message: string) => void;
}) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function act(task: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">{t("YOUR OWN SPACE", "TVOJ PROSTOR")}</span>
          <h1>
            {t("Settings", "Postavke")}
            <span className="accent">.</span>
          </h1>
          <p className="muted">
            {t(
              "Your preferences, your data, your control.",
              "Tvoje postavke, tvoji podaci, tvoja kontrola.",
            )}
          </p>
        </div>
      </div>
      <nav className="section-links" aria-label={t("Settings sections", "Odjeljci postavki")}>
        {[
          ["cloud-settings", t("Account", "Račun")],
          ["backup-settings", t("Backups", "Kopije")],
          ["phone-settings", t("Install on phone", "Instaliraj na telefon")],
          ["privacy-settings", t("Privacy", "Privatnost")],
        ].map(([id, label]) => <a key={id} href={`#${id}`} onClick={event => { event.preventDefault(); document.getElementById(id)?.scrollIntoView({ block: "start" }); }}>{label}<ArrowRight size={14} aria-hidden="true" /></a>)}
      </nav>
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>{t("Profile & preferences", "Profil i postavke")}</h2>
            <SettingsIcon size={19} />
          </div>
          <div className="profile-summary">
            <span className="avatar large">
              {store.state.profile?.name.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h3>{store.state.profile?.name}</h3>
              <p className="muted">
                {store.state.profile?.height} cm · {store.state.profile?.weight}{" "}
                kg
              </p>
            </div>
          </div>
          <p>
            {t(
              "Change your goals, equipment, schedule, language, food preferences and nutrition targets. Completed logs stay unchanged.",
              "Promijeni ciljeve, opremu, raspored, jezik, prehranu i nutritivne ciljeve. Završeni unosi ostaju nepromijenjeni.",
            )}
          </p>
          <button className="btn secondary" onClick={editProfile}>
            {t("Edit my profile", "Uredi moj profil")}
            <ArrowUpRight size={16} />
          </button>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2 id="cloud-settings">{t("Account", "Račun")}</h2>
            <Cloud size={19} />
          </div>
          {!store.cloud.configured ? (
            <>
              <p className="notice">
                {t(
                  "Not connected. Your journal is saved on this browser only.",
                  "Nije povezano. Dnevnik se čuva samo u ovom pregledniku.",
                )}
              </p>
              <p className="muted">
                {t(
                  "To enable private cross-device sync, create a Supabase project, apply supabase/schema.sql, and set the two public environment variables from .env.example. See README.md. Never use a service-role key.",
                  "Za privatnu sinhronizaciju napravi Supabase projekt, pokreni supabase/schema.sql i postavi dvije javne varijable iz .env.example. Pogledaj README.md. Nikad ne koristi service-role ključ.",
                )}
              </p>
            </>
          ) : store.cloud.userEmail ? (
            <>
              <p>
                <strong>{store.cloud.userEmail}</strong>
              </p>
              <p className="muted">
                {({ local: t("Saved on this browser", "Sačuvano u pregledniku"), offline: t("Offline · saved locally", "Bez mreže · lokalno sačuvano"), syncing: t("Syncing…", "Sinhronizacija…"), synced: t("Synced", "Sinhronizovano"), conflict: t("Sync needs attention", "Provjerite sinhronizaciju"), error: t("Sync error", "Greška sinhronizacije") })[store.status]} ·{" "}
                {store.cloud.pending}{" "}
                {t("pending changes", "izmjena na čekanju")}
              </p>
              <div className="row wrap">
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => act(store.cloud.sync)}
                >
                  <RefreshCw size={16} />
                  {t("Sync now", "Sinhronizuj")}
                </button>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await store.cloud.signOut();
                      notify(t("Signed out", "Odjavljen/a"));
                    })
                  }
                >
                  <LogOut size={16} />
                  {t("Log out", "Odjavite se")}
                </button>
              </div>
              <button
                className="text-button"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Copy this browser’s local-only journal into your signed-in account? Conflicting entries will not silently overwrite cloud data.",
                        "Kopirati lokalni dnevnik ovog preglednika u prijavljeni račun? Konflikti neće neprimjetno zamijeniti podatke.",
                      ),
                    )
                  )
                    void act(store.cloud.importLocal);
                }}
              >
                {t(
                  "Import this browser’s local journal",
                  "Uvezi lokalni dnevnik ovog preglednika",
                )}
              </button>
            </>
          ) : (
            <>
              <h3>{t("Create account / Log in — no password needed", "Kreirajte račun / Prijavite se — bez lozinke")}</h3>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act(async () => {
                    await store.cloud.signIn(email);
                    setCodeSent(true);
                    setMessage(
                      t(
                        "Check your email for a private sign-in link and code.",
                        "Provjeri e-mail za privatni link i kod za prijavu.",
                      ),
                    );
                  });
                }}
              >
                <p className="muted">
                  {t(
                    "Your email link creates an account on first use, or logs you in if you already have one. No password needed. Guest logs are not uploaded without your explicit import.",
                    "E-mail link kreira račun pri prvoj upotrebi ili vas prijavljuje na postojeći račun. Lozinka nije potrebna. Lokalni unosi se ne šalju bez vašeg izričitog uvoza.",
                  )}
                </p>
                <label className="field">
                  Email
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <button className="btn primary" disabled={busy}>
                  {t("Send sign-in link", "Pošalji link za prijavu")}
                </button>
              </form>
              {codeSent && <SignInCode email={email} lang={lang} verify={store.cloud.verifyCode} />}
            </>
          )}
          {store.cloud.conflicts.map((c) => (
            <div className="notice stack" key={c.key}>
              <strong>
                {t("Sync conflict", "Konflikt pri sinhronizaciji")}: {c.label}
              </strong>
              <p>
                {t(
                  "Both devices changed this entry. Choose which version to keep.",
                  "Oba uređaja su promijenila ovaj unos. Odaberi verziju.",
                )}
              </p>
              <div className="row">
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() =>
                    act(() => store.cloud.resolveConflict(c.key, "local"))
                  }
                >
                  {t("Keep this device", "Zadrži ovaj uređaj")}
                </button>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() =>
                    act(() => store.cloud.resolveConflict(c.key, "remote"))
                  }
                >
                  {t("Keep cloud version", "Zadrži verziju iz oblaka")}
                </button>
              </div>
            </div>
          ))}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2 id="backup-settings">{t("Backups & restore", "Sigurnosne kopije")}</h2>
            <ShieldCheck size={19} />
          </div>
          <p className="muted">
            {t(
              "Export your journal regularly. Browser data can be removed by the operating system or by clearing site storage. Backups contain personal information—store them privately.",
              "Redovno izvezi dnevnik. Sistem ili brisanje podataka preglednika može ukloniti lokalne unose. Kopije sadrže lične podatke—čuvaj ih privatno.",
            )}
          </p>
          <p className="muted">{t("Private progress photos are excluded. Download them separately in Progress.", "Privatne fotografije napretka nisu uključene. Preuzmite ih posebno u Napretku.")}</p>
          <div className="row wrap">
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() =>
                act(async () => {
                  const text = await store.exportBackup();
                  const url = URL.createObjectURL(
                    new Blob([text], { type: "application/json" }),
                  );
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `snaga-backup-${today()}.json`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                  notify(t("Backup exported", "Sigurnosna kopija izvezena"));
                })
              }
            >
              <ArrowDownToLine size={17} />
              {t("Export backup", "Izvezi kopiju")}
            </button>
            <label className="btn secondary file-button">
              <Upload size={17} />
              {t("Restore backup", "Vrati kopiju")}
              <input
                type="file"
                accept="application/json,.json"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (
                    file &&
                    confirm(
                      t(
                        "Import this backup? It may contain sensitive personal information. Conflicting existing entries will be rejected rather than overwritten.",
                        "Uvesti ovu kopiju? Može sadržavati osjetljive podatke. Postojeći konfliktni unosi neće biti prepisani.",
                      ),
                    )
                  )
                    void act(async () => {
                      if (file.size > 10_000_000)
                        throw new Error(
                          t(
                            "Backup is too large (10 MB maximum).",
                            "Kopija je prevelika (najviše 10 MB).",
                          ),
                        );
                      await store.importBackup(await file.text());
                      notify(t("Backup restored", "Kopija vraćena"));
                    });
                }}
              />
            </label>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2 id="phone-settings">{t("Install on your phone", "Instaliraj na telefon")}</h2>
            <Home size={19} />
          </div>
          <ol className="install-steps">
            <li>
              {t(
                "Publish to an HTTPS host and open the same URL on your phone.",
                "Objavi na HTTPS hostingu i otvori isti link na telefonu.",
              )}
            </li>
            <li>
              <b>iPhone:</b> Safari →{" "}
              {t(
                "Share → Add to Home Screen.",
                "Podijeli → Dodaj na početni ekran.",
              )}
            </li>
            <li>
              <b>Android:</b> Chrome →{" "}
              {t(
                "menu → Install app / Add to Home Screen.",
                "meni → Instaliraj aplikaciju / Dodaj na početni ekran.",
              )}
            </li>
          </ol>
          <p className="muted small-text">
            {t(
              "Local network HTTP is suitable for testing, not phone installation or reliable offline mode. Videos and new online searches require internet.",
              "HTTP lokalne mreže služi testiranju, ne instalaciji ili pouzdanom radu bez mreže. Videozapisi i nove online pretrage trebaju internet.",
            )}
          </p>
        </section>
        <Reminders
          state={store.state}
          lang={lang}
          save={store.save}
          remove={store.remove}
          notify={notify}
          userId={store.cloud.userId}
        />
        <section className="panel privacy-panel" id="privacy-settings">
          <h2>{t("Privacy & limitations", "Privatnost i ograničenja")}</h2>
          <p>
            {t(
              "No ads, public profiles, or analytics trackers. Cloud sign-in sends data to your configured Supabase project. Food lookups contact Open Food Facts only when requested; video links open external services.",
              "Bez reklama, javnih profila ili analitičkih tragača. Prijava šalje podatke u tvoj Supabase projekt. Pretraga hrane kontaktira Open Food Facts samo na zahtjev; video linkovi otvaraju vanjske servise.",
            )}
          </p>
          <p className="muted">
            {t(
              "Targets are estimates for generally healthy adults, not medical advice. No automatic nutrition targets for minors or flagged special situations. Restrictions are not interpreted as a diagnosis; review exercises yourself.",
              "Ciljevi su procjene za uglavnom zdrave odrasle osobe, ne medicinski savjet. Nema automatskih nutritivnih ciljeva za maloljetnike ili označena posebna stanja. Ograničenja se ne tumače kao dijagnoza; sam/a pregledaj vježbe.",
            )}
          </p>
          <details>
            <summary>
              {t(
                "Calculation and content notes",
                "Izračuni i napomene o sadržaju",
              )}
            </summary>
            <p>
              {t(
                "Calories: Mifflin–St Jeor resting estimate × activity factor. Maintenance keeps calories steady; otherwise fat loss uses −300 kcal, or −150 with muscle building. Muscle alone uses +150, strength alone +100. Protein: 1.6 g/kg, or 1.8 during fat loss; fat: 28% of calories; remaining energy goes to carbohydrate. Fibre: a generic 30 g reference. Manual targets override these estimates. These are starting estimates, not clinical prescriptions or guaranteed results.",
                "Kalorije: Mifflin–St Jeor procjena × faktor aktivnosti. Održavanje zadržava kalorije; inače gubitak masnog tkiva koristi −300 kcal ili −150 uz izgradnju mišića. Samo mišići koriste +150, samo snaga +100. Proteini: 1,6 g/kg ili 1,8 pri gubitku masnog tkiva; masti: 28% kalorija; ostatak energije iz ugljikohidrata. Vlakna: opći cilj od 30 g. Ručni ciljevi zamjenjuju procjene. Ovo su početne procjene, ne klinički propisi niti garancija rezultata.",
              )}
            </p>
            <a
              href="https://pubmed.ncbi.nlm.nih.gov/2305711/"
              target="_blank"
              rel="noreferrer"
            >
              Mifflin et al., 1990 ↗
            </a>
          </details>
        </section>
        <section className="panel danger-panel">
          <h2>{t("Delete data", "Brisanje podataka")}</h2>
          <p className="muted">
            {t(
              "Export first. Deletion cannot be undone. Cloud provider backups may retain data according to their retention policy; offline devices may retain caches until they reconnect.",
              "Prvo izvezi kopiju. Brisanje se ne može poništiti. Kopije pružaoca usluge mogu zadržati podatke prema pravilima čuvanja; offline uređaji mogu čuvati podatke do ponovnog povezivanja.",
            )}
          </p>
          <div className="row wrap">
            <button
              className="btn danger"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    t(
                      "Delete this device’s current journal AND its local progress photos? Export your journal and download photos first. This does not delete cloud records; syncing can download the journal again, but not photos.",
                      "Obrisati trenutni dnevnik uređaja I njegove lokalne fotografije napretka? Prvo izvezite dnevnik i preuzmite fotografije. Ovo ne briše podatke u oblaku; dnevnik se može ponovo preuzeti, ali ne fotografije.",
                    ),
                  )
                )
                  void act(store.deleteLocal);
              }}
            >
              {t("Delete device journal", "Obriši dnevnik uređaja")}
            </button>
            {store.cloud.userEmail && (
              <button
                className="btn danger"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Permanently delete your signed-in cloud account, ALL its journal data and this account’s progress photos on THIS device? Photos on other devices are local and cannot be erased remotely. This cannot be undone.",
                        "Trajno obrisati prijavljeni račun, SVE podatke dnevnika i fotografije napretka ovog računa na OVOM uređaju? Fotografije na drugim uređajima su lokalne i ne mogu se izbrisati na daljinu. Ovo se ne može poništiti.",
                      ),
                    )
                  )
                    void act(store.cloud.deleteAccount);
                }}
              >
                {t("Delete cloud account", "Obriši račun u oblaku")}
              </button>
            )}
          </div>
        </section>
      </div>
      {message && (
        <div className="notice" role="status">
          {message}
        </div>
      )}
    </>
  );
}

class Boundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="fatal">
        <h1>Snaga</h1>
        <p>
          The app could not open this screen. Your saved journal has not been
          cleared.
        </p>
        <p>Aplikacija ne može otvoriti ekran. Sačuvani dnevnik nije obrisan.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          Reload / Ponovo učitaj
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
function FitnessApp() {
  const store = useFitnessStore();
  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTabState] = useState<Tab>(() =>
    tabNames.includes(location.hash.slice(1) as Tab)
      ? (location.hash.slice(1) as Tab)
      : "today",
  );
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginCodeSent, setLoginCodeSent] = useState(false);
  const [loginPending, setLoginPending] = useState(false);
  const [continueWithoutAccount, setContinueWithoutAccount] = useState(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const t = (en: string, bs: string) => tr(lang, en, bs);
  useEffect(() => {
    if (store.state.profile) setLang(store.state.profile.lang);
  }, [store.state.profile?.lang]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    const change = () =>
      setTabState(
        tabNames.includes(location.hash.slice(1) as Tab)
          ? (location.hash.slice(1) as Tab)
          : "today",
      );
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const setTab = (next: Tab) => {
    location.hash = next;
    setTabState(next);
    window.scrollTo({ top: 0 });
  };
  const names = {
    today: t("Today", "Danas"),
    train: t("Train", "Trening"),
    food: t("Food", "Hrana"),
    progress: t("Progress", "Napredak"),
    settings: t("Settings", "Postavke"),
    friends: t("Friends", "Prijatelji"),
  };
  if (store.storageFailed)
    return (
      <main className="fatal">
        <h1>
          {t("Your journal could not be read", "Dnevnik se ne može pročitati")}
        </h1>
        <p role="alert">{store.error}</p>
        <p>
          {t(
            "Browser storage is unavailable or contains unreadable data. No data was cleared. We will not create a replacement journal. Retry after checking browser storage permissions.",
            "Podaci preglednika nisu dostupni ili se ne mogu pročitati. Ništa nije obrisano. Nećemo napraviti zamjenski dnevnik. Provjeri dozvole preglednika i pokušaj ponovo.",
          )}
        </p>
        <button className="btn primary" onClick={() => location.reload()}>
          {t("Retry", "Pokušaj ponovo")}
        </button>
      </main>
    );
  if (
    !store.ready ||
    (!store.state.profile &&
      store.cloud.userEmail &&
      store.status === "syncing")
  )
    return (
      <div className="loading-screen">
        <div className="brand">
          snaga<span className="brand-dot">.</span>
        </div>
        <p>Opening your journal / Otvaramo tvoj dnevnik…</p>
      </div>
    );
  if (!store.state.profile || editing)
    return (
      <>
        {!store.state.profile &&
          !store.cloud.userEmail &&
          store.cloud.configured && !continueWithoutAccount && (
            <form
              className="account-import panel stack account-choice"
              onSubmit={async (event) => {
                event.preventDefault();
                setLoginPending(true);
                setToast("");
                try {
                  await store.cloud.signIn(loginEmail);
                  setLoginCodeSent(true);
                  setToast(
                    t(
                      "Check your email for the sign-in link.",
                      "Provjeri e-mail za link za prijavu.",
                    ),
                  );
                } catch (cause) {
                  setToast(
                    cause instanceof Error ? cause.message : String(cause),
                  );
                } finally {
                  setLoginPending(false);
                }
              }}
            >
              <div className="language-switch" aria-label={t("Language", "Jezik")}>
                {(["en", "bs"] as const).map(language => <button key={language} type="button" aria-pressed={lang === language} className={lang === language ? "selected" : ""} onClick={() => setLang(language)}>{language === "en" ? "English" : "Bosanski"}</button>)}
              </div>
              <h2>{t("Create account or log in", "Kreirajte račun ili se prijavite")}</h2>
              <p>{t("One email link, no password. Your first sign-in creates your account; the same flow logs you back in.", "Jedan e-mail link, bez lozinke. Prva prijava kreira vaš račun; isti postupak vas prijavljuje i ubuduće.")}</p>
              <label className="field">
                Email
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(event) => setLoginEmail(event.target.value)}
                />
              </label>
              <button className="btn primary" disabled={loginPending}>
                {loginPending
                  ? t("Sending…", "Slanje…")
                  : t("Send sign-in link", "Pošalji link za prijavu")}
              </button>
              <button type="button" className="btn secondary" onClick={() => setContinueWithoutAccount(true)}>{t("Continue without account", "Nastavite bez računa")}</button>
              <p className="muted small-text">{t("Without an account, your journal stays on this device. You can create an account later in Settings.", "Bez računa vaš dnevnik ostaje na ovom uređaju. Račun možete kreirati kasnije u Postavkama.")}</p>
            </form>
          )}
        {!store.state.profile && !store.cloud.userEmail && loginCodeSent && (
          <div className="account-import">
            <SignInCode email={loginEmail} lang={lang} verify={store.cloud.verifyCode} />
          </div>
        )}
        {!store.state.profile && (store.error || toast) && (
          <div className="notice account-import" role="status">
            {store.error || toast}
          </div>
        )}
        {!store.state.profile && store.cloud.userEmail && (
          <section className="account-import stack">
            <strong>
              {t("Signed in as", "Prijavljen/a kao")} {store.cloud.userEmail}
            </strong>
            <p>
              {t(
                "This account has no profile on this device yet. Import your local journal, or complete setup below for a new journal.",
                "Ovaj račun još nema profil na uređaju. Uvezi lokalni dnevnik ili ispod postavi novi.",
              )}
            </p>
            {(store.error || toast) && (
              <p role="alert" className="error">
                {store.error || toast}
              </p>
            )}
            <div className="row wrap">
              <button
                className="btn primary"
                onClick={() =>
                  void store.cloud
                    .importLocal()
                    .catch((e) => setToast(String(e)))
                }
              >
                {t("Import local journal", "Uvezi lokalni dnevnik")}
              </button>
              <button
                className="btn secondary"
                onClick={() =>
                  void store.cloud.sync().catch((e) => setToast(String(e)))
                }
              >
                {t("Retry sync", "Ponovi sinhronizaciju")}
              </button>
              <button
                className="btn secondary"
                onClick={() =>
                  void store.cloud.signOut().catch((e) => setToast(String(e)))
                }
              >
                {t("Sign out", "Odjavi se")}
              </button>
            </div>
          </section>
        )}
        {(store.state.profile || store.cloud.userEmail || !store.cloud.configured || continueWithoutAccount) && <Onboarding
          scope={store.cloud.userEmail ?? "guest"}
          onRestore={store.importBackup}
          profile={store.state.profile}
          lang={lang}
          setLang={setLang}
          onCancel={store.state.profile ? () => setEditing(false) : undefined}
          onSave={async (profile: Profile) => {
            await store.save("profile", profile);
            setEditing(false);
            setTab("today");
          }}
        />}
      </>
    );
  const props: ViewProps = {
    state: store.state,
    lang,
    save: store.save,
    remove: store.remove,
    notify: setToast,
  };
  const statuses: Record<string, string> = {
    local: t("Saved on this browser", "Sačuvano u pregledniku"),
    offline: t("Offline · saved locally", "Bez mreže · lokalno sačuvano"),
    syncing: t("Syncing…", "Sinhronizacija…"),
    synced: t("Synced", "Sinhronizovano"),
    conflict: t("Sync needs attention", "Provjeri sinhronizaciju"),
    error: t("Sync error · check Settings", "Greška · provjeri postavke"),
  };
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); document.getElementById("main")?.focus(); }}>{t("Skip to content", "Prijeđi na sadržaj")}</a>
      <aside className="sidebar">
        <a href="#today" className="brand" onClick={() => setTab("today")}>
          <span className="brand-symbol" aria-hidden="true">
            <img src="/icon.svg" alt="" width="40" height="40" />
          </span>
          snaga<span className="brand-dot">.</span>
        </a>
        <span className="sidebar-caption">
          {t("YOUR EVERYDAY STRENGTH", "TVOJA SVAKODNEVNA SNAGA")}
        </span>
        <nav aria-label={t("Main navigation", "Glavna navigacija")}>
          {tabNames.map((key) => {
            const Icon = tabIcons[key];
            return (
              <a
                key={key}
                href={`#${key}`}
                onClick={() => setTab(key)}
                className={"nav-item " + (tab === key ? "active" : "")}
                aria-current={tab === key ? "page" : undefined}
              >
                <Icon size={20} />
                <span>{names[key]}</span>
                {tab === key && <span className="nav-indicator" />}
              </a>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <button className="profile-button" onClick={() => setTab("settings")}>
            <span className="avatar">
              {store.state.profile.name.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{store.state.profile.name}</strong>
              <small>{t("Personal journal", "Lični dnevnik")}</small>
            </span>
            <ChevronRight size={17} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="row">
            <a className="mobile-brand brand" href="#today" onClick={() => setTab("today")}><span className="brand-symbol" aria-hidden="true"><img src="/icon.svg" alt="" width="32" height="32" /></span>snaga<span className="brand-dot">.</span></a>
            <span className="breadcrumb">
              {t("Your journal", "Tvoj dnevnik")}
              <ChevronRight size={13} />
              <strong>{names[tab]}</strong>
            </span>
          </div>
          <div className="row">
            <button
              className={
                "sync-status " +
                (store.status === "error" || store.status === "conflict"
                  ? "warning"
                  : "")
              }
              aria-label={statuses[store.status] ?? store.status}
              title={statuses[store.status] ?? store.status}
              onClick={() => setTab("settings")}
            >
              {store.cloud.userEmail ? (
                <Cloud size={15} />
              ) : (
                <CloudOff size={15} />
              )}
              <span>{statuses[store.status] ?? store.status}</span>
            </button>
            <div className="language-switch">
              <Languages size={15} />
              {(["en", "bs"] as const).map((l) => (
                <button
                  key={l}
                  className={lang === l ? "selected" : ""}
                  aria-pressed={lang === l}
                  aria-label={l === "en" ? "English" : "Bosanski"}
                  onClick={async () => {
                    try {
                      await store.save("profile", {
                        ...store.state.profile!,
                        lang: l,
                      });
                      setLang(l);
                    } catch (e) {
                      setToast(String(e));
                    }
                  }}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </header>
        <main className="main-content" id="main" tabIndex={-1}>
          {store.error && (
            <div role="alert" className="error">
              {store.error}
            </div>
          )}
          {needRefresh && (
            <div className="notice row between">
              <span>
                {t(
                  "An app update is ready. Your journal stays saved.",
                  "Nova verzija je spremna. Dnevnik ostaje sačuvan.",
                )}
              </span>
              <button
                className="btn small secondary"
                disabled={store.state.workouts.some((w) => !w.finishedAt)}
                onClick={() => void updateServiceWorker(true)}
              >
                {t("Update after workout", "Ažuriraj nakon treninga")}
              </button>
            </div>
          )}
          {tab === "today" ? (
            <Today state={store.state} lang={lang} setTab={setTab} />
          ) : tab === "train" ? (
            <Train {...props} />
          ) : tab === "food" ? (
            <FoodView {...props} />
          ) : tab === "progress" ? (
            <Progress {...props} photoOwner={store.cloud.userId ?? "guest"} />
          ) : tab === "friends" ? (
            <Friends lang={lang} cloud={store.cloud} />
          ) : (
            <SettingsView
              store={store}
              lang={lang}
              editProfile={() => setEditing(true)}
              notify={setToast}
            />
          )}
          <footer className="app-footer">
            <span>
              snaga<span className="accent">.</span>{" "}
              <span className="muted">
                {t(
                  "A little stronger, every day.",
                  "Svakim danom malo snažnije.",
                )}
              </span>
            </span>
            <button className="text-button" onClick={() => setTab("settings")}>
              <CircleHelp size={14} />
              {t("Privacy & help", "Privatnost i pomoć")}
            </button>
          </footer>
        </main>
      </div>
      <nav
        className="bottom-nav"
        aria-label={t("Mobile navigation", "Mobilna navigacija")}
      >
        {tabNames.filter(key => key !== "friends").map((key) => {
          const Icon = tabIcons[key];
          return (
            <a
              href={`#${key}`}
              key={key}
              className={tab === key ? "active" : ""}
              onClick={() => setTab(key)}
              aria-current={tab === key ? "page" : undefined}
            >
              <Icon size={21} />
              <span>{names[key]}</span>
            </a>
          );
        })}
      </nav>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          <span>{toast}</span>
          <button
            aria-label={t("Dismiss", "Zatvori")}
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
export default function App() {
  return (
    <Boundary>
      <FitnessApp />
    </Boundary>
  );
}

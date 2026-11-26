import { Component, useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Cloud,
  CloudOff,
  Dumbbell,
  Flame,
  Home,
  Languages,
  LogOut,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck,
  Sprout,
  TrendingUp,
  Upload,
  Utensils,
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
import { dueReminders } from "./reminder-utils";
import {
  foodName,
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

type Tab = "today" | "train" | "food" | "progress" | "settings";
const tabNames = ["today", "train", "food", "progress", "settings"] as const;
const tabIcons = {
  today: Home,
  train: Dumbbell,
  food: Utensils,
  progress: TrendingUp,
  settings: SettingsIcon,
};
function TrainingArt() {
  return (
    <svg
      className="training-art"
      viewBox="0 0 300 230"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M26 0H0V26" stroke="currentColor" strokeOpacity=".11" />
        </pattern>
      </defs>
      <rect width="300" height="230" fill="url(#grid)" />
      <circle
        cx="160"
        cy="115"
        r="86"
        stroke="currentColor"
        strokeOpacity=".2"
      />
      <circle
        cx="160"
        cy="115"
        r="65"
        stroke="currentColor"
        strokeOpacity=".12"
      />
      <g transform="rotate(-29 158 119)">
        <rect
          x="67"
          y="108"
          width="181"
          height="22"
          rx="5"
          fill="currentColor"
          fillOpacity=".7"
        />
        <rect
          x="89"
          y="61"
          width="24"
          height="114"
          rx="8"
          fill="currentColor"
        />
        <rect
          x="66"
          y="78"
          width="21"
          height="80"
          rx="7"
          fill="currentColor"
          fillOpacity=".65"
        />
        <rect
          x="201"
          y="61"
          width="24"
          height="114"
          rx="8"
          fill="currentColor"
        />
        <rect
          x="227"
          y="78"
          width="21"
          height="80"
          rx="7"
          fill="currentColor"
          fillOpacity=".65"
        />
        <path
          d="M143 109V129M152 109V129M161 109V129M170 109V129"
          stroke="#184d63"
          strokeWidth="2"
        />
      </g>
      <path
        d="M29 45H55M42 32V58M251 182H273M262 171V193"
        stroke="currentColor"
        strokeOpacity=".65"
        strokeWidth="2"
      />
      <circle cx="248" cy="41" r="5" fill="#e9b96d" />
    </svg>
  );
}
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
  const logs = state.foodLogs.filter((f) => f.date === date);
  const sum = totals(logs);
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return {
      date: localDate(d),
      label:
        lang === "bs"
          ? ["ned", "pon", "uto", "sri", "čet", "pet", "sub"][d.getDay()]
          : new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(d),
    };
  });
  const completed = state.workouts.filter(
    (w) => w.finishedAt && week.some((d) => d.date === w.date),
  );
  const latestWeight = [...state.measurements].sort((a, b) =>
    b.date.localeCompare(a.date),
  )[0];
  const active = state.workouts.find((w) => !w.finishedAt);
  const reminder = state.preferences
    ? dueReminders(
        state.preferences,
        state.schedules,
        state.measurements.map((entry) => entry.date),
        new Date(),
      )
    : null;
  const now = new Date();
  const dateLabel =
    lang === "bs"
      ? `${["nedjelja", "ponedjeljak", "utorak", "srijeda", "četvrtak", "petak", "subota"][now.getDay()]}, ${now.getDate()}. ${["januar", "februar", "mart", "april", "maj", "juni", "juli", "august", "septembar", "oktobar", "novembar", "decembar"][now.getMonth()]}`
      : new Intl.DateTimeFormat("en-GB", {
          weekday: "long",
          day: "numeric",
          month: "long",
        }).format(now);
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">{dateLabel}</span>
          <h1>
            {t("A good day to get stronger", "Dobar dan za više snage")}
            <span className="accent">.</span>
          </h1>
          <p className="muted">
            {t(
              `Welcome back, ${p.name}. A little progress goes a long way.`,
              `Dobro došao/la, ${p.name}. Mali koraci vode daleko.`,
            )}
          </p>
        </div>
        <button
          className="btn secondary date-button"
          onClick={() => setTab("progress")}
        >
          <CalendarDays size={17} />
          {t("Your journal", "Tvoj dnevnik")}
        </button>
      </div>
      {reminder && reminder.due.length > 0 && (
        <div className="notice row wrap" role="status">
          <CalendarDays size={18} />
          <span>
            {reminder.due.includes("training")
              ? t(
                  "A planned workout is waiting today.",
                  "Danas te čeka planirani trening.",
                )
              : t("Today is your weigh-in day.", "Danas je dan za mjerenje.")}
          </span>
          <button
            className="text-button"
            onClick={() =>
              setTab(reminder.due.includes("training") ? "train" : "progress")
            }
          >
            {t("Open journal", "Otvori dnevnik")} ↗
          </button>
        </div>
      )}
      <div className="dashboard-grid">
        <section className="workout-hero">
          <div className="hero-content">
            <span className="eyebrow">
              <span className="live-dot" />
              {active
                ? t("READY WHEN YOU ARE", "SPREMNO KAD I TI")
                : t("YOUR NEXT SESSION", "TVOJ SLJEDEĆI TRENING")}
            </span>
            <h2>
              {active
                ? active.title
                : t("Show up.\nBuild strength.", "Pojavi se.\nIzgradi snagu.")}
            </h2>
            <p>
              {p.location === "gym"
                ? t("At the gym", "U teretani")
                : t("At home", "Kod kuće")}
              <span> / </span>
              {p.minutes} {t("min", "min")}
              <span> / </span>
              {p.days}× {t("a week", "sedmično")}
            </p>
            <button className="btn hero-button" onClick={() => setTab("train")}>
              {active
                ? t("Resume workout", "Nastavi trening")
                : t("Explore your plan", "Pogledaj svoj plan")}
              <ArrowRight size={18} />
            </button>
            <small>
              {t(
                "An original plan. Built around your equipment.",
                "Originalan plan. Prilagođen tvojoj opremi.",
              )}
            </small>
          </div>
          <TrainingArt />
        </section>
        <section className="panel week-panel">
          <div className="panel-head">
            <span className="eyebrow">
              {t("BUILDING THE HABIT", "GRADIMO NAVIKU")}
            </span>
            <Activity size={19} />
          </div>
          <div className="week-score">
            <strong>
              {completed.length}
              <span> / {p.days}</span>
            </strong>
            <p className="muted">
              {t("sessions this week", "treninga ove sedmice")}
            </p>
          </div>
          <div className="week-days">
            {week.map((d) => {
              const done = completed.some((w) => w.date === d.date);
              return (
                <div key={d.date} className={d.date === date ? "is-today" : ""}>
                  <span>{d.label.slice(0, 3)}</span>
                  <span className={"day-circle " + (done ? "done" : "")}>
                    {done ? (
                      <Check size={15} />
                    ) : d.date === date ? (
                      <span className="tiny-dot" />
                    ) : (
                      "·"
                    )}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="week-caption">
            {completed.length
              ? t(
                  "Consistency is taking shape. Keep going.",
                  "Navika se gradi. Samo nastavi.",
                )
              : t(
                  "Your first session is a fresh start.",
                  "Prvi trening je novi početak.",
                )}
          </p>
        </section>
        <section className="panel nutrition-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">
                {t("FUEL YOUR DAY", "ENERGIJA ZA TVOJ DAN")}
              </span>
              <h2>{t("Today’s nutrition", "Današnja prehrana")}</h2>
            </div>
            <button className="text-button" onClick={() => setTab("food")}>
              {t("Food diary", "Dnevnik hrane")}
              <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="nutrition-body">
            <div
              className="calorie-ring"
              style={
                {
                  "--progress": `${targets ? Math.min(100, (sum.calories / targets.calories) * 100) : 0}%`,
                } as React.CSSProperties
              }
            >
              <div>
                <Flame size={19} />
                <strong>{number(sum.calories, lang)}</strong>
                <span>
                  {targets
                    ? `/ ${number(targets.calories, lang)} kcal`
                    : t("kcal logged", "kcal uneseno")}
                </span>
              </div>
            </div>
            <div className="macro-list">
              {(
                [
                  ["protein", t("Protein", "Proteini"), "blue"],
                  ["carbs", t("Carbs", "Ugljikohidrati"), "amber"],
                  ["fat", t("Fat", "Masti"), "sage"],
                ] as const
              ).map(([key, label, color]) => (
                <div key={key} className="macro">
                  <div className="row between">
                    <span>
                      <i className={"macro-dot " + color} />
                      {label}
                    </span>
                    <span>
                      <b>{number(sum[key], lang)}</b>
                      <span className="muted">
                        {targets ? ` / ${targets[key]}` : ""} g
                      </span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={"progress-fill " + color}
                      style={{
                        width: targets
                          ? `${Math.min(100, (sum[key] / targets[key]) * 100)}%`
                          : "0%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          {!targets && (
            <p className="muted small-text">
              {t(
                "No automatic targets for this profile. You can still keep a food diary.",
                "Nema automatskih ciljeva za ovaj profil. Dnevnik hrane je i dalje dostupan.",
              )}
            </p>
          )}
          <button
            className="btn secondary full-width"
            onClick={() => setTab("food")}
          >
            <Plus size={17} />
            {t("Log a meal", "Dodaj obrok")}
          </button>
        </section>
        <section className="panel weight-panel">
          <div className="panel-head">
            <span className="eyebrow">
              {t("YOUR STARTING POINT", "TVOJA POČETNA TAČKA")}
            </span>
            <TrendingUp size={19} />
          </div>
          <h2>{t("Little by little", "Korak po korak")}</h2>
          <div className="weight-number">
            {number(latestWeight?.weight ?? p.weight, lang, 1)}
            <span>kg</span>
          </div>
          <p className="muted">
            {latestWeight
              ? t("Latest weigh-in", "Posljednje mjerenje")
              : t(
                  "From your profile · no weigh-ins yet",
                  "Iz profila · još nema mjerenja",
                )}
          </p>
          <button
            className="btn secondary full-width"
            onClick={() => setTab("progress")}
          >
            <Plus size={17} />
            {t("Add a weigh-in", "Dodaj mjerenje")}
          </button>
        </section>
      </div>
      <div className="section-heading">
        <h2>{t("Make it part of your day", "Neka postane dio tvog dana")}</h2>
        <span className="eyebrow">
          {t("SIMPLE THINGS, DONE OFTEN", "JEDNOSTAVNO, ALI REDOVNO")}
        </span>
      </div>
      <div className="bottom-grid">
        <section className="food-story">
          <div className="food-story-icon">
            <Sprout size={36} />
          </div>
          <div>
            <span className="eyebrow">
              {t("FAMILIAR FOOD. REAL LIFE.", "POZNATA HRANA. STVARNI ŽIVOT.")}
            </span>
            <h3>{t("There’s room for grah.", "Ima mjesta i za grah.")}</h3>
            <p>
              {t(
                "Good nutrition doesn’t need a new shopping budget. Start with the food you already know.",
                "Dobra prehrana ne traži novi budžet. Počni s hranom koju već poznaješ.",
              )}
            </p>
          </div>
          <button
            className="icon-btn"
            aria-label={t("Explore food", "Istraži hranu")}
            onClick={() => setTab("food")}
          >
            <ArrowUpRight />
          </button>
        </section>
        <section className="panel recent-panel">
          <div className="panel-head">
            <h3>{t("Your latest meals", "Tvoji posljednji obroci")}</h3>
            <Utensils size={17} />
          </div>
          {logs.length ? (
            <div className="stack compact">
              {logs
                .slice(-3)
                .reverse()
                .map((log) => (
                  <div className="row between" key={log.id}>
                    <span>
                      {foodName(log.food, lang)}{" "}
                      <small className="muted">{log.grams} g</small>
                    </span>
                    <b>
                      {number((log.food.calories * log.grams) / 100, lang)}{" "}
                      <small>kcal</small>
                    </b>
                  </div>
                ))}
            </div>
          ) : (
            <p className="muted">
              {t(
                "Nothing logged yet. Breakfast is a good place to start.",
                "Još nema unosa. Doručak je dobar početak.",
              )}
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function Progress({ state, lang, save, remove, notify, photoOwner }: ViewProps & { photoOwner: string }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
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
      <nav className="section-links" aria-label={t("Progress sections", "Odjeljci napretka")}>
        {[
          ["weight-journal", t("Weight & waist", "Težina i struk")],
          ["weekly-review", t("Weekly review", "Sedmični pregled")],
          ["progress-photos", t("Private photos", "Privatne fotografije")],
        ].map(([id, label]) => <a key={id} href={`#${id}`} onClick={event => { event.preventDefault(); document.getElementById(id)?.scrollIntoView({ block: "start" }); }}>{label}<ArrowRight size={14} aria-hidden="true" /></a>)}
      </nav>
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
                  stroke="#a8b7c0"
                  fill="none"
                  strokeWidth="2"
                />
                <polyline
                  points={points.map((p) => xy(p, p.trend)).join(" ")}
                  stroke="#276b8d"
                  fill="none"
                  strokeWidth="3"
                />
                {points.map((p) => (
                  <circle
                    key={p.id}
                    cx={xy(p, p.weight).split(",")[0]}
                    cy={xy(p, p.weight).split(",")[1]}
                    r="4"
                    fill="#276b8d"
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
                  "Blue: average of entries in the preceding 7 days. Grey: actual weigh-ins. Missing days are not filled in.",
                  "Plavo: prosjek unosa u posljednjih 7 dana. Sivo: stvarna mjerenja. Dani bez unosa se ne popunjavaju.",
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
      <section id="weekly-review" aria-label={t("Weekly review", "Sedmični pregled")}>
        <WeeklyCheckIn state={state} lang={lang} save={save} remove={remove} notify={notify} />
      </section>
      <ProgressPhotos key={photoOwner} owner={photoOwner} lang={lang} />
    </>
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
          ["cloud-settings", t("Sync", "Sinhronizacija")],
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
            <h2 id="cloud-settings">{t("Cloud sync", "Sinhronizacija")}</h2>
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
                  {t("Sign out", "Odjavi se")}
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
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void act(async () => {
                  await store.cloud.signIn(email);
                  setMessage(
                    t(
                      "Check your email for a private sign-in link.",
                      "Provjeri e-mail za privatni link za prijavu.",
                    ),
                  );
                });
              }}
            >
              <p className="muted">
                {t(
                  "Sign in with an email link. Guest logs are not uploaded without your explicit import.",
                  "Prijavi se putem e-mail linka. Lokalni unosi se ne šalju bez tvog izričitog uvoza.",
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
  const [loginPending, setLoginPending] = useState(false);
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
          store.cloud.configured && (
            <form
              className="account-import row wrap"
              onSubmit={async (event) => {
                event.preventDefault();
                setLoginPending(true);
                setToast("");
                try {
                  await store.cloud.signIn(loginEmail);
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
              <strong>
                {t("Already have a journal?", "Već imaš dnevnik?")}
              </strong>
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
            </form>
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
        <Onboarding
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
        />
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
          <span className="brand-symbol">
            s<span>•</span>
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
          <div className="sidebar-note">
            <span className="small-orbit">
              <Sprout size={20} />
            </span>
            <strong>{t("Small steps count.", "Mali koraci vrijede.")}</strong>
            <p>
              {t(
                "You don’t need a perfect day. Just a place to start.",
                "Ne treba ti savršen dan. Samo mjesto za početak.",
              )}
            </p>
          </div>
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
            <a className="mobile-brand brand" href="#today" onClick={() => setTab("today")}>snaga<span className="brand-dot">.</span></a>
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
        {tabNames.map((key) => {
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

import { useState } from "react";
import { X } from "lucide-react";
import Sheet from "./Sheet";
import { customExerciseSchema, routineSchema, tr, uid, type CustomExercise, type Lang, type Routine } from "./domain";
import { equipmentName, exerciseName, type Exercise } from "./exercises";
import { muscleNames, type Muscle } from "./muscles";
import { defaultPrescription, groupSize, toggleExerciseLink } from "./custom-training";

const equipmentOptions = ["bodyweight", "dumbbells", "barbell", "bands", "machines"] as const;
const patternOptions = ["squat", "hinge", "push", "pull", "shoulders", "arms", "calves", "core"] as const;
const patternLabels = [ ["Squat", "Čučanj"], ["Hinge", "Pregib u kukovima"], ["Push", "Potisak"], ["Pull", "Povlačenje"], ["Shoulders", "Ramena"], ["Arms", "Ruke"], ["Calves", "Listovi"], ["Core", "Trup"] ];

type PickerProps = { catalogue: Exercise[]; lang: Lang; onSelect: (exercise: Exercise) => void; saveCustom: (exercise: CustomExercise) => Promise<void> };
export function ExercisePicker({ catalogue, lang, onSelect, saveCustom }: PickerProps) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [query, setQuery] = useState("");
  const [equipment, setEquipment] = useState("all");
  const matches = catalogue.filter(exercise => (equipment === "all" || exercise.equipment === equipment) && `${exercise.name} ${exercise.nameBs} ${equipmentName(exercise.equipment, lang)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return <div className="stack training-picker">
    <div className="form-grid">
      <label className="field">{t("Search exercises", "Pretražite vježbe")}<input value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label className="field">{t("Equipment", "Oprema")}<select value={equipment} onChange={event => setEquipment(event.target.value)}><option value="all">{t("All equipment", "Sva oprema")}</option>{equipmentOptions.map(value => <option key={value} value={value}>{equipmentName(value, lang)}</option>)}</select></label>
    </div>
    <details className="notice"><summary>{t("Create custom exercise", "Kreirajte vlastitu vježbu")}</summary><CustomExerciseForm lang={lang} saveCustom={saveCustom} /></details>
    <div className="training-picker-results">{matches.map(exercise => <button type="button" key={exercise.id} className="list-item row between" onClick={() => onSelect(exercise)}><span><strong>{exerciseName(exercise, lang)}</strong><small className="muted">{equipmentName(exercise.equipment, lang)}{exercise.id.startsWith("custom:") ? t(" · Custom", " · Vlastita") : ""}</small></span><span aria-hidden="true">+</span></button>)}</div>
    {!matches.length && <p>{t("No matches. Change the filter or create your own exercise.", "Nema rezultata. Promijenite filter ili kreirajte vlastitu vježbu.")}</p>}
  </div>;
}

export function CustomExerciseForm({ lang, saveCustom }: { lang: Lang; saveCustom: PickerProps["saveCustom"] }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [draft, setDraft] = useState<CustomExercise>({ id: `custom:${uid()}`, name: "", nameBs: "", equipment: "bodyweight", pattern: "squat", muscles: [], timed: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  return <div className="stack custom-exercise-form">
    <label className="field">{t("Name (English)", "Naziv (engleski)")}<input maxLength={150} value={draft.name} onChange={event => { setSaved(false); setDraft({ ...draft, name: event.target.value }); }} /></label>
    <label className="field">{t("Name (Bosnian, optional)", "Naziv (bosanski, neobavezno)")}<input maxLength={150} value={draft.nameBs ?? ""} onChange={event => setDraft({ ...draft, nameBs: event.target.value })} /></label>
    <div className="form-grid">
      <label className="field">{t("Equipment", "Oprema")}<select value={draft.equipment} onChange={event => setDraft({ ...draft, equipment: event.target.value as CustomExercise["equipment"] })}>{equipmentOptions.map(value => <option key={value} value={value}>{equipmentName(value, lang)}</option>)}</select></label>
      <label className="field">{t("Movement pattern", "Vrsta pokreta")}<select value={draft.pattern} onChange={event => setDraft({ ...draft, pattern: event.target.value as CustomExercise["pattern"] })}>{patternOptions.map((value, index) => <option key={value} value={value}>{t(patternLabels[index][0], patternLabels[index][1])}</option>)}</select></label>
    </div>
    <fieldset className="training-muscles"><legend>{t("Primary muscles (choose at least one)", "Glavni mišići (odaberite najmanje jedan)")}</legend>{(Object.keys(muscleNames) as Muscle[]).map(muscle => <label key={muscle}><input type="checkbox" checked={draft.muscles.includes(muscle)} onChange={event => setDraft({ ...draft, muscles: event.target.checked ? [...draft.muscles, muscle] : draft.muscles.filter(item => item !== muscle) })} />{t(...muscleNames[muscle])}</label>)}</fieldset>
    <label className="row"><input type="checkbox" checked={draft.timed} onChange={event => setDraft({ ...draft, timed: event.target.checked })} />{t("Timed exercise (seconds instead of reps)", "Vremenska vježba (sekunde umjesto ponavljanja)")}</label>
    {error && <p className="error" role="alert">{error}</p>}{saved && <p role="status">{t("Custom exercise saved. Choose it from the list.", "Vlastita vježba spremljena. Odaberite je s liste.")}</p>}
    <button type="button" className="btn secondary" disabled={busy || !draft.name.trim() || !draft.muscles.length} onClick={async () => {
      setBusy(true); setError("");
      try { await saveCustom(customExerciseSchema.parse(draft)); setSaved(true); setDraft({ ...draft, id: `custom:${uid()}`, name: "", nameBs: "" }); }
      catch { setError(t("Could not save. Your exercise is still here; try again.", "Spremanje nije uspjelo. Vježba je još ovdje; pokušajte ponovo.")); }
      finally { setBusy(false); }
    }}>{t("Save custom exercise", "Spremite vlastitu vježbu")}</button>
  </div>;
}

export default function RoutineBuilder({ initial, catalogue, lang, onClose, onSave, saveCustom }: Omit<PickerProps, "onSelect"> & { initial: Routine; onClose: () => void; onSave: (routine: Routine) => Promise<void> }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [draft, setDraft] = useState(initial);
  const [picking, setPicking] = useState(initial.exercises.length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = (index: number, values: Partial<Routine["exercises"][number]>) => setDraft({ ...draft, exercises: draft.exercises.map((entry, i) => i === index ? { ...entry, ...values } : entry) });
  return <Sheet labelledBy="routine-builder-title" onClose={() => { if (!busy) onClose(); }} header={dismiss => <div className="panel-head"><h2 id="routine-builder-title">{t("Workout routine", "Rutina treninga")}</h2><button className="icon-btn" aria-label={t("Close routine builder", "Zatvorite uređivač rutine")} disabled={busy} onClick={dismiss}><X /></button></div>}>
    <form className="stack routine-builder" onSubmit={async event => {
      event.preventDefault();
      const parsed = routineSchema.safeParse(draft);
      if (!parsed.success) { setError(t("Enter a name, at least one exercise, and valid ranges (maximum ≥ minimum).", "Unesite naziv, najmanje jednu vježbu i ispravne raspone (maksimum ≥ minimum).")); return; }
      setBusy(true); setError("");
      try { await onSave(parsed.data); onClose(); } catch { setError(t("Could not save the routine. Your edits are still here.", "Rutina nije spremljena. Vaše izmjene su još ovdje.")); } finally { setBusy(false); }
    }}>
      <fieldset disabled={busy} className="stack training-builder-fields">
        <label className="field">{t("Routine name", "Naziv rutine")}<input required maxLength={150} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
        {draft.exercises.map((entry, index) => {
          const exercise = catalogue.find(item => item.id === entry.exerciseId);
          const linked = !!entry.group && entry.group === draft.exercises[index + 1]?.group;
          return <div className={`notice stack ${entry.group ? "training-group" : ""}`} key={`${entry.exerciseId}-${index}`}>
            {entry.group && groupSize(draft.exercises, index) > 1 && <span className="eyebrow">{groupSize(draft.exercises, index) === 2 ? t("Superset", "Superserija") : t("Circuit", "Kružni trening")}</span>}
            <strong>{index + 1}. {exercise ? exerciseName(exercise, lang) : t("Unavailable exercise — remove or replace", "Nedostupna vježba — uklonite ili zamijenite")}</strong>
            <div className="training-prescription">{(["sets", "min", "max", "rest"] as const).map(field => <label className="field" key={field}>{field === "sets" ? t("Sets", "Serije") : field === "rest" ? t("Rest (sec)", "Odmor (sek)") : `${field === "min" ? t("Min", "Min") : t("Max", "Maks")} ${exercise?.timed ? t("sec", "sek") : t("reps", "pon.")}`}<input required type="number" min={field === "rest" ? 0 : 1} max={field === "sets" ? 30 : field === "rest" ? 3600 : exercise?.timed ? 7200 : 500} step={1} value={entry[field]} onChange={event => change(index, { [field]: Number(event.target.value) })} /></label>)}</div>
            <div className="row"><button type="button" className="btn small" disabled={index === 0} onClick={() => { const entries = draft.exercises.map(item => ({ ...item, group: undefined })); [entries[index - 1], entries[index]] = [entries[index], entries[index - 1]]; setDraft({ ...draft, exercises: entries }); }}>{t("Move up", "Pomjerite gore")}</button><button type="button" className="btn small" disabled={index === draft.exercises.length - 1} onClick={() => { const entries = draft.exercises.map(item => ({ ...item, group: undefined })); [entries[index], entries[index + 1]] = [entries[index + 1], entries[index]]; setDraft({ ...draft, exercises: entries }); }}>{t("Move down", "Pomjerite dolje")}</button><button type="button" className="btn small secondary" onClick={() => setDraft({ ...draft, exercises: draft.exercises.filter((_, i) => i !== index).map(item => ({ ...item, group: undefined })) })}>{t("Remove", "Uklonite")}</button></div>
            {index < draft.exercises.length - 1 && <button type="button" className={`chip ${linked ? "active" : ""}`} aria-pressed={linked} onClick={() => setDraft({ ...draft, exercises: toggleExerciseLink(draft.exercises, index) })}>{linked ? t("Unlink from next", "Odvojite od sljedeće") : t("Link with next", "Povežite sa sljedećom")}</button>}
          </div>;
        })}
        <p className="muted">{t("Reordering or removing exercises clears links; link the new order below. Grouped exercises share a rest after each round.", "Promjena redoslijeda ili uklanjanje briše veze; povežite novi redoslijed ispod. Povezane vježbe dijele odmor nakon svakog kruga.")}</p>
        {draft.exercises.length < 30 && <button type="button" className="btn secondary" onClick={() => setPicking(!picking)}>{picking ? t("Hide exercise picker", "Sakrijte izbor vježbi") : t("Add exercise", "Dodajte vježbu")}</button>}
        {picking && draft.exercises.length < 30 && <ExercisePicker catalogue={catalogue} lang={lang} saveCustom={saveCustom} onSelect={exercise => { setDraft({ ...draft, exercises: [...draft.exercises, defaultPrescription(exercise)] }); setPicking(false); }} />}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={!draft.exercises.length}>{t("Save routine", "Spremite rutinu")}</button>
      </fieldset>
    </form>
  </Sheet>;
}

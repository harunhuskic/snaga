import { useState } from "react";
import { tr, type Lang } from "./domain";
import { calculatePlates } from "./training-features";

export default function PlateCalculator({ load, lang }: { load: number; lang: Lang }) {
  const [target, setTarget] = useState<number | null>(null);
  const [bar, setBar] = useState(20);
  const total = target ?? load;
  const result = calculatePlates(total, bar);
  const t = (en: string, bs: string) => tr(lang, en, bs);
  return <details className="notice plate-calculator">
    <summary>{t("Plate calculator · per side", "Kalkulator ploča · po strani")}</summary>
    <div className="row wrap">
      <label className="field">{t("Target total (kg)", "Ukupna težina (kg)")}
        <input type="number" min={0} max={1000} step={0.25} value={total} onChange={event => setTarget(Number(event.target.value))} />
      </label>
      <label className="field">{t("Bar (kg)", "Šipka (kg)")}
        <select value={bar} onChange={event => setBar(Number(event.target.value))}>
          {[20, 15, 10].map(weight => <option key={weight} value={weight}>{weight}</option>)}
        </select>
      </label>
    </div>
    {result ? <div aria-live="polite">
      <p>{t("On EACH side, from the bar outward:", "Na SVAKOJ strani, od šipke prema van:")}</p>
      <div className="comic-plate-stack">{result.plates.length ? result.plates.map((plate, index) =>
        <span className="comic-plate" key={index} style={{ minHeight: `${44 + plate * 2}px` }}>{plate} kg</span>) : <span>{t("Empty bar", "Prazna šipka")}</span>}</div>
      {result.remainder > 0 && <p className="notice">{t("Not exactly loadable: remaining total", "Nije moguće tačno složiti: preostala ukupna težina")} {Number(result.remainder.toFixed(3))} kg</p>}
      <p className="muted">{t("Assumes these plates are available. Check both sides and use collars.", "Podrazumijeva da su ove ploče dostupne. Provjerite obje strane i koristite osigurače.")}</p>
    </div> : <p role="status">{t("Enter a total at least as heavy as the bar (up to 1000 kg).", "Unesite ukupnu težinu barem jednaku šipki (do 1000 kg).")}</p>}
  </details>;
}

import { useEffect, useRef, useState } from "react";
import type { Worker as OcrWorker } from "tesseract.js";
import workerUrl from "tesseract.js/dist/worker.min.js?url";
import { tr, type Lang } from "./domain";
import { labelNutrients, labelPer100g, parseNutritionLabel, type LabelValues } from "./label-parser";

let initialization: symbol | null = null;

export default function NutritionLabelPhoto({ lang, onReview, onClose }: {
  lang: Lang;
  onReview: (values: LabelValues) => void;
  onClose: () => void;
}) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [basis, setBasis] = useState("");
  const [grams, setGrams] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const worker = useRef<OcrWorker | null>(null);
  const sequence = useRef(0);
  const url = useRef("");
  const timer = useRef<number | undefined>(undefined);
  const parsed = parseNutritionLabel(text);
  const converted = basis ? labelPer100g(parsed.values, Number(grams)) : null;

  function stop() {
    sequence.current++;
    clearTimeout(timer.current);
    const active = worker.current;
    worker.current = null;
    if (active) void active.terminate().catch(() => {});
  }
  useEffect(() => () => {
    stop();
    URL.revokeObjectURL(url.current);
  }, []);

  async function selectImage(image?: File) {
    stop();
    const current = sequence.current;
    setBusy(false);
    setFile(null);
    setText("");
    setStatus("");
    setError("");
    setBasis("");
    setGrams("");
    setConfirmed(false);
    URL.revokeObjectURL(url.current);
    url.current = "";
    setPreview("");
    if (!image) return;
    if (!/^image\/(?:jpeg|png|webp)$/.test(image.type) || image.size > 20 * 1024 * 1024 || image.size === 0) {
      setError(t("Choose a JPEG, PNG or WebP image up to 20 MB.", "Odaberite JPEG, PNG ili WebP sliku do 20 MB."));
      return;
    }
    const objectUrl = URL.createObjectURL(image);
    url.current = objectUrl;
    setPreview(objectUrl);
    try {
      const decoded = new Image();
      decoded.src = objectUrl;
      await decoded.decode();
      if (sequence.current !== current) return;
      if (!decoded.naturalWidth || decoded.naturalWidth * decoded.naturalHeight > 24000000) throw new Error();
      setFile(image);
    } catch {
      if (sequence.current !== current) return;
      URL.revokeObjectURL(objectUrl);
      url.current = "";
      setPreview("");
      setError(t("Image cannot be read or exceeds 24 megapixels. Crop or resize it and try again.", "Slika nije čitljiva ili prelazi 24 megapiksela. Izrežite ili smanjite sliku pa pokušajte ponovo."));
    }
  }

  async function recognize() {
    if (!file || busy) return;
    if (initialization) {
      setError(t("An OCR engine download is still pending. Enter the label manually, or reload this page before retrying OCR.", "Preuzimanje OCR programa još traje. Unesite deklaraciju ručno ili ponovo učitajte stranicu prije novog OCR pokušaja."));
      return;
    }
    const initToken = Symbol();
    initialization = initToken;
    stop();
    const current = sequence.current;
    const currentLang = lang;
    setBusy(true);
    setError("");
    setText("");
    setConfirmed(false);
    setStatus(t("Loading local OCR…", "Učitavanje lokalnog OCR-a…"));
    const fail = () => {
      if (sequence.current !== current) return;
      stop();
      setBusy(false);
      setStatus("");
      setError(tr(currentLang, "OCR could not finish. Check your connection for engine/language downloads, retry with a clearer photo, or type the label below / use New food. Nothing was saved.", "OCR nije završen. Provjerite vezu za preuzimanje programa/jezika, pokušajte s jasnijom slikom ili prepišite deklaraciju ispod / koristite Novu namirnicu. Ništa nije spremljeno."));
    };
    timer.current = window.setTimeout(fail, 120000);
    let active: OcrWorker | null = null;
    try {
      // Photo OCR is explicitly opt-in; keep its large engine out of the initial app load.
      const { createWorker } = await import("tesseract.js");
      if (sequence.current !== current) return;
      active = await createWorker(["eng", "bos"], 1, {
        workerPath: workerUrl,
        workerBlobURL: false,
        logger: ({ status: stage, progress }) => {
          if (sequence.current === current) setStatus(`${tr(currentLang, "Local OCR", "Lokalni OCR")}: ${stage} ${Math.round(progress * 100)}%`);
        },
        errorHandler: fail,
      });
      if (initialization === initToken) initialization = null;
      // shortcut: Tesseract exposes no handle during initialization; block another init until it settles or the page reloads.
      if (sequence.current !== current) return;
      worker.current = active;
      const result = await active.recognize(file);
      if (sequence.current !== current) return;
      setText(result.data.text.slice(0, 20000));
      setBasis("");
      setGrams("");
      setStatus(t("Read complete. Correct the text and confirm its basis before opening the editor.", "Čitanje završeno. Ispravite tekst i potvrdite osnovu prije otvaranja uređivača."));
      if (!result.data.text.trim()) setError(t("No text detected. Try a clearer photo or type the label below.", "Tekst nije pronađen. Pokušajte s jasnijom slikom ili prepišite deklaraciju ispod."));
    } catch {
      fail();
    } finally {
      if (initialization === initToken) initialization = null;
      if (active) await active.terminate().catch(() => {});
      if (sequence.current === current) {
        clearTimeout(timer.current);
        worker.current = null;
        setBusy(false);
      }
    }
  }

  const basisHint = {
    "100g": t("100 g", "100 g"),
    serving: t("serving", "porcija"),
    ml: t("millilitres (not grams)", "mililitri (nisu grami)"),
    mixed: t("multiple bases / columns", "više osnova / kolona"),
    unknown: t("unknown", "nepoznato"),
  }[parsed.basis];
  return <section className="panel stack" aria-label={t("Nutrition label photo", "Fotografija nutritivne deklaracije")}>
    <div className="panel-head">
      <h2>{t("Read a nutrition label", "Pročitaj nutritivnu deklaraciju")}</h2>
      <button type="button" className="btn secondary" onClick={onClose}>{t("Close", "Zatvori")}</button>
    </div>
    <p className="notice">{t("Photos stay on this device, only in memory, and are not uploaded or saved. First use downloads the OCR engine and English/Bosnian language data from jsDelivr; internet is needed if those assets are not cached. OCR can misread numbers: always compare with the package.", "Fotografije ostaju samo u memoriji ovog uređaja, bez slanja ili spremanja. Prvo korištenje preuzima OCR program i engleske/bosanske jezičke podatke s jsDelivr-a; internet je potreban ako nisu u predmemoriji. OCR može pogrešno pročitati brojeve: uvijek provjerite pakovanje.")}</p>
    <div className="form-grid">
      <label className="field">{t("Upload label (JPEG / PNG / WebP, ≤20 MB)", "Dodaj deklaraciju (JPEG / PNG / WebP, ≤20 MB)")}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { void selectImage(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
      <label className="field">{t("Take a label photo", "Fotografiši deklaraciju")}
        <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={event => { void selectImage(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
    </div>
    {preview && <img src={preview} alt={t("Selected nutrition label for comparison", "Odabrana deklaracija za poređenje")} style={{ maxWidth: "100%", maxHeight: 360, objectFit: "contain" }} />}
    <div className="row">
      <button type="button" className="btn primary" disabled={!file || busy} onClick={() => void recognize()}>{t("Read photo locally", "Pročitaj sliku lokalno")}</button>
      {busy && <button type="button" className="btn secondary" onClick={() => { stop(); setBusy(false); setStatus(t("Cancelled. You can enter text manually.", "Otkazano. Tekst možete unijeti ručno.")); }}>{t("Cancel OCR", "Otkaži OCR")}</button>}
      {preview && <button type="button" className="btn secondary" onClick={() => void selectImage()}>{t("Remove photo", "Ukloni fotografiju")}</button>}
    </div>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert" className="notice">{error}</p>}
    <label className="field">{t("Detected text — editable (one nutrient per line)", "Prepoznati tekst — možete urediti (jedan nutrijent po redu)")}
      <textarea rows={8} maxLength={20000} disabled={busy} value={text} onChange={event => { setText(event.target.value); setConfirmed(false); setBasis(""); setGrams(""); }} />
    </label>
    <p className="muted">{t("Detected basis (not confirmed):", "Prepoznata osnova (nije potvrđena):")} {basisHint}. {t("Multiple columns, missing units or uncertain values stay blank. Remove other columns from the text, or fill missing values in the food editor. kJ is never used as kcal.", "Više kolona, nedostajuće jedinice ili nejasne vrijednosti ostaju prazne. Uklonite druge kolone iz teksta ili dopunite vrijednosti u uređivaču. kJ se nikad ne koristi kao kcal.")}</p>
    <label className="field">{t("I confirm these numbers are for", "Potvrđujem da su ovi brojevi za")}
      <select value={basis} onChange={event => { setBasis(event.target.value); setGrams(event.target.value === "100g" ? "100" : ""); setConfirmed(false); }}>
        <option value="">{t("Choose after checking the label", "Odaberite nakon provjere deklaracije")}</option>
        <option value="100g">100 g</option>
        <option value="serving">{t("One serving / another gram amount", "Jednu porciju / drugu masu u gramima")}</option>
        <option value="ml">{t("A stated volume (ml): actual mass required", "Navedenu zapreminu (ml): potrebna stvarna masa")}</option>
      </select>
    </label>
    {basis && basis !== "100g" && <label className="field">{t("Actual grams represented by these values (weigh the serving / stated volume, or use verified product density)", "Stvarna masa u gramima za ove vrijednosti (izvažite porciju / navedenu zapreminu ili koristite provjerenu gustoću proizvoda)")}
      <input type="number" min="0.001" max="100000" step="any" value={grams} onChange={event => { setGrams(event.target.value); setConfirmed(false); }} />
    </label>}
    <dl>{labelNutrients.map(key => <div className="row between" key={key}><dt>{{ calories: "kcal", protein: t("Protein", "Proteini"), carbs: t("Carbs", "Ugljikohidrati"), fat: t("Fat", "Masti"), fibre: t("Fibre", "Vlakna") }[key]} / 100 g</dt><dd>{converted?.[key] ?? t("Unknown — enter manually", "Nepoznato — unesite ručno")}</dd></div>)}</dl>
    {basis && grams && !converted && <p role="alert">{t("Check the represented mass and values: conversion exceeds the food editor limits.", "Provjerite navedenu masu i vrijednosti: pretvaranje prelazi granice uređivača.")}</p>}
    <label className="row"><input type="checkbox" disabled={busy} checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />{t("I checked the selected column, units and mass against the label. Open these values for further review (nothing saved yet).", "Provjerio/la sam odabranu kolonu, jedinice i masu s deklaracijom. Otvori ove vrijednosti za dalju provjeru (još ništa nije spremljeno).")}</label>
    <button type="button" className="btn primary" disabled={busy || !text.trim() || !converted || !confirmed} onClick={() => { if (converted && confirmed) onReview(converted); }}>{t("Open food editor for review", "Otvori uređivač za provjeru")}</button>
  </section>;
}

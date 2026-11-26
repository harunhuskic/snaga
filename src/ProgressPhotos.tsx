import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { today, tr, uid, type Lang } from "./domain";
import { deletePhoto, listPhotos, preparePhoto, savePhoto, type ProgressPhoto } from "./progress-photos";

function PhotoImage({ photo }: { photo: ProgressPhoto }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(photo.image);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [photo.image]);
  return url ? <img className="progress-photo" src={url} alt={`${photo.date} · ${photo.view}`} /> : null;
}
export default function ProgressPhotos({ owner, lang }: { owner: string; lang: Lang }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState<Blob | null>(null);
  const [date, setDate] = useState(today);
  const [view, setView] = useState<ProgressPhoto["view"]>("front");
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [visible, setVisible] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const draftId = useRef(uid());
  const input = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const lock = useRef(false);
  const viewName = (value: ProgressPhoto["view"]) => value === "front" ? t("Front", "Sprijeda") : value === "side" ? t("Side", "Sa strane") : t("Back", "Straga");
  useEffect(() => {
    alive.current = true;
    void listPhotos(owner).then(items => { if (alive.current) { setPhotos(items); setLoaded(true); } }).catch(cause => { if (alive.current) setError(String(cause)); });
    return () => { alive.current = false; };
  }, [owner]);
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try { await work(); }
    catch (cause) { if (alive.current) setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  const draft: ProgressPhoto | null = image ? { id: "preview", owner, date, view, notes, image } : null;
  return <section id="progress-photos" className="panel stack">
    <div className="photo-heading">
      <Camera aria-hidden="true" />
      <div><h2>{t("Private progress photos", "Privatne fotografije napretka")}</h2><p className="muted">{t("Your visual journal. Only on this device, never synced.", "Tvoj vizuelni dnevnik. Samo na ovom uređaju, bez sinhronizacije.")}</p></div>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {!loaded && !error && <p role="status">{t("Loading private photos…", "Učitavanje privatnih fotografija…")}</p>}
    <details className="photo-entry">
      <summary>{t("Add a progress photo", "Dodaj fotografiju napretka")}</summary>
    <p className="notice">{t("Stored only in this browser, separated by signed-in account (or device journal). Never uploaded or included in journal backups. Not encrypted: anyone with access to this browser may view them. Clearing site storage can erase them. Download each photo privately before changing devices. Photos are resized and location metadata removed; no body-fat or medical analysis.", "Spremaju se samo u ovom pregledniku, odvojeno po računu (ili dnevniku uređaja). Nikad se ne šalju niti uključuju u kopiju dnevnika. Nisu šifrirane: osobe s pristupom pregledniku mogu ih vidjeti. Brisanje podataka stranice ih može izbrisati. Privatno preuzmite svaku fotografiju prije promjene uređaja. Slike se smanjuju i uklanjaju se lokacijski metapodaci; bez procjene masnog tkiva ili medicinske analize.")}</p>
    <form className="stack" onSubmit={event => {
      event.preventDefault();
      if (!image || !consent || !loaded) return;
      void run(async () => {
        await savePhoto({ id: draftId.current, owner, date, view, notes, image });
        const items = await listPhotos(owner);
        if (!alive.current) return;
        setPhotos(items); setImage(null); setNotes(""); setConsent(false);
        draftId.current = uid();
        if (input.current) input.current.value = "";
      });
    }}>
      <label className="field">{t("Choose or take photo (JPEG, PNG, WebP; up to 15 MB)", "Odaberite ili snimite fotografiju (JPEG, PNG, WebP; do 15 MB)")}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || !loaded} onChange={event => {
          const file = event.target.files?.[0];
          setImage(null); setConsent(false);
          if (file) void run(async () => { const processed = await preparePhoto(file); if (alive.current) setImage(processed); });
        }} />
      </label>
      <div className="form-grid">
        <label className="field">{t("Photo date", "Datum fotografije")}<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label className="field">{t("View", "Pogled")}<select value={view} onChange={e => setView(e.target.value as ProgressPhoto["view"])}>{(["front", "side", "back"] as const).map(value => <option key={value} value={value}>{viewName(value)}</option>)}</select></label>
      </div>
      <label className="field">{t("Photo notes (optional)", "Bilješke uz fotografiju (neobavezno)")}<textarea maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} /></label>
      {draft && <PhotoImage photo={draft} />}
      <label className="row"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />{t("Save this sensitive photo locally on this device; I understand it is not cloud-backed or encrypted.", "Spremi ovu osjetljivu fotografiju lokalno na ovom uređaju; razumijem da nije šifrirana niti ima kopiju u oblaku.")}</label>
      <button className="btn primary" disabled={busy || !loaded || !image || !consent}>{busy ? t("Processing…", "Obrada…") : t("Save private photo", "Spremi privatnu fotografiju")}</button>
    </form>
    </details>
    <button className="btn secondary" onClick={() => setVisible(!visible)} aria-expanded={visible}>{visible ? t("Hide saved photos", "Sakrij spremljene fotografije") : t("Show saved photos", "Prikaži spremljene fotografije")} ({photos.length})</button>
    {visible && <>
      <p className="muted">{t("Use similar lighting, distance and pose. Select two photos to compare side by side.", "Koristite slično osvjetljenje, udaljenost i pozu. Odaberite dvije fotografije za poređenje.")}</p>
      {!photos.length && loaded && <p className="empty">{t("No saved photos yet.", "Još nema spremljenih fotografija.")}</p>}
      {photos.map(photo => <div className="list-item stack" key={photo.id}>
        <label className="row"><input type="checkbox" checked={selected.includes(photo.id)} disabled={!selected.includes(photo.id) && selected.length >= 2} onChange={e => setSelected(current => e.target.checked ? [...current, photo.id] : current.filter(id => id !== photo.id))} />{photo.date} · {viewName(photo.view)}</label>
        <PhotoImage photo={photo} />
        {photo.notes && <p>{photo.notes}</p>}
        <div className="row wrap">
          <button className="btn secondary" onClick={() => {
            const url = URL.createObjectURL(photo.image);
            const a = document.createElement("a"); a.href = url; a.download = `snaga-photo-${photo.date}-${photo.view}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}>{t("Download private photo", "Preuzmi privatnu fotografiju")}</button>
          <button className="btn danger" disabled={busy} onClick={() => {
            if (!window.confirm(t("Permanently delete this local photo? Download it first if needed.", "Trajno izbrisati ovu lokalnu fotografiju? Prvo je preuzmite ako vam treba."))) return;
            void run(async () => { await deletePhoto(owner, photo.id); const items = await listPhotos(owner); if (alive.current) { setPhotos(items); setSelected(current => current.filter(id => id !== photo.id)); } });
          }}>{t("Delete photo", "Izbriši fotografiju")}</button>
        </div>
      </div>)}
      {selected.length === 2 && <div className="photo-comparison" aria-label={t("Photo comparison", "Poređenje fotografija")}>{selected.map(id => { const photo = photos.find(item => item.id === id); return photo ? <figure key={id}><PhotoImage photo={photo} /><figcaption>{photo.date} · {viewName(photo.view)}</figcaption></figure> : null; })}</div>}
    </>}
  </section>;
}

import { useState } from "react";
import Sheet from "./Sheet";
import { tr, type Lang, type WorkoutSession } from "./domain";
import { exerciseName } from "./exercises";
import type { TrainingRank } from "./ranks";
import { sessionHighlights } from "./training-features";

interface RankStatus { rank: TrainingRank; level: number; days: number; xp: number }
export interface RecapData { session: WorkoutSession; before: RankStatus; after: RankStatus }

export default function SessionRecap({ data, lang, close }: { data: RecapData; lang: Lang; close: () => void }) {
  const [cover, setCover] = useState(data.after.level > data.before.level);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState("");
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const highlights = sessionHighlights(data.session);
  const best = highlights.best;
  const bestText = best ? `${exerciseName(best.entry, lang)} · ${best.set.load} kg × ${best.set.reps}${best.set.seconds ? ` · ${best.set.seconds}s` : ""}` : t("No working sets", "Nema radnih serija");
  const panels = [
    [data.session.title, data.session.date],
    [t("WORK RECORDED", "ZABILJEŽEN RAD"), `${highlights.sets} ${highlights.sets === 1 ? t("working set", "radna serija") : t("working sets", "radnih serija")} · ${highlights.exercises} ${highlights.exercises === 1 ? t("exercise", "vježba") : t("exercises", "vježbi")}`],
    [t("BEST SET", "NAJBOLJA SERIJA"), bestText],
    [data.after.rank[lang], `${data.after.xp} XP (+${Math.max(0, data.after.xp - data.before.xp)}) · ${t("Level", "Nivo")} ${data.before.level} → ${data.after.level}`],
  ];
  const share = async () => {
    setSharing(true);
    setError("");
    try {
      await document.fonts.load('40px Bangers');
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 1120;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.fillStyle = "#e9c46a";
      ctx.fillRect(0, 0, 900, 1120);
      ctx.fillStyle = "#181821";
      for (let x = 10; x < 900; x += 18) for (let y = 10; y < 1120; y += 18) {
        ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.font = '64px Bangers, sans-serif';
      ctx.fillText(t("SNAGA · SESSION COMPLETE!", "SNAGA · TRENING ZAVRŠEN!"), 40, 90, 820);
      panels.forEach(([heading, text], index) => {
        const y = 130 + index * 235;
        ctx.fillStyle = index === 3 ? "#ff2e88" : "#fbf8f2";
        ctx.fillRect(40, y, 820, 205);
        ctx.strokeStyle = "#181821"; ctx.lineWidth = 6; ctx.strokeRect(40, y, 820, 205);
        ctx.fillStyle = "#181821"; ctx.font = '44px Bangers, sans-serif';
        ctx.fillText(heading, 65, y + 60, 770);
        ctx.font = '28px sans-serif';
        const words = text.split(" ");
        let line = "", row = 0;
        for (const word of words) {
          const next = line ? `${line} ${word}` : word;
          if (ctx.measureText(next).width > 770 && line) {
            ctx.fillText(line, 65, y + 110 + row * 34, 770); row++; line = word;
          } else line = next;
        }
        ctx.fillText(line, 65, y + 110 + row * 34, 770);
      });
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("png")), "image/png"));
      const file = new File([blob], `snaga-${data.session.date}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file] });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url; link.download = file.name; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      }
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === "AbortError")) setError(t("Image could not be shared. Try again.", "Dijeljenje slike nije uspjelo. Pokušajte ponovo."));
    } finally { setSharing(false); }
  };
  return <Sheet
    labelledBy="recap-title"
    onClose={close}
    onEscape={cover ? () => setCover(false) : undefined}
    className={`comic-dialog ${cover ? "comic-cover" : ""}`}
    header={(dismiss) => <div className="panel-head">
      <h2 id="recap-title">{cover ? t("RANK UP!", "NOVI RANG!") : t("SESSION COMPLETE!", "TRENING ZAVRŠEN!")}</h2>
      <button autoFocus className="btn small" onClick={() => cover ? setCover(false) : dismiss()}>{cover ? t("Continue", "Nastavi") : t("Close", "Zatvori")}</button>
    </div>}
  >
    {/* key re-mounts the page so cover → recap reads as turning to the next comic page */}
    <div key={cover ? "cover" : "recap"} className="stack comic-page-turn">
      {cover ? <div className={`comic-cover-art rank-${data.after.rank.id}`}>
        <p className="eyebrow">{t("ISSUE", "BROJ")} #{data.after.level}</p>
        <strong className="comic-rank-star" aria-hidden="true">★</strong>
        <h3>{data.after.rank[lang]}</h3>
        <p>{data.after.xp} XP · {data.after.days} {t("training days recorded", "zabilježenih dana treninga")}</p>
        <p>{t("Your consistency tells the story. Rest belongs in it too.", "Vaša dosljednost piše priču. I odmor je dio nje.")}</p>
      </div> : <>
        <div className="comic-recap-grid">{panels.map(([heading, text], index) => <section className={`comic-recap-panel ${index === 3 ? `rank-${data.after.rank.id}` : ""}`} key={index}>
          <h3>{heading}</h3><p>{text}</p>
        </section>)}</div>
        <p className="muted">{t("XP counts distinct training days, not extra sets or repeat sessions.", "XP broji različite dane treninga, ne dodatne serije ili ponovljene treninge.")}</p>
        <button className="btn primary" disabled={sharing} onClick={() => void share()}>{sharing ? t("Preparing image…", "Priprema slike…") : t("Share image", "Podijeli sliku")}</button>
        {error && <p role="alert">{error}</p>}
      </>}
    </div>
  </Sheet>;
}

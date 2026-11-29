import { tr } from "./domain";
import type { Lang } from "./domain";
import { muscleNames } from "./muscles";
import type { Muscle } from "./muscles";

// Original paired, angular silhouettes; paths are deliberately schematic, not anatomical advice.
const regions: { muscle: Muscle; side: "front" | "back"; d: string }[] = [
  { muscle: "chest", side: "front", d: "M43 51 L69 48 L72 70 L49 78 Z M77 48 L103 51 L97 78 L74 70 Z" },
  { muscle: "shoulders", side: "front", d: "M41 50 L30 55 L24 73 L40 76 L48 56 Z M105 50 L116 55 L122 73 L106 76 L98 56 Z" },
  { muscle: "biceps", side: "front", d: "M25 78 L39 80 L33 105 L20 102 Z M107 80 L121 78 L126 102 L113 105 Z" },
  { muscle: "core", side: "front", d: "M50 82 L71 76 L96 82 L91 119 L55 119 Z" },
  { muscle: "quads", side: "front", d: "M54 124 L70 124 L69 174 L48 174 Z M76 124 L92 124 L98 174 L77 174 Z" },
  { muscle: "calves", side: "front", d: "M49 181 L68 181 L64 216 L51 216 Z M78 181 L97 181 L95 216 L82 216 Z" },
  { muscle: "back", side: "back", d: "M45 51 L73 46 L101 51 L93 111 L73 120 L53 111 Z" },
  { muscle: "shoulders", side: "back", d: "M41 50 L30 55 L24 73 L40 76 L48 56 Z M105 50 L116 55 L122 73 L106 76 L98 56 Z" },
  { muscle: "triceps", side: "back", d: "M25 78 L39 80 L33 105 L20 102 Z M107 80 L121 78 L126 102 L113 105 Z" },
  { muscle: "glutes", side: "back", d: "M54 118 L71 124 L70 145 L51 143 Z M75 124 L92 118 L95 143 L76 145 Z" },
  { muscle: "hamstrings", side: "back", d: "M51 148 L70 150 L68 178 L48 178 Z M76 150 L95 148 L98 178 L78 178 Z" },
  { muscle: "calves", side: "back", d: "M49 183 L68 183 L64 216 L51 216 Z M78 183 L97 183 L95 216 L82 216 Z" },
];
export default function MuscleHeatmap({ volume, lang }: { volume: Record<Muscle, number>; lang: Lang }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const bucket = (sets: number) => sets === 0 ? 0 : sets < 10 ? 1 : sets <= 20 ? 2 : 3;
  return <div className="muscle-heatmap">
    <h3>{t("Your week, in muscle", "Vaša sedmica po mišićima")}</h3>
    <svg className="muscle-body" viewBox="0 0 310 248" role="img" aria-label={t("Front and back body diagram, shaded by completed working sets this week", "Prednji i stražnji prikaz tijela, obojeni prema završenim radnim serijama ove sedmice")}>
      {(["front", "back"] as const).map((side, index) => <g key={side} transform={`translate(${index * 155} 0)`}>
        <g className="body-outline"><circle cx="73" cy="25" r="15" /><path d="M65 40 L65 45 L31 51 L18 81 L11 119 L23 124 L39 88 L43 119 L39 174 L43 223 L64 225 L73 168 L82 225 L103 223 L107 174 L103 119 L107 88 L123 124 L135 119 L128 81 L115 51 L81 45 L81 40 Z" /></g>
        {regions.filter(region => region.side === side).map(region => <path key={region.muscle} d={region.d} className={`muscle-region heat-${bucket(volume[region.muscle])}`}><title>{`${muscleNames[region.muscle][lang === "bs" ? 1 : 0]}: ${volume[region.muscle]} ${t("working sets", "radnih serija")}`}</title></path>)}
        <text x="73" y="244" textAnchor="middle">{side === "front" ? t("Front", "Sprijeda") : t("Back", "Straga")}</text>
      </g>)}
    </svg>
    <ul className="heat-legend" aria-label={t("Working-set shading legend", "Legenda boja radnih serija")}>{["0", "1–9", "10–20", ">20"].map((label, index) => <li key={label}><span className={`heat-${index}`} aria-hidden="true" />{label} {t("sets", "serija")}</li>)}</ul>
    <details><summary>{t("Muscle totals in text", "Ukupan broj serija po mišiću")}</summary><ul>{(Object.keys(muscleNames) as Muscle[]).map(muscle => <li key={muscle}>{muscleNames[muscle][lang === "bs" ? 1 : 0]}: {volume[muscle]} {t("sets", "serija")}</li>)}</ul></details>
    <p className="muted small-text">{t("Colour shows logged activity, not a score or a reason to train more. Recovery matters.", "Boja prikazuje zabilježenu aktivnost, ne ocjenu ni razlog za dodatni trening. Oporavak je važan.")}</p>
  </div>;
}

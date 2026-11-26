export const labelNutrients = ["calories", "protein", "carbs", "fat", "fibre"] as const;
export type LabelNutrient = (typeof labelNutrients)[number];
export type LabelValues = Record<LabelNutrient, number | null>;
export type LabelBasis = "100g" | "serving" | "ml" | "unknown" | "mixed";

const names: Record<Exclude<LabelNutrient, "calories">, RegExp> = {
  protein: /^(?:protein(?:s)?|proteini|bjelan[čc]evine)\b/i,
  carbs: /^(?:carbohydrate(?:s)?|carbs|ugljikohidrati|ugljeni\s+hidrati)\b/i,
  fat: /^(?:total\s+fat|fat|masti|mast)\b/i,
  fibre: /^(?:dietary\s+fib(?:re|er)|fib(?:re|er)|vlakna|prehrambena\s+vlakna)\b/i,
};

export function parseNutritionLabel(text: string): { values: LabelValues; basis: LabelBasis } {
  const values: LabelValues = { calories: null, protein: null, carbs: null, fat: null, fibre: null };
  const candidates: Record<LabelNutrient, number[]> = { calories: [], protein: [], carbs: [], fat: [], fibre: [] };
  const ambiguous = new Set<LabelNutrient>();
  for (const line of text.split(/\r?\n/)) {
    const clean = line.trim().replace(/[|]/g, " ");
    for (const key of labelNutrients) {
      const match = key === "calories"
        ? /^(?:energy|energija|energetska\s+vrijednost|calories|kalorije)\b/i.exec(clean)
        : names[key].exec(clean);
      if (!match) continue;
      const tail = clean.slice(match[0].length);
      // Multiple columns, inequalities and unitless OCR are deliberately left for manual entry.
      const units = key === "calories" ? /([0-9]+(?:[.,][0-9]+)?)\s*kcal\b/gi : /([0-9]+(?:[.,][0-9]+)?)\s*g\b/gi;
      const found = [...tail.matchAll(units)];
      const residue = key === "calories" ? tail.replace(/[0-9]+(?:[.,][0-9]+)?\s*kJ\b/gi, "") : tail;
      const numbers = residue.match(/[0-9]+(?:[.,][0-9]+)?/g) ?? [];
      if (found.length !== 1 || numbers.length !== 1 || /[<>≤≥~−-]/.test(tail)) {
        ambiguous.add(key);
        continue;
      }
      const value = Number(found[0][1].replace(",", "."));
      if (Number.isFinite(value)) candidates[key].push(value);
    }
  }
  for (const key of labelNutrients) {
    if (!ambiguous.has(key) && candidates[key].length === 1) values[key] = candidates[key][0];
  }
  const hints = new Set<LabelBasis>();
  if (/\b100\s*g\b/i.test(text)) hints.add("100g");
  if (/\b(?:serving|portion|porcij[aeiu])\b/i.test(text)) hints.add("serving");
  if (/\b\d+(?:[.,]\d+)?\s*ml\b/i.test(text)) hints.add("ml");
  return { values, basis: hints.size > 1 ? "mixed" : [...hints][0] ?? "unknown" };
}

export function labelPer100g(values: LabelValues, representedGrams: number): LabelValues | null {
  if (!Number.isFinite(representedGrams) || representedGrams <= 0 || representedGrams > 100000) return null;
  const result = { ...values };
  for (const key of labelNutrients) {
    const value = values[key];
    if (value === null) continue;
    const converted = value * 100 / representedGrams;
    if (!Number.isFinite(converted) || converted < 0 || converted > (key === "calories" ? 1000 : 100)) return null;
    result[key] = Math.round(converted * 10000) / 10000;
  }
  return result;
}

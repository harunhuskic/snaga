import { z } from "zod";
import type { Food } from "./domain";

export const importedRecipeSchema = z.object({
  name: z.string().min(1).max(150),
  recipeYield: z.string().max(500),
  recipeIngredient: z.array(z.string().min(1).max(1000)).min(1).max(100),
  recipeInstructions: z.array(z.string().max(10000)).max(100),
  totalTime: z.string().max(100),
  image: z.string().max(2048),
});
export type ImportedRecipe = z.infer<typeof importedRecipeSchema>;
const text = (value: unknown): string => typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
function instructions(value: unknown, depth = 0): string[] {
  if (depth > 12) return [];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(v => instructions(v, depth + 1));
  if (value && typeof value === "object") {
    const row = value as Record<string, unknown>;
    return row.text ? instructions(row.text, depth + 1) : instructions(row.itemListElement, depth + 1);
  }
  return [];
}
export function extractRecipe(html: string): ImportedRecipe | null {
  function visit(value: unknown, depth = 0): ImportedRecipe | null {
    if (depth > 16 || !value || typeof value !== "object") return null;
    if (Array.isArray(value)) {
      for (const entry of value) { const found = visit(entry, depth + 1); if (found) return found; }
      return null;
    }
    const row = value as Record<string, unknown>;
    const types = Array.isArray(row["@type"]) ? row["@type"] : [row["@type"]];
    if (types.some(t => typeof t === "string" && /(^|[/#])Recipe$/.test(t))) {
      const image = Array.isArray(row.image) ? row.image[0] : row.image;
      const parsed = importedRecipeSchema.safeParse({
        name: text(row.name),
        recipeYield: Array.isArray(row.recipeYield) ? row.recipeYield.map(text).join(", ") : text(row.recipeYield),
        recipeIngredient: row.recipeIngredient,
        recipeInstructions: instructions(row.recipeInstructions), totalTime: text(row.totalTime),
        image: typeof image === "object" && image ? text((image as Record<string, unknown>).url) : text(image),
      });
      if (parsed.success) return parsed.data;
    }
    return visit(row["@graph"], depth + 1);
  }
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\btype\s*=\s*(?:["']application\/ld\+json["']|application\/ld\+json(?=\s|$))/i.test(script[1])) continue;
    try { const found = visit(JSON.parse(script[2])); if (found) return found; } catch { /* Other page metadata need not be valid JSON. */ }
  }
  return null;
}
const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "dj");
const wordForms: Record<string, string> = { eggs: "egg", jaja: "egg", jaje: "egg", brasna: "brasno", mlijeka: "mlijeko", ulja: "ulje", secera: "secer", rize: "riza", piletine: "piletina", grudi: "prsa", krompira: "krompir", paradajza: "paradajz", sira: "sir", jabuke: "jabuka", banane: "banana" };
const tokens = (value: string) => (normalize(value).match(/[a-z]+/g) ?? []).map(word => wordForms[word] ?? word);
const numberOf = (value: string) => {
  const parts = value.trim().replace(",", ".").split(/\s+/);
  return parts.reduce((sum, part) => { const [a, b] = part.split("/").map(Number); return sum + (b === undefined ? a : a / b); }, 0);
};
export function parseIngredient(line: string) {
  const normalized = normalize(line).replace(/(\d)([¼½¾])/g, "$1 $2").replace(/¼/g, "1/4").replace(/½/g, "1/2").replace(/¾/g, "3/4");
  if (/^\s*\d+(?:[.,]\d+)?\s*[-–]/.test(normalized))
    return { line, name: line, grams: null as number | null, approximate: false };
  const match = normalized.match(/^\s*(\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\/\d+)?)\s*(?:(kg|kilograma?|kilograms?|g|gr|grama?|grams?|ml|mililitara?|milliliters?|l|litara?|liters?|cups?|solj[aeiu]|kasik[aeu]|tbsp|tablespoons?|kasicic[aeu]|tsp|teaspoons?|pcs|pieces?|komada?|kom\.?)(?=\s|$)\s*)?(.+)$/);
  if (!match) return { line, name: line, grams: null as number | null, approximate: false };
  const amount = numberOf(match[1]), unit = match[2] ?? "pcs", name = match[3].replace(/^of\s+/, "");
  let grams: number | null = null, approximate = false;
  if (/^(kg|kilogram)/.test(unit)) grams = amount * 1000;
  else if (/^(g|gr|gram)/.test(unit)) grams = amount;
  else {
    approximate = true;
    const volume = /^(ml|milil|millil)/.test(unit) ? 1 : /^(l|litar|liter)/.test(unit) ? 1000 : /^(cup|solj)/.test(unit) ? 240 : /^(tbsp|tablespoon|kasik)/.test(unit) ? 15 : /^(tsp|teaspoon|kasicic)/.test(unit) ? 5 : null;
    if (volume !== null) {
      const density = /\b(water|voda|vode)\b/.test(name) ? 1 : /\b(milk|mlijeko|mlijeka)\b/.test(name) ? 1.03 : /\b(oil|ulje|ulja)\b/.test(name) ? 0.92 : /\b(flour|brasno|brasna)\b/.test(name) ? 0.53 : /\b(sugar|secer|secera)\b/.test(name) ? 0.83 : null;
      if (density !== null) grams = amount * volume * density;
    } else {
      const piece = /\b(eggs?|jaj[ae])\b/.test(name) ? 50 : /\b(bananas?|banan[ae])\b/.test(name) ? 120 : /\b(apples?|jabuk[ae])\b/.test(name) ? 180 : null;
      if (piece !== null) grams = amount * piece;
    }
  }
  if (grams !== null) grams = Number.isFinite(grams) && grams > 0 && grams <= 10000 ? Math.round((grams + Number.EPSILON * grams) * 10) / 10 : null;
  return { line, name, grams, approximate };
}
export function matchIngredient(line: string, catalogue: Food[]) {
  const parsed = parseIngredient(line);
  const wanted = new Set(tokens(parsed.name));
  let food: Food | null = null, score = 0;
  for (const candidate of catalogue) {
    const aliases = [candidate.name, candidate.nameBs].map(tokens);
    const candidateScore = Math.max(...aliases.map(alias => {
      const overlap = alias.filter(word => wanted.has(word) || (word.endsWith("s") && wanted.has(word.slice(0, -1)))).length;
      return overlap ? overlap / Math.sqrt(alias.length * wanted.size) : 0;
    }));
    if (candidateScore > score) { score = candidateScore; food = candidate; }
  }
  return { ...parsed, food: score >= 0.35 ? food : null, score };
}
export function safeRecipeUrl(value: string) {
  const url = new URL(value);
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) throw new Error("Only public HTTPS recipe links are supported.");
  if (!host.includes(".") || /(^|\.)(localhost|local|internal|test|invalid|example)$/.test(host) || host.endsWith(".home.arpa")) throw new Error("Private addresses are not allowed.");
  // Block all IPv6 literals, including IPv4-mapped and local addresses.
  if (host.includes(":")) throw new Error("IP literals are not supported.");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19))) throw new Error("Private addresses are not allowed.");
  }
  return url;
}

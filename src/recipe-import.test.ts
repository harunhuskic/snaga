import { describe, expect, it } from "vitest";
import { extractRecipe, matchIngredient, parseIngredient, safeRecipeUrl } from "./recipe-import";
import { foods } from "./foods";
import { foodSchema } from "./domain";

const recipe = { "@type": "Recipe", name: "Rice bowl", recipeYield: "4 servings", recipeIngredient: ["200 g rice", "1 tbsp olive oil"], recipeInstructions: [{ "@type": "HowToSection", itemListElement: [{ "@type": "HowToStep", text: "Cook rice." }] }, "Serve."], totalTime: "PT30M", image: [{ "@type": "ImageObject", url: "https://recipes.test/rice.jpg" }] };
const html = (value: unknown) => `<html><script type="application/ld+json">${JSON.stringify(value)}</script></html>`;
describe("Recipe JSON-LD extraction", () => {
  it("extracts recipe metadata, section instructions, yield and images", () => {
    expect(extractRecipe(html(recipe))).toEqual({ name: "Rice bowl", recipeYield: "4 servings", recipeIngredient: ["200 g rice", "1 tbsp olive oil"], recipeInstructions: ["Cook rice.", "Serve."], totalTime: "PT30M", image: "https://recipes.test/rice.jpg" });
  });
  it("handles top-level arrays, @graph, full schema type URLs, and type arrays", () => {
    expect(extractRecipe(html([{ "@type": "WebPage" }, { "@graph": [{ ...recipe, "@type": ["Thing", "https://schema.org/Recipe"], recipeYield: [4, "portions"], image: "https://recipes.test/image.jpg" }] }]))).toMatchObject({ name: "Rice bowl", recipeYield: "4, portions", image: "https://recipes.test/image.jpg" });
  });
  it("skips invalid scripts and rejects missing or excessive ingredient data", () => {
    expect(extractRecipe(`<script type='application/ld+json'>{bad}</script>${html(recipe)}`)?.name).toBe("Rice bowl");
    expect(extractRecipe(html({ ...recipe, recipeIngredient: [] }))).toBeNull();
    expect(extractRecipe(html({ ...recipe, recipeIngredient: Array(101).fill("rice") }))).toBeNull();
    expect(extractRecipe(`<script>${JSON.stringify(recipe)}</script>`)).toBeNull();
    expect(extractRecipe(html({ "@type": "Article", name: "No recipe" }))).toBeNull();
  });
  it("treats instructions as text, not executable markup", () => {
    expect(extractRecipe(html({ ...recipe, recipeInstructions: "<img src=x onerror=alert(1)>" }))?.recipeInstructions).toEqual(["<img src=x onerror=alert(1)>"]);
  });
});
describe("ingredient parsing", () => {
  it.each([
    ["250 g rice", 250], ["0,5 kg riže", 500], ["100 gr brašna", 100], ["1/2 kg chicken", 500],
    ["1 1/2 kg rice", 1500], ["½ kg rice", 500], ["1½ kg rice", 1500], ["2 pcs eggs", 100], ["2 komada jaja", 100], ["2 eggs", 100],
    ["100 ml water", 100], ["1 l mlijeka", 1030], ["1 cup flour", 127.2], ["1 šolja brašna", 127.2], ["1 tbsp oil", 13.8], ["1 kašika ulja", 13.8], ["1 tsp sugar", 4.2], ["1 kašičica šećera", 4.2],
  ])("parses %s to %s grams", (line, grams) => expect(parseIngredient(line).grams).toBe(grams));
  it("leaves unknown density, pieces and amounts for manual review", () => {
    for (const line of ["1 cup chopped vegetables", "2 pcs peppers", "salt to taste", "2 oz flour", "0 g rice", "1/0 g rice", "20000 g rice"]) expect(parseIngredient(line).grams).toBeNull();
    expect(parseIngredient("1 tbsp oil").approximate).toBe(true);
    expect(parseIngredient("100 g rice").approximate).toBe(false);
  });
  it("matches bilingual keywords and custom catalogue foods without inventing unknown foods", () => {
    expect(matchIngredient("200 g white rice", foods).food?.id).toBe("builtin:rice");
    expect(matchIngredient("200 g bijele riže", foods).food?.id).toBe("builtin:rice");
    const custom = foodSchema.parse({ ...foods[0], id: "custom-food", name: "Dragon fruit", nameBs: "Pitaja" });
    expect(matchIngredient("100 g pitaja", [...foods, custom]).food?.id).toBe(custom.id);
    expect(matchIngredient("100 g unknownzorb", foods).food).toBeNull();
  });
});

describe("recipe URL safety boundary", () => {
  it.each([
    "http://recipes.com/food", "https://localhost/food", "https://foo.localhost/food", "https://router.local/food",
    "https://service.internal/food", "https://localhost./food", "https://10.0.0.1/", "https://127.0.0.1/",
    "https://2130706433/", "https://0x7f000001/", "https://169.254.169.254/", "https://172.16.0.1/",
    "https://192.168.1.1/", "https://100.64.0.1/", "https://100.127.255.254/", "https://[::1]/",
    "https://[fc00::1]/", "https://[::ffff:127.0.0.1]/", "https://example.com:8443/", "https://user:pass@recipes.com/",
  ])("rejects non-public URL %s", url => expect(() => safeRecipeUrl(url)).toThrow());
  it("accepts public HTTPS recipes and normalizes URLs before checking", () => {
    expect(safeRecipeUrl("https://recipes.com/pie").href).toBe("https://recipes.com/pie");
    expect(safeRecipeUrl("https://8.8.8.8/").hostname).toBe("8.8.8.8");
  });
  it("does not guess grams for quantity ranges", () => {
    expect(parseIngredient("2–3 eggs").grams).toBeNull();
    expect(parseIngredient("1-2 cups flour").grams).toBeNull();
  });
});

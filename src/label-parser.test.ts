import { describe, expect, it } from "vitest";
import { labelPer100g, parseNutritionLabel } from "./label-parser";

describe("nutrition label review", () => {
  it("extracts Bosnian decimal commas and kcal, never kJ, sugars or salt", () => {
    const result = parseNutritionLabel("Na 100 g\nEnergetska vrijednost 840 kJ / 200 kcal\nMasti 3,5 g\nod kojih zasićene 1 g\nUgljikohidrati 30 g\nod kojih šećeri 20 g\nBjelančevine 12,5 g\nVlakna 4 g\nSol 0,5 g");
    expect(result).toEqual({ basis: "100g", values: { calories: 200, protein: 12.5, carbs: 30, fat: 3.5, fibre: 4 } });
  });
  it("does not infer missing macros or fibre from unrelated values", () => {
    expect(parseNutritionLabel("Energy 840 kJ\nSugars 3 g\nSalt 1 g\nSaturated fat 2 g").values).toEqual({ calories: null, protein: null, carbs: null, fat: null, fibre: null });
  });
  it("leaves multiple columns, duplicate rows, inequalities and malformed numbers unresolved", () => {
    const result = parseNutritionLabel("Per 100 g / serving 30 g\nCalories 200 kcal 60 kcal\nProtein 10 g\nProtein 3 g\nCarbohydrates <0.5 g\nFat 1.2.3 g");
    expect(result.basis).toBe("mixed");
    expect(Object.values(result.values)).toEqual([null, null, null, null, null]);
  });
  it("identifies liquid and serving hints without assuming their mass", () => {
    expect(parseNutritionLabel("Per 100 ml\nProtein 3 g").basis).toBe("ml");
    expect(parseNutritionLabel("Per portion\nProtein 3 g").basis).toBe("serving");
    expect(parseNutritionLabel("Protein 3 g").basis).toBe("unknown");
  });
  it("converts only confirmed mass and preserves unknown fibre", () => {
    const { values } = parseNutritionLabel("Per serving\nEnergy 120 kcal\nProtein 4.5 g\nCarbs 20 g\nTotal fat 2 g");
    expect(labelPer100g(values, 50)).toEqual({ calories: 240, protein: 9, carbs: 40, fat: 4, fibre: null });
    expect(labelPer100g(values, 0)).toBeNull();
    expect(labelPer100g(values, NaN)).toBeNull();
    expect(labelPer100g(values, 1)).toBeNull();
    expect(parseNutritionLabel("Fibre 0 g").values.fibre).toBe(0);
  });
});

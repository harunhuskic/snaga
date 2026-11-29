import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyData, profileSchema, type ViewProps } from "./domain";
import Train from "./Train";
import RankCard from "./RankCard";
import { WeeklyChallenges } from "./WeeklyGoals";

function fixture() {
  const state = emptyData();
  state.profile = profileSchema.parse({
    id: "profile", name: "Test", lang: "en", age: 30, height: 175, weight: 80,
    sex: "male", goals: ["muscle"], activity: "moderate", experience: "intermediate",
    days: 3, minutes: 45, location: "gym", equipment: ["dumbbells"], restrictions: "",
    allergies: "", dislikes: "", diet: "mixed", budget: 80, meals: 3, cookingMinutes: 30,
    usualFoods: "", specialNutrition: false, manualCalories: null, manualProtein: null,
  });
  return state;
}

const save: ViewProps["save"] = async () => {};
const remove: ViewProps["remove"] = async () => {};

describe("focused screen hierarchy", () => {
  it("puts workout starts before collapsed settings and explains prescriptions without RIR shorthand", () => {
    const html = renderToStaticMarkup(<Train state={fixture()} lang="en" save={save} remove={remove} notify={() => {}} />);
    expect(html.indexOf("Start this session")).toBeLessThan(html.indexOf("Plan settings"));
    expect(html).toContain('<details class="panel plan-settings">');
    expect(html).toContain('<details class="panel plan-rules">');
    expect(html).toContain('<details class="plan-exercises">');
    expect(html).toContain("stop 2 reps short");
    expect(html).not.toContain("2 RIR");
    // The calendar tab is rendered but hidden; count primaries in the visible plan only.
    const plan = html.slice(html.indexOf('class="program-grid"'));
    expect((plan.match(/class="btn primary"/g) ?? []).length).toBe(1);
  });

  it("renders one compact row of three stamps without a duplicate weekly counter", () => {
    const state = fixture();
    const html = renderToStaticMarkup(<WeeklyChallenges state={state} lang="bs" compact />);
    expect(html).toContain('class="today-stamps"');
    expect(html).toContain("Trening");
    expect(html).toContain("Dnevnik hrane");
    expect(html).toContain("Pregled");
    expect((html.match(/<small>/g) ?? []).length).toBe(3);
    expect(html).not.toContain('class="challenge-list"');
    expect(html).not.toMatch(/<p(?:\s|>)/);
  });

  it("keeps the XP bar in the compact strip and the ladder only in the full rank card", () => {
    const compact = renderToStaticMarkup(<RankCard workouts={[]} lang="en" compact />);
    expect(compact).toContain("<progress");
    expect(compact).not.toContain("<details");
    const full = renderToStaticMarkup(<RankCard workouts={[]} lang="en" />);
    expect(full).toContain('id="training-rank"');
    expect(full).toContain("Rank ladder &amp; XP rules");
  });
});

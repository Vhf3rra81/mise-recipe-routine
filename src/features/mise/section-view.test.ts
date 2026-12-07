import { describe, expect, it } from "vitest";
import { sectionView, teamProfiles } from "./domain";

const data = {
  tasks: [
    { id: "a", section: "Patisserie", recipeId: "r1" },
    { id: "b", section: "Saucier", recipeId: "r2" },
  ],
  recipes: [{ id: "r1" }, { id: "r2" }, { id: "r3" }],
} as never;

describe("section profiles", () => {
  it("shows a section only its tasks and the recipes they use", () => {
    const v = sectionView(data, "Patisserie") as unknown as { tasks: { id: string }[]; recipes: { id: string }[] };
    expect(v.tasks.map((t) => t.id)).toEqual(["a"]);
    expect(v.recipes.map((r) => r.id)).toEqual(["r1"]);
  });
  it("gives full view to management profiles", () => {
    expect(sectionView(data, null)).toBe(data);
  });
  it("offers Chefe Executivo, Sous-Chef and Patisserie logins", () => {
    expect(teamProfiles).toEqual(expect.arrayContaining(["Chefe Executivo", "Sous-Chef", "Patisserie"]));
  });
});

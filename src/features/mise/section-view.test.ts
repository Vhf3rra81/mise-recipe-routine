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
  it("offers Sous-Chef, Patisserie and Staff logins, and no Chefe Executivo: the admin heads the kitchen", () => {
    expect(teamProfiles).toEqual(expect.arrayContaining(["Sous-Chef", "Patisserie", "Staff"]));
    expect(teamProfiles).not.toContain("Chefe Executivo");
  });
});

import { stampSection, profileLabel } from "./domain";
import { profileAllows, type Operation } from "./sync-model";
import { accessExpired, accessExpiry } from "./section-accounts";
const op = (table: Operation["table"], value: Record<string, unknown>, version = 0, deleted = false): Operation =>
  ({ table, key: "k", version, value, deleted, patch: {}, removed: [] });
describe("kitchen chart profiles", () => {
  it("Sous-Chef sees every task and recipe", () => {
    const v = sectionView(data, "Sous-Chef") as unknown as { tasks: unknown[]; recipes: unknown[] };
    expect(v.tasks).toHaveLength(2);
    expect(v.recipes).toHaveLength(3);
  });
  it("Sous-Chef adds, edits and deletes tasks and recipes of any section but touches no other area", () => {
    expect(profileAllows("Sous-Chef", [op("tasks", { section: "Saucier" }), op("recipes", {}), op("recipe_ingredients", {})])).toBe(true);
    expect(profileAllows("Sous-Chef", [op("tasks", { section: "Saucier" }, 1)])).toBe(true);
    expect(profileAllows("Sous-Chef", [op("recipes", {}, 2, true)])).toBe(true);
    expect(profileAllows("Sous-Chef", [op("products", {})])).toBe(false);
    expect(profileAllows("Sous-Chef", [op("day_plans", {})])).toBe(false);
    expect(profileAllows("Sous-Chef", [op("stock_movements", {})])).toBe(false);
  });
  it("Chef de Pâtisserie adds, edits and deletes tasks and recipes only in its own section", () => {
    expect(profileAllows("Patisserie", [op("tasks", { section: "Patisserie" }), op("recipes", { section: "Patisserie" }), op("recipe_ingredients", {})])).toBe(true);
    expect(profileAllows("Patisserie", [op("tasks", { section: "Patisserie" }, 1), op("recipes", { section: "Patisserie" }, 1, true)])).toBe(true);
    expect(profileAllows("Patisserie", [op("tasks", { section: "Saucier" })])).toBe(false);
    expect(profileAllows("Patisserie", [op("tasks", { section: "Saucier" }, 1)])).toBe(false);
    expect(profileAllows("Patisserie", [op("recipes", {}, 1)])).toBe(false);
  });
  it("what the Chef de Pâtisserie adds is stamped with its section and existing rows are untouched", () => {
    const before = { tasks: [{ id: "a", section: "Saucier" }], recipes: [{ id: "r1" }] } as unknown as typeof data;
    const after = { tasks: [{ id: "a", section: "Saucier" }, { id: "n", section: "Garde-manger" }], recipes: [{ id: "r1" }, { id: "r9" }] } as unknown as typeof data;
    const out = stampSection(before, after, "Patisserie") as unknown as { tasks: { section?: string }[]; recipes: { section?: string }[] };
    expect(out.tasks.map((t) => t.section)).toEqual(["Saucier", "Patisserie"]);
    expect(out.recipes.map((r) => r.section)).toEqual([undefined, "Patisserie"]);
    expect(stampSection(before, after, null)).toBe(after);
    const rules = { before: { products: { a: 1 }, tasks: [], recipes: [] }, after: { products: { a: 2 }, tasks: [], recipes: [] } } as never as { before: typeof data; after: typeof data };
    expect((stampSection(rules.before, rules.after, "Sous-Chef") as unknown as { products: unknown }).products).toEqual({ a: 1 });
  });
  it("a section also sees the recipes it created, before any task uses them", () => {
    const d = { tasks: [], recipes: [{ id: "r1", section: "Patisserie" }, { id: "r2" }] } as unknown as typeof data;
    expect((sectionView(d, "Patisserie") as unknown as { recipes: { id: string }[] }).recipes.map((r) => r.id)).toEqual(["r1"]);
  });
  it("Entremetier, Saucier and Garde-manger only read", () => {
    for (const s of ["Entremetier", "Saucier", "Garde-manger"]) expect(profileAllows(s, [op("tasks", { section: s })])).toBe(false);
    expect(profileAllows(null, [op("products", {}, 3, true)])).toBe(true);
  });
  it("generated passwords are valid for 7 days", () => {
    const issued = Date.parse("2026-12-16T10:00:00Z");
    const expires = accessExpiry(issued);
    expect(expires).toBe("2026-12-23T10:00:00.000Z");
    expect(accessExpired(expires, issued + 7 * 86_400_000 - 1)).toBe(false);
    expect(accessExpired(expires, issued + 7 * 86_400_000)).toBe(true);
    expect(accessExpired(null)).toBe(false);
  });
  it("shows the pastry profile as Chef de Pâtisserie", () => {
    expect(profileLabel("Patisserie")).toBe("Chef de Pâtisserie");
    expect(profileLabel("Saucier")).toBe("Saucier");
  });
});

import { describe, expect, it } from "vitest";
import { recipeAllergens, sectionView, taskIngredients, type Data, type ProductRule } from "./domain";
import { applyRows, resyncRows, type EntityRow } from "./sync-model";

const recipe = (id: string) => ({ id, name: id, category: "", yield: "10", ingredients: [{ id: `${id}-i`, product: "Farinha", quantity: "1", unit: "kg" }], instructions: "", notes: "", attachments: [] });
const task = (id: string, section: string, recipeId: string) => ({ id, date: "2026-12-07", shift: "Manhã", section, description: id, recipeId, people: "20" });
const data = { recipes: [recipe("r-pat"), recipe("r-gm")], tasks: [task("t-pat", "Patisserie", "r-pat"), task("t-gm", "Garde-manger", "r-gm")], productions: [], people: {} } as unknown as Data;

describe("section read isolation", () => {
  it("a section sees only its tasks and their recipes", () => {
    const v = sectionView(data, "Patisserie");
    expect(v.tasks.map((t) => t.id)).toEqual(["t-pat"]);
    expect(v.recipes.map((r) => r.id)).toEqual(["r-pat"]);
  });
  it("a manager keeps seeing everything", () => {
    expect(sectionView(data, null).tasks).toHaveLength(2);
  });
  it("allergen-only product rules keep Mise-en-place and allergens working without prices", () => {
    const products = { farinha: { allergens: ["Glúten"] } as unknown as ProductRule };
    const d = { ...data, products };
    expect(taskIngredients(d, d.tasks[0]!)?.rows?.[0]).toMatchObject({ product: "Farinha", amount: 2 });
    expect(recipeAllergens(d.recipes[0]!, products)).toEqual(["Glúten"]);
    expect(JSON.stringify(products)).not.toMatch(/price|supplier/);
  });
  it("a full resync purges a task that moved to another section", () => {
    const row = (key: string): EntityRow => ({ table: "tasks", id: key, kitchen_owner: "o", entity_key: key, version: 1, updated_at: "", deleted_at: null, payload: {} });
    const cached = applyRows({}, [row("t-pat"), row("t-moved")]);
    expect(Object.keys(cached)).toHaveLength(2);
    expect(Object.values(resyncRows([row("t-pat")])).map((r) => r.entity_key)).toEqual(["t-pat"]);
  });
});

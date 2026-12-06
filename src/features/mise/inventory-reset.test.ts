import { describe, expect, it } from "vitest";
import { inventory, resetInventoryValues, shopping, type Data } from "./domain";

const fixture = (): Data => ({
  recipes: [{ id: "r", name: "Sopa", category: "", yield: "1", ingredients: [{ id: "i", product: "Farinha", quantity: "0.2", unit: "kg" }], instructions: "", notes: "", attachments: [] }],
  tasks: [{ id: "t", name: "Preparar", date: "2026-12-06", shift: "Manhã", time: "", type: "Preparação", recipeId: "r", people: "1", notes: "" }],
  productions: [], people: { "2026-12-06": "1" }, products: { farinha: { unit: "kg", packUnit: "saco", pack: "1", minUse: "", fraction: true } },
  stock: [{ id: "s1", product: "Farinha", amount: 1, unit: "kg", date: "2026-12-06" }, { id: "s2", product: "Ovos", amount: 6, unit: "un", date: "2026-12-06" }],
});

describe("Limpar apenas valores do inventário", () => {
  it("repõe todos os saldos a zero sem retirar produtos", () => {
    const data = fixture();
    expect(inventory(data, "2026-12-06").find((r) => r.product === "Farinha")?.amount).toBe(0.8);
    expect(inventory(resetInventoryValues(data), "2026-12-06")).toEqual([
      { product: "Farinha", amount: 0, unit: "kg" }, { product: "Ovos", amount: 0, unit: "un" },
    ]);
  });
  it("mantém receitas, tarefas, regras e necessidades de compras", () => {
    const data = fixture();
    const before = structuredClone(data);
    const reset = resetInventoryValues(data);
    expect(reset.recipes).toEqual(before.recipes);
    expect(reset.tasks).toEqual(before.tasks);
    expect(reset.products).toEqual(before.products);
    expect(reset.people).toEqual(before.people);
    expect(reset.stock).toEqual(before.stock?.map((s) => ({ ...s, amount: 0 })));
    expect(shopping(reset, "2026-12-06", "2026-12-06")).toEqual(shopping(before, "2026-12-06", "2026-12-06"));
    expect(data).toEqual(before);
  });
  it("aceita novas entradas após a limpeza", () => {
    const reset = resetInventoryValues(fixture());
    reset.stock = [...(reset.stock ?? []), { id: "s3", product: "Farinha", amount: 2, unit: "kg", date: "2026-12-07" }];
    expect(inventory(reset, "2026-12-07").find((r) => r.product === "Farinha")?.amount).toBe(2);
  });
});
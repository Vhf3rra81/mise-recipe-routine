import { describe, expect, it } from "vitest";
import { shopping, type Data } from "./domain";
import { balances, clearMovements, movement } from "./movements";

const fixture = (): Data => ({
  recipes: [{ id: "r", name: "Sopa", category: "", yield: "1", ingredients: [{ id: "i", product: "Farinha", quantity: "0.2", unit: "kg" }], instructions: "", notes: "", attachments: [] }],
  tasks: [{ id: "t", name: "Preparar", date: "2026-12-06", shift: "Manhã", time: "", type: "Preparação", recipeId: "r", people: "1", notes: "" }],
  productions: [], people: { "2026-12-06": "1" }, products: { farinha: { unit: "kg", packUnit: "saco", pack: "1", minUse: "", fraction: true } },
  movements: [movement("Farinha", "entry", 0.8, "saco"), movement("Ovos", "entry", 6, "un")],
});

describe("Limpar apenas valores do inventário", () => {
  it("repõe todos os saldos a zero sem retirar produtos", () => {
    expect(balances(clearMovements(fixture())).map((b) => [b.product, b.qty])).toEqual([["Farinha", 0], ["Ovos", 0]]);
  });
  it("mantém receitas, tarefas, regras e necessidades de compras", () => {
    const data = fixture();
    const before = structuredClone(data);
    const reset = clearMovements(data);
    expect(reset.recipes).toEqual(before.recipes);
    expect(reset.tasks).toEqual(before.tasks);
    expect(reset.products).toEqual(before.products);
    expect(shopping(reset, "2026-12-06", "2026-12-06")).toEqual(shopping(before, "2026-12-06", "2026-12-06"));
    expect(data).toEqual(before);
  });
  it("aceita novas entradas após a limpeza", () => {
    const reset = clearMovements(fixture());
    reset.movements = [...(reset.movements ?? []), movement("Farinha", "entry", 2, "saco")];
    expect(balances(reset).find((b) => b.product === "Farinha")?.qty).toBe(2);
  });
});

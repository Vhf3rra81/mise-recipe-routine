import { describe, expect, it } from "vitest";
import { inventory, stockInPurchaseUnit, type Data, type ProductRule } from "./domain";
import { purchaseDisplay } from "./purchase-display";

const oil: ProductRule = { unit: "ml", packUnit: "garrafa", pack: "750", minUse: "", fraction: false };
describe("Stock na unidade de compra", () => {
  it.each([1, 2, 3])("apresenta %i unidades inteiras no stock", (amount) => {
    const stock = stockInPurchaseUnit(amount, "un", { ...oil, unit: "un", packUnit: "un", packContent: "1" });
    if (!stock) throw new Error("Stock não convertido");
    expect(purchaseDisplay(stock).amount).toBe(amount);
  });
  it("aplica a apresentação inteira ao stock comprado à unidade sem alterar o saldo físico", () => {
    const stock = stockInPurchaseUnit(0.65, "kg", { ...oil, unit: "kg", packUnit: "un", packContent: "0.75" });
    if (!stock) throw new Error("Stock não convertido");
    const before = { ...stock };
    expect(purchaseDisplay(stock).amount).toBe(1);
    expect(stock.amount).toBeCloseTo(0.65 / 0.75, 12);
    expect(stock).toEqual(before);
  });
  it("apresenta 1,5 L como duas garrafas de 750 ml", () => {
    expect(stockInPurchaseUnit(1.5, "L", oil)).toEqual({ amount: 2, unit: "garrafa" });
  });
  it("mantém a fração restante após consumir 100 ml, sem arredondar a garrafa para cima", () => {
    const data: Data = {
      recipes: [{ id: "r", name: "Sopa", yield: "1", category: "", ingredients: [{ id: "i", product: "Azeite", quantity: "100", unit: "ml" }], instructions: "", notes: "", attachments: [] }],
      tasks: [{ id: "t", name: "Preparar", date: "2026-12-06", shift: "Manhã", time: "", type: "Preparação", notes: "", recipeId: "r", people: "1" }],
      productions: [], people: {}, products: { azeite: oil }, stock: [{ id: "s", product: "Azeite", amount: 0.75, unit: "L", date: "2026-12-06" }],
    };
    const before = JSON.stringify(data);
    const row = inventory(data, "2026-12-06")[0];
    if (!row) throw new Error("Stock não calculado");
    expect(row.amount).toBe(0.65);
    expect(stockInPurchaseUnit(row.amount, row.unit, oil)?.amount).toBeCloseTo(650 / 750, 12);
    expect(JSON.stringify(data)).toBe(before);
  });
  it("apresenta 12 ovos como duas caixas de 6", () => {
    expect(stockInPurchaseUnit(12, "un", { ...oil, unit: "un", packUnit: "caixa", pack: "6" })).toEqual({ amount: 2, unit: "caixa" });
  });
  it("respeita o conteúdo editado de um saco de 5 Kg", () => {
    expect(stockInPurchaseUnit(10, "kg", { ...oil, unit: "kg", packUnit: "saco", packContent: "5" })).toEqual({ amount: 2, unit: "saco" });
  });
  it("não inventa conversões quando falta conteúdo ou equivalência", () => {
    expect(stockInPurchaseUnit(1, "L", { ...oil, packContent: "" })).toBeNull();
    expect(stockInPurchaseUnit(1, "kg", oil)).toBeNull();
    expect(stockInPurchaseUnit(1, "L")).toBeNull();
  });
});
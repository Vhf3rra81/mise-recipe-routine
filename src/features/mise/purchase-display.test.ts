import { describe, expect, it } from "vitest";
import { purchaseFor } from "./domain";
import { purchaseDisplay } from "./purchase-display";

describe("Apresentação das compras em unidades inteiras", () => {
  it("apresenta zero sem sinal negativo após limpar stock", () => {
    expect(purchaseDisplay({ amount: 0, unit: "un" }).amount).toBe(0);
  });
  it.each([1, 2, 3])("mantém %i unidades inteiras", (amount) => {
    expect(purchaseDisplay({ amount, unit: "un" }).amount).toBe(amount);
  });
  it("apresenta unidades de compra em vez do peso, sem alterar o cálculo", () => {
    const rule = { unit: "kg" as const, packUnit: "un", packContent: "0.750", pack: "0.750", minUse: "", fraction: true };
    const purchase = purchaseFor(3.3, "kg", rule);
    if (!purchase) throw new Error("Compra não calculada");
    const snapshot = { ...purchase };
    expect(purchaseDisplay(purchase, rule).amount).toBe(5);
    expect(purchase.packs).toBeCloseTo(4.4, 12);
    expect(purchase.amount).toBe(3.3);
    expect(purchase).toEqual(snapshot);
  });
  it("não apresenta uma fração positiva como zero unidades", () => {
    expect(purchaseDisplay({ amount: 0.2, unit: "un" }).amount).toBe(1);
  });
  it.each(["kg", "g", "L", "ml", "garrafa", "caixa"])("não arredonda compras em %s", (unit) => {
    expect(purchaseDisplay({ amount: 1.234567, unit }).amount).toBe(1.234567);
  });
  it("mantém as frações das outras apresentações de compra", () => {
    expect(purchaseDisplay({ amount: 3.3, unit: "kg", packs: 4.4 }, {
      unit: "kg", packUnit: "saco", pack: "0.75", minUse: "", fraction: true,
    }).amount).toBe(4.4);
  });
});
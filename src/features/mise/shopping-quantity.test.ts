import { describe, expect, it } from "vitest";
import { purchaseFor, shoppingQuantity } from "./domain";

describe("Precisão apresentada nas Compras", () => {
  it("arredonda a duas casas decimais, sem zeros desnecessários", () => {
    expect(shoppingQuantity(1.23456)).toBe("1,23");
    expect(shoppingQuantity(1.235)).toBe("1,24");
    expect(shoppingQuantity(1.2)).toBe("1,2");
    expect(shoppingQuantity(2)).toBe("2");
  });
  it("não apresenta quantidades pequenas positivas como zero", () => {
    expect(shoppingQuantity(0.033)).toBe("0,03");
    expect(shoppingQuantity(0.005)).toBe("0,01");
    expect(shoppingQuantity(0.0005)).toBe("< 0,01");
    expect(shoppingQuantity(0)).toBe("0");
  });
  it("arredonda a fração de compra apenas na apresentação", () => {
    const purchase = purchaseFor(100, "ml", { unit: "ml", packUnit: "garrafa", pack: "750", minUse: "", fraction: true });
    if (!purchase || purchase.packs === undefined) throw new Error("Compra não calculada");
    expect(shoppingQuantity(purchase.packs)).toBe("0,13");
    expect(purchase.packs).toBeCloseTo(100 / 750, 12);
    expect(purchase.amount).toBe(100);
  });
});
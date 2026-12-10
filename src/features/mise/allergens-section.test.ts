import { describe, expect, it } from "vitest";
import { allergensConfirmed, productKey, type Recipe, type ProductRule } from "./domain";

const recipe = { id: "r", name: "r", category: "", yield: "1", ingredients: [{ id: "i", product: "Farinha", quantity: "1", unit: "kg" }], instructions: "", notes: "", attachments: [] } as unknown as Recipe;
describe("section allergens", () => {
  it("keys match the server normalisation (accents, tabs, nbsp)", () => {
    expect(productKey("\t  ÁGUA\u00a0 ")).toBe("água");
    expect(productKey(" Açúcar  ")).toBe("açúcar");
  });
  it("stays «por confirmar» until a full sync and a received rule", () => {
    const products = { farinha: { allergens: [] } as unknown as ProductRule };
    expect(allergensConfirmed(recipe, products, false)).toBe(false);
    expect(allergensConfirmed(recipe, {}, true)).toBe(false);
    expect(allergensConfirmed(recipe, products, true)).toBe(true);
  });
});

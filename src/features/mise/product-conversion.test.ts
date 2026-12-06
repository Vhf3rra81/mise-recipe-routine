import { describe, expect, it } from "vitest";
import { convertMeasure, ingredientCost, recipeCost, purchaseFor, purchaseInNeedUnit, inventory, taskIngredients, shopping, normalizeIngredient, type ProductRule, type Data, type Ingredient } from "./domain";

const flour: ProductRule = { unit: "kg", packUnit: "saco", pack: "1", price: "2", minUse: "", fraction: false };
const oil: ProductRule = { unit: "ml", packUnit: "garrafa", pack: "750", price: "7,50", minUse: "", fraction: false };
const eggs: ProductRule = { unit: "un", packUnit: "caixa", pack: "6", price: "3", minUse: "", fraction: false };
const item = (product: string, quantity: string, unit: string): Ingredient => ({ id: product, product, quantity, unit });
function data(): Data {
  return {
    recipes: [{ id: "r", name: "Teste", category: "", yield: "2", instructions: "", notes: "", attachments: [], ingredients: [item("Farinha", "200", "g"), item("Azeite", "100", "ml"), item("Ovos", "2", "un")] }],
    tasks: [{ id: "t", name: "Preparar", date: "2026-12-06", people: "2", recipeId: "r", shift: "Manhã", time: "", notes: "", type: "Preparação" }],
    productions: [], people: {}, products: { farinha: flour, azeite: oil, ovos: eggs },
    stock: [{ id: "s1", product: "Farinha", unit: "kg", amount: 1, date: "2026-12-06" }, { id: "s2", product: "Azeite", unit: "ml", amount: 750, date: "2026-12-06" }, { id: "s3", product: "Ovos", unit: "un", amount: 6, date: "2026-12-06" }],
  };
}
describe("Utilização e compra independentes", () => {
  it("preserva 200 g de farinha na receita e compra um saco de 1 kg", () => {
    const i = item("Farinha", "200", "g");
    expect(normalizeIngredient(i)).toEqual(i);
    expect(purchaseFor(200, "g", flour)).toMatchObject({ amount: 1, unit: "kg", packs: 1 });
    expect(ingredientCost(i, flour)).toBeCloseTo(0.4);
  });
  it("100 ml de azeite custam 1 euro numa garrafa de 750 ml a 7,50 euros", () => {
    expect(ingredientCost(item("Azeite", "100", "ml"), oil)).toBe(1);
    expect(purchaseFor(100, "ml", oil)).toMatchObject({ amount: 750, packs: 1 });
  });
  it("2 ovos custam só a fração usada de uma caixa de 6", () => {
    expect(ingredientCost(item("Ovos", "2", "un"), eggs)).toBe(1);
    expect(purchaseFor(2, "un", eggs)).toMatchObject({ amount: 6, packs: 1 });
  });
  it("14 ovos exigem 2 caixas de 12, sem alterar o consumo", () => {
    expect(purchaseFor(14, "un", { ...eggs, pack: "12" })).toMatchObject({ amount: 24, packs: 2 });
  });
  it("ovos também podem ser comprados à unidade", () => {
    const rule: ProductRule = { ...eggs, packUnit: "un", price: "0,5" };
    expect(purchaseFor(2, "un", rule)).toMatchObject({ amount: 2, packs: 2 });
    expect(ingredientCost(item("Ovos", "2", "un"), rule)).toBe(1);
  });
  it("permite comprar uma fração sem arredondar o consumo nem o custo", () => {
    const p = purchaseFor(100, "ml", { ...oil, fraction: true });
    expect(p?.amount).toBe(100);
    expect(p?.packs).toBeCloseTo(100 / 750);
    expect(ingredientCost(item("Azeite", "100", "ml"), { ...oil, fraction: true })).toBe(1);
  });
  it("desconta consumo contado do stock pesado apenas com equivalência definida", () => {
    const d = data();
    d.products = { ...d.products, ovos: { ...eggs, perUnit: "50", perUnitUnit: "g" } };
    d.stock = [{ id: "s", product: "Ovos", unit: "kg", amount: 0.6, date: "2026-12-06" }];
    expect(inventory(d, "2026-12-06").find((r) => r.product === "Ovos")).toMatchObject({ amount: 10, unit: "un" });
  });
  it("mede sacos em kg mesmo quando a unidade de cálculo é g", () => {
    expect(purchaseFor(200, "g", { ...flour, unit: "g", packUnit: "kg" })).toMatchObject({ amount: 1000, packs: 1 });
  });
  it("usa o conteúdo editado de 5 Kg mesmo quando a unidade de compra é Kg", () => {
    const rule: ProductRule = { ...flour, packUnit: "kg", pack: "5", packContent: "5", price: "10" };
    expect(purchaseFor(6, "kg", rule)).toMatchObject({ amount: 10, packs: 2, pack: 5 });
    expect(ingredientCost(item("Farinha", "200", "g"), rule)).toBeCloseTo(0.4);
  });
  it("não substitui um conteúdo explicitamente apagado por um valor automático", () => {
    expect(purchaseFor(6, "kg", { ...flour, packUnit: "kg", packContent: "" })).toBeNull();
  });
  it("não converte contagens em peso sem equivalência explícita", () => {
    expect(convertMeasure(2, "un", "kg")).toBeNull();
    expect(ingredientCost(item("Cebola", "2", "un"), flour)).toBeNull();
    const rule: ProductRule = { ...flour, perUnit: "150", perUnitUnit: "g" };
    expect(convertMeasure(2, "un", "kg", rule)).toBeCloseTo(0.3);
    expect(convertMeasure(0.3, "kg", "un", rule)).toBeCloseTo(2);
    expect(convertMeasure(1, "kg", "L", rule)).toBeNull();
  });
  it("custos, mise-en-place, compras e inventário usam a mesma conversão", () => {
    const d = data();
    const recipe = d.recipes[0]; const task = d.tasks[0];
    if (!recipe || !task) throw new Error("Missing fixture");
    const before = JSON.stringify(recipe);
    expect(recipeCost(recipe, d.products)).toEqual({ total: 2.4, perPerson: 1.2 });
    expect(taskIngredients(d, task)?.rows[0]).toEqual({ product: "Farinha", unit: "g", amount: 200 });
    expect(shopping(d, "2026-12-06", "2026-12-06").rows.find((r) => r.product === "Farinha")?.amount).toBe(0.2);
    expect(purchaseInNeedUnit(d, { product: "Azeite", amount: 0.1, unit: "L" })).toBe(0.75);
    expect(inventory(d, "2026-12-06").find((r) => r.product === "Farinha")?.amount).toBe(0.8);
    expect(inventory(d, "2026-12-06").find((r) => r.product === "Azeite")?.amount).toBe(0.65);
    expect(inventory(d, "2026-12-06").find((r) => r.product === "Ovos")?.amount).toBe(4);
    expect(JSON.stringify(recipe)).toBe(before);
  });
  it("não apresenta custos totais incompletos como completos", () => {
    const recipe = data().recipes[0];
    if (!recipe) throw new Error("Missing recipe");
    expect(recipeCost(recipe, { farinha: flour }).total).toBeNull();
  });
  it("preserva regras antigas sem inventar embalagem nem preço", () => {
    const legacy: ProductRule = { unit: "g", pack: "1000", minUse: "300", fraction: true };
    expect(purchaseFor(0.72, "kg", legacy)?.amount).toBe(900);
    expect(ingredientCost(item("Farinha", "200", "g"), legacy)).toBeNull();
  });
});
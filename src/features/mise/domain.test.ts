import { describe, it, expect } from "vitest";
import {
  shopping,
  inventory,
  decimal,
  quantity,
  monday,
  addDays,
  ingredientsFromText,
  ingredientsToText,
  normalizeIngredient,
  standardIngredientUnit,
  ingredientUnitForProduct,
  taskIngredients,
  type Data,
  type Task,
} from "./domain";
import { purchaseFor, purchaseInNeedUnit, pendingTasks, withDailyPeople, recipeUnits } from "./domain";

function task(id: string, date: string, people: string): Task {
  return {
    id,
    name: "Almoço",
    date,
    shift: "Manhã",
    time: "10:00",
    type: "Produção",
    notes: "",
    recipeId: "r1",
    people,
  };
}
function fixture(): Data {
  return {
    tasks: [task("t1", "2026-11-28", "20"), task("t2", "2026-11-29", "30")],
    people: {},
    productions: [],
    recipes: [
      {
        id: "r1",
        name: "Arroz",
        category: "",
        yield: "10",
        instructions: "",
        notes: "",
        attachments: [],
        ingredients: [
          { id: "i1", product: "Arroz", quantity: "1,5", unit: "kg" },
          { id: "i2", product: "Sal", quantity: "20", unit: "g" },
        ],
      },
    ],
  };
}
describe("Ingredientes em caixas de texto", () => {
  it("lê uma linha por ingrediente a partir das três caixas", () => {
    const list = ingredientsFromText({
      products: "Cenoura\nAlho\nAzeite",
      quantities: "500\n2\n30",
      units: "g\nun\nml",
    });
    expect(list.map((i) => [i.product, i.quantity, i.unit])).toEqual([
      ["Cenoura", "500", "g"],
      ["Alho", "2", "un"],
      ["Azeite", "30", "ml"],
    ]);
  });

  it("ignora linhas sem produto e completa quantidades e unidades em falta", () => {
    const list = ingredientsFromText({
      products: "Cenoura\n\nAlho",
      quantities: "500",
      units: "",
    });
    expect(list.map((i) => [i.product, i.quantity, i.unit])).toEqual([
      ["Cenoura", "500", ""],
      ["Alho", "", ""],
    ]);
  });

  it("converte a lista existente de volta às três caixas", () => {
    const text = ingredientsToText([
      { id: "a", product: "Cenoura", quantity: "500", unit: "g" },
      { id: "b", product: "Alho", quantity: "2", unit: "un" },
    ]);
    expect(text).toEqual({ products: "Cenoura\nAlho", quantities: "500\n2", units: "g\nUnid" });
  });

  it("mantém as quantidades tal como foram escritas para a regra de compras", () => {
    const list = ingredientsFromText({ products: "Cenoura", quantities: "1,5", units: "kg" });
    expect(decimal(list[0]?.quantity ?? "")).toBe(1.5);
  });
});
describe("Regras de compras da Mise", () => {
  it("o stock só desconta consumos desde a data de entrada", () => {
    const data = fixture();
    data.stock = [{ id: "s", product: "Arroz", unit: "kg", amount: 10, date: "2026-11-30" }];
    expect(inventory(data, "2026-11-30").find((r) => r.product === "Arroz")?.amount).toBe(10);
  });
  it("mostra pequenas quantidades sem as transformar em 0", () => {
    expect(quantity(0.02)).not.toBe("0");
  });
  it("calcula quantidade da ficha × pessoas / rendimento, não uma porção fixa", () => {
    const result = shopping(fixture(), "2026-11-28", "2026-11-28");
    expect(result.rows.find((r) => r.product === "Arroz")?.amount).toBe(3);
    expect(result.rows.find((r) => r.product === "Sal")?.amount).toBe(0.04);
  });
  it("agrega produtos da semana numa só linha por produto e unidade", () => {
    const result = shopping(fixture(), "2026-11-23", "2026-11-29");
    expect(result.rows.find((r) => r.product === "Arroz")).toEqual({
      product: "Arroz",
      unit: "kg",
      amount: 7.5,
    });
    expect(result.rows).toHaveLength(2);
  });
  it("agrega gramas e quilogramas após converter para kg", () => {
    const data = fixture();
    data.recipes[0]?.ingredients.push({ id: "i3", product: "Arroz", quantity: "500", unit: "g" });
    expect(
      shopping(data, "2026-11-28", "2026-11-28")
        .rows.filter((r) => r.product === "Arroz")
        .map((r) => [r.unit, r.amount]),
    ).toEqual([["kg", 4]]);
  });
  it("não inventa quantidades quando faltam pessoas", () => {
    const data = fixture();
    data.tasks.forEach((t) => (t.people = ""));
    const result = shopping(data, "2026-11-28", "2026-11-28");
    expect(result.rows).toHaveLength(0);
    expect(result.warnings[0]?.area).toBe("tarefas");
  });
  it("não inventa quantidades quando falta rendimento", () => {
    const data = fixture();
    const recipe = data.recipes[0];
    if (recipe) recipe.yield = "";
    expect(shopping(data, "2026-11-28", "2026-11-28").rows).toHaveLength(0);
    expect(shopping(data, "2026-11-28", "2026-11-28").warnings[0]?.area).toBe("recipes");
  });
  it("retira os valores de uma ficha eliminada sem mostrar aviso", () => {
    const data = fixture();
    data.recipes = [];
    const result = shopping(data, "2026-11-28", "2026-11-28");
    expect(result.rows).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });
  it("preserva ingredientes não interpretáveis e avisa", () => {
    const data = fixture();
    const item = data.recipes[0]?.ingredients[0];
    if (item) item.quantity = "q.b.";
    const result = shopping(data, "2026-11-28", "2026-11-28");
    expect(result.rows.map((r) => r.product)).toEqual(["Sal"]);
    expect(item?.quantity).toBe("q.b.");
    expect(result.warnings).toHaveLength(1);
  });
  it("recalcula ao alterar a fonte única de pessoas e ingredientes", () => {
    const data = fixture();
    const first = data.tasks[0];
    if (first) first.people = "40";
    expect(
      shopping(data, "2026-11-28", "2026-11-28").rows.find((r) => r.product === "Arroz")?.amount,
    ).toBe(6);
    const item = data.recipes[0]?.ingredients[0];
    if (item) item.quantity = "2";
    expect(
      shopping(data, "2026-11-28", "2026-11-28").rows.find((r) => r.product === "Arroz")?.amount,
    ).toBe(8);
  });
  it("inclui só tarefas planeadas no período", () => {
    const data = fixture();
    expect(shopping(data, "2026-12-28", "2026-12-28").rows).toHaveLength(0);
  });
  it("ignora sempre a água na lista de compras", () => {
    const data = fixture();
    data.recipes[0]?.ingredients.push(
      { id: "w1", product: "Água", quantity: "2", unit: "L" },
      { id: "w2", product: " agua ", quantity: "1", unit: "L" },
    );
    const result = shopping(data, "2026-11-28", "2026-11-28");
    expect(result.rows.map((r) => r.product)).toEqual(["Arroz", "Sal"]);
    expect(result.warnings).toHaveLength(0);
  });
  it("ignora tarefas sem ficha técnica associada", () => {
    const data = fixture();
    data.tasks.forEach((t) => (t.recipeId = ""));
    expect(shopping(data, "2026-11-23", "2026-11-29")).toEqual({ rows: [], warnings: [] });
  });
  it("mostra no mise-en-place os ingredientes da tarefa para as suas pessoas", () => {
    const data = fixture();
    const result = taskIngredients(data, data.tasks[0] as Task);
    expect(result?.rows).toEqual([
      { product: "Arroz", unit: "kg", amount: 3 },
      { product: "Sal", unit: "g", amount: 40 },
    ]);
  });
  it("aceita vírgulas decimais e rejeita valores não calculáveis", () => {
    expect(decimal("1,5")).toBe(1.5);
    expect(decimal("q.b.")).toBeNull();
    expect(decimal("0")).toBeNull();
  });
  it("deriva as datas da semana selecionada sem data fixa", () => {
    expect(monday("2026-11-28")).toBe("2026-11-23");
    expect(addDays(monday("2026-11-28"), 6)).toBe("2026-11-29");
    expect(addDays(monday("2027-01-03"), 6)).toBe("2027-01-03");
  });
});
describe("Unidades de ingredientes", () => {
  it("assume kg automaticamente para alimentos sólidos", () => {
    expect(["Cenoura", "Arroz", "Sal", "Leite em pó"].map(ingredientUnitForProduct)).toEqual([
      "kg",
      "kg",
      "kg",
      "kg",
    ]);
  });
  it("assume L automaticamente para alimentos líquidos", () => {
    expect(
      ["Azeite", "Água", "Leite", "Vinho branco", "Óleo de girassol"].map(ingredientUnitForProduct),
    ).toEqual(["L", "L", "L", "L", "L"]);
  });
  it("não adivinha unidades para alimentos desconhecidos ou ambíguos", () => {
    expect(
      ["Ingrediente especial", "Leite de coco", "Água em gelatina", ""].map(
        ingredientUnitForProduct,
      ),
    ).toEqual(["", "", "", ""]);
  });
  it("regista sólidos em kg sem perder o peso em gramas", () => {
    const item = normalizeIngredient({ id: "a", product: "Sal", quantity: "0,5", unit: "g" });
    expect(item.unit).toBe("g");
    expect(decimal(item.quantity)).toBe(0.5);
    expect(quantity(0.0005)).not.toBe("0");
  });
  it("regista líquidos em L, incluindo a grafia e conversão de ml", () => {
    const items = ingredientsFromText({
      products: "Água\nAzeite",
      quantities: "2\n30",
      units: "l\nml",
    });
    expect(items.map((i) => [i.quantity, i.unit])).toEqual([
      ["2", "L"],
      ["30", "ml"],
    ]);
  });
  it("calcula contagens em unidades sem inventar peso ou volume", () => {
    const original = { id: "a", product: "Ovo", quantity: "2", unit: "un" };
    const item = normalizeIngredient(original);
    expect(item).toEqual(original);
    expect(standardIngredientUnit(item)).toBe(true);
    const data = fixture();
    data.recipes[0]?.ingredients.push(original);
    const result = shopping(data, "2026-11-28", "2026-11-28");
    expect(result.rows.find((row) => row.product === "Ovo")).toEqual({ product: "Ovo", amount: 4, unit: "un" });
    expect(result.warnings).toHaveLength(0);
    const selected = data.tasks[0];
    if (!selected) throw new Error("Missing task");
    expect(taskIngredients(data, selected)?.rows.find((row) => row.product === "Ovo")?.amount).toBe(4);
    data.stock = [{ id: "s", product: "Ovo", unit: "un", amount: 10, date: "2026-11-28" }];
    expect(inventory(data, "2026-11-28").find((row) => row.product === "Ovo")?.amount).toBe(6);
    expect(purchaseFor(4, "un", { unit: "un", minUse: "", pack: "6", fraction: false })?.amount).toBe(6);
  });
  it("aceita Kg, L e Unid nas fichas e preserva as quantidades", () => {
    expect(recipeUnits).toEqual(["g", "kg", "ml", "L", "un"]);
    expect(ingredientsFromText({ products: "Arroz\nAzeite\nOvos", quantities: "1,5\n2\n6", units: "Kg\nL\nUnid" }).map((i) => [i.quantity, i.unit])).toEqual([["1,5", "kg"], ["2", "L"], ["6", "un"]]);
  });
  it("apresenta líquidos nas compras em L sem alterar os dados locais", () => {
    const data = fixture();
    const original = { id: "a", product: "Azeite", quantity: "250", unit: "ml" };
    data.recipes[0]?.ingredients.push(original);
    expect(
      shopping(data, "2026-11-28", "2026-11-28").rows.find((r) => r.product === "Azeite"),
    ).toMatchObject({ amount: 0.5, unit: "L" });
    expect(original).toEqual({ id: "a", product: "Azeite", quantity: "250", unit: "ml" });
  });
});
import { mergeData as merge } from "./domain";
describe("Sincronização com a conta", () => {
  it("junta tarefas do aparelho às da conta sem duplicar e a conta prevalece", () => {
    const t = (id: string, name: string) =>
      ({ id, name, date: "2026-01-01", shift: "Manhã", time: "", type: "Produção", notes: "" });
    const r = merge({ tasks: [t("a", "Conta")] }, { tasks: [t("a", "Aparelho"), t("b", "Nova")] });
    expect(r.tasks.map((x) => x.name)).toEqual(["Conta", "Nova"]);
  });
});

import { inventory as inv } from "./domain";
describe("inventário", () => {
  it("stock = stock introduzido menos o que sai no mise-en-place até hoje", () => {
    const d = {
      recipes: [{ id: "r", name: "Arroz", category: "", yield: "15", ingredients: [{ id: "i", product: "Arroz agulha", quantity: "0.5", unit: "kg" }] }],
      tasks: [{ id: "t", name: "Arroz", date: "2026-01-02", type: "Produção", recipeId: "r", people: "80" }],
      productions: [], people: {}, stock: [{ id: "s", product: "Arroz agulha", unit: "kg", amount: 20, date: "2026-01-01" }],
      products: { "arroz agulha": { unit: "kg", minUse: "", pack: "1", fraction: false } },
    } as never;
    expect(inv(d, "2026-01-03")[0]?.amount).toBeCloseTo(20 - 0.5 * 80 / 15);
    expect(inv(d, "2026-01-01")[0]?.amount).toBe(20);
  });
  it("não soma os valores a comprar quando não há stock introduzido", () => {
    const d = {
      recipes: [{ id: "r", name: "Arroz", category: "", yield: "15", ingredients: [{ id: "i", product: "Arroz agulha", quantity: "0.5", unit: "kg" }] }],
      tasks: [{ id: "t", name: "Arroz", date: "2026-01-02", type: "Preparação", recipeId: "r", people: "80" }],
      productions: [], people: {}, stock: [],
      products: { "arroz agulha": { unit: "kg", minUse: "", pack: "1", fraction: false } },
    } as never;
    expect(inv(d, "2026-01-03")).toEqual([]);
  });
});

import { test as tAll, expect as eAll } from "vitest";
import { shopping as shopAll } from "./domain";
tAll("Compras contam tarefas com ficha de qualquer tipo", () => {
  const recipe = { id: "r", name: "Sopa", category: "", yield: "10", instructions: "", notes: "", attachments: [],
    ingredients: [{ id: "i", product: "Cenoura", quantity: "1", unit: "kg" }] };
  const task = (id: string, type: string) =>
    ({ id, name: id, date: "2026-01-02", shift: "Manhã", time: "", type, notes: "", recipeId: "r", people: "10" });
  const r = shopAll({ recipes: [recipe], tasks: [task("a", "Preparação"), task("b", "Descongelação")], productions: [], people: {} }, "2026-01-01", "2026-01-07");
  eAll(r.rows[0]?.amount).toBe(2);
});

import { test as tRound, expect as eRound } from "vitest";
import { quantity as qRound } from "./domain";
tRound("valores apresentados arredondam a uma casa decimal", () => {
  eRound(qRound(2.66)).toBe("2,7");
  eRound(qRound(0.34)).toBe("0,3");
  eRound(qRound(4)).toBe("4");
});

describe("regras de compra por produto", () => {
  it("farinha permite retirar 300 g: compra múltiplos de 300 g, sem arredondar a 1 kg", () => {
    const p = purchaseFor(0.72, "kg", { unit: "g", minUse: "300", pack: "1000", fraction: true });
    expect(p).toMatchObject({ amount: 900, unit: "g" });
  });
  it("arroz em embalagens inteiras de 1 kg: arredonda às embalagens necessárias", () => {
    const p = purchaseFor(1.2, "kg", { unit: "kg", minUse: "", pack: "1", fraction: false });
    expect(p).toMatchObject({ amount: 2, unit: "kg", packs: 2 });
  });
  it("sem mínimo nem embalagem preserva a necessidade real", () => {
    const r = { unit: "kg" as const, minUse: "", pack: "", fraction: true };
    expect(purchaseFor(2.5, "kg", r)?.amount).toBe(2.5);
    expect(purchaseFor(2.4, "kg", r)?.amount).toBe(2.4);
  });
  it("embalagem com fração: não arredonda a 0 nem abaixo da necessidade", () => {
    expect(purchaseFor(0.2, "L", { unit: "L", minUse: "0.010", pack: "1", fraction: true })?.amount).toBe(0.2);
    expect(purchaseFor(0.033, "kg", { unit: "kg", minUse: "0.001", pack: "0.350", fraction: true })?.amount).toBe(0.033);
    expect(purchaseFor(3.3, "kg", { unit: "kg", minUse: "0.010", pack: "0.75", fraction: true })?.amount).toBeGreaterThanOrEqual(3.3);
    expect(purchaseFor(3.3, "kg", { unit: "kg", minUse: "", pack: "0.75", fraction: false })).toMatchObject({ packs: 5, amount: 3.75 });
  });
  it("sem regra ou com unidade incompatível não inventa compra", () => {
    expect(purchaseFor(1, "kg")).toBeNull();
    expect(purchaseFor(1, "kg", { unit: "un", minUse: "", pack: "", fraction: true })).toBeNull();
  });
});

describe("stock a partir de «A comprar»", () => {
  it("usa a quantidade a comprar convertida para a unidade da necessidade", () => {
    const data = { ...emptyStock(), products: { farinha: { unit: "g" as const, minUse: "300", pack: "", fraction: true } } };
    expect(purchaseInNeedUnit(data, { product: "Farinha", unit: "kg", amount: 0.72 })).toBeCloseTo(0.9);
    expect(purchaseInNeedUnit(data, { product: "Sal", unit: "kg", amount: 0.2 })).toBeCloseTo(0.2);
  });
});
function emptyStock() { return { recipes: [], tasks: [], productions: [], people: {}, stock: [] }; }

it("completed tasks leave today's plan but retain shopping, stock consumption and ingredients", () => {
  const data = fixture();
  data.stock = [{ id: "stock", product: "Arroz", unit: "kg", amount: 20, date: "2026-11-27" }];
  const beforeShopping = shopping(data, "2026-11-28", "2026-11-29");
  const beforeInventory = inv(data, "2026-11-29");
  const selected = data.tasks[0];
  if (!selected) throw new Error("Missing task");
  const beforeIngredients = taskIngredients(data, selected);
  selected.completed = true;
  expect(pendingTasks(data, "2026-11-28")).toEqual([]);
  expect(shopping(data, "2026-11-28", "2026-11-29")).toEqual(beforeShopping);
  expect(inv(data, "2026-11-29")).toEqual(beforeInventory);
  expect(taskIngredients(data, selected)).toEqual(beforeIngredients);
  expect(data.tasks).toHaveLength(2);
  selected.completed = false;
  expect(pendingTasks(data, "2026-11-28").map((task) => task.id)).toEqual(["t1"]);
});

it("new tasks capture the daily headcount without changing previous tasks", () => {
  const data = fixture();
  data.people["2026-11-28"] = "40";
  const saved = withDailyPeople(data, task("new", "2026-11-28", ""));
  expect(saved.people).toBe("40");
  data.people["2026-11-28"] = "60";
  expect(saved.people).toBe("40");
  expect(data.tasks[0]?.people).toBe("20");
  expect(taskIngredients(data, saved)?.rows[0]?.amount).toBe(6);
});

import { purchaseFor as pf, ingredientCost as ic, recipeAllergens as ra, usableFactor as uf } from "./domain";
describe("Rendimento aproveitável e alérgenos", () => {
  const rule = { unit: "kg" as const, minUse: "", pack: "", fraction: true, packUnit: "kg", price: "2" };
  it("vazio = 100%", () => { expect(uf(rule)).toBe(1); expect(pf(1, "kg", rule)?.amount).toBe(1); });
  it("necessidade de compra = receita / rendimento", () => { expect(pf(0.8, "kg", { ...rule, yieldPct: "80" })?.amount).toBeCloseTo(1); });
  it("custo reflete o rendimento", () => { expect(ic({ id: "", product: "Batata", quantity: "0.8", unit: "kg" }, { ...rule, yieldPct: "80" })).toBeCloseTo(2); });
  it("ficha mostra a união dos alérgenos", () => {
    const r = { id: "r", name: "", category: "", yield: "1", instructions: "", notes: "", attachments: [], ingredients: [{ id: "a", product: "Leite", quantity: "1", unit: "L" }, { id: "b", product: "Farinha", quantity: "1", unit: "kg" }] };
    expect(ra(r, { leite: { ...rule, allergens: ["Leite"] }, farinha: { ...rule, allergens: ["Glúten", "Leite"] } })).toEqual(["Glúten", "Leite"]);
  });
});

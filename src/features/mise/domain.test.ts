import { describe, it, expect } from "vitest";
import {
  shopping,
  decimal,
  monday,
  addDays,
  ingredientsFromText,
  ingredientsToText,
  type Data,
} from "./domain";

function fixture(): Data {
  return {
    tasks: [],
    people: { "2026-11-28": "20", "2026-11-29": "30" },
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
    productions: [
      {
        id: "p1",
        name: "Almoço",
        date: "2026-11-28",
        type: "Produção",
        time: "10:00",
        thawTime: "",
        notes: "",
        recipeId: "r1",
      },
      {
        id: "p2",
        name: "Almoço",
        date: "2026-11-29",
        type: "Produção",
        time: "10:00",
        thawTime: "",
        notes: "",
        recipeId: "r1",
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
    expect(text).toEqual({ products: "Cenoura\nAlho", quantities: "500\n2", units: "g\nun" });
  });

  it("mantém as quantidades tal como foram escritas para a regra de compras", () => {
    const list = ingredientsFromText({ products: "Cenoura", quantities: "1,5", units: "kg" });
    expect(decimal(list[0]?.quantity ?? "")).toBe(1.5);
  });
});
describe("Regras de compras da Mise", () => {
  it("calcula quantidade da ficha × pessoas / rendimento, não uma porção fixa", () => {
    const result = shopping(fixture(), "2026-11-28", "2026-11-28");
    expect(result.rows.find((r) => r.product === "Arroz")?.amount).toBe(3);
    expect(result.rows.find((r) => r.product === "Sal")?.amount).toBe(40);
  });
  it("agrega produtos da semana e conserva dias e fichas de origem", () => {
    const result = shopping(fixture(), "2026-11-23", "2026-11-29");
    expect(result.rows.find((r) => r.product === "Arroz")).toEqual({
      product: "Arroz",
      unit: "kg",
      amount: 7.5,
      sources: ["Arroz"],
      dates: ["2026-11-28", "2026-11-29"],
    });
  });
  it("não soma unidades incompatíveis", () => {
    const data = fixture();
    data.recipes[0]?.ingredients.push({ id: "i3", product: "Arroz", quantity: "500", unit: "g" });
    expect(
      shopping(data, "2026-11-28", "2026-11-28")
        .rows.filter((r) => r.product === "Arroz")
        .map((r) => [r.unit, r.amount]),
    ).toEqual([
      ["kg", 3],
      ["g", 1000],
    ]);
  });
  it("não inventa quantidades quando faltam pessoas", () => {
    const data = fixture();
    data.people = {};
    const result = shopping(data, "2026-11-28", "2026-11-28");
    expect(result.rows).toHaveLength(0);
    expect(result.warnings[0]?.area).toBe("mise");
  });
  it("não inventa quantidades quando falta rendimento", () => {
    const data = fixture();
    const recipe = data.recipes[0];
    if (recipe) recipe.yield = "";
    expect(shopping(data, "2026-11-28", "2026-11-28").rows).toHaveLength(0);
    expect(shopping(data, "2026-11-28", "2026-11-28").warnings[0]?.area).toBe("recipes");
  });
  it("avisa sobre ficha eliminada sem referências silenciosas", () => {
    const data = fixture();
    data.recipes = [];
    const result = shopping(data, "2026-11-28", "2026-11-28");
    expect(result.rows).toHaveLength(0);
    expect(result.warnings).toHaveLength(1);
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
    data.people["2026-11-28"] = "40";
    expect(
      shopping(data, "2026-11-28", "2026-11-28").rows.find((r) => r.product === "Arroz")?.amount,
    ).toBe(6);
    const item = data.recipes[0]?.ingredients[0];
    if (item) item.quantity = "2";
    expect(
      shopping(data, "2026-11-28", "2026-11-28").rows.find((r) => r.product === "Arroz")?.amount,
    ).toBe(8);
  });
  it("inclui só produções planeadas no período", () => {
    const data = fixture();
    const item = data.productions[0];
    if (item) item.type = "Descongelação";
    expect(shopping(data, "2026-11-28", "2026-11-28").rows).toHaveLength(0);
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

import { expect, it } from "vitest";
import { applyProposal, importKind, importQuantity, importUnit, proposalFromSheet } from "./recipe-import";
import type { Recipe } from "./domain";

const blank: Recipe = { id: "r", name: "", category: "", yield: "", ingredients: [], instructions: "", notes: "", attachments: [] };
const categories = ["Sopas", "Peixe"];

it("lê só ficheiros .xlsx e .pdf", () => {
  expect(importKind("Ficha.XLSX")).toBe("xlsx");
  expect(importKind("ficha.pdf")).toBe("pdf");
  expect(importKind("ficha.docx")).toBeNull();
});

it("aceita apenas g, Kg, ml, L e Unid; outras unidades ficam por escolher", () => {
  expect(["g", "Kg", "ML", "l", "Unid.", "gramas", "litros"].map(importUnit)).toEqual(["g", "kg", "ml", "L", "un", "g", "L"]);
  expect(["colher", "q.b.", "cl", "chávena", ""].map(importUnit)).toEqual(["", "", "", "", ""]);
});

it("preserva a quantidade do ficheiro sem a arredondar", () => {
  expect(importQuantity(0.35)).toBe("0,35");
  expect(importQuantity("1.5")).toBe("1,5");
  expect(importQuantity("q.b.")).toBe("");
  expect(importQuantity(0)).toBe("");
});

it("lê uma folha com cabeçalho, dados da ficha e linha de total", () => {
  const proposal = proposalFromSheet([
    ["Nome", "Sopa de legumes"],
    ["Rendimento", 10],
    ["Categoria", "sopas"],
    [],
    ["Ingrediente", "Quantidade", "Unidade"],
    ["Cenoura", 1.5, "kg"],
    ["Azeite", 50, "ml"],
    ["Sal", "q.b.", null],
    ["Louro", 2, "folhas"],
    ["Total", 53.5, null],
    [],
    ["Preparação", "Cozer e triturar."],
  ]);
  expect(proposal).toEqual({
    name: "Sopa de legumes", category: "sopas", yield: "10", instructions: "Cozer e triturar.", notes: "",
    ingredients: [
      { product: "Cenoura", quantity: "1,5", unit: "kg" },
      { product: "Azeite", quantity: "50", unit: "ml" },
      { product: "Sal", quantity: "q.b.", unit: "" },
      { product: "Louro", quantity: "2", unit: "folhas" },
    ],
  });
});

it("lê uma folha sem cabeçalho e quantidades com a unidade na mesma célula", () => {
  expect(proposalFromSheet([["Farinha", "300 g"], ["Leite", 0.5, "L"], ["Notas soltas"]]).ingredients).toEqual([
    { product: "Farinha", quantity: "300", unit: "g" },
    { product: "Leite", quantity: "0,5", unit: "L" },
  ]);
});

it("preenche só os campos vazios e não repete nem altera ingredientes já existentes", () => {
  const draft: Recipe = { ...blank, name: "Sopa da casa", yield: "" };
  const rows = [{ id: "i", product: "Cenoura", quantity: "2", unit: "kg" }, { id: "vazia", product: "", quantity: "", unit: "" }];
  const result = applyProposal(draft, rows, {
    name: "Outro nome", category: "SOPAS", yield: "10", instructions: "Cozer.", notes: "",
    ingredients: [{ product: "cenoura ", quantity: "1,5", unit: "kg" }, { product: "Louro", quantity: "2", unit: "folhas" }, { product: "Azeite", quantity: "50", unit: "ML" }],
  }, categories);
  expect(result.draft).toMatchObject({ name: "Sopa da casa", category: "Sopas", yield: "10", instructions: "Cozer." });
  expect(result.rows.map(({ product, quantity, unit }) => ({ product, quantity, unit }))).toEqual([
    { product: "Cenoura", quantity: "2", unit: "kg" },
    { product: "Louro", quantity: "2", unit: "" },
    { product: "Azeite", quantity: "50", unit: "ml" },
  ]);
  expect(result.rows[0]?.id).toBe("i");
  expect(result).toMatchObject({ added: 2, repeated: 1, missingUnits: 1 });
});

it("ignora uma categoria que a Mise não tem e um rendimento que não é número", () => {
  const result = applyProposal(blank, [], { name: "X", category: "Sobremesas", yield: "muitas", instructions: "", notes: "", ingredients: [] }, categories);
  expect(result.draft).toMatchObject({ category: "", yield: "" });
});

it("não repete um ingrediente que ainda está a ser escrito na linha de adicionar", () => {
  const result = applyProposal(blank, [], { name: "", category: "", yield: "", instructions: "", notes: "", ingredients: [{ product: "Cenoura", quantity: "1", unit: "kg" }, { product: "Sal", quantity: "5", unit: "g" }] }, categories, "cenoura");
  expect(result.rows.map((row) => row.product)).toEqual(["Sal"]);
  expect(result).toMatchObject({ added: 1, repeated: 1 });
});

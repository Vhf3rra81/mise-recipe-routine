import { decimal, normalizeIngredient, productKey, standardIngredientUnit, type Ingredient, type Recipe } from "./domain";

/** What a file suggests for the open recipe; nothing is stored until the recipe is saved. */
export type RecipeProposal = {
  name: string;
  category: string;
  yield: string;
  instructions: string;
  notes: string;
  ingredients: { product: string; quantity: string; unit: string }[];
};
export type Cell = string | number | boolean | Date | null | undefined;
export const MAX_PDF_BYTES = 4 * 1024 * 1024;

export function importKind(name: string, type = ""): "xlsx" | "pdf" | null {
  const lower = name.toLocaleLowerCase("pt-PT");
  if (lower.endsWith(".xlsx") || type.includes("spreadsheetml")) return "xlsx";
  if (lower.endsWith(".pdf") || type === "application/pdf") return "pdf";
  return null;
}

const plain = (value: string) =>
  value.trim().toLocaleLowerCase("pt-PT").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
const text = (cell: Cell) => (cell == null || cell instanceof Date || typeof cell === "boolean" ? "" : String(cell).trim());

/** Only the units a recipe accepts; anything else stays blank for the cook to choose. */
export function importUnit(raw: string): string {
  const unit = plain(raw).replace(/\.$/, "");
  const alias: Record<string, string> = { kgs: "kg", gr: "g", grs: "g", lt: "l", lts: "l", mls: "ml", uni: "un", und: "un", unds: "un", uds: "un", ud: "un", pc: "un", pcs: "un", unit: "un", units: "un", unidad: "un", unidades: "un", gram: "g", grams: "g", gramo: "g", gramos: "g", kilo: "kg", kilos: "kg", kilogram: "kg", kilograms: "kg", kilogramo: "kg", kilogramos: "kg", liter: "l", liters: "l", litre: "l", litres: "l", milliliter: "ml", milliliters: "ml", mililitro: "ml", mililitros: "ml" };
  const item = normalizeIngredient({ id: "", product: "", quantity: "", unit: alias[unit] ?? unit });
  return standardIngredientUnit(item) ? item.unit : "";
}

/** A positive amount as the recipe stores it ("0,5"); anything else is not a quantity. */
export function importQuantity(raw: Cell): string {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? String(Number(raw.toFixed(6))).replace(".", ",") : "";
  const value = text(raw).replace(/\s/g, "");
  return decimal(value) ? value.replace(".", ",") : "";
}

/** "1,5 kg" in a single cell. */
function amountWithUnit(raw: Cell): { quantity: string; unit: string } | null {
  const match = /^(\d+(?:[.,]\d+)?)\s*([^\d\s].*)?$/.exec(text(raw));
  if (!match?.[1]) return null;
  const quantity = importQuantity(match[1]);
  return quantity ? { quantity, unit: match[2] ?? "" } : null;
}

const HEAD = {
  product: /^(produtos?|ingredientes?|artigos?|descricao|designacao|generos?|ingredients?|products?|items?|productos?|nombre)$/,
  quantity: /^(quantidades?|quant|qtd|qt|qty|quantity|amount|cantidad|cantidades|peso|peso liquido|quantidade liquida)\b/,
  unit: /^(unidades?|unid|un|uni|units?|medida|unidade de medida|unidad|u\.?m)\b/,
};
const META: [keyof Omit<RecipeProposal, "ingredients">, RegExp][] = [
  ["name", /^(nome|nome da ficha|ficha|ficha tecnica|receita|prato|designacao da receita|recipe|name|dish|nombre|receta|plato)$/],
  ["yield", /^(rendimento|base|base de pessoas|pessoas|n\.?o? ?de pessoas|numero de pessoas|porcoes|doses|pax|servings|portions|yield|raciones|personas)$/],
  ["category", /^(categoria|category|familia|tipo)$/],
  ["instructions", /^(preparacao|modo de preparacao|instrucoes|instrucoes de preparacao|metodo|confecao|method|instructions|preparation|preparacion|elaboracion)$/],
  ["notes", /^(notas|observacoes|obs|notes|observaciones)$/],
];
const metaField = (label: string) => META.find(([, pattern]) => pattern.test(plain(label).replace(/[:.]+$/, "")))?.[0];

/** Reads a simple recipe sheet: a table with product, quantity and unit, plus labelled lines around it. */
export function proposalFromSheet(rows: Cell[][]): RecipeProposal {
  const out: RecipeProposal = { name: "", category: "", yield: "", instructions: "", notes: "", ingredients: [] };
  const head = rows.findIndex((row) => row.some((cell) => HEAD.product.test(plain(text(cell)))));
  const header = head >= 0 ? (rows[head] ?? []).map((cell) => plain(text(cell))) : [];
  const col = { product: header.findIndex((h) => HEAD.product.test(h)), quantity: header.findIndex((h) => HEAD.quantity.test(h)), unit: header.findIndex((h) => HEAD.unit.test(h)) };
  let tableEnded = false;
  rows.forEach((row, index) => {
    if (index === head) return;
    const cells = row.map(text);
    const first = cells.findIndex(Boolean);
    if (first < 0) { if (index > head && out.ingredients.length) tableEnded = true; return; }
    const label = cells[first] ?? "";
    const inline = /^([^:]{2,40}):\s*(.+)$/.exec(label);
    const field = metaField(inline?.[1] ?? label);
    if (field) {
      if (index > head) tableEnded = tableEnded || out.ingredients.length > 0;
      const value = inline?.[2] ?? cells.slice(first + 1).find(Boolean) ?? "";
      if (value && !out[field]) out[field] = field === "yield" ? (amountWithUnit(value)?.quantity ?? "") : value;
      return;
    }
    if (tableEnded || (head >= 0 && index < head)) return;
    const product = head >= 0 ? (cells[col.product] ?? "") : label;
    if (!product || /^(sub)?total\b/.test(plain(product)) || importQuantity(product)) return;
    let quantity = "";
    let unit = "";
    if (head >= 0 && col.quantity >= 0) {
      const split = amountWithUnit(row[col.quantity]);
      quantity = importQuantity(row[col.quantity]) || split?.quantity || "";
      unit = col.unit >= 0 ? (cells[col.unit] ?? "") : (split?.unit ?? "");
      // A quantity the sheet wrote as text ("q.b.") is kept for the cook to correct.
      if (!quantity) quantity = cells[col.quantity] ?? "";
    } else {
      const at = row.findIndex((cell, i) => i > first && (importQuantity(cell) || amountWithUnit(cell)));
      if (at < 0) return;
      const split = amountWithUnit(row[at]);
      quantity = importQuantity(row[at]) || split?.quantity || "";
      unit = split?.unit || cells.slice(at + 1).find(Boolean) || "";
    }
    out.ingredients.push({ product, quantity, unit });
  });
  return out;
}

export type ImportResult = { draft: Recipe; rows: Ingredient[]; added: number; repeated: number; missingUnits: number };

/** Fills only what is still empty and appends ingredients the recipe does not have; existing lines keep their ids and amounts. */
export function applyProposal(draft: Recipe, rows: Ingredient[], proposal: RecipeProposal, categories: readonly string[], pending = ""): ImportResult {
  const fill = (current: string, next: string) => (current.trim() ? current : next.trim());
  const category = categories.find((c) => plain(c) === plain(proposal.category)) ?? "";
  const kept = rows.filter((row) => row.product.trim());
  // A product still being typed in the add row counts as present, so saving never stores it twice.
  const known = new Set([...kept.map((row) => row.product), ...(pending.trim() ? [pending] : [])].map(productKey));
  const additions: Ingredient[] = [];
  let repeated = 0;
  for (const item of proposal.ingredients) {
    const product = item.product.trim();
    if (!product) continue;
    const key = productKey(product);
    if (known.has(key)) { repeated++; continue; }
    known.add(key);
    additions.push({ id: crypto.randomUUID(), product, quantity: importQuantity(item.quantity) || item.quantity.trim(), unit: importUnit(item.unit) });
  }
  return {
    draft: {
      ...draft,
      name: fill(draft.name, proposal.name),
      category: fill(draft.category, category),
      yield: fill(draft.yield, importQuantity(proposal.yield)),
      instructions: fill(draft.instructions, proposal.instructions),
      notes: fill(draft.notes, proposal.notes),
    },
    rows: additions.length ? [...kept, ...additions] : rows,
    added: additions.length,
    repeated,
    missingUnits: additions.filter((item) => !item.unit).length,
  };
}

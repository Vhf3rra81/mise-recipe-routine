import { t as tr, getLanguage } from "./language";
export type Ingredient = { id: string; product: string; quantity: string; unit: string };
export type Attachment = { id: string; name: string; type: string };
export type Recipe = {
  id: string;
  name: string;
  category: string;
  yield: string;
  ingredients: Ingredient[];
  instructions: string;
  notes: string;
  attachments: Attachment[];
};
export type Task = {
  id: string;
  name: string;
  date: string;
  shift: string;
  section?: string;
  time: string;
  type: string;
  notes: string;
  recipeId?: string;
  people?: string;
  completed?: boolean;
};
export const sections = ["Garde-manger", "Entremetier", "Saucier", "Staff"] as const;
export type Production = {
  id: string;
  name: string;
  date: string;
  type: string;
  time: string;
  thawTime: string;
  notes: string;
  recipeId: string;
};
export type Data = {
  recipes: Recipe[];
  tasks: Task[];
  productions: Production[];
  people: Record<string, string>;
  stock?: StockEntry[];
  products?: Record<string, ProductRule>;
};
/** Regras de compra/uso definidas individualmente para cada produto. */
export type ProductRule = {
  unit: "g" | "kg" | "ml" | "L" | "un";
  minUse: string;
  pack: string;
  fraction: boolean;
};
export const ruleUnits = ["g", "kg", "ml", "L", "un"] as const;
export const productKey = (product: string) => product.trim().toLocaleLowerCase("pt-PT");
/** Arredonda ao inteiro mais próximo: 0,5 ou mais sobe, abaixo de 0,5 desce. */
export function roundHalfUp(n: number) {
  return Math.floor(n + 0.5 + 1e-9);
}
const baseFactor: Record<string, { dim: string; f: number }> = {
  g: { dim: "m", f: 1 }, kg: { dim: "m", f: 1000 },
  ml: { dim: "v", f: 1 }, L: { dim: "v", f: 1000 }, un: { dim: "u", f: 1 },
};
export type Purchase = { amount: number; unit: string; packs?: number; pack?: number };
/**
 * Quantidade a comprar a partir da necessidade real, segundo a regra do produto.
 * Converte para a unidade base (g/ml/un), aplica mínimo retirável ou embalagens inteiras
 * e devolve o resultado na unidade de cálculo do produto, arredondado ao inteiro.
 */
export function purchaseFor(need: number, needUnit: string, rule?: ProductRule): Purchase | null {
  if (!rule) return null;
  const from = baseFactor[needUnit];
  const to = baseFactor[rule.unit];
  if (!from || !to || from.dim !== to.dim) return null;
  const base = need * from.f;
  const pack = (decimal(rule.pack) ?? 0) * to.f;
  const min = (decimal(rule.minUse) ?? 0) * to.f;
  if (pack && !rule.fraction) {
    const packs = Math.ceil(base / pack - 1e-9);
    return { amount: Math.round(((packs * pack) / to.f) * 1e6) / 1e6, unit: rule.unit, packs, pack: pack / to.f };
  }
  const step = min || 0;
  const buy = step ? Math.ceil(base / step - 1e-9) * step : base;
  // Integer rounding applies only without pack or minimum, and never turns a real need into 0.
  const exact = Math.round((buy / to.f) * 1e6) / 1e6;
  const amount = pack || step ? exact : roundHalfUp(exact) || exact;
  return pack ? { amount, unit: rule.unit, packs: Math.round((buy / pack) * 100) / 100, pack: pack / to.f } : { amount, unit: rule.unit };
}
/** True when a rule exists but its unit measures something else (e.g. Kg in the recipe, Unid in the rule). */
export function ruleIncompatible(needUnit: string, rule?: ProductRule) {
  const from = baseFactor[needUnit];
  const to = rule && baseFactor[rule.unit];
  return Boolean(from && to && from.dim !== to.dim);
}
export type StockEntry = { id: string; product: string; unit: string; amount: number; date: string };
export const emptyData: Data = { recipes: [], tasks: [], productions: [], people: {}, stock: [] };
export const days = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
  "Domingo",
];
export function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function today() {
  return isoDate(new Date());
}
/** Only the daily overview excludes completed tasks; consumption uses all tasks. */
export function pendingTasks(data: Data, date: string) {
  return data.tasks.filter((task) => task.date === date && !task.completed);
}
/** Capture the daily headcount on creation, without recalculating older tasks. */
export function withDailyPeople(data: Data, task: Task): Task {
  return { ...task, people: data.people[task.date] ?? "" };
}
export function monday(value: string) {
  const d = new Date(`${value}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDate(d);
}
export function addDays(value: string, count: number) {
  const d = new Date(`${value}T12:00:00`);
  d.setDate(d.getDate() + count);
  return isoDate(d);
}
export function formatDate(value: string, long = false) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(
    getLanguage(),
    long ? { day: "numeric", month: "long", year: "numeric" } : { day: "2-digit", month: "short" },
  );
}
export function decimal(value: string): number | null {
  const clean = value.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : null;
}
/** Valores apresentados: uma casa decimal (segunda casa ≥ 5 sobe, < 5 desce). */
export function quantity(n: number) {
  // Tiny non-zero amounts keep two significant digits instead of showing "0".
  if (n !== 0 && Math.abs(n) < 0.05)
    return new Intl.NumberFormat(getLanguage(), { maximumSignificantDigits: 2 }).format(n);
  return new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: 1 }).format(
    Math.round(n * 10 + 1e-9) / 10,
  );
}
export const recipeUnits = ["kg", "L", "un"] as const;
export function recipeUnitLabel(unit: string) {
  return unit === "kg" ? "Kg" : unit === "un" ? "Unid" : unit;
}
// Never infer a weight from a count, or a volume from a weight.
export function normalizeIngredient(ingredient: Ingredient): Ingredient {
  const unit = ingredient.unit.trim().toLocaleLowerCase("pt-PT");
  const mass = ["kg", "quilograma", "quilogramas", "quilo", "quilos"];
  const volume = ["l", "litro", "litros"];
  if (mass.includes(unit)) return { ...ingredient, unit: "kg" };
  if (volume.includes(unit)) return { ...ingredient, unit: "L" };
  if (["un", "unid", "unid.", "unidade", "unidades"].includes(unit))
    return { ...ingredient, unit: "un" };
  const smallMass = ["g", "grama", "gramas"];
  const smallVolume = ["ml", "mililitro", "mililitros"];
  const amount = decimal(ingredient.quantity);
  if (amount && (smallMass.includes(unit) || smallVolume.includes(unit))) {
    return {
      ...ingredient,
      quantity: String(amount / 1000).replace(".", ","),
      unit: smallMass.includes(unit) ? "kg" : "L",
    };
  }
  return ingredient;
}
export function standardIngredientUnit(ingredient: Ingredient) {
  return recipeUnits.some((unit) => unit === ingredient.unit);
}
// Match known foods only; unknown or ambiguous preparations need an explicit unit.
export function ingredientUnitForProduct(product: string): "kg" | "L" | "" {
  const name = product
    .trim()
    .toLocaleLowerCase("pt-PT")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
  if (
    /^(agua|azeite|oleo|vinagre|leite|vinho|cerveja|sumo|caldo|natas)(\s+(de|do|da|dos|das|integral|magro|meio-gordo|tinto|branco|verde|vegetal|virgem|extra|fresco|fresca)\b.*)?$/.test(
      name,
    ) &&
    !/\b(po|condensado|gelatina|coco)\b/.test(name)
  )
    return "L";
  if (
    /^(arroz|sal|acucar|farinha|cenoura|cenouras|alho|cebola|cebolas|batata|batatas|tomate|tomates|ovo|ovos|manteiga|queijo|frango|carne|peixe|bacalhau|salmao|atum|porco|vaca|massa|feijao|grao|lentilhas|ervilhas|brocolos|couve|alface|cogumelos|pimento|courgette|abobora|maca|pera|banana|laranja|limao|pao|chocolate)(\s+.*)?$/.test(
      name,
    )
  )
    return "kg";
  if (/^leite em po$/.test(name)) return "kg";
  return "";
}
export type IngredientText = { products: string; quantities: string; units: string };
const lines = (value: string) => value.split(/\r?\n/).map((line) => line.trim());
export function ingredientsFromText({ products, quantities, units }: IngredientText): Ingredient[] {
  const productLines = lines(products);
  const quantityLines = lines(quantities);
  const unitLines = lines(units);
  const count = Math.max(productLines.length, quantityLines.length, unitLines.length);
  const out: Ingredient[] = [];
  for (let i = 0; i < count; i++) {
    const product = productLines[i] ?? "";
    if (!product) continue;
    out.push(
      normalizeIngredient({
        id: crypto.randomUUID(),
        product,
        quantity: quantityLines[i] ?? "",
        unit: unitLines[i] ?? "",
      }),
    );
  }
  return out;
}
export function ingredientsToText(ingredients: Ingredient[]): IngredientText {
  const normalized = ingredients.map(normalizeIngredient);
  return {
    products: normalized.map((i) => i.product).join("\n"),
    quantities: normalized.map((i) => i.quantity).join("\n"),
    units: normalized.map((i) => recipeUnitLabel(i.unit)).join("\n"),
  };
}
export type ShoppingRow = {
  product: string;
  unit: string;
  amount: number;
};
export function isWater(product: string) {
  const name = product
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("pt-PT");
  return name === "agua";
}
export type TaskIngredient = { product: string; unit: string; amount: number | null };
/** Ingredientes da ficha associada à tarefa, escalados para as pessoas da tarefa. */
export function taskIngredients(data: Data, task: Task) {
  const recipe = data.recipes.find((r) => r.id === task.recipeId);
  if (!recipe) return null;
  const people = decimal(task.people ?? "");
  const base = decimal(recipe.yield);
  const rows: TaskIngredient[] = recipe.ingredients.map((stored) => {
    const i = normalizeIngredient(stored);
    const amount = decimal(i.quantity);
    return {
      product: i.product.trim(),
      unit: i.unit,
      amount: amount && people && base && standardIngredientUnit(i) ? (amount * people) / base : null,
    };
  });
  return { recipe, people, base, rows };
}
export function shopping(data: Data, start: string, end: string) {
  const map = new Map<string, ShoppingRow>();
  const warnings: { message: string; date: string; area: "tarefas" | "recipes" }[] = [];
  for (const item of data.tasks.filter(
    (t) => t.recipeId && t.date >= start && t.date <= end,
  )) {
    const recipe = data.recipes.find((r) => r.id === item.recipeId);
    // Ficha eliminada: os seus valores saem da lista, sem aviso.
    if (!recipe) continue;
    const people = decimal(item.people ?? "");
    const base = decimal(recipe.yield);
    if (!people)
      warnings.push({
        message: tr("{0}: defina o número de pessoas na tarefa de {1}.", [item.name, formatDate(item.date)]),
        date: item.date,
        area: "tarefas",
      });
    if (!base)
      warnings.push({
        message: tr("{0}: falta um rendimento válido.", [recipe.name]),
        date: item.date,
        area: "recipes",
      });
    if (!people || !base) continue;
    if (!recipe.ingredients.length)
      warnings.push({
        message: tr("{0}: não tem ingredientes calculáveis.", [recipe.name]),
        date: item.date,
        area: "recipes",
      });
    for (const storedIngredient of recipe.ingredients) {
      const ingredient = normalizeIngredient(storedIngredient);
      if (isWater(ingredient.product)) continue;
      const amount = decimal(ingredient.quantity);
      if (!amount || !ingredient.product.trim() || !standardIngredientUnit(ingredient)) {
        warnings.push({
          message: tr("{0} — {1}: indique uma quantidade válida em Kg, L ou Unid.", [recipe.name, ingredient.product || "ingrediente"]),
          date: item.date,
          area: "recipes",
        });
        continue;
      }
      const unit = ingredient.unit;
      const key = `${ingredient.product.trim().toLocaleLowerCase("pt-PT")}|${unit}`;
      const row = map.get(key) ?? {
        product: ingredient.product.trim(),
        unit,
        amount: 0,
      };
      row.amount += (amount * people) / base;
      map.set(key, row);
    }
  }
  return {
    rows: [...map.values()].sort((a, b) => a.product.localeCompare(b.product, "pt-PT")),
    warnings,
  };
}
function unionById<T extends { id: string }>(base: T[] = [], extra: T[] = []) {
  const ids = new Set(base.map((x) => x.id));
  return [...base, ...extra.filter((x) => !ids.has(x.id))];
}
/** Junta os dados deste aparelho aos da conta; em caso de conflito, a conta prevalece. */
export function mergeData(account: Partial<Data>, device: Partial<Data>): Data {
  return {
    recipes: unionById(account.recipes, device.recipes),
    tasks: unionById(account.tasks, device.tasks),
    productions: unionById(account.productions, device.productions),
    people: { ...(device.people ?? {}), ...(account.people ?? {}) },
    stock: unionById(account.stock, device.stock),
    products: { ...(device.products ?? {}), ...(account.products ?? {}) },
  };
}
const stockKey = (product: string, unit: string) =>
  `${product.trim().toLocaleLowerCase("pt-PT")}|${unit}`;
/**
 * Inventário = stock introduzido menos o que saiu no mise-en-place
 * (tarefas com ficha até à data). Compras não são entradas automáticas.
 */
export function inventory(data: Data, until: string) {
  const map = new Map<string, ShoppingRow>();
  const add = (product: string, unit: string, amount: number) => {
    const k = stockKey(product, unit);
    const row = map.get(k) ?? { product: product.trim(), unit, amount: 0 };
    row.amount += amount;
    map.set(k, row);
  };
  for (const e of data.stock ?? []) {
    if (!e.product.trim() || !(e.amount > 0)) continue;
    add(e.product, e.unit, e.amount);
  }
  // Only consumption on or after a product's first stock entry is deducted.
  const starts = new Map<string, string>();
  for (const e of data.stock ?? []) {
    if (!e.product.trim() || !(e.amount > 0)) continue;
    const k = stockKey(e.product, e.unit);
    const s = starts.get(k);
    if (!s || e.date < s) starts.set(k, e.date);
  }
  for (const start of new Set(starts.values())) {
    if (start > until) continue;
    for (const u of shopping(data, start, until).rows) {
      const k = stockKey(u.product, u.unit);
      const row = map.get(k);
      if (row && starts.get(k) === start) row.amount -= u.amount;
    }
  }
  return [...map.values()]
    .map((r) => ({ ...r, amount: Math.max(0, Math.round(r.amount * 1e6) / 1e6) }))
    .sort((a, b) => a.product.localeCompare(b.product, "pt-PT"));
}
/** Quantidade «A comprar» expressa na unidade da necessidade (kg/L); sem regra, a necessidade real. */
export function purchaseInNeedUnit(data: Data, row: ShoppingRow): number {
  const p = purchaseFor(row.amount, row.unit, data.products?.[productKey(row.product)]);
  const from = baseFactor[p?.unit ?? ""];
  const to = baseFactor[row.unit];
  return p && from && to ? (p.amount * from.f) / to.f : row.amount;
}

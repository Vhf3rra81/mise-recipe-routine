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
  /** Section that owns the recipe; set when the Chef de Pâtisserie creates it. */
  section?: string;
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
export const sections = ["Garde-manger", "Entremetier", "Saucier", "Patisserie", "Staff"] as const;
/** Team logins issued by the admin, who heads the kitchen. The Sous-Chef signs in by username; the rest by section. */
export const managerProfiles = ["Sous-Chef"] as const;
export const teamProfiles = [...managerProfiles, ...sections] as const;
/** Days a generated team password stays valid. */
export const ACCESS_DAYS = 7;
/** Profiles that may add, edit and delete tasks and recipes: the Sous-Chef for every section, the Chef de Pâtisserie for its own. */
export const creatorProfiles: readonly string[] = ["Sous-Chef", "Patisserie"];
/** Stored names stay as they are; only the displayed profile name follows the kitchen chart. */
export const profileLabel = (profile: string) => (profile === "Patisserie" ? "Chef de Pâtisserie" : profile);
/** The Sous-Chef sees every task and recipe; a section sees its own tasks, the recipes they use and the recipes it created. */
export function sectionView<D extends { tasks: Task[]; recipes: Recipe[] }>(data: D, section: string | null): D {
  if (!section || section === "Sous-Chef") return data;
  const tasks = data.tasks.filter((t) => (t.section ?? "Garde-manger") === section);
  const ids = new Set(tasks.map((t) => t.recipeId).filter(Boolean));
  return { ...data, tasks, recipes: data.recipes.filter((r) => ids.has(r.id) || r.section === section) };
}
/** A profile never changes purchase rules, and what the Chef de Pâtisserie adds always belongs to its own section. */
export function stampSection<D extends { tasks: Task[]; recipes: Recipe[]; products?: unknown }>(before: D, after: D, section: string | null): D {
  if (!section) return after;
  if (section !== "Patisserie") return { ...after, products: before.products };
  const tasks = new Set(before.tasks.map((t) => t.id));
  const recipes = new Set(before.recipes.map((r) => r.id));
  return {
    ...after,
    products: before.products,
    tasks: after.tasks.map((t) => (tasks.has(t.id) ? t : { ...t, section })),
    recipes: after.recipes.map((r) => (recipes.has(r.id) ? r : { ...r, section })),
  };
}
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
  movements?: import("./movements").StockMovement[];
  invoices?: import("./purchases-ledger").Invoice[];
  purchaseCycles?: import("./purchases-ledger").PurchaseCycle[];
};
/** Regras de compra/uso definidas individualmente para cada produto. */
export type ProductRule = {
  unit: "g" | "kg" | "ml" | "L" | "un";
  minUse: string;
  pack: string;
  fraction: boolean;
  packUnit?: string;
  packContent?: string;
  price?: string;
  perUnit?: string;
  perUnitUnit?: "g" | "kg" | "ml" | "L";
  /** Optional usable yield in %; empty means 100%. */
  yieldPct?: string;
  allergens?: string[];
  supplier?: string;
};
/** The 14 allergens of mandatory declaration in the EU (Regulation 1169/2011); stored by these keys. */
export const EU_ALLERGENS = ["Glúten", "Crustáceos", "Ovos", "Peixe", "Amendoins", "Soja", "Leite", "Frutos de casca rija", "Aipo", "Mostarda", "Sementes de sésamo", "Dióxido de enxofre e sulfitos", "Tremoço", "Moluscos"] as const;
/** Symbol shown for each EU allergen; names stay the stored values. */
export const ALLERGEN_SYMBOLS: Record<(typeof EU_ALLERGENS)[number], string> = { "Glúten": "gluten", "Crustáceos": "crustaceos", "Ovos": "ovos", "Peixe": "peixe", "Amendoins": "amendoins", "Soja": "soja", "Leite": "leite", "Frutos de casca rija": "frutos-casca-rija", "Aipo": "aipo", "Mostarda": "mostarda", "Sementes de sésamo": "sesamo", "Dióxido de enxofre e sulfitos": "sulfitos", "Tremoço": "tremoco", "Moluscos": "moluscos" };
export const allergenSymbol = (a: string) => `/allergens/${ALLERGEN_SYMBOLS[a as (typeof EU_ALLERGENS)[number]] ?? "gluten"}.png`;
/** Usable fraction of a product (0–1]; empty or invalid yield means 100%. */
export function usableFactor(rule?: ProductRule): number {
  const pct = decimal(rule?.yieldPct ?? "");
  return pct && pct > 0 && pct <= 100 ? pct / 100 : 1;
}
export function recipeAllergens(recipe: Recipe, products: Record<string, ProductRule> = {}): string[] {
  const set = new Set(recipe.ingredients.flatMap((i) => products[productKey(i.product)]?.allergens ?? []));
  return EU_ALLERGENS.filter((a) => set.has(a));
}
/** Section view: allergens are confirmed only after a full sync and when every ingredient has a received rule. */
export function allergensConfirmed(recipe: Recipe, products: Record<string, ProductRule> = {}, fullSynced: boolean): boolean {
  return fullSynced && recipe.ingredients.every((i) => !i.product.trim() || Boolean(products[productKey(i.product)]));
}
export const ruleUnits = ["g", "kg", "ml", "L", "un"] as const;
export const purchaseUnits = ["embalagem", "garrafa", "saco", "caixa", "lata", "kg", "L", "un"] as const;
export const productKey = (product: string) => product.trim().toLocaleLowerCase("pt-PT");
/** Arredonda ao inteiro mais próximo: 0,5 ou mais sobe, abaixo de 0,5 desce. */
export function roundHalfUp(n: number) {
  return Math.floor(n + 0.5 + 1e-9);
}
const baseFactor: Record<string, { dim: string; f: number }> = {
  g: { dim: "m", f: 1 }, kg: { dim: "m", f: 1000 },
  ml: { dim: "v", f: 1 }, L: { dim: "v", f: 1000 }, un: { dim: "u", f: 1 },
};
/** Cross-dimension conversion requires an explicit product equivalence per counted unit. */
export function convertMeasure(amount: number, fromUnit: string, toUnit: string, rule?: ProductRule): number | null {
  const from = baseFactor[fromUnit];
  const to = baseFactor[toUnit];
  if (!from || !to || !Number.isFinite(amount)) return null;
  if (from.dim === to.dim) return amount * from.f / to.f;
  const each = decimal(rule?.perUnit ?? "");
  const factor = baseFactor[rule?.perUnitUnit ?? ""];
  if (!each || !factor) return null;
  if (from.dim === "u" && factor.dim === to.dim) return amount * each * factor.f / to.f;
  if (to.dim === "u" && factor.dim === from.dim) return amount * from.f / (each * factor.f);
  return null;
}
export function exactQuantity(n: number) {
  return new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: 12 }).format(n);
}
/** Shopping display only; calculations and stock inputs retain their full precision. */
export function shoppingQuantity(n: number) {
  const formatter = new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: 2 });
  if (n > 0 && n < 0.005) return `< ${formatter.format(0.01)}`;
  return formatter.format(n);
}
export function money(n: number) {
  return new Intl.NumberFormat(getLanguage(), { style: "currency", currency: "EUR" }).format(n);
}
export function purchaseContent(rule: ProductRule): number | null {
  if (rule.packContent !== undefined) return decimal(rule.packContent);
  const measured = baseFactor[rule.packUnit ?? ""];
  if (measured) return convertMeasure(1, rule.packUnit ?? "", rule.unit, rule);
  return decimal(rule.pack);
}
/** Convert physical stock to the supplier's unit without changing stored receipts. */
export function stockInPurchaseUnit(amount: number, unit: string, rule?: ProductRule): { amount: number; unit: string } | null {
  if (!rule?.packUnit) return null;
  const content = purchaseContent(rule);
  const converted = convertMeasure(amount, unit, rule.unit, rule);
  if (!content || converted === null) return null;
  return { amount: converted / content, unit: rule.packUnit };
}
export function ingredientCost(ingredient: Ingredient, rule?: ProductRule): number | null {
  const i = normalizeIngredient(ingredient);
  const amount = decimal(i.quantity);
  const price = rule?.price?.trim().replace(",", ".");
  if (!rule || !amount || !price || !/^\d+(\.\d+)?$/.test(price)) return null;
  const content = purchaseContent(rule);
  const used = convertMeasure(amount, i.unit, rule.unit, rule);
  return content && used !== null ? used / usableFactor(rule) / content * Number(price) : null;
}
export function recipeCost(recipe: Recipe, products: Record<string, ProductRule> = {}) {
  const rows = recipe.ingredients.map((i) => ingredientCost(i, products[productKey(i.product)]));
  const complete = rows.length > 0 && rows.every((n) => n !== null);
  const total = complete ? rows.reduce<number>((sum, n) => sum + (n ?? 0), 0) : null;
  const base = decimal(recipe.yield);
  return { total, perPerson: total !== null && base ? total / base : null };
}
export type Purchase = { amount: number; unit: string; packs?: number; pack?: number };
/**
 * Quantidade a comprar a partir da necessidade real, segundo a regra do produto.
 * Converte para a unidade base (g/ml/un), aplica mínimo retirável ou embalagens inteiras
 * e devolve o conteúdo real e o número de unidades de compra, sem arredondamento global.
 */
export function purchaseFor(need: number, needUnit: string, rule?: ProductRule): Purchase | null {
  if (!rule) return null;
  const net = convertMeasure(need, needUnit, rule.unit, rule);
  if (net === null || need <= 0) return null;
  // Purchase need = recipe quantity / usable yield.
  const converted = net / usableFactor(rule);
  const pack = purchaseContent(rule) ?? 0;
  if (rule.packUnit && !pack) return null;
  const min = decimal(rule.minUse) ?? 0;
  const base = converted;
  if (pack && !rule.fraction) {
    const packs = Math.ceil(base / pack - 1e-9);
    return { amount: packs * pack, unit: rule.unit, packs, pack };
  }
  const step = min || 0;
  const buy = step ? Math.ceil(base / step - 1e-9) * step : base;
  const amount = buy;
  return pack ? { amount, unit: rule.unit, packs: buy / pack, pack } : { amount, unit: rule.unit };
}
/** True when a rule exists but its unit measures something else (e.g. Kg in the recipe, Unid in the rule). */
export function ruleIncompatible(needUnit: string, rule?: ProductRule) {
  return Boolean(rule && convertMeasure(1, needUnit, rule.unit, rule) === null);
}
export type StockEntry = { id: string; product: string; unit: string; amount: number; date: string };
export const emptyData: Data = { recipes: [], tasks: [], productions: [], people: {}, stock: [], movements: [] };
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
export const recipeUnits = ["g", "kg", "ml", "L", "un"] as const;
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
  if (smallMass.includes(unit)) return { ...ingredient, unit: "g" };
  if (smallVolume.includes(unit)) return { ...ingredient, unit: "ml" };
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
      const unit = ingredient.unit === "g" ? "kg" : ingredient.unit === "ml" ? "L" : ingredient.unit;
      const key = `${ingredient.product.trim().toLocaleLowerCase("pt-PT")}|${unit}`;
      const row = map.get(key) ?? {
        product: ingredient.product.trim(),
        unit,
        amount: 0,
      };
      row.amount += (convertMeasure(amount, ingredient.unit, unit) ?? amount) * people / base;
      map.set(key, row);
    }
  }
  return {
    rows: [...map.values()].sort((a, b) => a.product.localeCompare(b.product, "pt-PT")),
    warnings,
  };
}
/** Every product used in the recipes, in the same product/unit pairs the shopping list uses (water skipped). */
export function recipeProducts(data: Pick<Data, "recipes">): ShoppingRow[] {
  const map = new Map<string, ShoppingRow>();
  for (const recipe of data.recipes ?? []) {
    for (const stored of recipe.ingredients) {
      const ingredient = normalizeIngredient(stored);
      const product = ingredient.product.trim();
      if (!product || isWater(product) || !standardIngredientUnit(ingredient)) continue;
      const unit = ingredient.unit === "g" ? "kg" : ingredient.unit === "ml" ? "L" : ingredient.unit;
      const key = `${productKey(product)}|${unit}`;
      if (!map.has(key)) map.set(key, { product, unit, amount: 0 });
    }
  }
  return [...map.values()].sort((x, y) => x.product.localeCompare(y.product, "pt-PT"));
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
    movements: unionById(account.movements, device.movements),
    products: { ...(device.products ?? {}), ...(account.products ?? {}) },
  };
}
const stockKey = (product: string, unit: string) =>
  `${product.trim().toLocaleLowerCase("pt-PT")}|${unit}`;
/** Clear values only, keeping stock products and all other kitchen data. */
export function resetInventoryValues(data: Data): Data {
  return { ...data, stock: (data.stock ?? []).map((entry) => ({ ...entry, amount: 0 })) };
}
/**
 * Inventário = stock introduzido menos o que saiu no mise-en-place
 * (tarefas com ficha até à data). Compras não são entradas automáticas.
 */
export function inventory(data: Data, until: string) {
  const map = new Map<string, ShoppingRow>();
  const canonical = (unit: string) => unit === "g" ? "kg" : unit === "ml" ? "L" : unit;
  const stockUnit = (product: string, unit: string) => {
    const rule = data.products?.[productKey(product)];
    return canonical(rule && convertMeasure(1, unit, rule.unit, rule) !== null ? rule.unit : unit);
  };
  const add = (product: string, unit: string, amount: number) => {
    const k = stockKey(product, unit);
    const row = map.get(k) ?? { product: product.trim(), unit, amount: 0 };
    row.amount += amount;
    map.set(k, row);
  };
  for (const e of data.stock ?? []) {
    if (!e.product.trim() || !Number.isFinite(e.amount) || e.amount < 0) continue;
    if (e.date > until) continue;
    const unit = stockUnit(e.product, e.unit);
    add(e.product, unit, convertMeasure(e.amount, e.unit, unit, data.products?.[productKey(e.product)]) ?? e.amount);
  }
  // Only consumption on or after a product's first stock entry is deducted.
  const starts = new Map<string, string>();
  for (const e of data.stock ?? []) {
    if (!e.product.trim() || !(e.amount > 0)) continue;
    if (e.date > until) continue;
    const k = stockKey(e.product, stockUnit(e.product, e.unit));
    const s = starts.get(k);
    if (!s || e.date < s) starts.set(k, e.date);
  }
  for (const start of new Set(starts.values())) {
    if (start > until) continue;
    for (const u of shopping(data, start, until).rows) {
      const rule = data.products?.[productKey(u.product)];
      const target = [...map.entries()].find(([k, row]) => productKey(row.product) === productKey(u.product) && starts.get(k) === start && convertMeasure(u.amount, u.unit, row.unit, rule) !== null);
      if (target) {
        const [, row] = target;
        row.amount -= convertMeasure(u.amount, u.unit, row.unit, rule) ?? 0;
      }
    }
  }
  return [...map.values()]
    .map((r) => ({ ...r, amount: Math.max(0, Math.round(r.amount * 1e6) / 1e6) }))
    .sort((a, b) => a.product.localeCompare(b.product, "pt-PT"));
}
/** Quantidade «A comprar» expressa na unidade da necessidade (kg/L); sem regra, a necessidade real. */
export function purchaseInNeedUnit(data: Data, row: ShoppingRow): number {
  const p = purchaseFor(row.amount, row.unit, data.products?.[productKey(row.product)]);
  return p ? convertMeasure(p.amount, p.unit, row.unit, data.products?.[productKey(row.product)]) ?? row.amount : row.amount;
}

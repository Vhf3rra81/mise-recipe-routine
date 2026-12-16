import { emptyData, creatorProfiles, type Data, type Ingredient, type Recipe } from './domain';

export const entityTables = ['recipes', 'recipe_ingredients', 'tasks', 'products', 'day_plans', 'stock_entries', 'productions', 'stock_movements', 'purchase_invoices', 'purchase_cycles'] as const;
export type EntityTable = typeof entityTables[number];
export type Payload = Record<string, unknown>;
export type EntityRow = { table: EntityTable; id: string; kitchen_owner: string; entity_key: string; version: number; updated_at: string; deleted_at: string | null; payload: Payload };
export type Snapshot = Record<string, EntityRow>;
export type Operation = { table: EntityTable; key: string; version: number; value: Payload; deleted: boolean; patch: Payload; removed: string[] };
export type PendingBatch = { id: string; operations: Operation[] };
export type SyncState = { owner: string; rows: Snapshot; pending: PendingBatch[]; cursor: string | null };
export const rowKey = (table: EntityTable, key: string) => `${table}:${key}`;
const equal = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
export function flatten(data: Data): Record<string, { table: EntityTable; key: string; value: Payload }> {
  const result: ReturnType<typeof flatten> = {};
  const add = (table: EntityTable, key: string, value: Payload) => { result[rowKey(table, key)] = { table, key, value }; };
  for (const recipe of data.recipes) {
    const { ingredients, ...value } = recipe;
    add('recipes', recipe.id, { ...value, ingredientIds: ingredients.map(i => i.id) });
    ingredients.forEach((ingredient, position) => add('recipe_ingredients', `${recipe.id}:${ingredient.id}`, { ...ingredient, recipeKey: recipe.id, position }));
  }
  data.tasks.forEach(t => add('tasks', t.id, { ...t }));
  data.productions.forEach(p => add('productions', p.id, { ...p }));
  (data.stock ?? []).forEach(s => add('stock_entries', s.id, { ...s }));
  (data.movements ?? []).forEach(m => add('stock_movements', m.id, { ...m }));
  Object.entries(data.products ?? {}).forEach(([key, p]) => add('products', key, { ...p }));
  (data.invoices ?? []).forEach(i => add('purchase_invoices', i.id, { ...i }));
  (data.purchaseCycles ?? []).forEach(c => add('purchase_cycles', c.id, { ...c }));
  Object.entries(data.people).forEach(([key, people]) => add('day_plans', key, { people }));
  return result;
}
export function hydrate(rows: Snapshot): Data {
  const data = structuredClone(emptyData);
  data.products = {};
  const ingredients = new Map<string, { ingredient: Ingredient; position: number }[]>();
  for (const row of Object.values(rows)) {
    if (row.deleted_at) continue;
    const value = row.payload;
    switch (row.table) {
      case 'recipes': {
        const { ingredientIds, ...recipe } = value;
        data.recipes.push({
          id: String(recipe['id'] ?? row.entity_key), name: String(recipe['name'] ?? ''),
          category: String(recipe['category'] ?? ''), yield: String(recipe['yield'] ?? ''),
          instructions: String(recipe['instructions'] ?? ''), notes: String(recipe['notes'] ?? ''),
          attachments: (recipe['attachments'] ?? []) as Recipe['attachments'], ingredients: [],
          ...(recipe['section'] ? { section: String(recipe['section']) } : {}),
        });
        break;
      }
      case 'recipe_ingredients': {
        const { recipeKey, position, ...ingredient } = value;
        const key = String(recipeKey);
        const list = ingredients.get(key) ?? [];
        list.push({ ingredient: ingredient as Ingredient, position: Number(position) });
        ingredients.set(key, list); break;
      }
      case 'purchase_invoices': (data.invoices ??= []).push(value as NonNullable<Data['invoices']>[number]); break;
      case 'purchase_cycles': (data.purchaseCycles ??= []).push(value as NonNullable<Data['purchaseCycles']>[number]); break;
      case 'tasks': data.tasks.push(value as Data['tasks'][number]); break;
      case 'productions': data.productions.push(value as Data['productions'][number]); break;
      case 'stock_entries': data.stock?.push(value as NonNullable<Data['stock']>[number]); break;
      case 'stock_movements': data.movements?.push({ ...(value as NonNullable<Data['movements']>[number]), qty: Number(value['qty']) }); break;
      case 'products': data.products[row.entity_key] = value as NonNullable<Data['products']>[string]; break;
      case 'day_plans': data.people[row.entity_key] = String(value['people'] ?? ''); break;
    }
  }
  data.recipes.forEach(r => { r.ingredients = (ingredients.get(r.id) ?? []).sort((a,b) => a.position-b.position).map(i => i.ingredient); });
  return data;
}
/** Full resynchronisation: keep only rows the server still returns, purging those that lost visibility. */
export function resyncRows(rows: EntityRow[]): Snapshot { return applyRows({}, rows); }
export function applyRows(snapshot: Snapshot, rows: EntityRow[]): Snapshot {
  const next = { ...snapshot };
  for (const row of rows) {
    const key = rowKey(row.table, row.entity_key);
    if ((next[key]?.version ?? 0) <= row.version) next[key] = row;
  }
  return next;
}
export function project(state: SyncState): Snapshot {
  let rows = { ...state.rows };
  for (const batch of state.pending) for (const op of batch.operations) {
    const key = rowKey(op.table, op.key);
    rows[key] = { table: op.table, entity_key: op.key, id: rows[key]?.id ?? '', kitchen_owner: state.owner, version: op.version + 1, updated_at: '', deleted_at: op.deleted ? 'pending' : null, payload: op.value };
  }
  return rows;
}
export function diff(base: Snapshot, next: Data): Operation[] {
  const before = flatten(hydrate(base));
  const after = flatten(next);
  const operations: Operation[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const old = before[key]; const item = after[key] ?? old;
    if (!item || equal(old?.value, after[key]?.value)) continue;
    // Stock movements are append-only: only new rows are sent.
    if (item.table === 'stock_movements' && (old || !after[key])) continue;
    const value = after[key]?.value ?? old?.value ?? {};
    const patch = Object.fromEntries(Object.entries(value).filter(([field, v]) => !equal(v, old?.value[field])));
    const removed = Object.keys(old?.value ?? {}).filter(field => !(field in value));
    operations.push({ table: item.table, key: item.key, version: base[key]?.version ?? 0, value, deleted: !after[key], patch, removed });
  }
  // An ingredient edit also checks its recipe version: deletion cannot race an ingredient edit.
  for (const op of [...operations]) {
    if (op.table !== 'recipe_ingredients') continue;
    const key = rowKey('recipes', String(op.value['recipeKey']));
    const recipe = after[key];
    if (recipe && !operations.some(o => rowKey(o.table,o.key) === key)) operations.unshift({ table: 'recipes', key: recipe.key, version: base[key]?.version ?? 0, value: recipe.value, deleted: false, patch: {}, removed: [] });
  }
  return operations.sort((a,b) => entityTables.indexOf(a.table)-entityTables.indexOf(b.table));
}
/** Reapply only the user's changed fields, retaining unrelated edits made by others. */
export function rebase(batch: PendingBatch, rows: Snapshot): PendingBatch {
  return { ...batch, operations: batch.operations.map(op => {
    const row = rows[rowKey(op.table,op.key)];
    const value = { ...(row?.payload ?? op.value), ...op.patch };
    op.removed.forEach(field => delete value[field]);
    return { ...op, version: row?.version ?? 0, value };
  }) };
}

/** Mirrors the server rules: full accounts write anything; the Sous-Chef and the Chef de Pâtisserie add, edit and delete tasks and recipes, the latter only in its own section; other sections only read. */
export function profileAllows(section: string | null, operations: Operation[]): boolean {
  if (!section) return true;
  if (!creatorProfiles.includes(section)) return false;
  return operations.every(op => (op.table === 'tasks' || op.table === 'recipes' || op.table === 'recipe_ingredients')
    && (section !== 'Patisserie' || op.table === 'recipe_ingredients' || op.value['section'] === 'Patisserie'));
}

import { usableFactor, convertMeasure, inventory, isWater, productKey, purchaseContent, taskIngredients, type Data, type ProductRule, type Task } from "./domain";

export type MovementKind = "entry" | "consumption" | "waste" | "adjustment";
/** Append-only stock movement; qty is signed and expressed in the product's stock (purchase) unit. */
export type StockMovement = {
  id: string; product: string; productKey: string; kind: MovementKind; qty: number; unit: string;
  taskId?: string; note?: string; createdBy?: string; createdAt?: string;
};
export const MIGRATION_NOTE = "Stock inicial migrado";
const canonical = (unit: string) => unit === "g" ? "kg" : unit === "ml" ? "L" : unit;
const clean = (n: number) => Number(n.toPrecision(12));

/** Convert a physical amount to the product's stock unit: the purchase unit when its content is known. */
export function toStockUnit(amount: number, unit: string, rule?: ProductRule): { qty: number; unit: string } | null {
  const content = rule?.packUnit ? purchaseContent(rule) : null;
  if (rule?.packUnit && content) {
    const base = convertMeasure(amount, unit, rule.unit, rule);
    if (base !== null) return { qty: clean(base / content), unit: rule.packUnit };
  }
  const target = canonical(rule && convertMeasure(1, unit, rule.unit, rule) !== null ? rule.unit : unit);
  const qty = convertMeasure(amount, unit, target, rule);
  return qty === null ? null : { qty: clean(qty), unit: target };
}

export function movement(product: string, kind: MovementKind, qty: number, unit: string, extra: Partial<StockMovement> = {}): StockMovement {
  return { id: crypto.randomUUID(), product: product.trim(), productKey: productKey(product), kind, qty: clean(qty), unit, ...extra };
}

export type StockBalance = { product: string; productKey: string; unit: string; qty: number; movements: StockMovement[] };
/** Stock = sum of movements per product and unit; history newest first. */
export function balances(data: Data): StockBalance[] {
  const map = new Map<string, StockBalance>();
  for (const m of data.movements ?? []) {
    if (!Number.isFinite(m.qty)) continue;
    const k = `${m.productKey}|${m.unit}`;
    const row = map.get(k) ?? { product: m.product, productKey: m.productKey, unit: m.unit, qty: 0, movements: [] };
    row.qty += m.qty; row.movements.push(m);
    map.set(k, row);
  }
  return [...map.values()].map((r) => ({
    ...r, qty: clean(r.qty),
    movements: r.movements.sort((a, b) => (b.createdAt ?? "\uffff").localeCompare(a.createdAt ?? "\uffff")),
  })).sort((a, b) => a.product.localeCompare(b.product, "pt-PT"));
}

/** Cycle number of a task's completion movement ids (`c:<taskId>:<n>:<product>|<unit>`); legacy random ids count as 0. */
const cycleOf = (id: string, taskId: string) => {
  const prefix = `c:${taskId}:`;
  if (!id.startsWith(prefix)) return 0;
  const n = /^(\d+):/.exec(id.slice(prefix.length));
  return n ? Number(n[1]) : 0;
};
/** Next completion/reopen cycle for a task: two devices acting on the same data produce the same ids, so the server's ON CONFLICT DO NOTHING drops the duplicate. */
const nextCycle = (data: Data, taskId: string) =>
  1 + Math.max(0, ...(data.movements ?? []).filter((m) => m.taskId === taskId && m.kind === "consumption").map((m) => cycleOf(m.id, taskId)));
const cycleId = (taskId: string, cycle: number, productKey: string, unit: string) => `c:${taskId}:${cycle}:${productKey}|${unit}`;

/** Consumption when a task is completed; the exact inverse of its net consumption when reopened. */
export function completionMovements(data: Data, task: Task, completed: boolean): StockMovement[] {
  const cycle = nextCycle(data, task.id);
  if (!completed) {
    const net = new Map<string, StockMovement>();
    for (const m of data.movements ?? []) {
      if (m.taskId !== task.id || m.kind !== "consumption") continue;
      const k = `${m.productKey}|${m.unit}`;
      const row = net.get(k) ?? movement(m.product, "consumption", 0, m.unit, { taskId: task.id, id: cycleId(task.id, cycle, m.productKey, m.unit) });
      row.qty = clean(row.qty - m.qty); net.set(k, row);
    }
    return [...net.values()].filter((m) => m.qty !== 0);
  }
  const rows = taskIngredients(data, task)?.rows ?? [];
  const sum = new Map<string, StockMovement>();
  for (const r of rows) {
    if (!r.product || r.amount === null || r.amount <= 0 || isWater(r.product)) continue;
    const rule = data.products?.[productKey(r.product)];
    const s = toStockUnit(r.amount / usableFactor(rule), r.unit, rule);
    if (!s) continue;
    const k = `${productKey(r.product)}|${s.unit}`;
    const row = sum.get(k) ?? movement(r.product, "consumption", 0, s.unit, { taskId: task.id, id: cycleId(task.id, cycle, productKey(r.product), s.unit) });
    row.qty = clean(row.qty - s.qty); sum.set(k, row);
  }
  return [...sum.values()].filter((m) => m.qty !== 0);
}

export function setTaskCompleted(data: Data, taskId: string, completed: boolean): Data {
  const task = data.tasks.find((t) => t.id === taskId);
  if (!task || Boolean(task.completed) === completed) return data;
  const next = { ...data, tasks: data.tasks.map((t) => t.id === taskId ? { ...t, completed } : t) };
  return { ...next, movements: [...(data.movements ?? []), ...completionMovements(next, task, completed)] };
}

/** One-off: the current displayed stock becomes entry movements with deterministic ids. */
export function needsMovementMigration(data: Data) {
  return !(data.movements?.length) && (data.stock ?? []).some((s) => s.amount > 0);
}
export function migrationMovements(data: Data, until: string): StockMovement[] {
  // Only completed tasks are folded into the opening stock; open ones consume when completed.
  return inventory({ ...data, tasks: data.tasks.filter((t) => t.completed) }, until).flatMap((r) => {
    if (!(r.amount > 0)) return [];
    const s = toStockUnit(r.amount, r.unit, data.products?.[productKey(r.product)]);
    if (!s) return [];
    return [{ ...movement(r.product, "entry", s.qty, s.unit, { note: MIGRATION_NOTE }), id: `migrated:${productKey(r.product)}:${s.unit}` }];
  });
}

/** Clearing values appends adjustments that bring every balance to zero. */
export function clearMovements(data: Data): Data {
  const adj = balances(data).filter((b) => b.qty !== 0).map((b) => movement(b.product, "adjustment", -b.qty, b.unit, { note: "Limpeza do inventário" }));
  return { ...data, movements: [...(data.movements ?? []), ...adj] };
}

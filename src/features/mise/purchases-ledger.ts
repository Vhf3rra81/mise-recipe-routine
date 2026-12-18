import { productKey, normalizeIngredient, standardIngredientUnit, type Data, type ProductRule } from './domain';
import { balances, movement, toStockUnit, type StockBalance } from './movements';
export type InvoiceLine = { product: string; qty: number; unit: string; price: number };
export type Invoice = { id: string; supplier: string; number: string; date: string; lines: InvoiceLine[] };
export type UsedRow = { product: string; productKey: string; unit: string; amount: number };
export type PurchaseCycle = { id: string; closedAt: string; rows: UsedRow[]; baseline: UsedRow[] };
export function stockProducts(data: Data) {
  const map = new Map<string, { product: string; unit: string; amount: number }>();
  for (const recipe of data.recipes) for (const stored of recipe.ingredients) {
    const r = normalizeIngredient(stored);
    if (!r.product.trim() || !standardIngredientUnit(r)) continue;
    const unit = r.unit === 'g' ? 'kg' : r.unit === 'ml' ? 'L' : r.unit;
    map.set(`${productKey(r.product)}|${unit}`, { product: r.product.trim(), unit, amount: 0 });
  }
  return [...map.values()].sort((a,b) => a.product.localeCompare(b.product,'pt-PT'));
}
/** Keep legacy movement rows visible, and add zero balances for every recipe product. */
export function stockCatalog(data: Data): StockBalance[] {
  const rows = balances(data);
  for (const r of stockProducts(data)) {
    const key = productKey(r.product);
    const stock = toStockUnit(0, r.unit, data.products?.[key]);
    if (stock && !rows.some(x => x.productKey === key && x.unit === stock.unit)) rows.push({ product: r.product, productKey: key, unit: stock.unit, qty: 0, movements: [] });
  }
  return rows.sort((a,b) => a.product.localeCompare(b.product, 'pt-PT'));
}
/** Net actual consumption, including the inverse of reopened tasks; never planned purchases. */
export function consumptionTotals(data: Data): UsedRow[] {
  const map = new Map<string, UsedRow>();
  for (const m of data.movements ?? []) {
    if (m.kind !== 'consumption') continue;
    const key = `${m.productKey}|${m.unit}`;
    const row = map.get(key) ?? { product: m.product, productKey: m.productKey, unit: m.unit, amount: 0 };
    row.amount -= m.qty;
    map.set(key, row);
  }
  return [...map.values()].map(r => ({ ...r, amount: Number(r.amount.toPrecision(12)) }));
}
export function currentUsage(data: Data): UsedRow[] {
  const baseline = data.purchaseCycles?.find(c => c.id === 'current')?.baseline ?? [];
  const all = consumptionTotals(data);
  for (const r of baseline) if (!all.some(x => x.productKey === r.productKey && x.unit === r.unit)) all.push({ ...r, amount: 0 });
  return all.map(r => ({ ...r, amount: Number((r.amount - (baseline.find(x => x.productKey === r.productKey && x.unit === r.unit)?.amount ?? 0)).toPrecision(12)) }))
    .filter(r => r.amount !== 0).sort((a,b) => a.product.localeCompare(b.product, 'pt-PT'));
}
export function closeUsage(data: Data, id: string, closedAt: string): Data {
  const rows = currentUsage(data);
  if (!rows.length) return data;
  const baseline = consumptionTotals(data);
  const cycle = { id, closedAt, rows, baseline };
  return { ...data, purchaseCycles: [...(data.purchaseCycles ?? []).filter(c => c.id !== 'current'), cycle, { ...cycle, id: 'current', rows: [] }] };
}
export function receiveInvoice(data: Data, invoice: Invoice): Data {
  if ((data.invoices ?? []).some(i => i.id === invoice.id)) return data;
  if (!invoice.supplier.trim() || !invoice.number.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(invoice.date) || !invoice.lines.length) throw new Error('Preencha fornecedor, número, data e pelo menos um produto.');
  if ((data.invoices ?? []).some(i => productKey(i.supplier) === productKey(invoice.supplier) && productKey(i.number) === productKey(invoice.number))) throw new Error('Esta fatura já foi registada.');
  const products = { ...(data.products ?? {}) };
  const entries = invoice.lines.map((line, index) => {
    const key = productKey(line.product);
    const product = stockProducts(data).find(r => productKey(r.product) === key);
    if (!product) throw new Error('Escolha um produto das fichas técnicas.');
    if (!Number.isFinite(line.qty) || line.qty <= 0 || !Number.isFinite(line.price) || line.price < 0) throw new Error('Indique quantidades positivas e preços válidos.');
    const rule = products[key];
    const stockUnit = rule?.packUnit || toStockUnit(0, product.unit, rule)?.unit;
    if (line.unit !== stockUnit) throw new Error('A unidade da fatura deve corresponder à unidade de compra.');
    const unit = (stockUnit === 'kg' || stockUnit === 'L' || stockUnit === 'un' ? stockUnit : rule?.unit) as ProductRule['unit'] | undefined;
    if (!unit) throw new Error('Defina a unidade de compra na ficha técnica.');
    products[key] = { unit, minUse: '', pack: '', fraction: true, ...rule, packUnit: stockUnit, price: String(line.price), supplier: invoice.supplier.trim() };
    // Quantities already use the purchase unit: preserve the physical amount without applying yield.
    return movement(line.product, 'entry', line.qty, stockUnit, { id: `invoice:${invoice.id}:${index}`, note: `${invoice.supplier.trim()} · ${invoice.number.trim()} · ${invoice.date}` });
  });
  return { ...data, products, invoices: [...(data.invoices ?? []), invoice], movements: [...(data.movements ?? []), ...entries] };
}

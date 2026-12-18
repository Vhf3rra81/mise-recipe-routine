import { useTranslation } from "./use-language";
import { getLanguage } from "./language";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Boxes, ArrowRight, Eraser, PackagePlus, CircleMinus, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { decimal, exactQuantity, shoppingQuantity, stockInPurchaseUnit, today, purchaseContent, productKey, recipeUnitLabel, convertMeasure, shopping, monday, addDays, purchaseInNeedUnit, recipeProducts, type ShoppingRow } from "./domain";
import { balances, clearMovements, movement, toStockUnit, type StockBalance, type StockMovement } from "./movements";
import { Shell, PageHeading, Empty, Modal, Field } from "./shared";
import { stockCatalog } from "./purchases-ledger";
import { InvoiceDialog } from "./invoices";
import { InventoryPdfButton } from "./inventory-pdf";
import { purchaseDisplay } from "./purchase-display";
import { withResponsible, splitResponsible, loadLastResponsible, rememberResponsible } from "./responsible";

/** Introduzir stock: a lista de compras da semana, mais qualquer outro produto das fichas acrescentado à mão. */
export function StockDialog({
  open,
  onClose,
  rows: weekRows,
}: {
  open: boolean;
  onClose: () => void;
  rows: ShoppingRow[];
}) {
  const tr = useTranslation();
  const { save, data } = useMise();
  const [values, setValues] = useState<Record<string, string>>({});
  const [units, setUnits] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [extra, setExtra] = useState<ShoppingRow[]>([]);
  const [pick, setPick] = useState("");
  const [search, setSearch] = useState("");
  const rowKey = (r: ShoppingRow) => `${productKey(r.product)}|${r.unit}`;
  const rows = [...weekRows, ...extra];
  const listed = new Set(rows.map(rowKey));
  const others = recipeProducts(data).filter((r) => !listed.has(rowKey(r)));
  const searchKey = (text: string) => productKey(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const matches = others.filter((r) => searchKey(r.product).includes(searchKey(search)));
  const form = useRef<HTMLDivElement>(null);
  const [focusKey, setFocusKey] = useState("");
  useEffect(() => {
    if (!focusKey) return;
    form.current?.querySelector<HTMLInputElement>(`input[data-stock-key="${CSS.escape(focusKey)}"]`)?.focus();
    setFocusKey("");
  }, [focusKey]);
  /** Adds the chosen product as a row and moves to its quantity, so one tap on a suggestion is enough. */
  function addProduct(chosen?: ShoppingRow) {
    const row = chosen ?? others.find((r) => rowKey(r) === pick);
    if (!row) return;
    const k = `${row.product}|${row.unit}`;
    setUnits((u) => ({ ...u, [k]: stockInPurchaseUnit(1, row.unit, data.products?.[productKey(row.product)]) ? "purchase" : row.unit }));
    setValues((v) => ({ ...v, [k]: "" }));
    setExtra((list) => [...list, row]);
    setFocusKey(k);
    setPick("");
    setSearch("");
    setError("");
  }
  useEffect(() => {
    if (open) {
      setError("");
      setExtra([]);
      setPick("");
      setSearch("");
      const nextUnits: Record<string, string> = {};
      setValues(Object.fromEntries(weekRows.map((r) => {
        const rule = data.products?.[productKey(r.product)];
        const purchase = stockInPurchaseUnit(r.amount, r.unit, rule);
        const k = `${r.product}|${r.unit}`;
        nextUnits[k] = purchase ? "purchase" : r.unit;
        return [k, ""];
      })));
      setUnits(nextUnits);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  async function submit() {
    if (busy) return;
    let invalid = false;
    const entries = rows.flatMap((r) => {
      const input = (values[`${r.product}|${r.unit}`] ?? "").replace(/\s/g, "");
      const amount = decimal(getLanguage() === "en" ? input.replace(/,/g, "") : input);
      if (!input || Number(input.replace(",", ".")) === 0) return [];
      if (!amount) { invalid = true; return []; }
      const rule = data.products?.[productKey(r.product)];
      // Entries are stored in the purchase unit; "A comprar" values never enter on their own.
      const stock = units[`${r.product}|${r.unit}`] === "purchase"
        ? (rule?.packUnit && purchaseContent(rule) ? { qty: amount, unit: rule.packUnit } : null)
        : toStockUnit(amount, r.unit, rule);
      if (!stock) { invalid = true; return []; }
      return [movement(r.product, "entry", stock.qty, stock.unit)];
    });
    if (invalid) { setError(tr("Indique uma quantidade válida e a conversão da compra.")); return; }
    // A product chosen or typed without a quantity is an unfinished entry, never a silent close.
    if (!entries.length && (extra.length || search.trim())) { setError(tr("Escolha o produto e indique a quantidade antes de guardar.")); return; }
    if (!entries.length) return onClose();
    setBusy(true);
    const ok = await save((d) => ({ ...d, movements: [...(d.movements ?? []), ...entries] }));
    setBusy(false);
    if (ok) onClose();
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tr("Introduzir stock")}
      description={tr("Indique a quantidade recebida de cada produto. Deixe em branco o que não chegou.")}
    >
      {!weekRows.length && <p className="hint">{tr("A lista de compras desta semana está vazia.")}</p>}
      {rows.length || others.length ? (
        <div className="stock-form" ref={form}>
          {rows.map((r) => {
            const k = `${r.product}|${r.unit}`;
            return (
              <div key={k} className="stock-row">
                <span>{r.product}</span>
                <input
                  inputMode="decimal"
                  data-stock-key={k}
                  aria-label={tr("Stock de {0}", [r.product])}
                  value={values[k] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
                />
                <select aria-label={tr("Unidade de stock de {0}", [r.product])} value={units[k] ?? r.unit} onChange={(e) => {
                  const next = e.target.value;
                  const rule = data.products?.[productKey(r.product)];
                  const content = rule && purchaseContent(rule);
                  const amount = decimal(values[k] ?? "");
                  if (amount && rule && content) {
                    const physical = units[k] === "purchase" ? convertMeasure(amount * content, rule.unit, r.unit, rule) : amount;
                    const converted = physical === null ? null : next === "purchase" ? (convertMeasure(physical, r.unit, rule.unit, rule) ?? 0) / content : physical;
                    if (converted !== null) setValues((v) => ({ ...v, [k]: String(Number(converted.toPrecision(12))).replace(".", ",") }));
                  }
                  setUnits((u) => ({ ...u, [k]: next }));
                }}>
                  <option value={r.unit}>{recipeUnitLabel(r.unit)}</option>
                  {data.products?.[productKey(r.product)]?.packUnit && <option value="purchase">{tr(recipeUnitLabel(data.products?.[productKey(r.product)]?.packUnit ?? ""))}</option>}
                </select>
              </div>
            );
          })}
          {others.length > 0 && (
            <div className="stock-add">
              <input aria-label={tr("Outro produto das fichas")} placeholder={tr("Outro produto das fichas…")} value={search} onChange={(e) => {
                const text = e.target.value;
                setSearch(text);
                const exact = others.filter((r) => searchKey(r.product) === searchKey(text));
                setPick(exact.length === 1 && exact[0] ? rowKey(exact[0]) : "");
                setError("");
              }} onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const only = matches.length === 1 ? matches[0] : undefined;
                addProduct(others.find((r) => rowKey(r) === pick) ?? (search.trim() ? only : undefined));
              }} />
              <Button variant="outline" disabled={!pick} onClick={() => addProduct()}><PackagePlus />{tr("Adicionar produto")}</Button>
              <div className="stock-suggestions" role="group" aria-label={tr("Produtos encontrados")}>
                {matches.map((r) => <Button key={rowKey(r)} variant={pick === rowKey(r) ? "secondary" : "outline"} aria-pressed={pick === rowKey(r)} onClick={() => addProduct(r)}>{r.product} ({tr(recipeUnitLabel(r.unit))})</Button>)}
                {!matches.length && <p className="hint" role="status">{tr("Não há produtos correspondentes nas fichas técnicas.")}</p>}
              </div>
            </div>
          )}
          {error && <p className="warning" role="alert">{error}</p>}
          <div className="form-actions">
            <Button variant="outline" onClick={onClose}>{tr("Cancelar")}</Button>
            <Button disabled={busy} onClick={submit}>{busy ? tr("A guardar…") : tr("Guardar stock")}</Button>
          </div>
        </div>
      ) : (
        <p className="hint">{tr("Ainda não há produtos nas fichas técnicas.")}</p>
      )}
    </Modal>
  );
}

const kindLabel: Record<StockMovement["kind"], string> = { entry: "Entrada", consumption: "Consumo", waste: "Desperdício", adjustment: "Ajuste" };
function unitText(unit: string, tr: (s: string) => string) {
  return ["un", "unid"].includes(unit.toLowerCase()) ? tr("Unid").toLowerCase() : tr(recipeUnitLabel(unit));
}
function parseAmount(input: string) {
  const clean = input.replace(/\s/g, "");
  return decimal(getLanguage() === "en" ? clean.replace(/,/g, "") : clean);
}

/** Waste (quantity + reason) or physical count (adjustment with the difference). */
function MovementDialog({ target, mode, onClose }: { target: StockBalance | null; mode: "waste" | "count"; onClose: () => void }) {
  const tr = useTranslation();
  const { save } = useMise();
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [byName, setByName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setQty(""); setNote(""); setByName(loadLastResponsible()); setError(""); }, [target, mode]);
  async function submit() {
    if (!target || busy) return;
    const zero = qty.trim() !== "" && Number(qty.replace(",", ".")) === 0;
    const amount = zero ? 0 : parseAmount(qty);
    if (amount === null || (mode === "waste" && !amount)) { setError(tr("Indique uma quantidade válida.")); return; }
    if (mode === "waste" && !note.trim()) { setError(tr("Indique o motivo do desperdício.")); return; }
    const diff = mode === "waste" ? -amount : amount - target.qty;
    if (diff === 0) return onClose();
    setBusy(true);
    const m = movement(target.product, mode === "waste" ? "waste" : "adjustment", diff, target.unit, { note: withResponsible(mode === "waste" ? note.trim() : tr("Contagem física"), byName) });
    rememberResponsible(byName);
    const ok = await save((d) => ({ ...d, movements: [...(d.movements ?? []), m] }));
    setBusy(false);
    if (ok) onClose();
  }
  return (
    <Modal open={Boolean(target)} onClose={() => { if (!busy) onClose(); }}
      title={mode === "waste" ? tr("Registar desperdício") : tr("Contagem física")}
      description={target ? (mode === "waste" ? tr("{0}: quantidade desperdiçada e motivo.", [target.product]) : tr("{0}: quantidade contada; o ajuste regista a diferença.", [target.product])) : ""}>
      <div className="stock-form">
        <Field label={tr("Quantidade ({0})", [target ? unitText(target.unit, tr) : ""])} voice={false}>
          <input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        {mode === "waste" && <Field label={tr("Motivo")}><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
        <Field label={tr("Responsável (opcional)")}><input value={byName} maxLength={40} autoComplete="name" onChange={(e) => setByName(e.target.value)} /></Field>
        {error && <p className="warning" role="alert">{error}</p>}
        <div className="form-actions">
          <Button variant="outline" disabled={busy} onClick={onClose}>{tr("Cancelar")}</Button>
          <Button disabled={busy} onClick={submit}>{busy ? tr("A guardar…") : tr("Guardar")}</Button>
        </div>
      </div>
    </Modal>
  );
}

export function Inventory() {
  const tr = useTranslation();
  const { data, save } = useMise();
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [stockOpen, setStockOpen] = useState(false);
  const [action, setAction] = useState<{ target: StockBalance; mode: "waste" | "count" } | null>(null);
  const rows = stockCatalog(data);
  const week = monday(today());
  const weekRows = shopping(data, week, addDays(week, 6)).rows.map((r) => ({ ...r, amount: purchaseInNeedUnit(data, r) }));
  async function clearValues() {
    if (clearing) return;
    setClearing(true);
    try {
      if (await save(clearMovements)) setClearOpen(false);
    } finally {
      setClearing(false);
    }
  }
  return (
    <Shell>
      <PageHeading
        eyebrow={tr("O QUE HÁ NA DESPENSA")}
        title={tr("Stock")}
        description={tr("Stock introduzido, menos o que já saiu no mise-en-place até hoje.")}
        art="shopping"
      >
        <InventoryPdfButton />
        <Button onClick={() => setStockOpen(true)}><PackagePlus />{tr("Inserir fatura")}</Button>
      </PageHeading>

      <InvoiceDialog open={stockOpen} onClose={() => setStockOpen(false)} />
      {rows.length ? (
        <div className="table-wrap">
          <table className="shopping-table">
            <thead>
              <tr>
                <th>{tr("PRODUTO")}</th>
                <th>
                  <div className="flex items-center gap-2">
                    {tr("EM STOCK")}
                    <Button variant="ghost" size="icon" title={tr("Limpar valores do inventário")} aria-label={tr("Limpar valores do inventário")} onClick={() => setClearOpen(true)} disabled={clearing || !rows.some((r) => r.qty !== 0)}>
                      <Eraser />
                    </Button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const display = purchaseDisplay({ amount: r.qty, unit: r.unit });
                return (
                <tr key={`${r.productKey}|${r.unit}`}>
                  <td>
                    <strong>{r.product}</strong>
                    <details className="mt-1">
                      <summary className="hint cursor-pointer">{tr("Histórico ({0})", [String(r.movements.length)])}</summary>
                      <ul className="mt-1 space-y-1 text-sm">
                        {r.movements.map((m) => (
                          <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                            <span className="min-w-0">
                              {m.createdAt ? new Date(m.createdAt).toLocaleString(getLanguage(), { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : tr("A guardar…")} · {tr(kindLabel[m.kind])}{(() => { const x = splitResponsible(m.note); return `${x.note ? ` · ${tr(x.note)}` : ""}${x.byName ? ` · ${tr("por {0}", [x.byName])}` : ""}`; })()}
                            </span>
                            <span className="shrink-0 tabular-nums">{m.qty > 0 ? "+" : ""}{exactQuantity(m.qty)} {unitText(m.unit, tr)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </td>
                  <td>
                    <strong>{display.isCount ? shoppingQuantity(display.amount) : exactQuantity(r.qty)} {unitText(r.unit, tr)}</strong>
                    {display.isCount && display.amount !== r.qty && <span className="hint"> · {exactQuantity(r.qty)}</span>}
                    <div className="mt-1 flex gap-1">
                      <Button variant="ghost" size="icon" title={tr("Registar desperdício")} aria-label={tr("Registar desperdício de {0}", [r.product])} onClick={() => setAction({ target: r, mode: "waste" })}><CircleMinus /></Button>
                      <Button variant="ghost" size="icon" title={tr("Contagem física")} aria-label={tr("Contagem física de {0}", [r.product])} onClick={() => setAction({ target: r, mode: "count" })}><ClipboardCheck /></Button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          icon={Boxes}
          title={tr("Ainda sem stock")}
          text={tr("Registe faturas em Compras para receber produtos das fichas técnicas.")}
        >
          <Button variant="outline" size="sm" asChild>
            <Link to="/compras">{tr("Ir para compras ")}<ArrowRight />
            </Link>
          </Button>
        </Empty>
      )}
      <MovementDialog target={action?.target ?? null} mode={action?.mode ?? "waste"} onClose={() => setAction(null)} />
      <Modal open={clearOpen} onClose={() => { if (!clearing) setClearOpen(false); }} title={tr("Limpar valores do inventário")} description={tr("Repor todos os valores de stock a zero? Os produtos, as fichas técnicas e as tarefas serão mantidos.")}>
        <div className="form-actions">
          <Button variant="outline" disabled={clearing} onClick={() => setClearOpen(false)}>{tr("Cancelar")}</Button>
          <Button variant="destructive" disabled={clearing} onClick={clearValues}>{clearing ? tr("A guardar…") : tr("Repor valores a zero")}</Button>
        </div>
      </Modal>
    </Shell>
  );
}

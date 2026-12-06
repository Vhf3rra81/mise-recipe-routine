import { useTranslation } from "./use-language";
import { getLanguage } from "./language";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Boxes, ArrowRight, Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { decimal, inventory, resetInventoryValues, exactQuantity, shoppingQuantity, stockInPurchaseUnit, today, convertMeasure, purchaseContent, productKey, recipeUnitLabel, type ShoppingRow } from "./domain";
import { Shell, PageHeading, Empty, Modal } from "./shared";
import { purchaseDisplay } from "./purchase-display";

/** Introduzir stock a partir da lista de compras da semana: cada produto recebe a quantidade recebida. */
export function StockDialog({
  open,
  onClose,
  rows,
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
  useEffect(() => {
    if (open) {
      setError("");
      const nextUnits: Record<string, string> = {};
      setValues(Object.fromEntries(rows.map((r) => {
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
    const date = today();
    let invalid = false;
    const entries = rows.flatMap((r) => {
      const input = (values[`${r.product}|${r.unit}`] ?? "").replace(/\s/g, "");
      const amount = decimal(getLanguage() === "en" ? input.replace(/,/g, "") : input);
      if (!input || Number(input.replace(",", ".")) === 0) return [];
      if (!amount) { invalid = true; return []; }
      const rule = data.products?.[productKey(r.product)];
      const content = rule && purchaseContent(rule);
      const received = units[`${r.product}|${r.unit}`] === "purchase" ? (rule && content ? convertMeasure(amount * content, rule.unit, r.unit, rule) : null) : amount;
      if (received === null) { invalid = true; return []; }
      return [{ id: crypto.randomUUID(), product: r.product, unit: r.unit, amount: received, date }];
    });
    if (invalid) { setError(tr("Indique uma quantidade válida e a conversão da compra.")); return; }
    if (!entries.length) return onClose();
    setBusy(true);
    const ok = await save((d) => ({ ...d, stock: [...(d.stock ?? []), ...entries] }));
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
      {rows.length ? (
        <div className="stock-form">
          {rows.map((r) => {
            const k = `${r.product}|${r.unit}`;
            return (
              <div key={k} className="stock-row">
                <span>{r.product}</span>
                <input
                  inputMode="decimal"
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
          {error && <p className="warning" role="alert">{error}</p>}
          <div className="form-actions">
            <Button variant="outline" onClick={onClose}>{tr("Cancelar")}</Button>
            <Button disabled={busy} onClick={submit}>{busy ? tr("A guardar…") : tr("Guardar stock")}</Button>
          </div>
        </div>
      ) : (
        <p className="hint">{tr("A lista de compras desta semana está vazia.")}</p>
      )}
    </Modal>
  );
}

export function Inventory() {
  const tr = useTranslation();
  const { data, save } = useMise();
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const rows = inventory(data, today());
  async function clearValues() {
    if (clearing) return;
    setClearing(true);
    try {
      if (await save(resetInventoryValues)) setClearOpen(false);
    } finally {
      setClearing(false);
    }
  }
  return (
    <Shell>
      <PageHeading
        eyebrow={tr("O QUE HÁ NA DESPENSA")}
        title={tr("Inventário")}
        description={tr("Stock introduzido, menos o que já saiu no mise-en-place até hoje.")}
        art="shopping"
      />
      {rows.length ? (
        <div className="table-wrap">
          <table className="shopping-table">
            <thead>
              <tr>
                <th>{tr("PRODUTO")}</th>
                <th>
                  <div className="flex items-center gap-2">
                    {tr("EM STOCK")}
                    <Button variant="ghost" size="icon" title={tr("Limpar valores do inventário")} aria-label={tr("Limpar valores do inventário")} onClick={() => setClearOpen(true)} disabled={clearing || !rows.some((r) => r.amount > 0)}>
                      <Eraser />
                    </Button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const rule = data.products?.[productKey(r.product)];
                const purchase = stockInPurchaseUnit(r.amount, r.unit, rule);
                const display = purchaseDisplay(purchase ?? { amount: r.amount, unit: r.unit });
                return (
                <tr key={`${r.product}|${r.unit}`}>
                  <td>
                    <strong>{r.product}</strong>
                  </td>
                  <td>
                    {purchase ? (
                      <>
                        <strong>{shoppingQuantity(display.amount)} {display.isCount ? tr("Unid").toLowerCase() : tr(recipeUnitLabel(display.unit))}</strong>
                        {!display.isCount && <span className="hint"> · {exactQuantity(r.amount)} {recipeUnitLabel(r.unit)}</span>}
                      </>
                    ) : (
                      <>
                        {display.isCount ? `${shoppingQuantity(display.amount)} ${tr("Unid").toLowerCase()}` : `${exactQuantity(r.amount)} ${recipeUnitLabel(r.unit)}`}
                        {rule?.packUnit && <span className="hint"> · {tr("Conteúdo da compra por definir")}</span>}
                      </>
                    )}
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
          text={tr("Introduza o stock recebido a partir da lista de compras.")}
        >
          <Button variant="outline" size="sm" asChild>
            <Link to="/compras">{tr("Ir para compras ")}<ArrowRight />
            </Link>
          </Button>
        </Empty>
      )}
      <Modal open={clearOpen} onClose={() => { if (!clearing) setClearOpen(false); }} title={tr("Limpar valores do inventário")} description={tr("Repor todos os valores de stock a zero? Os produtos, as fichas técnicas e as tarefas serão mantidos.")}>
        <div className="form-actions">
          <Button variant="outline" disabled={clearing} onClick={() => setClearOpen(false)}>{tr("Cancelar")}</Button>
          <Button variant="destructive" disabled={clearing} onClick={clearValues}>{clearing ? tr("A guardar…") : tr("Repor valores a zero")}</Button>
        </div>
      </Modal>
    </Shell>
  );
}

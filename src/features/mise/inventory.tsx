import { useTranslation } from "./use-language";
import { getLanguage } from "./language";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Boxes, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { decimal, inventory, quantity, today, type ShoppingRow } from "./domain";
import { Shell, PageHeading, Empty, Modal } from "./shared";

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
  const { save } = useMise();
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open)
      setValues(Object.fromEntries(rows.map((r) => [`${r.product}|${r.unit}`, String(Math.round(r.amount * 1e6) / 1e6).replace(".", ",")])));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  async function submit() {
    const date = today();
    const entries = rows.flatMap((r) => {
      const input = (values[`${r.product}|${r.unit}`] ?? "").replace(/\s/g, "");
      const amount = decimal(getLanguage() === "en" ? input.replace(/,/g, "") : input);
      return amount ? [{ id: crypto.randomUUID(), product: r.product, unit: r.unit, amount, date }] : [];
    });
    if (!entries.length) return onClose();
    const ok = await save((d) => ({ ...d, stock: [...(d.stock ?? []), ...entries] }));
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
              <label key={k} className="stock-row">
                <span>{r.product}</span>
                <input
                  inputMode="decimal"
                  aria-label={tr("Stock de {0}", [r.product])}
                  value={values[k] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
                />
                <span className="hint">{r.unit}</span>
              </label>
            );
          })}
          <div className="form-actions">
            <Button variant="outline" onClick={onClose}>{tr("Cancelar")}</Button>
            <Button onClick={submit}>{tr("Guardar stock")}</Button>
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
  const { data } = useMise();
  const rows = inventory(data, today());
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
                <th>{tr("EM STOCK")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.product}|${r.unit}`}>
                  <td>
                    <strong>{r.product}</strong>
                  </td>
                  <td>
                    {quantity(r.amount)} {r.unit}
                  </td>
                </tr>
              ))}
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
    </Shell>
  );
}

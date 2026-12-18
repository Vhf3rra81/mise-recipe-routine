import { useTranslation } from "./use-language";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Printer, ShoppingBasket, ArrowRight, PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { today, monday, addDays, formatDate, shopping, shoppingQuantity, recipeUnitLabel, purchaseFor, ruleIncompatible, productKey, purchaseInNeedUnit, money, ingredientCost } from "./domain";
import type { ProductRule } from "./domain";
import { purchaseDisplay } from "./purchase-display";
import { WeekNav } from "./planning";
import { Shell, PageHeading, Empty, Modal } from "./shared";
import { InvoiceDialog } from "./invoices";
import { UsageHistory } from "./usage";
import { usePrintSheet } from "./print-sheet";
export function Shopping() {
  const tr = useTranslation();
  const { data } = useMise();
  const [week, setWeek] = useState(() => monday(today()));
  const start = week;
  const end = addDays(week, 6);
  const result = shopping(data, start, end);
  const [stockOpen, setStockOpen] = useState(false);
  const printSheet = usePrintSheet();
  const [printOpen, setPrintOpen] = useState(false);
  function printList(bySupplier: boolean) {
    setPrintOpen(false);
    const groups = new Map<string, typeof result.rows>();
    for (const r of result.rows) {
      const supplier = bySupplier ? data.products?.[productKey(r.product)]?.supplier?.trim() || tr("Sem fornecedor") : "";
      groups.set(supplier, [...(groups.get(supplier) ?? []), r]);
    }
    printSheet.print(
      <>
        <h1 className="font-display text-2xl">{tr("Compras")} · {`${formatDate(start)} — ${formatDate(end, true)}`}</h1>
        {[...groups.entries()].sort(([a], [b]) => a.localeCompare(b, "pt-PT")).map(([supplier, rows]) => (
          <section key={supplier} className="mt-4">
            {bySupplier && <h2 className="font-display text-lg">{supplier}</h2>}
            <table className="shopping-table">
              <thead><tr><th>{tr("PRODUTO")}</th><th>{tr("NECESSIDADE")}</th><th>{tr("A COMPRAR")}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.product}|${r.unit}`}>
                    <td>{r.product}</td>
                    <td>{shoppingQuantity(r.amount)} {recipeUnitLabel(r.unit)}</td>
                    <td><PurchaseCell need={r.amount} unit={r.unit} rule={data.products?.[productKey(r.product)]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </>,
    );
  }
  return (
    <Shell>
      {printSheet.sheet}
      <PageHeading
        eyebrow={tr("DO PLANEAMENTO À DESPENSA")}
        title={tr("Compras")}
        description={tr("Os ingredientes certos, nas quantidades que o serviço precisa.")}
        art="shopping"
      >
        <Button variant="outline" onClick={() => setPrintOpen(true)} disabled={!result.rows.length}>
          <Printer />{tr("Imprimir lista")}</Button>
        <Button onClick={() => setStockOpen(true)}>
          <PackagePlus />{tr("Inserir fatura")}</Button>
      </PageHeading>
      <Modal open={printOpen} onClose={() => setPrintOpen(false)} title={tr("Imprimir lista")} description={tr("Como quer imprimir a lista de compras completa?")}>
        <div className="grid gap-3">
          <Button variant="outline" onClick={() => printList(false)}>{tr("Completa sem fornecedores")}</Button>
          <Button variant="outline" onClick={() => printList(true)}>{tr("Completa dividida por fornecedores")}</Button>
          <Button variant="ghost" onClick={() => setPrintOpen(false)}>{tr("Cancelar")}</Button>
        </div>
      </Modal>
      <InvoiceDialog open={stockOpen} onClose={() => setStockOpen(false)} />
      <div className="toolbar no-print">
        <WeekNav week={week} setWeek={setWeek} />
      </div>
      <section className="people-strip">
        <div>
          <h2>{`${formatDate(start)} — ${formatDate(end, true)}`}</h2>
          <p className="hint">{tr("Lista derivada da produção planeada · ")}{result.rows.length}{tr(" produtos")}</p>
        </div>
      </section>
      <p className="hint mb-5">{tr("Todos os ingredientes das tarefas com ficha técnica entram automaticamente nesta lista. A água nunca é incluída.")}</p>
      {result.warnings.map((w, i) => (
        <div className="warning" key={i}>
          {tr(w.message)}{" "}
          <Button variant="link" size="sm" asChild>
            <Link to={w.area === "tarefas" ? "/tarefas" : "/fichas"}>{tr("Corrigir ")}<ArrowRight />
            </Link>
          </Button>
        </div>
      ))}
      {result.rows.length ? (
        <div className="table-wrap">
          <table className="shopping-table">
            <thead>
              <tr>
                <th>{tr("PRODUTO")}</th>
                <th>{tr("NECESSIDADE")}</th>
                <th>{tr("A COMPRAR")}</th>
                <th>{tr("CUSTO DA NECESSIDADE")}</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((r) => (
                <tr key={`${r.product}|${r.unit}`}>
                  <td>
                    <strong>{r.product}</strong>
                  </td>
                  <td>
                    {shoppingQuantity(r.amount)} {recipeUnitLabel(r.unit)}
                  </td>
                  <td>
                    <PurchaseCell need={r.amount} unit={r.unit} rule={data.products?.[productKey(r.product)]} />
                  </td>
                  <td>{(() => { const cost = ingredientCost({ id: "", product: r.product, quantity: String(r.amount), unit: r.unit }, data.products?.[productKey(r.product)]); return cost === null ? "—" : money(cost); })()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          icon={ShoppingBasket}
          title={tr("Ainda sem necessidades calculadas")}
          text={tr("Crie tarefas com ficha técnica e número de pessoas para este período.")}
        >
          <Button variant="outline" size="sm" asChild>
            <Link to="/tarefas">{tr("Criar tarefa ")}<ArrowRight />
            </Link>
          </Button>
        </Empty>
      )}
      <UsageHistory />
    </Shell>
  );
}

function PurchaseCell({ need, unit, rule }: { need: number; unit: string; rule: ProductRule | undefined }) {
  const tr = useTranslation();
  const p = purchaseFor(need, unit, rule);
  if (!p)
    return (
      <span className="hint">
        {ruleIncompatible(unit, rule)
          ? tr("Unidade da regra ({0}) diferente da ficha ({1})", [rule?.unit === "un" ? "Unid" : rule?.unit ?? "", unit === "un" ? "Unid" : unit])
          : rule?.packUnit ? tr("Conteúdo da compra por definir") : tr("Sem regra na ficha")}
      </span>
    );
  const display = purchaseDisplay(p, rule);
  return (
    <span>
      <strong>
        {shoppingQuantity(display.amount)} {display.isCount ? tr("Unid").toLowerCase() : tr(recipeUnitLabel(display.unit))}
      </strong>
      {p.packs && !display.isCount ? (
        <span className="hint">
          {" "}· {rule?.packUnit ? `${shoppingQuantity(p.amount)} ${recipeUnitLabel(p.unit)}` : `${shoppingQuantity(p.packs)}${tr(" emb. de ")}${shoppingQuantity(p.pack ?? 0)} ${recipeUnitLabel(p.unit)}`}
        </span>
      ) : null}
    </span>
  );
}

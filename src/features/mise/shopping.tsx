import { useTranslation } from "./use-language";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Printer, ShoppingBasket, ArrowRight, PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { today, monday, addDays, formatDate, shopping, quantity, purchaseFor, ruleIncompatible, productKey, purchaseInNeedUnit } from "./domain";
import type { ProductRule } from "./domain";
import { WeekNav } from "./planning";
import { Shell, PageHeading, Empty } from "./shared";
import { StockDialog } from "./inventory";
export function Shopping() {
  const tr = useTranslation();
  const { data } = useMise();
  const [week, setWeek] = useState(() => monday(today()));
  const start = week;
  const end = addDays(week, 6);
  const result = shopping(data, start, end);
  const [stockOpen, setStockOpen] = useState(false);
  return (
    <Shell>
      <PageHeading
        eyebrow={tr("DO PLANEAMENTO À DESPENSA")}
        title={tr("Compras")}
        description={tr("Os ingredientes certos, nas quantidades que o serviço precisa.")}
        art="shopping"
      >
        <Button variant="outline" onClick={() => window.print()}>
          <Printer />{tr("Imprimir lista")}</Button>
        <Button onClick={() => setStockOpen(true)}>
          <PackagePlus />{tr("Introduzir stock")}</Button>
      </PageHeading>
      <StockDialog open={stockOpen} onClose={() => setStockOpen(false)} rows={result.rows.map((r) => ({ ...r, amount: purchaseInNeedUnit(data, r) }))} />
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
              </tr>
            </thead>
            <tbody>
              {result.rows.map((r) => (
                <tr key={`${r.product}|${r.unit}`}>
                  <td>
                    <strong>{r.product}</strong>
                  </td>
                  <td>
                    {quantity(r.amount)} {r.unit}
                  </td>
                  <td>
                    <PurchaseCell need={r.amount} unit={r.unit} rule={data.products?.[productKey(r.product)]} />
                  </td>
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
          : tr("Sem regra na ficha")}
      </span>
    );
  return (
    <span>
      <strong>
        {quantity(p.amount)} {p.unit}
      </strong>
      {p.packs ? (
        <span className="hint">
          {" "}· {quantity(p.packs)}{tr(" emb. de ")}{quantity(p.pack ?? 0)} {p.unit}
        </span>
      ) : null}
    </span>
  );
}

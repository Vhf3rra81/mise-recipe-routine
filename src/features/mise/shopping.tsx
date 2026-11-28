import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Printer, ShoppingBasket, Users, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { today, monday, addDays, days, formatDate, shopping, quantity } from "./domain";
import { WeekNav } from "./planning";
import { Shell, PageHeading, Field, Empty } from "./shared";
export function Shopping() {
  const { data } = useMise();
  const [week, setWeek] = useState(() => monday(today()));
  const [mode, setMode] = useState("Dia");
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const start = mode === "Dia" ? addDays(week, day) : week;
  const end = mode === "Dia" ? start : addDays(week, 6);
  const result = shopping(data, start, end);
  const dates = Array.from({ length: mode === "Dia" ? 1 : 7 }, (_, i) => addDays(start, i));
  return (
    <Shell>
      <PageHeading
        eyebrow="DO PLANEAMENTO À DESPENSA"
        title="Compras"
        description="Os ingredientes certos, nas quantidades que o serviço precisa."
        art="shopping"
      >
        <Button variant="outline" onClick={() => window.print()}>
          <Printer />
          Imprimir lista
        </Button>
      </PageHeading>
      <div className="toolbar no-print">
        <div className="heading-actions">
          {["Dia", "Semana"].map((m) => (
            <Button
              variant={m === mode ? "default" : "outline"}
              key={m}
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
            >
              {m}
            </Button>
          ))}
        </div>
        <WeekNav week={week} setWeek={setWeek} />
        {mode === "Dia" && (
          <Field label="Dia da semana">
            <select value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {days.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <section className="people-strip">
        <div>
          <h2>
            {mode === "Dia"
              ? formatDate(start, true)
              : `${formatDate(start)} — ${formatDate(end, true)}`}
          </h2>
          <p className="hint">
            Lista derivada da produção planeada · {result.rows.length} produtos
          </p>
        </div>
        <Button variant="outline" asChild className="no-print">
          <Link to="/mise">
            <Users />
            Editar pessoas em Mise-en-place <ArrowRight />
          </Link>
        </Button>
      </section>
      <div className="file-list">
        {dates.map((d) => (
          <span className="tag" key={d}>
            {formatDate(d)} · {data.people[d] ? `${data.people[d]} pessoas` : "pessoas por definir"}
          </span>
        ))}
      </div>
      <p className="hint mb-5">
        Número de pessoas sincronizado com Mise-en-place. As unidades diferentes são mantidas
        separadas.
      </p>
      {result.warnings.map((w, i) => (
        <div className="warning" key={i}>
          {w.message}{" "}
          <Button variant="link" size="sm" asChild>
            <Link to={w.area === "mise" ? "/mise" : "/fichas"}>
              Corrigir <ArrowRight />
            </Link>
          </Button>
        </div>
      ))}
      {result.rows.length ? (
        <div className="table-wrap">
          <table className="shopping-table">
            <thead>
              <tr>
                <th>PRODUTO</th>
                <th>QUANTIDADE</th>
                <th>FICHAS DE ORIGEM</th>
                <th>DIAS DE PRODUÇÃO</th>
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
                  <td>{r.sources.join(", ")}</td>
                  <td>
                    <small>{r.dates.map((d) => formatDate(d)).join(", ")}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          icon={ShoppingBasket}
          title="Ainda sem necessidades calculadas"
          text="Planeie uma produção com ficha técnica, ingredientes e número de pessoas para este período."
        >
          <Button variant="outline" size="sm" asChild>
            <Link to="/mise">
              Planear produção <ArrowRight />
            </Link>
          </Button>
        </Empty>
      )}
    </Shell>
  );
}

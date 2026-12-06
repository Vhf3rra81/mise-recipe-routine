import { useTranslation } from "./use-language";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, CookingPot, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { today, monday, addDays, days, formatDate, exactQuantity, recipeUnitLabel, taskIngredients } from "./domain";
import { useMise } from "./store";
import { Shell, PageHeading, Empty } from "./shared";
export function WeekNav({
  week,
  setWeek,
  thisWeek = true,
}: {
  week: string;
  setWeek: (w: string) => void;
  thisWeek?: boolean;
}) {
  const tr = useTranslation();
  return (
    <div className="week-nav">
      <Button
        variant="outline"
        size="icon"
        aria-label={tr("Semana anterior")}
        title={tr("Semana anterior")}
        onClick={() => setWeek(addDays(week, -7))}
      >
        <ChevronLeft />
      </Button>
      <span>
        {formatDate(week)} — {formatDate(addDays(week, 6), true)}
      </span>
      <Button
        variant="outline"
        size="icon"
        aria-label={tr("Semana seguinte")}
        title={tr("Semana seguinte")}
        onClick={() => setWeek(addDays(week, 7))}
      >
        <ChevronRight />
      </Button>
      {thisWeek && (
        <Button variant="ghost" size="sm" onClick={() => setWeek(monday(today()))}>{tr("Esta semana")}</Button>
      )}
    </div>
  );
}
export function Planning() {
  const tr = useTranslation();
  const { data } = useMise();
  const [week, setWeek] = useState(() => monday(today()));
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const date = addDays(week, day);
  const withRecipe = (d: string) => data.tasks.filter((t) => t.date === d && t.recipeId);
  const list = withRecipe(date).sort((a, b) => a.time.localeCompare(b.time));
  return (
    <Shell>
      <PageHeading
        eyebrow={tr("A SEMANA BEM PREPARADA")}
        title={tr("Mise-en-place")}
        description={tr("Os ingredientes de cada tarefa, nas quantidades certas.")}
        art="mise"
      />
      <div className="toolbar">
        <WeekNav week={week} setWeek={setWeek} thisWeek={false} />
      </div>
      <div className="week-days" aria-label={tr("Dia da semana")}>
        {days.map((d, i) => (
          <Button
            key={d}
            variant={i === day ? "default" : "outline"}
            onClick={() => setDay(i)}
            aria-pressed={i === day}
          >
            <span>{tr(d.split("-")[0])}</span>
            <strong>{new Date(`${addDays(week, i)}T12:00:00`).getDate()}</strong>
            <span>{withRecipe(addDays(week, i)).length}{tr(" tarefas")}</span>
          </Button>
        ))}
      </div>
      {days[day] !== "Domingo" && (
        <div className="section-title">
          <h2>{tr(days[day])}</h2>
        </div>
      )}
      {list.length ? (
        list.map((t) => {
          const info = taskIngredients(data, t);
          return (
            <section className="item mise-task" key={t.id}>
              <div className="item-detail">
                <h3 className="item-name flex items-center gap-2">
                  <CookingPot size={18} className="shrink-0" /> {t.name}
                </h3>
                {!info ? (
                  <p className="warning">{tr("A ficha técnica desta tarefa já não existe.")}</p>
                ) : info.rows.length ? (
                  <ul className="mise-ingredients">
                    {info.rows.map((r, i) => (
                      <li key={i}>
                        <span>{r.product || tr("Ingrediente sem nome")}</span>
                        <strong>
                          {r.amount !== null ? `${exactQuantity(r.amount)} ${recipeUnitLabel(r.unit)}` : tr("por definir")}
                        </strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="warning">{tr("Esta tarefa não tem ingredientes para calcular.")}</p>
                )}
              </div>
            </section>
          );
        })
      ) : (
        <Empty
          icon={CookingPot}
          title={tr("Sem ingredientes para este dia")}
          text={tr("Crie uma tarefa diária a partir de uma ficha técnica para ver aqui os ingredientes necessários.")}
        >
          <Button size="sm" variant="outline" asChild>
            <Link to="/tarefas">{tr("Abrir tarefas ")}<ArrowRight />
            </Link>
          </Button>
        </Empty>
      )}
    </Shell>
  );
}

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, CookingPot, Users, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { today, monday, addDays, days, formatDate, quantity, taskIngredients } from "./domain";
import { useMise } from "./store";
import { Shell, PageHeading, Empty } from "./shared";
export function WeekNav({ week, setWeek }: { week: string; setWeek: (w: string) => void }) {
  return (
    <div className="week-nav">
      <Button
        variant="outline"
        size="icon"
        aria-label="Semana anterior"
        title="Semana anterior"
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
        aria-label="Semana seguinte"
        title="Semana seguinte"
        onClick={() => setWeek(addDays(week, 7))}
      >
        <ChevronRight />
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setWeek(monday(today()))}>
        Esta semana
      </Button>
    </div>
  );
}
export function Planning() {
  const { data } = useMise();
  const [week, setWeek] = useState(() => monday(today()));
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const date = addDays(week, day);
  const withRecipe = (d: string) => data.tasks.filter((t) => t.date === d && t.recipeId);
  const list = withRecipe(date).sort((a, b) => a.time.localeCompare(b.time));
  return (
    <Shell>
      <PageHeading
        eyebrow="A SEMANA BEM PREPARADA"
        title="Mise-en-place"
        description="Os ingredientes de cada tarefa, nas quantidades certas."
        art="mise"
      />
      <div className="toolbar">
        <WeekNav week={week} setWeek={setWeek} />
      </div>
      <div className="week-days" aria-label="Dia da semana">
        {days.map((d, i) => (
          <Button
            key={d}
            variant={i === day ? "default" : "outline"}
            onClick={() => setDay(i)}
            aria-pressed={i === day}
          >
            <span>{d.split("-")[0]}</span>
            <strong>{new Date(`${addDays(week, i)}T12:00:00`).getDate()}</strong>
            <span>{withRecipe(addDays(week, i)).length} tarefas</span>
          </Button>
        ))}
      </div>
      <div className="section-title">
        <h2>
          {days[day]} · {formatDate(date, true)}
        </h2>
        <span>{list.length} tarefas</span>
      </div>
      {list.length ? (
        list.map((t) => {
          const info = taskIngredients(data, t);
          return (
            <section className="item mise-task" key={t.id}>
              <div className="item-detail">
                <h3 className="item-name flex items-center gap-2">
                  <CookingPot size={18} className="shrink-0" /> {t.name}
                </h3>
                <p className="item-meta">
                  {t.time || "Hora por definir"} · {t.type} ·{" "}
                  <Users className="inline" size={14} />{" "}
                  {info?.people ? `${t.people} pessoas` : "pessoas por definir na tarefa"}
                </p>
                {!info ? (
                  <p className="warning">A ficha técnica desta tarefa já não existe.</p>
                ) : info.rows.length ? (
                  <ul className="mise-ingredients">
                    {info.rows.map((r, i) => (
                      <li key={i}>
                        <span>{r.product || "Ingrediente sem nome"}</span>
                        <strong>
                          {r.amount !== null ? `${quantity(r.amount)} ${r.unit}` : "por definir"}
                        </strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="warning">A ficha «{info.recipe.name}» não tem ingredientes.</p>
                )}
              </div>
            </section>
          );
        })
      ) : (
        <Empty
          icon={CookingPot}
          title="Sem ingredientes para este dia"
          text="Crie uma tarefa diária a partir de uma ficha técnica para ver aqui os ingredientes necessários."
        >
          <Button size="sm" variant="outline" asChild>
            <Link to="/tarefas">
              Abrir tarefas <ArrowRight />
            </Link>
          </Button>
        </Empty>
      )}
    </Shell>
  );
}

import { useTranslation } from "./use-language";
import { getLanguage } from "./language";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDays,
  ClipboardList,
  BookOpen,
  CookingPot,
  Users,
  ArrowRight,
  ArrowUpRight,
  Snowflake,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { useAuth } from "./auth";
import { today, formatDate, decimal, pendingTasks, monday, addDays, days } from "./domain";
import { Shell, PageHeading, Empty } from "./shared";
import type { Snapshot } from "./sync-model";
export function Dashboard() {
  const tr = useTranslation();
  const { section } = useAuth();
  const { data, save, capture } = useMise();
  const headcountBase = useRef<Snapshot | undefined>(undefined);
  const saving = useRef(false);
  const latestHeadcount = useRef<string | null>(null);
  const [saveCycle, setSaveCycle] = useState(0);
  const date = today();
  const [peopleDate, setPeopleDate] = useState(date);
  const [headcount, setHeadcount] = useState<string | null>(null);
  // Grava automaticamente o número de pessoas do dia escolhido, sem botão.
  useEffect(() => {
    if (headcount === null || saving.current) return;
    const number = decimal(headcount);
    if (!number || !Number.isInteger(number) || number < 1) return;
    if (data.people[peopleDate] === headcount) return;
    const timer = setTimeout(() => {
      saving.current = true;
      void save((current) => ({ ...current, people: { ...current.people, [peopleDate]: headcount } }), [], headcountBase.current).then(ok => {
        saving.current = false;
        if (ok) headcountBase.current = capture?.();
        if (ok && latestHeadcount.current === headcount) setHeadcount(null);
        else if (ok) { setHeadcount(latestHeadcount.current); setSaveCycle(c => c + 1); }
      });
    }, 600);
    return () => clearTimeout(timer);
  }, [headcount, peopleDate, data.people, save, saveCycle]);
  const tasks = pendingTasks(data, date);
  const peopleToday = Number(data.people[date]) || 0;
  const upcoming = tasks.slice().sort((a, b) => a.time.localeCompare(b.time));
  const weekStart = monday(date);
  const week = days.map((name, index) => {
    const day = addDays(weekStart, index);
    const list = data.tasks.filter((task) => task.date === day);
    return { name, day, total: list.length, done: list.filter((task) => task.completed).length };
  });
  const stats = [
    {
      name: "Tarefas do dia",
      value: tasks.length,
      detail: "Distribuídas pelos dois turnos",
      icon: ClipboardList,
      to: "/tarefas",
    },
    {
      name: "Em produção",
      value:
        tasks.filter((t) => t.type === "Produção").length,
      detail: "Preparações planeadas",
      icon: CookingPot,
      to: "/mise",
    },
    {
      name: "Descongelação",
      value:
        tasks.filter((t) => t.type === "Descongelação").length,
      detail: "Para o serviço de hoje",
      icon: Snowflake,
      to: "/tarefas",
    },
    {
      name: "Número de pessoas",
      value: peopleToday || "—",
      detail: peopleToday ? "Definido no plano diário" : "Por definir no plano diário",
      icon: Users,
      to: "/tarefas",
    },
  ];
  const peopleHint = data.people[peopleDate]
    ? tr(peopleDate === date ? "Definido no plano diário" : "Definido para o dia escolhido")
    : tr("Por definir no plano diário");
  return (
    <Shell>
      <PageHeading
        eyebrow={tr("O SEU DIA, NUM SÓ LUGAR")}
        title={tr("Plano de hoje")}
        description={tr("{0}, {1} · Vamos preparar um bom serviço.", [new Date().toLocaleDateString(getLanguage(), { weekday: "long" }), formatDate(date, true)])}
      />
      <div className="stats-grid">
        {stats.map((s) => s.name === "Número de pessoas" ? (
          <label className="stat" key={s.name}>
            <div className="stat-top"><span>{tr(s.name)}</span><s.icon /></div>
            <input
              className="stat-number stat-input"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              placeholder="—"
              aria-label={tr("Número de pessoas")}
              value={headcount ?? data.people[peopleDate] ?? ""}
              onChange={(event) => {
                if (headcount === null) headcountBase.current = capture?.();
                latestHeadcount.current = event.target.value;
                setHeadcount(event.target.value);
              }}
            />
            <div className="stat-bottom">{peopleHint}</div>
          </label>
        ) : (
          <Link to={s.to} className="stat" key={s.name}>
            <div className="stat-top">
              <span>{tr(s.name)}</span>
              <s.icon />
            </div>
            <div className="stat-number">{s.value}</div>
            <div className="stat-bottom">
              {tr(s.detail)}
              <ArrowUpRight size={12} />
            </div>
          </Link>
        ))}
      </div>
      <div className="dashboard-columns">
        <section className="section-block">
          <div className="section-title upcoming-title">
            <h2>{tr("Próximas tarefas")}</h2>
            <div className="day-navigation" role="group" aria-label={tr("Dia do número de pessoas")}>
              <Button variant="ghost" size="icon" aria-label={tr("Dia anterior")} disabled={headcount !== null} onClick={() => setPeopleDate(addDays(peopleDate, -1))}><ChevronLeft /></Button>
              <span aria-live="polite">{peopleDate.split("-").reverse().join("/")}</span>
              <Button variant="ghost" size="icon" aria-label={tr("Dia seguinte")} disabled={headcount !== null} onClick={() => setPeopleDate(addDays(peopleDate, 1))}><ChevronRight /></Button>
            </div>
            <Button variant="link" size="sm" asChild>
              <Link to="/tarefas">{tr("Ver todas ")}<ArrowRight />
              </Link>
            </Button>
          </div>
          {upcoming.length ? (
            upcoming.map((t) => (
              <details className="item" key={t.id}>
                <summary className="item-header cursor-pointer">
                  <span className="tag">{t.time}</span>
                  <span className="item-name">{t.name}</span>
                  <span className="item-meta">{tr(t.shift)}</span>
                </summary>
                <div className="item-detail">
                  {tr(t.type)} · {t.notes || tr("Sem notas adicionais.")}
                  <br />
                  <Link className="text-primary underline" to="/tarefas">{tr("Consultar tarefas")}</Link>
                </div>
              </details>
            ))
          ) : (
            <Empty
              icon={ClipboardList}
              title={tr("O dia ainda está em aberto")}
              text={tr("Ainda sem tarefas previstas para hoje.")}
            />
          )}
        </section>
        <section className="section-block">
          <div className="section-title">
            <h2>{tr("Resumo semanal de tarefas")}</h2>
            <span>{`${formatDate(weekStart)} — ${formatDate(addDays(weekStart, 6), true)}`}</span>
          </div>
          <ul className="week-summary">
            {week.map((d) => (
              <li className={d.day === date ? "week-summary-row is-today" : "week-summary-row"} key={d.day}>
                <span className="week-summary-day">{tr(d.name)}</span>
                <span className="week-summary-date">{formatDate(d.day)}</span>
                <span className="week-summary-count">
                  {d.total ? `${d.total}${tr(" tarefas")}` : tr("Sem tarefas")}
                  {d.total ? ` · ${d.done}${tr(" concluídas")}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <Button asChild variant="link" size="sm">
            <Link to="/tarefas">{tr("Abrir tarefas ")}<ArrowRight />
            </Link>
          </Button>
        </section>
      </div>
      <div className="section-title">
        <h2>{tr("O seu caderno de cozinha")}</h2>
        <span>{tr("Preparar, organizar, servir.")}</span>
      </div>
      <div className="quick-links">
        {[
          {
            to: "/fichas",
            icon: BookOpen,
            name: "Fichas técnicas",
            text: tr("{0} fichas no seu receituário", [data.recipes.length]),
          },
          {
            to: "/mise",
            icon: CookingPot,
            name: "Mise-en-place",
            text: "Prepare os próximos serviços",
          },
          {
            to: section ? "/tarefas" : "/compras",
            icon: section ? ClipboardList : CalendarDays,
            name: section ? "Tarefas diárias" : "Compras",
            text: section ? "Distribuídas pelos dois turnos" : "Ingredientes a partir do planeamento",
          },
        ].map((n) => (
          <Link to={n.to} className="quick-link" key={n.to}>
            <n.icon />
            <div>
              <strong>{tr(n.name)}</strong>
              <small>{tr(n.text)}</small>
            </div>
            <ArrowUpRight className="quick-arrow" />
          </Link>
        ))}
      </div>
    </Shell>
  );
}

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
  Sun,
  Moon,
  Snowflake,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { useAuth } from "./auth";
import { today, formatDate, decimal, pendingTasks } from "./domain";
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
  // Grava automaticamente o número de pessoas do dia, sem botão.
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
  const productions = data.productions.filter((p) => p.date === date);
  const peopleToday = Number(data.people[date]) || 0;
  const upcoming = tasks.slice().sort((a, b) => a.time.localeCompare(b.time));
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
            <div className="stat-top">
              <span>{tr(s.name)}</span>
              <s.icon />
            </div>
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
            <input
              type="date"
              className="stat-date"
              aria-label={tr("Dia do número de pessoas")}
              value={peopleDate}
              disabled={headcount !== null}
              onChange={(event) => { if (event.target.value) setPeopleDate(event.target.value); }}
            />
            <div className="stat-bottom">{tr(peopleDate === date ? s.detail : "Definido para o dia escolhido")}</div>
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
          <div className="section-title">
            <h2>{tr("Próximas tarefas")}</h2>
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
            <h2>{tr("Os turnos de hoje")}</h2>
            <span>{tr("Manhã e noite")}</span>
          </div>
          {["Manhã", "Noite"].map((s) => (
            <details className="item" key={s}>
              <summary className="item-header cursor-pointer">
                {s === "Manhã" ? (
                  <Sun size={19} className="text-terracotta" />
                ) : (
                  <Moon size={19} className="text-primary" />
                )}
                <span className="item-name">{tr(s)}</span>
                <span className="item-meta ml-auto">
                  {tasks.filter((t) => t.shift === s).length}{tr(" tarefas")}</span>
              </summary>
              <div className="item-detail">
                {tasks
                  .filter((t) => t.shift === s)
                  .map((t) => (
                    <p key={t.id}>
                      {t.time} · {t.name} · {tr(t.type)}
                    </p>
                  ))}
                {!tasks.some((t) => t.shift === s) && (
                  <p>{tr("Ainda sem tarefas neste turno. Organize-o em Tarefas diárias.")}</p>
                )}
                <Button asChild variant="link" size="sm">
                  <Link to="/tarefas">{tr("Abrir tarefas ")}<ArrowRight />
                  </Link>
                </Button>
              </div>
            </details>
          ))}
          <div className="section-title">
            <h2>{tr("Mise-en-place")}</h2>
            <Button variant="link" size="sm" asChild>
              <Link to="/mise">{tr("Abrir ")}<ArrowRight />
              </Link>
            </Button>
          </div>
          {productions.length ? (
            productions.map((p) => (
              <details className="item" key={p.id}>
                <summary className="item-header cursor-pointer">
                  <CookingPot size={17} />
                  {p.name}
                </summary>
                <div className="item-detail">
                  {p.time || tr("Hora por definir")} · {tr(p.type)}
                  <p>
                    {data.recipes.find((r) => r.id === p.recipeId)?.name || tr("Ficha por associar")}
                  </p>
                  <p>{p.notes}</p>
                  <Link className="text-primary underline" to="/mise">{tr("Ver preparação")}</Link>
                </div>
              </details>
            ))
          ) : (
            <p className="hint">{tr("Ainda sem preparação planeada para hoje.")}</p>
          )}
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

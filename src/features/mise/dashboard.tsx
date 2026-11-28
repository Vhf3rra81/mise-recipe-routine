import { Link } from "@tanstack/react-router";
import {
  Plus,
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
import { today, formatDate } from "./domain";
import { Shell, PageHeading, Empty } from "./shared";
export function Dashboard() {
  const { data } = useMise();
  const date = today();
  const tasks = data.tasks.filter((t) => t.date === date);
  const productions = data.productions.filter((p) => p.date === date);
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
        productions.filter((p) => p.type === "Produção").length +
        tasks.filter((t) => t.type === "Produção").length,
      detail: "Preparações planeadas",
      icon: CookingPot,
      to: "/mise",
    },
    {
      name: "Descongelação",
      value:
        productions.filter((p) => p.type === "Descongelação").length +
        tasks.filter((t) => t.type === "Descongelação").length,
      detail: "Para o serviço de hoje",
      icon: Snowflake,
      to: "/tarefas",
    },
    {
      name: "Número de pessoas",
      value: data.people[date] || "—",
      detail: data.people[date] ? "Sincronizado com Mise-en-place" : "Por definir em Mise-en-place",
      icon: Users,
      to: "/mise",
    },
  ];
  return (
    <Shell>
      <PageHeading
        eyebrow="O SEU DIA, NUM SÓ LUGAR"
        title="Plano de hoje"
        description={`${new Date().toLocaleDateString("pt-PT", { weekday: "long" })}, ${formatDate(date, true)} · Vamos preparar um bom serviço.`}
      >
        <Button asChild>
          <Link to="/tarefas">
            <Plus />
            Nova tarefa
          </Link>
        </Button>
      </PageHeading>
      <div className="stats-grid">
        {stats.map((s) => (
          <Link to={s.to} className="stat" key={s.name}>
            <div className="stat-top">
              <span>{s.name}</span>
              <s.icon />
            </div>
            <div className="stat-number">{s.value}</div>
            <div className="stat-bottom">
              {s.detail}
              <ArrowUpRight size={12} />
            </div>
          </Link>
        ))}
      </div>
      <div className="dashboard-columns">
        <section className="section-block">
          <div className="section-title">
            <h2>Próximas tarefas</h2>
            <Button variant="link" size="sm" asChild>
              <Link to="/tarefas">
                Ver todas <ArrowRight />
              </Link>
            </Button>
          </div>
          {upcoming.length ? (
            upcoming.map((t) => (
              <details className="item" key={t.id}>
                <summary className="item-header cursor-pointer">
                  <span className="tag">{t.time}</span>
                  <span className="item-name">{t.name}</span>
                  <span className="item-meta">{t.shift}</span>
                </summary>
                <div className="item-detail">
                  {t.type} · {t.notes || "Sem notas adicionais."}
                  <br />
                  <Link className="text-primary underline" to="/tarefas">
                    Consultar tarefas
                  </Link>
                </div>
              </details>
            ))
          ) : (
            <Empty
              icon={ClipboardList}
              title="O dia ainda está em aberto"
              text="Adicione as tarefas de hoje e encontre aqui o que vem a seguir."
            >
              <Button size="sm" variant="outline" asChild>
                <Link to="/tarefas">
                  <Plus />
                  Adicionar tarefa
                </Link>
              </Button>
            </Empty>
          )}
        </section>
        <section className="section-block">
          <div className="section-title">
            <h2>Os turnos de hoje</h2>
            <span>Manhã e noite</span>
          </div>
          {["Manhã", "Noite"].map((s) => (
            <details className="item" key={s}>
              <summary className="item-header cursor-pointer">
                {s === "Manhã" ? (
                  <Sun size={19} className="text-terracotta" />
                ) : (
                  <Moon size={19} className="text-primary" />
                )}
                <span className="item-name">{s}</span>
                <span className="item-meta ml-auto">
                  {tasks.filter((t) => t.shift === s).length} tarefas
                </span>
              </summary>
              <div className="item-detail">
                {tasks
                  .filter((t) => t.shift === s)
                  .map((t) => (
                    <p key={t.id}>
                      {t.time} · {t.name} · {t.type}
                    </p>
                  ))}
                {!tasks.some((t) => t.shift === s) && (
                  <p>Ainda sem tarefas neste turno. Organize-o em Tarefas diárias.</p>
                )}
                <Button asChild variant="link" size="sm">
                  <Link to="/tarefas">
                    Abrir tarefas <ArrowRight />
                  </Link>
                </Button>
              </div>
            </details>
          ))}
          <div className="section-title">
            <h2>Mise-en-place</h2>
            <Button variant="link" size="sm" asChild>
              <Link to="/mise">
                Abrir <ArrowRight />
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
                  {p.time || "Hora por definir"} · {p.type}
                  <p>
                    {data.recipes.find((r) => r.id === p.recipeId)?.name || "Ficha por associar"}
                  </p>
                  <p>{p.notes}</p>
                  <Link className="text-primary underline" to="/mise">
                    Ver preparação
                  </Link>
                </div>
              </details>
            ))
          ) : (
            <p className="hint">Ainda sem preparação planeada para hoje.</p>
          )}
        </section>
      </div>
      <div className="section-title">
        <h2>O seu caderno de cozinha</h2>
        <span>Preparar, organizar, servir.</span>
      </div>
      <div className="quick-links">
        {[
          {
            to: "/fichas",
            icon: BookOpen,
            name: "Fichas técnicas",
            text: `${data.recipes.length} fichas no seu receituário`,
          },
          {
            to: "/mise",
            icon: CookingPot,
            name: "Mise-en-place",
            text: "Prepare os próximos serviços",
          },
          {
            to: "/compras",
            icon: CalendarDays,
            name: "Compras",
            text: "Ingredientes a partir do planeamento",
          },
        ].map((n) => (
          <Link to={n.to} className="quick-link" key={n.to}>
            <n.icon />
            <div>
              <strong>{n.name}</strong>
              <small>{n.text}</small>
            </div>
            <ArrowUpRight className="quick-arrow" />
          </Link>
        ))}
      </div>
    </Shell>
  );
}

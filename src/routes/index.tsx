import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ClipboardList, BookOpen, CookingPot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand, Wordmark, meta } from "@/features/mise/shared";
import kitchen from "@/assets/kitchen.jpg";
export const Route = createFileRoute("/")({
  head: () =>
    meta(
      "A sua cozinha, em ordem",
      "Mise: o seu caderno de cozinha, com tarefas por turno, fichas técnicas e mise-en-place. Acesso em modo local.",
    ),
  component: Index,
});
function Index() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <Button variant="outline" asChild>
          <Link to="/plano">
            Aceder à Mise <ArrowRight />
          </Link>
        </Button>
      </header>
      <main>
        <section className="landing-hero">
          <img
            src={kitchen}
            width={1536}
            height={768}
            alt="Aguarela de uma taça, ervas frescas e uma faca de cozinha"
          />
          <div>
            <span className="eyebrow">A SUA COZINHA, EM ORDEM</span>
            <h1><Wordmark /></h1>
            <h2>
              Menos improviso.
              <br />
              Mais cozinha.
            </h2>
            <p>
              O seu caderno de preparação, do primeiro mise-en-place ao último serviço. Tudo no seu
              lugar, todos os dias.
            </p>
            <Button asChild size="lg">
              <Link to="/plano">
                Entrar em modo local <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
        <section className="landing-areas" aria-label="Áreas da Mise">
          {[
            {
              icon: CalendarDays,
              name: "Plano de hoje",
              text: "O dia à vista. Turnos, preparação e pessoas, num só lugar.",
              to: "/plano",
            },
            {
              icon: ClipboardList,
              name: "Tarefas por turno",
              text: "Produção e descongelação, com os horários certos.",
              to: "/tarefas",
            },
            {
              icon: BookOpen,
              name: "Fichas técnicas",
              text: "Receitas, ingredientes e o saber da sua cozinha.",
              to: "/fichas",
            },
            {
              icon: CookingPot,
              name: "Mise-en-place",
              text: "A semana preparada, antes de começar o serviço.",
              to: "/mise",
            },
          ].map((a) => (
            <Link key={a.name} to={a.to} className="landing-area">
              <a.icon />
              <h3>{a.name}</h3>
              <p>{a.text}</p>
            </Link>
          ))}
        </section>
        <div className="local-explanation">
          <strong>Demonstração local, sem conta.</strong> Os dados e ficheiros ficam guardados neste
          navegador. Não há autenticação nem sincronização entre dispositivos. Limpar os dados do
          navegador elimina os registos; guarde cópias dos seus ficheiros importantes.
        </div>
      </main>
    </div>
  );
}

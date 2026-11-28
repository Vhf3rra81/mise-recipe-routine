import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, ClipboardList, BookOpen, CookingPot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand, Wordmark, CopyrightNotice, meta } from "@/features/mise/shared";
import { SignInPanel } from "@/features/mise/sign-in";
import { InstallButton } from "@/features/mise/install";
import kitchen from "@/assets/kitchen.jpg";
export const Route = createFileRoute("/")({
  head: () =>
    meta(
      "A sua cozinha, em ordem",
      "Mise: o seu caderno de cozinha, com tarefas por turno, fichas técnicas e mise-en-place. Entre com a sua conta ou experimente sem conta.",
    ),
  component: Index,
});
function Index() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <InstallButton />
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
            <SignInPanel />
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
          <strong>Conta e dados locais.</strong> A conta serve para entrar; os dados e ficheiros ficam
          guardados apenas neste navegador, sem sincronização entre dispositivos. Limpar os dados do
          navegador elimina os registos; guarde cópias dos seus ficheiros importantes.
        </div>
        <p className="install-hint">
          No telemóvel, abra o menu do navegador e escolha «Adicionar ao ecrã principal» para ter a
          Mise como aplicação, com o seu ícone.
        </p>
      </main>
      <footer className="workspace-footer">
        <CopyrightNotice />
      </footer>
    </div>
  );
}

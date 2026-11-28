import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/features/mise/dashboard";
import { meta } from "@/features/mise/shared";
export const Route = createFileRoute("/plano")({
  head: () =>
    meta("Plano de hoje", "O resumo real das tarefas, turnos, produção e pessoas da sua cozinha."),
  component: Dashboard,
});

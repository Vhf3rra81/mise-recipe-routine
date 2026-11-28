import { createFileRoute } from "@tanstack/react-router";
import { Tasks } from "@/features/mise/tasks";
import { meta } from "@/features/mise/shared";
export const Route = createFileRoute("/tarefas")({
  head: () =>
    meta(
      "Tarefas diárias",
      "Organize produção, descongelação e preparação por turno, com horários e notas.",
    ),
  component: Tasks,
});

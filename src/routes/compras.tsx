import { createFileRoute } from "@tanstack/react-router";
import { Shopping } from "@/features/mise/shopping";
import { meta } from "@/features/mise/shared";
export const Route = createFileRoute("/compras")({
  head: () =>
    meta(
      "Compras",
      "Necessidades de ingredientes calculadas a partir das fichas e da produção planeada.",
    ),
  component: Shopping,
});

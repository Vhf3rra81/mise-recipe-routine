import { createFileRoute } from "@tanstack/react-router";
import { Planning } from "@/features/mise/planning";
import { meta } from "@/features/mise/shared";
export const Route = createFileRoute("/mise")({
  head: () =>
    meta(
      "Mise-en-place",
      "Planeamento semanal da cozinha, com pessoas e fichas técnicas associadas.",
    ),
  component: Planning,
});

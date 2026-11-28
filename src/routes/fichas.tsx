import { createFileRoute } from "@tanstack/react-router";
import { Recipes } from "@/features/mise/recipes";
import { meta } from "@/features/mise/shared";
export const Route = createFileRoute("/fichas")({
  head: () =>
    meta(
      "Fichas técnicas",
      "O receituário da sua cozinha: ingredientes, rendimento, instruções e ficheiros.",
    ),
  component: Recipes,
});

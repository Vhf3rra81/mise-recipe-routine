import { createFileRoute } from "@tanstack/react-router";
import { Inventory } from "@/features/mise/inventory";
import { meta } from "@/features/mise/shared";
export const Route = createFileRoute("/inventario")({
  head: () => meta("Inventário", "Ingredientes em stock na cozinha."),
  component: Inventory,
});

import { cloneElement, type ReactElement, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RecipeEditor } from "./recipes";
import type { Data, Recipe } from "./domain";

const mocks = vi.hoisted(() => ({ recipes: [] as Recipe[], save: vi.fn(async (_update: (d: Data) => Data) => true) }));
vi.mock("./store", () => ({ useMise: () => ({ data: { recipes: mocks.recipes, products: {} }, save: mocks.save }) }));
vi.mock("./shared", () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
  Field: ({ label, children }: { label: string; children: ReactElement<{ "aria-label"?: string }> }) => cloneElement(children, { "aria-label": children.props["aria-label"] ?? label }),
  Shell: () => null, PageHeading: () => null, Empty: () => null, Actions: () => null, ConfirmDelete: () => null,
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("grava a edição do resumo e um novo ingrediente sem perder as quantidades ou os IDs", async () => {
  const recipe: Recipe = { id: "r", name: "Sopa", category: "", yield: "2", ingredients: [{ id: "i", product: "Farinha", quantity: "200", unit: "g" }], instructions: "Preparar", notes: "Manter", attachments: [] };
  mocks.recipes = [recipe];
  render(<RecipeEditor initial={recipe} onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Editar Farinha" }));
  const quantities = screen.getAllByLabelText("Quantidade 1");
  const existing = quantities[0]; const pending = quantities[1];
  const newProduct = screen.getAllByLabelText("Produto 1")[1];
  const newUnit = screen.getAllByLabelText("Unidade 1")[1];
  if (!existing || !pending || !newProduct || !newUnit) throw new Error("Campos de ingredientes ausentes");
  fireEvent.change(existing, { target: { value: "300" } });
  fireEvent.change(newProduct, { target: { value: "Azeite" } });
  fireEvent.change(pending, { target: { value: "100,5" } });
  fireEvent.change(newUnit, { target: { value: "ml" } });
  fireEvent.click(screen.getByRole("button", { name: "Adicionar ingrediente" }));
  fireEvent.submit(screen.getByLabelText("Nome da ficha").closest("form") ?? screen.getByLabelText("Nome da ficha"));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  const update = mocks.save.mock.calls[0]?.[0];
  if (!update) throw new Error("Ficha não guardada");
  const saved = update({ recipes: [recipe], tasks: [], productions: [], people: {} }).recipes[0];
  expect(saved?.ingredients.map(({ product, quantity, unit }) => ({ product, quantity, unit }))).toEqual([
    { product: "Farinha", quantity: "300", unit: "g" }, { product: "Azeite", quantity: "100,5", unit: "ml" },
  ]);
  expect(saved?.notes).toBe("Manter");
  expect(saved?.ingredients[0]?.id).toBe("i");
});

it("elimina apenas o ingrediente escolhido do resumo ao guardar", async () => {
  const recipe: Recipe = { id: "r", name: "Sopa", category: "", yield: "2", ingredients: [{ id: "i", product: "Farinha", quantity: "200", unit: "g" }, { id: "j", product: "Azeite", quantity: "100", unit: "ml" }], instructions: "", notes: "", attachments: [] };
  mocks.recipes = [recipe];
  render(<RecipeEditor initial={recipe} onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Remover ingrediente Farinha" }));
  fireEvent.submit(screen.getByLabelText("Nome da ficha").closest("form") ?? screen.getByLabelText("Nome da ficha"));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  const update = mocks.save.mock.calls[0]?.[0];
  if (!update) throw new Error("Ficha não guardada");
  expect(update({ recipes: [recipe], tasks: [], productions: [], people: {} }).recipes[0]?.ingredients).toEqual([recipe.ingredients[1]]);
});
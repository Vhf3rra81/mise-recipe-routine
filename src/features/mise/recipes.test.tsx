import { cloneElement, type ReactElement, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RecipeEditor } from "./recipes";
import type { Data, Recipe } from "./domain";

const mocks = vi.hoisted(() => ({ recipes: [] as Recipe[], save: vi.fn(async (_update: (d: Data) => Data) => true) }));
vi.mock("./store", () => ({ useMise: () => ({ data: { recipes: mocks.recipes, products: {} }, save: mocks.save }) }));
vi.mock("./shared", () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
  Field: ({ label, children }: { label: string; children: ReactElement }) => cloneElement(children as ReactElement<{ "aria-label": string }>, { "aria-label": label }),
  Shell: () => null, PageHeading: () => null, Empty: () => null, Actions: () => null, ConfirmDelete: () => null,
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("grava ingredientes e quantidades editados em linhas correspondentes numa ficha existente", async () => {
  const recipe: Recipe = { id: "r", name: "Sopa", category: "", yield: "2", ingredients: [{ id: "i", product: "Farinha", quantity: "200", unit: "g" }], instructions: "Preparar", notes: "Manter", attachments: [] };
  mocks.recipes = [recipe];
  render(<RecipeEditor initial={recipe} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Produtos"), { target: { value: "Farinha\nAzeite" } });
  fireEvent.change(screen.getByLabelText("Quantidades"), { target: { value: "300\n100,5" } });
  fireEvent.change(screen.getByLabelText("Unidades (g / Kg / ml / L / Unid)"), { target: { value: "g\nml" } });
  fireEvent.submit(screen.getByLabelText("Produtos").closest("form") ?? screen.getByLabelText("Produtos"));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  const update = mocks.save.mock.calls[0]?.[0];
  if (!update) throw new Error("Ficha não guardada");
  const saved = update({ recipes: [recipe], tasks: [], productions: [], people: {} }).recipes[0];
  expect(saved?.ingredients.map(({ product, quantity, unit }) => ({ product, quantity, unit }))).toEqual([
    { product: "Farinha", quantity: "300", unit: "g" }, { product: "Azeite", quantity: "100,5", unit: "ml" },
  ]);
  expect(saved?.notes).toBe("Manter");
});
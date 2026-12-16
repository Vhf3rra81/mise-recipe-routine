import { cloneElement, type ReactElement, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RecipeEditor, Recipes } from "./recipes";
import type { Data, Recipe } from "./domain";

const mocks = vi.hoisted(() => ({ recipes: [] as Recipe[], section: null as string | null, save: vi.fn(async (_update: (d: Data) => Data) => true) }));
vi.mock("./store", () => ({ useMise: () => ({ data: { recipes: mocks.recipes, products: {} }, save: mocks.save, notify: vi.fn(), fullSynced: true }) }));
vi.mock("./auth", () => ({ useAuthSection: () => mocks.section, useAuth: () => ({ section: mocks.section }) }));
vi.mock("./print-sheet", () => ({ usePrintSheet: () => ({ sheet: null, print: vi.fn() }) }));
vi.mock("./shared", () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
  Field: ({ label, children }: { label: string; children: ReactElement<{ "aria-label"?: string }> }) => cloneElement(children, { "aria-label": children.props["aria-label"] ?? label }),
  Shell: ({ children }: { children: ReactNode }) => children,
  PageHeading: ({ title, children }: { title: string; children: ReactNode }) => <><h1>{title}</h1>{children}</>,
  Empty: ({ title, text }: { title: string; text: string }) => <><h2>{title}</h2><p>{text}</p></>,
  Actions: ({ edit, remove }: { edit: () => void; remove: () => void }) => <><button onClick={edit}>Editar</button><button onClick={remove}>Eliminar</button></>,
  ConfirmDelete: () => null,
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); mocks.section = null; });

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

const visibleRecipe: Recipe = { id: "r", name: "Sopa", category: "Sopas", yield: "2", ingredients: [], instructions: "", notes: "", attachments: [] };

it.each(["Entremetier", "Saucier", "Garde-manger", "Staff"])("%s consulta fichas sem criar, editar ou eliminar", (section) => {
  mocks.section = section;
  mocks.recipes = [visibleRecipe];
  render(<Recipes />);
  expect(screen.getByText("Sopa")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Nova ficha" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Editar$/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Eliminar$/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Sopa/ }));
  expect(screen.getByRole("button", { name: "Imprimir / PDF" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Editar ficha" })).not.toBeInTheDocument();
});

it.each(["Sous-Chef", "Patisserie"])("%s mantém os controlos para gerir fichas", (section) => {
  mocks.section = section;
  mocks.recipes = [visibleRecipe];
  render(<Recipes />);
  expect(screen.getByRole("button", { name: "Nova ficha" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Editar$/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Eliminar$/ })).toBeInTheDocument();
});
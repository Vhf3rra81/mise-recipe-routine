import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StockDialog } from "./inventory";
import type { Data } from "./domain";

const mocks = vi.hoisted(() => ({ save: vi.fn(async (_update: (d: Data) => Data) => true) }));
vi.mock("./store", () => ({ useMise: () => ({ data: { recipes: [{ id: "r", name: "Bolo", category: "", yield: "10", instructions: "", notes: "", attachments: [], ingredients: [{ id: "1", product: "Farinha", quantity: "500", unit: "g" }, { id: "2", product: "Água", quantity: "1", unit: "L" }, { id: "3", product: "Azeite", quantity: "1", unit: "L" }] }], products: { azeite: { unit: "ml", packUnit: "garrafa", pack: "750", minUse: "", fraction: false } } }, save: mocks.save }) }));
vi.mock("./shared", () => ({ Modal: ({ open, children }: { open: boolean; children: ReactNode }) => open ? children : null, Shell: () => null, PageHeading: () => null, Empty: () => null }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("abre com quantidades vazias e não grava stock não introduzido", async () => {
  const onClose = vi.fn();
  render(<StockDialog open onClose={onClose} rows={[{ product: "Azeite", amount: 1.5, unit: "L" }, { product: "Sal", amount: 1, unit: "kg" }]} />);
  expect(screen.getByLabelText("Stock de Azeite")).toHaveValue("");
  expect(screen.getByLabelText("Stock de Sal")).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Guardar stock" }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(mocks.save).not.toHaveBeenCalled();
});

it("guarda apenas a quantidade introduzida e limpa os campos ao reabrir", async () => {
  const rows = [{ product: "Azeite", amount: 1.5, unit: "L" }];
  const onClose = vi.fn();
  const view = render(<StockDialog open onClose={onClose} rows={rows} />);
  fireEvent.change(screen.getByLabelText("Stock de Azeite"), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar stock" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  const update = mocks.save.mock.calls[0]?.[0];
  if (!update) throw new Error("Stock não guardado");
  expect(update({ recipes: [], tasks: [], productions: [], people: {} }).movements?.[0]).toMatchObject({ product: "Azeite", kind: "entry", qty: 2, unit: "garrafa" });
  view.rerender(<StockDialog open={false} onClose={onClose} rows={rows} />);
  view.rerender(<StockDialog open onClose={onClose} rows={rows} />);
  expect(screen.getByLabelText("Stock de Azeite")).toHaveValue("");
});

it("sem tarefas na semana, deixa acrescentar um produto das fichas e guarda a entrada", async () => {
  const onClose = vi.fn();
  render(<StockDialog open onClose={onClose} rows={[]} />);
  const picker = screen.getByLabelText("Outro produto das fichas");
  expect(screen.queryByRole("button", { name: /Água/ })).toBeNull();
  fireEvent.change(picker, { target: { value: "farinha" } });
  fireEvent.click(screen.getByRole("button", { name: "Adicionar produto" }));
  fireEvent.change(screen.getByLabelText("Stock de Farinha"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar stock" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  const update = mocks.save.mock.calls[0]?.[0];
  if (!update) throw new Error("Stock não guardado");
  expect(update({ recipes: [], tasks: [], productions: [], people: {} }).movements).toMatchObject([{ product: "Farinha", kind: "entry", qty: 3, unit: "kg" }]);
});

it("não repete na escolha um produto que já está na lista da semana", () => {
  render(<StockDialog open onClose={vi.fn()} rows={[{ product: "Azeite", amount: 1.5, unit: "L" }]} />);
  expect(screen.queryByRole("button", { name: /Azeite/ })).toBeNull();
  expect(screen.getByRole("button", { name: /Farinha/ })).toBeInTheDocument();
});

it("filtra ao escrever e só permite adicionar um produto identificado", () => {
  render(<StockDialog open onClose={vi.fn()} rows={[]} />);
  const picker = screen.getByLabelText("Outro produto das fichas");
  const add = screen.getByRole("button", { name: "Adicionar produto" });
  fireEvent.change(picker, { target: { value: "FAR" } });
  expect(screen.getByRole("button", { name: "Farinha (Kg)" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Azeite/ })).toBeNull();
  expect(add).toBeDisabled();
  fireEvent.change(picker, { target: { value: "Produto inexistente" } });
  expect(add).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Não há produtos correspondentes");
});

it("um toque na sugestão acrescenta o produto e deixa escrever a quantidade", async () => {
  render(<StockDialog open onClose={vi.fn()} rows={[]} />);
  fireEvent.change(screen.getByLabelText("Outro produto das fichas"), { target: { value: "far" } });
  fireEvent.click(screen.getByRole("button", { name: "Farinha (Kg)" }));
  const field = screen.getByLabelText("Stock de Farinha");
  await waitFor(() => expect(field).toHaveFocus());
  fireEvent.change(field, { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar stock" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
});

it("não fecha em silêncio quando o produto foi escolhido ou escrito sem quantidade", async () => {
  const onClose = vi.fn();
  render(<StockDialog open onClose={onClose} rows={[]} />);
  fireEvent.change(screen.getByLabelText("Outro produto das fichas"), { target: { value: "far" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar stock" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Escolha o produto e indique a quantidade antes de guardar.");
  fireEvent.click(screen.getByRole("button", { name: "Farinha (Kg)" }));
  fireEvent.click(screen.getByRole("button", { name: "Guardar stock" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
  expect(mocks.save).not.toHaveBeenCalled();
});

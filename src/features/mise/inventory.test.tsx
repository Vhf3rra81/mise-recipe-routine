import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StockDialog } from "./inventory";
import type { Data } from "./domain";

const mocks = vi.hoisted(() => ({ save: vi.fn(async (_update: (d: Data) => Data) => true) }));
vi.mock("./store", () => ({ useMise: () => ({ data: { products: { azeite: { unit: "ml", packUnit: "garrafa", pack: "750", minUse: "", fraction: false } } }, save: mocks.save }) }));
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
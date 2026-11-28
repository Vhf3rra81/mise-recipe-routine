import { cloneElement, type ReactElement, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Data } from "./domain";
import { Tasks } from "./tasks";

const mocks = vi.hoisted(() => ({ save: vi.fn(async (_update: (data: Data) => Data) => true) }));
vi.mock("./store", () => ({
  useMise: () => ({
    data: { tasks: [], recipes: [{ id: "recipe-1", name: "Arroz de bacalhau" }] },
    save: mocks.save,
    notify: vi.fn(),
  }),
}));
vi.mock("./shared", () => ({
  Shell: ({ children }: { children: ReactNode }) => children,
  PageHeading: ({ children }: { children: ReactNode }) => children,
  Empty: () => null,
  Actions: () => null,
  ConfirmDelete: () => null,
  Modal: ({ open, children }: { open: boolean; children: ReactNode }) => open ? children : null,
  Field: ({ label, children }: { label: string; children: ReactElement }) =>
    cloneElement(children as ReactElement<{ "aria-label": string }>, { "aria-label": label }),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("keeps the task name manual when selecting a recipe and saves that name", async () => {
  render(<Tasks />);
  fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
  const name = screen.getByRole("textbox", { name: "Nome da tarefa" });
  const recipe = screen.getByRole("combobox", { name: "Ficha técnica (opcional)" });
  fireEvent.change(recipe, { target: { value: "recipe-1" } });
  expect(name).toHaveValue("");
  fireEvent.change(name, { target: { value: "Preparar almoço do turno" } });
  fireEvent.change(recipe, { target: { value: "" } });
  fireEvent.change(recipe, { target: { value: "recipe-1" } });
  expect(name).toHaveValue("Preparar almoço do turno");
  fireEvent.change(screen.getByRole("textbox", { name: "Número de pessoas" }), { target: { value: "10" } });
  fireEvent.submit(name.closest("form") ?? name);
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  const update = mocks.save.mock.calls[0]?.[0];
  if (!update) throw new Error("Missing save updater");
  expect(update({ tasks: [] } as unknown as Data).tasks[0]?.name).toBe("Preparar almoço do turno");
});
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { today, type Data, type Task } from "./domain";
import { Tasks } from "./tasks";

const mocks = vi.hoisted(() => ({ tasks: [] as Task[], save: vi.fn(async (_update: (data: Data) => Data) => true) }));
vi.mock("./store", () => ({
  useMise: () => ({
    data: { tasks: mocks.tasks, people: { [today()]: "10" }, recipes: [{ id: "recipe-1", name: "Arroz de bacalhau", yield: "5", ingredients: [{ id: "i", product: "Arroz", quantity: "1", unit: "kg" }] }] },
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
beforeEach(() => { mocks.tasks = []; sessionStorage.clear(); });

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
  fireEvent.submit(name.closest("form") ?? name);
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  const update = mocks.save.mock.calls[0]?.[0];
  if (!update) throw new Error("Missing save updater");
  const saved = update({ tasks: [] } as unknown as Data).tasks[0];
  expect(saved?.name).toBe("Preparar almoço do turno");
  expect(saved?.people).toBe("10");
});

it("shows the same scaled ingredients as mise-en-place in the expanded task", () => {
  mocks.tasks = [{ id: "t", name: "Preparar arroz", date: today(), shift: "Manhã", time: "", type: "Preparação", notes: "", recipeId: "recipe-1", people: "10" }];
  render(<Tasks />);
  fireEvent.click(screen.getByRole("button", { name: /Preparar arroz/ }));
  const task = mocks.tasks[0];
  if (!task) throw new Error("Missing task");
  expect(task.people).toBe("10");
  expect(screen.getByText("2 Kg")).toBeInTheDocument();
});

it("marks only the selected task completed and allows returning it to pending", async () => {
  const task: Task = { id: "t", name: "Preparar sopa", date: today(), shift: "Manhã", time: "", type: "Preparação", notes: "Manter notas", people: "10" };
  const other = { ...task, id: "other", name: "Preparar salada" };
  mocks.tasks = [task, other];
  const view = render(<Tasks />);
  fireEvent.click(screen.getByRole("button", { name: /Preparar sopa/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Concluída: Preparar sopa" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  const update = mocks.save.mock.calls[0]?.[0];
  if (!update) throw new Error("Missing completion updater");
  const initial: Data = { tasks: mocks.tasks, recipes: [], productions: [], people: {} };
  const saved = update(initial);
  expect(saved.tasks[0]).toEqual({ ...task, completed: true });
  expect(saved.tasks[1]).toEqual(other);
  mocks.tasks = saved.tasks;
  view.rerender(<Tasks />);
  await waitFor(() => expect(screen.getByRole("checkbox", { name: "Concluída: Preparar sopa" })).toBeEnabled());
  fireEvent.click(screen.getByRole("checkbox", { name: "Concluída: Preparar sopa" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
  const undo = mocks.save.mock.calls[1]?.[0];
  if (!undo) throw new Error("Missing pending updater");
  expect(undo(saved).tasks[0]).toEqual({ ...task, completed: false });
});
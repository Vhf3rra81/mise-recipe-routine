import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { guideStore } from "./guide-tour";
import { toast } from "sonner";
import { UsageGuide } from "./usage-guide";
const state = vi.hoisted(() => ({
  pending: true as boolean | undefined,
  section: null as string | null,
  path: "/plano",
  navigate: vi.fn(),
  update: vi.fn(async () => ({ error: null as unknown })),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("./auth", () => ({ useAuth: () => ({ user: { id: "new-user", user_metadata: { mise_guide_pending: state.pending } }, section: state.section, admin: false }) }));
vi.mock("./use-language", () => ({ useTranslation: () => (text: string, values: (string | number)[] = []) => values.reduce<string>((out, value, i) => out.replace(`{${i}}`, String(value)), text) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { updateUser: state.update } } }));
vi.mock("@tanstack/react-router", () => ({ useLocation: () => ({ pathname: state.path }), useNavigate: () => state.navigate }));
beforeEach(() => {
  state.pending = true; state.section = null; state.path = "/plano";
  state.navigate.mockReset(); state.update.mockReset(); state.update.mockResolvedValue({ error: null });
  sessionStorage.clear(); localStorage.clear(); guideStore.reset(); vi.useRealTimers();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 100, left: 40, width: 200, height: 60, bottom: 160, right: 240 } as DOMRect);
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); document.body.innerHTML = ""; });
const panel = () => screen.queryByRole("region", { name: "Guia interativo" });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("starts the tour automatically on first entry, including accounts without a marker", () => {
  state.pending = undefined;
  render(<UsageGuide />);
  expect(screen.getByRole("heading", { name: "Plano de hoje" })).toBeTruthy();
  click("Guia interativo");
  expect(panel()).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Como trabalhar na Mise" })).toBeTruthy();
  for (const area of ["Plano de hoje", "Tarefas diárias", "Fichas técnicas", "Mise-en-place", "Compras", "Stock"]) expect(screen.getByRole("button", { name: area })).toBeTruthy();
});
it("does not reopen automatically after completion, but the permanent button opens it", () => {
  state.pending = false;
  render(<UsageGuide />);
  expect(panel()).toBeNull();
  click("Guia interativo");
  expect(panel()).toBeTruthy();
});
it("starts at the chosen area by opening its real tab", () => {
  render(<UsageGuide />);
  click("Guia interativo");
  click("Compras");
  click("Iniciar guia");
  expect(state.navigate).toHaveBeenCalledWith({ to: "/compras" });
  expect(screen.getByRole("heading", { name: "Lista de compras" })).toBeTruthy();
  expect(screen.getByText("Passo 9 de 11")).toBeTruthy();
});
it("highlights the real control of the step and removes the highlight when moving on", () => {
  document.body.innerHTML = '<div class="stats-grid"></div><div class="upcoming-title"></div>';
  Element.prototype.scrollIntoView = vi.fn();
  render(<UsageGuide />);
  click("Guia interativo");
  click("Iniciar guia");
  expect(document.querySelector(".stats-grid")?.classList.contains("guide-highlight")).toBe(true);
  click("Seguinte");
  expect(document.querySelector(".stats-grid")?.classList.contains("guide-highlight")).toBe(false);
  expect(document.querySelector(".upcoming-title")?.classList.contains("guide-highlight")).toBe(true);
});
it("advances every 5 seconds in the automatic presentation and stops while paused", () => {
  vi.useFakeTimers();
  render(<UsageGuide />);
  click("Guia interativo");
  click("Apresentação automática");
  expect(screen.getByRole("heading", { name: "Plano de hoje" })).toBeTruthy();
  act(() => { vi.advanceTimersByTime(4000); });
  expect(screen.getByRole("heading", { name: "Plano de hoje" })).toBeTruthy();
  act(() => { vi.advanceTimersByTime(1000); });
  expect(screen.getByRole("heading", { name: "Pessoas por dia" })).toBeTruthy();
  click("Pausar");
  act(() => { vi.advanceTimersByTime(30000); });
  expect(screen.getByRole("heading", { name: "Pessoas por dia" })).toBeTruthy();
  const form = document.createElement("div"); form.className = "mise-modal"; document.body.appendChild(form);
  click("Continuar");
  act(() => { vi.advanceTimersByTime(5000); });
  expect(state.navigate).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Continuar" })).toBeTruthy();
  document.querySelector(".mise-modal")?.remove();
  click("Continuar");
  act(() => { vi.advanceTimersByTime(5000); });
  expect(state.navigate).toHaveBeenCalledWith({ to: "/tarefas" });
});
it("follows the tab the user opens by hand", () => {
  const view = render(<UsageGuide />);
  click("Guia interativo");
  click("Iniciar guia");
  state.path = "/fichas";
  view.rerender(<UsageGuide />);
  expect(screen.getByRole("heading", { name: "Fichas técnicas" })).toBeTruthy();
});
it("Experimentar opens the real form through the page's own button and never saves anything", async () => {
  state.path = "/tarefas";
  const opener = vi.fn();
  document.body.innerHTML = '<div class="heading-actions"><button id="real">Nova tarefa</button></div>';
  document.getElementById("real")?.addEventListener("click", opener);
  Element.prototype.scrollIntoView = vi.fn();
  render(<UsageGuide />);
  click("Guia interativo");
  click("Tarefas diárias");
  click("Iniciar guia");
  fireEvent.click(await screen.findByRole("button", { name: "Experimentar" }));
  expect(opener).toHaveBeenCalledTimes(1);
  expect(panel()).toBeNull();
  expect(state.update).not.toHaveBeenCalled();
  await waitFor(() => expect(panel()).toBeTruthy(), { timeout: 4000 });
  expect(screen.getByRole("heading", { name: "Criar tarefas" })).toBeTruthy();
});
it("does not offer Experimentar to a profile without the create button", () => {
  state.section = "Staff"; state.path = "/fichas";
  document.body.innerHTML = '<div class="page-heading"></div>';
  Element.prototype.scrollIntoView = vi.fn();
  render(<UsageGuide />);
  click("Guia interativo");
  click("Fichas técnicas");
  click("Iniciar guia");
  expect(screen.queryByRole("button", { name: "Experimentar" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Compras" })).toBeNull();
});
it("saves completion in the account at the last step and keeps the guide open when saving fails", async () => {
  state.update.mockResolvedValueOnce({ error: { message: "failed" } });
  render(<UsageGuide />);
  click("Guia interativo");
  click("Stock");
  click("Iniciar guia");
  click("Concluir");
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(panel()).toBeTruthy();
  click("Concluir");
  await waitFor(() => expect(state.update).toHaveBeenLastCalledWith({ data: { mise_guide_pending: false } }));
  await waitFor(() => expect(panel()).toBeNull());
});
it("can be collapsed and shown again without losing the step", () => {
  render(<UsageGuide />);
  click("Guia interativo");
  click("Mise-en-place");
  click("Iniciar guia");
  click("Recolher guia");
  expect(panel()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Mostrar guia/ }));
  expect(screen.getByRole("heading", { name: "Mise-en-place" })).toBeTruthy();
});
it("dims the rest of the screen around the presented area and removes the dimming on close", () => {
  document.body.innerHTML = '<div class="stats-grid"></div>';
  Element.prototype.scrollIntoView = vi.fn();
  const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return (this.classList.contains("stats-grid") ? { top: 100, left: 40, width: 600, height: 120 } : { top: 0, left: 0, width: 0, height: 0 }) as DOMRect;
  });
  render(<UsageGuide />);
  click("Guia interativo");
  expect(screen.getByRole("heading", { name: "Como trabalhar na Mise" })).toBeTruthy();
  click("Iniciar guia");
  const spot = document.querySelector<HTMLElement>(".guide-spot");
  expect(spot?.style.top).toBe("92px");
  expect(spot?.style.width).toBe("616px");
  click("Fechar");
  expect(document.querySelector(".guide-spot")).toBeNull();
  rect.mockRestore();
});
it("uses the chosen time per step, shows the time left and resumes from it after a pause", () => {
  vi.useFakeTimers();
  render(<UsageGuide />);
  click("Guia interativo");
  fireEvent.click(screen.getByRole("button", { name: "10 s" }));
  click("Apresentação automática");
  act(() => { vi.advanceTimersByTime(6000); });
  expect(screen.getByRole("heading", { name: "Plano de hoje" })).toBeTruthy();
  expect(screen.getByText(/Faltam 4 s/)).toBeTruthy();
  click("Pausar");
  act(() => { vi.advanceTimersByTime(60000); });
  expect(screen.getByText(/Faltam 4 s/)).toBeTruthy();
  click("Continuar");
  act(() => { vi.advanceTimersByTime(3900); });
  expect(screen.getByRole("heading", { name: "Plano de hoje" })).toBeTruthy();
  act(() => { vi.advanceTimersByTime(200); });
  expect(screen.getByRole("heading", { name: "Pessoas por dia" })).toBeTruthy();
  expect(localStorage.getItem("mise-guide-seconds")).toBe("10");
});

it("Saltar persists per user and prevents automatic reopening after reload", () => {
  const view = render(<UsageGuide />);
  click("Saltar");
  expect(localStorage.getItem("mise-guide-completed:new-user")).toBe("yes");
  expect(panel()).toBeNull();
  view.unmount(); guideStore.reset(); render(<UsageGuide />);
  expect(panel()).toBeNull();
  click("Guia interativo"); expect(panel()).toBeTruthy();
});

it("retains failed account dismissal for retry while closing locally", async () => {
  state.update.mockResolvedValueOnce({ error: { message: "offline" } });
  render(<UsageGuide />); click("Saltar");
  expect(panel()).toBeNull();
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(localStorage.getItem("mise-guide-dismissal-pending:new-user")).toBe("yes");
  fireEvent(window, new Event("online"));
  await waitFor(() => expect(localStorage.getItem("mise-guide-dismissal-pending:new-user")).toBeNull());
});

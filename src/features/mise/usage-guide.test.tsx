import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { guidePending, guideSteps, UsageGuide } from "./usage-guide";
const state = vi.hoisted(() => ({ pending: true as boolean | undefined, update: vi.fn(async () => ({ error: null as unknown })) }));
vi.mock("./auth", () => ({ useAuth: () => ({ user: { id: "new-user", user_metadata: { mise_guide_pending: state.pending } }, section: null, admin: false }) }));
vi.mock("./use-language", () => ({ useTranslation: () => (text: string) => text }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { updateUser: state.update } } }));
beforeEach(() => { state.pending = true; state.update.mockReset(); state.update.mockResolvedValue({ error: null }); sessionStorage.clear(); });
afterEach(cleanup);
it("auto-opens on first entry unless the account has completed the guide", () => {
  expect(guidePending(undefined)).toBe(true);
  expect(guidePending({})).toBe(true);
  expect(guidePending({ mise_guide_pending: true })).toBe(true);
  expect(guidePending({ mise_guide_pending: false })).toBe(false);
});
it("automatically opens for an account without a guide marker, including generated team accounts", async () => {
  state.pending = undefined;
  render(<UsageGuide />);
  expect(await screen.findByRole("dialog")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Bem-vindo à Mise" })).toBeTruthy();
});
it("does not offer shopping, stock or people planning to section profiles", () => {
  const titles = guideSteps("Garde-manger", false).map(s => s.title);
  expect(titles).not.toContain("5. Compras e faturas");
  expect(titles).not.toContain("6. Stock");
  expect(titles).not.toContain("2. Pessoas por dia");
  expect(titles).toContain("4. Mise-en-place");
  expect(guideSteps(null, true).map(s => s.title)).toContain("7. Equipa e acesso");
});
it("allows interactive steps and saves completion in the account", async () => {
  render(<UsageGuide />);
  expect(await screen.findByRole("dialog")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "6. Stock" }));
  expect(screen.getByRole("heading", { name: "6. Stock" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Concluir guia" }));
  await waitFor(() => expect(state.update).toHaveBeenCalledWith({ data: { mise_guide_pending: false } }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
it("does not mark completion when saving fails", async () => {
  state.update.mockResolvedValue({ error: { message: "failed" } });
  render(<UsageGuide />);
  fireEvent.click(await screen.findByRole("button", { name: "6. Stock" }));
  fireEvent.click(screen.getByRole("button", { name: "Concluir guia" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("dialog")).toBeTruthy();
});
it("lets existing accounts reopen the guide without automatic opening", async () => {
  state.pending = false;
  render(<UsageGuide />);
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Como utilizar a Mise" }));
  expect(await screen.findByRole("dialog")).toBeTruthy();
});

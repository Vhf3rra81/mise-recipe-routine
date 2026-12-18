import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SignInPanel } from "./sign-in";
import { ResetPassword } from "./reset-password";

const mocks = vi.hoisted(() => ({
  recovery: true,
  reset: vi.fn(async () => ({ error: null })),
  update: vi.fn(async () => ({ error: null })),
  signOut: vi.fn(async () => {}),
}));
vi.mock("./auth", () => ({ useAuth: () => ({ ready: true, recovery: mocks.recovery, user: null, reauthEmail: "", signOut: mocks.signOut }) }));
vi.mock("./use-language", () => ({ useTranslation: () => (text: string) => text }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn(), Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { resetPasswordForEmail: mocks.reset, updateUser: mocks.update } } }));
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); mocks.recovery = true; });

it("requests recovery using the registered email and public reset page", async () => {
  render(<SignInPanel />);
  fireEvent.click(screen.getByRole("button", { name: "Esqueceu-se da palavra-passe?" }));
  fireEvent.change(screen.getByLabelText("E-mail", { exact: true }), { target: { value: "owner@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar ligação de recuperação" }));
  await waitFor(() => expect(mocks.reset).toHaveBeenCalledWith("owner@example.com", { redirectTo: `${window.location.origin}/reset-password` }));
  expect(await screen.findByRole("status")).toHaveTextContent("Se existir uma conta");
});

it("allows showing and hiding a password without changing its value", () => {
  render(<SignInPanel />);
  const input = screen.getByLabelText("Palavra-passe", { exact: true });
  fireEvent.change(input, { target: { value: "test-only-secret" } });
  expect(input).toHaveAttribute("type", "password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar palavra-passe" }));
  expect(input).toHaveAttribute("type", "text");
  expect(input).toHaveValue("test-only-secret");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar palavra-passe" }));
  expect(input).toHaveAttribute("type", "password");
});

it("requires matching passwords before changing the recovery password and signing out", async () => {
  render(<ResetPassword />);
  fireEvent.change(screen.getByLabelText("Nova palavra-passe", { exact: true }), { target: { value: "new-test-only" } });
  fireEvent.change(screen.getByLabelText("Confirmar palavra-passe", { exact: true }), { target: { value: "different-test" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar nova palavra-passe" }));
  expect(screen.getByRole("alert")).toHaveTextContent("As palavras-passe não coincidem.");
  expect(mocks.update).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Confirmar palavra-passe", { exact: true }), { target: { value: "new-test-only" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar nova palavra-passe" }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ password: "new-test-only" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Palavra-passe alterada.");
  expect(mocks.signOut).toHaveBeenCalled();
});

it("does not offer password changes without a recovery session", () => {
  mocks.recovery = false;
  render(<ResetPassword />);
  expect(screen.getByRole("alert")).toHaveTextContent("inválida ou expirou");
  expect(screen.queryByRole("button", { name: "Guardar nova palavra-passe" })).toBeNull();
  expect(mocks.update).not.toHaveBeenCalled();
});
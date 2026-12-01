import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "./auth";
import { VoiceInput } from "./voice-input";

const schema = z.object({
  firstName: z.string().trim().max(40),
  lastName: z.string().trim().max(60),
  email: z.string().trim().email("Indique um e-mail válido.").max(255),
  password: z.string().min(6, "A palavra-passe deve ter pelo menos 6 caracteres.").max(72),
});

export function SignInPanel() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"entrar" | "criar">("entrar");
  const [form, setForm] = useState({ firstName: "", lastName: "", email: auth.reauthEmail, password: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  if (auth.user) {
    return (
      <div className="signin-panel">
        <p>
          Sessão iniciada como <strong>{auth.name}</strong>.
        </p>
        <Button onClick={() => navigate({ to: "/plano" })}>Abrir a Mise</Button>
      </div>
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    const parsed = schema.safeParse(form);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Dados inválidos.");
    if (mode === "criar" && !parsed.data.firstName) return setError("Indique o seu nome.");
    if (mode === "criar" && !parsed.data.lastName) return setError("Indique o seu apelido.");
    setBusy(true);
    const { firstName, lastName, email, password } = parsed.data;
    const err =
      mode === "entrar"
        ? await auth.signIn(email, password)
        : await auth.signUp(firstName, lastName, email, password);
    setBusy(false);
    if (err) return setError(err);
    if (mode === "criar") {
      setInfo("Conta criada. Abra o e-mail que enviámos para confirmar e depois entre.");
      setMode("entrar");
    } else navigate({ to: "/plano" });
  }
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  return (
    <form
      className="signin-panel"
      onSubmit={submit}
      aria-label={mode === "entrar" ? "Entrar" : "Criar conta"}
    >
      <h3>{mode === "entrar" ? "Entrar na Mise" : "Criar conta"}</h3>
      {auth.sessionMessage && (
        <p role="status" className="signin-info">
          {auth.sessionMessage}
        </p>
      )}
      {mode === "criar" && (
        <>
          <label>
            Nome
            <VoiceInput label="Nome">
              <Input autoComplete="given-name" value={form.firstName} onChange={set("firstName")} />
            </VoiceInput>
          </label>
          <label>
            Apelido
            <VoiceInput label="Apelido">
              <Input autoComplete="family-name" value={form.lastName} onChange={set("lastName")} />
            </VoiceInput>
          </label>
        </>
      )}
      <label>
        E-mail
        <Input type="email" autoComplete="email" value={form.email} onChange={set("email")} />
      </label>
      {
        <label>
          Palavra-passe
          <Input
            type="password"
            autoComplete={mode === "entrar" ? "current-password" : "new-password"}
            value={form.password}
            onChange={set("password")}
          />
        </label>
      }
      {error && (
        <p role="alert" className="signin-error">
          {error}
        </p>
      )}
      {info && (
        <p role="status" className="signin-info">
          {info}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : "Criar conta"}
      </Button>
      <Button
        type="button"
        variant="link"
        onClick={() => {
          setMode(mode === "entrar" ? "criar" : "entrar");
          setError("");
        }}
      >
        {mode === "entrar" ? "Primeira vez? Criar conta" : "Já tem conta? Entrar"}
      </Button>
      <div className="signin-trial">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            auth.startTrial();
            navigate({ to: "/plano" });
          }}
        >
          Experimentar sem conta
        </Button>
        <small>Versão de experiência: pode ver todas as áreas, mas nada é gravado.</small>
      </div>
    </form>
  );
}

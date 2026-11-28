import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isOwnerEmail, useAuth } from "./auth";
import { VoiceInput } from "./voice-input";

const schema = z.object({
  username: z.string().trim().max(40),
  email: z.string().trim().email("Indique um e-mail válido.").max(255),
  password: z.string().min(6, "A palavra-passe deve ter pelo menos 6 caracteres.").max(72),
});

export function SignInPanel() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"entrar" | "criar">("entrar");
  const [form, setForm] = useState({ username: "", email: "", password: "" });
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
    if (mode === "entrar" && isOwnerEmail(form.email)) {
      setBusy(true);
      const err = await auth.sendLink(form.email);
      setBusy(false);
      if (err) return setError(err);
      return setInfo(
        "Enviámos um link de entrada para o seu e-mail. Abra-o para entrar, sem palavra-passe.",
      );
    }
    const parsed = schema.safeParse(form);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Dados inválidos.");
    if (mode === "criar" && !parsed.data.username)
      return setError("Indique um nome de utilizador.");
    setBusy(true);
    const { username, email, password } = parsed.data;
    const err =
      mode === "entrar"
        ? await auth.signIn(email, password)
        : await auth.signUp(username, email, password);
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
      {mode === "criar" && (
        <label>
          Nome de utilizador
          <VoiceInput label="Nome de utilizador">
            <Input
              id="username"
              autoComplete="username"
              value={form.username}
              onChange={set("username")}
            />
          </VoiceInput>
        </label>
      )}
      <label>
        E-mail
        <Input type="email" autoComplete="email" value={form.email} onChange={set("email")} />
      </label>
      {!(mode === "entrar" && isOwnerEmail(form.email)) && (
        <label>
          Palavra-passe
          <Input
            type="password"
            autoComplete={mode === "entrar" ? "current-password" : "new-password"}
            value={form.password}
            onChange={set("password")}
          />
        </label>
      )}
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
        {busy
          ? "Aguarde…"
          : mode === "entrar"
            ? isOwnerEmail(form.email)
              ? "Enviar link de entrada"
              : "Entrar"
            : "Criar conta"}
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

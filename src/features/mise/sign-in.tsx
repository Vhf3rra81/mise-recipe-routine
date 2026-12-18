import { useTranslation } from "./use-language";
import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "./auth";
import { VoiceInput } from "./voice-input";
import { PasswordInput } from "./password-input";
import { supabase } from "@/integrations/supabase/client";
import { sections, profileLabel } from "./domain";

const schema = z.object({
  firstName: z.string().trim().max(40),
  lastName: z.string().trim().max(60),
  email: z.string().trim().min(3, "Indique o e-mail ou username.").max(255),
  password: z.string().min(6, "A palavra-passe deve ter pelo menos 6 caracteres.").max(72),
});

export function SignInPanel() {
  const tr = useTranslation();
  const auth = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"entrar" | "criar" | "seccao" | "recuperar">("entrar");
  const [section, setSection] = useState<(typeof sections)[number]>(sections[0]);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: auth.reauthEmail, password: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  if (auth.user) {
    return (
      <div className="signin-panel">
        <p>{tr("Sessão iniciada como ")}<strong>{auth.name}</strong>.
        </p>
        <Button onClick={() => navigate({ to: "/plano" })}>{tr("Abrir a Mise")}</Button>
      </div>
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (mode === "recuperar") {
      const email = form.email.trim();
      if (!z.string().email().safeParse(email).success) return setError(tr("Indique um e-mail válido."));
      setBusy(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) setError(tr("Não foi possível enviar a ligação. Tente novamente dentro de alguns minutos."));
        else setInfo(tr("Se existir uma conta com este e-mail, receberá uma ligação para recuperar a palavra-passe. Verifique também o correio indesejado."));
      } catch { setError(tr("Não foi possível enviar a ligação. Tente novamente dentro de alguns minutos.")); }
      finally { setBusy(false); }
      return;
    }
    if (mode === "seccao") {
      if (form.password.length < 6) return setError(tr("Indique a palavra-passe da secção."));
      setBusy(true);
      const err = await auth.signInSection(section, form.password);
      setBusy(false);
      if (err) return setError(err);
      return void navigate({ to: "/plano" });
    }
    const parsed = schema.safeParse(form);
    if (!parsed.success) return setError(tr(parsed.error.issues[0]?.message ?? "Dados inválidos."));
    if (mode === "criar" && !parsed.data.firstName) return setError(tr("Indique o seu nome."));
    if (mode === "criar" && !parsed.data.lastName) return setError(tr("Indique o seu apelido."));
    setBusy(true);
    const { firstName, lastName, email, password } = parsed.data;
    if (mode === "criar" && !z.string().email().safeParse(email).success) { setBusy(false); return setError(tr("Indique um e-mail válido.")); }
    const err =
      mode === "entrar"
        ? await auth.signIn(email, password)
        : await auth.signUp(firstName, lastName, email, password);
    setBusy(false);
    if (err) return setError(err);
    if (mode === "criar") {
      setInfo(tr("Conta criada. Abra o e-mail que enviámos para confirmar e depois entre."));
      setMode("entrar");
    } else navigate({ to: "/plano" });
  }
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  return (
    <form
      className="signin-panel"
      onSubmit={submit}
      aria-label={tr(mode === "recuperar" ? "Recuperar palavra-passe" : mode === "entrar" ? "Entrar" : mode === "seccao" ? "Entrar como secção" : "Criar conta")}
    >
      <h3>{mode === "recuperar" ? tr("Recuperar palavra-passe") : mode === "criar" ? tr("Criar conta") : mode === "seccao" ? tr("Entrar como secção") : tr("Entrar na Mise")}</h3>
      {auth.sessionMessage && (
        <p role="status" className="signin-info">
          {tr(auth.sessionMessage)}
        </p>
      )}
      {mode === "criar" && (
        <>
          <label>{tr("Nome")}<VoiceInput label={tr("Nome")}>
              <Input autoComplete="given-name" value={form.firstName} onChange={set("firstName")} />
            </VoiceInput>
          </label>
          <label>{tr("Apelido")}<VoiceInput label={tr("Apelido")}>
              <Input autoComplete="family-name" value={form.lastName} onChange={set("lastName")} />
            </VoiceInput>
          </label>
        </>
      )}
      {mode === "seccao" ? (
        <>
          <label>{tr("Secção")}<select className="h-9 rounded-md border border-input bg-background px-3" value={section} onChange={(e) => { const value = sections.find((s) => s === e.target.value); if (value) setSection(value); }}>
            {sections.map((s) => <option key={s} value={s}>{profileLabel(s)}</option>)}
          </select></label>
        </>
      ) : (
        <label>{tr(mode === "criar" || mode === "recuperar" ? "E-mail" : "E-mail ou username")}<Input type={mode === "criar" || mode === "recuperar" ? "email" : "text"} autoComplete={mode === "criar" || mode === "recuperar" ? "email" : "username"} value={form.email} onChange={set("email")} />
        </label>
      )}
      {mode !== "recuperar" && (
        <label>{tr("Palavra-passe")}<PasswordInput
            autoComplete={mode === "criar" ? "new-password" : "current-password"}
            value={form.password}
            onChange={set("password")}
          />
        </label>
      )}
      {mode === "recuperar" && <p className="signin-info">{tr("Use o e-mail de registo. Para acessos de secção, peça ao Admin uma nova palavra-passe.")}</p>}
      {error && (
        <p role="alert" className="signin-error">
          {tr(error)}
        </p>
      )}
      {info && (
        <p role="status" className="signin-info">
          {tr(info)}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? tr("Aguarde…") : mode === "recuperar" ? tr("Enviar ligação de recuperação") : mode === "criar" ? tr("Criar conta") : tr("Entrar")}
      </Button>
      {mode === "entrar" && <Button type="button" variant="link" disabled={busy} onClick={() => { setMode("recuperar"); setError(""); setInfo(""); setForm({ ...form, password: "" }); }}>{tr("Esqueceu-se da palavra-passe?")}</Button>}
      <Button
        disabled={busy}
        type="button"
        variant="link"
        onClick={() => {
          setMode(mode === "entrar" ? "criar" : "entrar");
          setError(""); setInfo("");
        }}
      >
        {mode === "entrar" ? tr("Primeira vez? Criar conta") : tr("Já tem conta? Entrar")}
      </Button>
      <Button type="button" variant="link" disabled={busy} onClick={() => { setInfo(""); setMode(mode === "seccao" ? "entrar" : "seccao"); setError(""); }}>
        {mode === "seccao" ? tr("Entrar com e-mail") : tr("Entrar como secção")}
      </Button>
      <div className="signin-trial">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            auth.startTrial();
            navigate({ to: "/plano" });
          }}
        >{tr("Experimentar sem conta")}</Button>
        <small>{tr("Versão de experiência: pode ver todas as áreas, mas nada é gravado.")}</small>
      </div>
    </form>
  );
}

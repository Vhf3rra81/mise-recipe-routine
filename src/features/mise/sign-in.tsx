import { useTranslation } from "./use-language";
import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "./auth";
import { VoiceInput } from "./voice-input";
import { teamProfiles as sections } from "./domain";
import { sectionEmail } from "./section-accounts";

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
  const [mode, setMode] = useState<"entrar" | "criar" | "seccao">("entrar");
  const [team, setTeam] = useState({ code: "", section: sections[0] as string });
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
    if (mode === "seccao") {
      if (!team.code.trim() || form.password.length < 6) return setError(tr("Indique o código do grupo e a palavra-passe."));
      setBusy(true);
      const err = await auth.signIn(sectionEmail(team.section, team.code.trim()), form.password);
      setBusy(false);
      if (err) return setError(tr("Código, secção ou palavra-passe incorretos."));
      return void navigate({ to: "/plano" });
    }
    const parsed = schema.safeParse(form);
    if (!parsed.success) return setError(tr(parsed.error.issues[0]?.message ?? "Dados inválidos."));
    if (mode === "criar" && !parsed.data.firstName) return setError(tr("Indique o seu nome."));
    if (mode === "criar" && !parsed.data.lastName) return setError(tr("Indique o seu apelido."));
    setBusy(true);
    const { firstName, lastName, email, password } = parsed.data;
    if (mode === "criar" && !z.string().email().safeParse(email).success) return setError(tr("Indique um e-mail válido."));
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
      aria-label={mode === "entrar" ? tr("Entrar") : tr("Criar conta")}
    >
      <h3>{mode === "criar" ? tr("Criar conta") : mode === "seccao" ? tr("Entrar como secção") : tr("Entrar na Mise")}</h3>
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
          <label>{tr("Código do grupo")}<Input autoComplete="organization" value={team.code} onChange={(e) => setTeam({ ...team, code: e.target.value.toUpperCase() })} placeholder="MISE-000000" />
          </label>
          <label>{tr("Secção")}<select className="h-9 rounded-md border border-input bg-background px-3" value={team.section} onChange={(e) => setTeam({ ...team, section: e.target.value })}>
            {sections.map((s) => <option key={s}>{s}</option>)}
          </select></label>
        </>
      ) : (
        <label>{tr(mode === "criar" ? "E-mail" : "E-mail ou username")}<Input type={mode === "criar" ? "email" : "text"} autoComplete={mode === "criar" ? "email" : "username"} value={form.email} onChange={set("email")} />
        </label>
      )}
      {
        <label>{tr("Palavra-passe")}<Input
            type="password"
            autoComplete={mode === "entrar" ? "current-password" : "new-password"}
            value={form.password}
            onChange={set("password")}
          />
        </label>
      }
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
        {busy ? tr("Aguarde…") : mode === "criar" ? tr("Criar conta") : tr("Entrar")}
      </Button>
      <Button
        type="button"
        variant="link"
        onClick={() => {
          setMode(mode === "entrar" ? "criar" : "entrar");
          setError("");
        }}
      >
        {mode === "entrar" ? tr("Primeira vez? Criar conta") : tr("Já tem conta? Entrar")}
      </Button>
      <Button type="button" variant="link" onClick={() => { setMode(mode === "seccao" ? "entrar" : "seccao"); setError(""); }}>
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

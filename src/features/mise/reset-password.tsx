import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";
import { PasswordInput } from "./password-input";
import { useTranslation } from "./use-language";

export function ResetPassword() {
  const auth = useAuth();
  const tr = useTranslation();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!auth.recovery || busy) return;
    if (password.length < 6 || password.length > 72) return setError(tr("A palavra-passe deve ter entre 6 e 72 caracteres."));
    if (password !== confirmation) return setError(tr("As palavras-passe não coincidem."));
    setBusy(true);
    try {
      const { error: failure } = await supabase.auth.updateUser({ password });
      if (failure) return setError(tr("Não foi possível alterar a palavra-passe. Peça uma nova ligação ou escolha outra palavra-passe."));
      await auth.signOut();
      setPassword(""); setConfirmation(""); setDone(true);
    } catch { setError(tr("Não foi possível alterar a palavra-passe. Peça uma nova ligação ou escolha outra palavra-passe.")); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center px-4 py-8">
    <form className="signin-panel w-full" onSubmit={submit} aria-label={tr("Definir nova palavra-passe")}>
      <h3>{tr("Definir nova palavra-passe")}</h3>
      {!auth.ready ? <p role="status">{tr("Aguarde…")}</p> : done ? <p role="status">{tr("Palavra-passe alterada. Entre com a nova palavra-passe.")}</p> : !auth.recovery ? <p role="alert">{tr("A ligação de recuperação é inválida ou expirou. Volte ao início e peça uma nova ligação.")}</p> : <>
        <label>{tr("Nova palavra-passe")}<PasswordInput autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></label>
        <label>{tr("Confirmar palavra-passe")}<PasswordInput autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} disabled={busy} /></label>
        {error && <p role="alert" className="signin-error">{error}</p>}
        <Button type="submit" disabled={busy}>{tr(busy ? "Aguarde…" : "Guardar nova palavra-passe")}</Button>
      </>}
      <Link to="/">{tr("Voltar ao início")}</Link>
    </form>
  </main>;
}
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { askKitchenAssistant } from "./assistant.functions";
import { getLanguage } from "./language";
import { useTranslation } from "./use-language";
import { useAuth } from "./auth";

export function KitchenAssistant() {
  const tr = useTranslation();
  const { user } = useAuth();
  const ask = useServerFn(askKitchenAssistant);
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return <>
    <Button variant="ghost" size="icon" title={tr("Assistente IA")} aria-label={tr("Assistente IA")} onClick={() => setOpen(true)}><Sparkles /></Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent closeLabel={tr("Fechar")} className="max-h-[75dvh] overflow-y-auto">
        <DialogTitle>{tr("Assistente IA")}</DialogTitle>
        <DialogDescription>{tr("Mise")}</DialogDescription>
        {!user ? <p>{tr("Entre com a sua conta para usar a IA.")}</p> : <form className="grid gap-4" onSubmit={async (event) => {
          event.preventDefault();
          if (busy || !prompt.trim()) return;
          setBusy(true); setFailed(false); setAnswer("");
          try {
            const result = await ask({ data: { prompt, language: getLanguage() } });
            setAnswer(result.text); setFailed(result.failed);
          } catch { setFailed(true); }
          finally { setBusy(false); }
        }}>
          <label className="grid gap-2 text-sm">{tr("Pergunta")}
            <textarea className="min-h-24 w-full rounded-md border border-input bg-background p-3" required maxLength={4000} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
          </label>
          <Button disabled={busy || !prompt.trim()}><Send />{tr(busy ? "A preparar resposta…" : "Enviar")}</Button>
          {busy && <p role="status">{tr("A preparar resposta…")}</p>}
          {answer && <div className="whitespace-pre-wrap text-sm leading-relaxed" role="status">{answer}</div>}
          {failed && <p className="text-destructive" role="alert">{tr("Não foi possível concluir a resposta. A sua pergunta foi mantida.")}</p>}
        </form>}
      </DialogContent>
    </Dialog>
  </>;
}
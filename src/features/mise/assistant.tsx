import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { askKitchenAssistant } from "./assistant.functions";
import { getLanguage } from "./language";
import { useTranslation } from "./use-language";
import { useAuth } from "./auth";

type Message = { role: "user" | "assistant"; text: string; failed?: boolean };
const SUGGESTIONS = ["Sugerir substituição de ingrediente", "Ajustar proporções de uma receita", "Dicas de conservação de alimentos", "Ideias para aproveitar sobras"];

export function KitchenAssistant() {
  const tr = useTranslation();
  const { user } = useAuth();
  const ask = useServerFn(askKitchenAssistant);
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, busy]);

  async function send(text: string) {
    const question = text.trim();
    if (busy || !question) return;
    setMessages((m) => [...m, { role: "user", text: question }]);
    setPrompt(""); setBusy(true);
    try {
      const result = await ask({ data: { prompt: question, language: getLanguage() } });
      setMessages((m) => [...m, result.failed
        ? { role: "assistant", text: tr("Não foi possível concluir a resposta. A sua pergunta foi mantida."), failed: true }
        : { role: "assistant", text: result.text }]);
      if (result.failed) setPrompt(question);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: tr("Não foi possível concluir a resposta. A sua pergunta foi mantida."), failed: true }]);
      setPrompt(question);
    } finally { setBusy(false); }
  }

  const name = user?.user_metadata?.["first_name"] as string | undefined;
  return <>
    <Button variant="ghost" size="icon" title={tr("Assistente IA")} aria-label={tr("Assistente IA")} onClick={() => setOpen(true)}><Sparkles /></Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent closeLabel={tr("Fechar")} className="flex h-[85dvh] max-w-2xl flex-col gap-0 p-0">
        <div className="flex items-center gap-2 border-b px-5 py-3">
          <Sparkles className="size-5 text-primary" />
          <DialogTitle className="text-base">{tr("Assistente IA")}</DialogTitle>
          <DialogDescription className="sr-only">{tr("Mise")}</DialogDescription>
        </div>
        {!user ? <p className="p-6">{tr("Entre com a sua conta para usar a IA.")}</p> : <>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
            {messages.length === 0 ? <div className="grid gap-6">
              <div>
                <p className="bg-linear-to-r from-primary to-accent bg-clip-text font-serif text-3xl font-semibold text-transparent">{tr("Olá")}{name ? `, ${name}` : ""}</p>
                <p className="mt-1 text-2xl text-muted-foreground">{tr("Como posso ajudar na cozinha hoje?")}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => void send(tr(s))} className="min-h-24 rounded-2xl bg-muted p-4 text-left text-sm transition-colors hover:bg-muted/70">{tr(s)}</button>)}
              </div>
            </div> : <div className="grid gap-5">
              {messages.map((m, i) => m.role === "user"
                ? <div key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-md bg-muted px-4 py-2.5 text-sm">{m.text}</div>
                : <div key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                    <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div role="status" className={`whitespace-pre-wrap text-sm leading-relaxed ${m.failed ? "text-destructive" : ""}`}>{m.text}</div>
                  </div>)}
              {busy && <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3" role="status">
                <Sparkles className="size-5 animate-spin text-primary [animation-duration:2s]" />
                <span className="animate-pulse text-sm text-muted-foreground">{tr("A preparar resposta…")}</span>
              </div>}
              <div ref={endRef} />
            </div>}
          </div>
          <form className="p-4 pt-2" onSubmit={(e) => { e.preventDefault(); void send(prompt); }}>
            <div className="flex items-end gap-2 rounded-[28px] border bg-background py-2 pl-5 pr-2 shadow-sm focus-within:ring-2 focus-within:ring-ring">
              <textarea aria-label={tr("Pergunta")} placeholder={tr("Pergunte ao assistente")} rows={1} maxLength={4000} value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(prompt); } }}
                className="max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-sm outline-hidden [field-sizing:content]" />
              <Button type="submit" size="icon" className="shrink-0 rounded-full" disabled={busy || !prompt.trim()} aria-label={tr("Enviar")} title={tr("Enviar")}><SendHorizontal /></Button>
            </div>
          </form>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}

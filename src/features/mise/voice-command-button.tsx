import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { parseVoiceCommand, voicePages, type ParsedCommand } from "./voice-command";

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: { [i: number]: { [i: number]: { transcript: string } } } }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

function findControl(label: string) {
  const l = Array.from(document.querySelectorAll("label")).find(
    (el) => el.textContent?.trim() === label && el.offsetParent !== null,
  );
  const id = l?.getAttribute("for");
  return id ? (document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null) : null;
}

async function fill(label: string, value: string, opener?: string) {
  let clicked = false;
  for (let i = 0; i < 180; i++) {
    const control = findControl(label);
    if (control && !control.disabled) {
      const proto = Object.getPrototypeOf(control) as object;
      Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(control, value);
      control.dispatchEvent(new Event("input", { bubbles: true }));
      control.focus();
      return true;
    }
    if (!clicked && opener && i > 5) {
      const button = Array.from(document.querySelectorAll("button")).find(
        (b) => b.textContent?.trim() === opener,
      );
      if (button) {
        button.click();
        clicked = true;
      }
    }
    await frame();
  }
  return false;
}

export function VoiceCommandButton() {
  const navigate = useNavigate();
  const rec = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [command, setCommand] = useState<ParsedCommand | null>(null);
  const [page, setPage] = useState("");
  const [field, setField] = useState("");
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => () => rec.current?.abort(), []);

  function listen() {
    if (listening) return rec.current?.stop();
    const w = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!C) return setMessage("Este navegador não suporta comandos de voz.");
    const r = new C();
    rec.current = r;
    r.lang = "pt-PT";
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) => open(e.results[0]?.[0]?.transcript ?? "");
    r.onerror = (e) => {
      setListening(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed")
        setMessage("Permissão do microfone recusada.");
      else if (e.error !== "aborted") setMessage("Não foi possível ouvir. Tente novamente.");
    };
    r.onend = () => setListening(false);
    try {
      r.start();
      setListening(true);
      setMessage("A ouvir…");
    } catch {
      setMessage("Não foi possível iniciar o microfone.");
    }
  }

  function open(transcript: string) {
    const c = parseVoiceCommand(transcript);
    setMessage("");
    setCommand(c);
    setPage(c.page?.to ?? "");
    setField(c.field?.label ?? "");
    setValue(c.value);
  }

  const selected = voicePages.find((p) => p.to === page);
  const needsField = !!selected && selected.fields.length > 0 && !!value.trim();
  const ready = !!selected && (!needsField || !!field);

  async function run() {
    if (!selected) return;
    setCommand(null);
    await navigate({ to: selected.to });
    if (needsField && field) {
      const ok = await fill(field, value.trim(), selected.opener);
      if (!ok) setMessage(`Não encontrei o campo «${field}». Escreva o texto manualmente.`);
    } else if (value.trim() && !selected.fields.length)
      setMessage(`${selected.label} não tem campos para escrever. Abri a página.`);
  }

  return (
    <>
      <button
        type="button"
        className={listening ? "voice-command listening" : "voice-command"}
        onClick={listen}
        aria-label={listening ? "Parar comando de voz" : "Comando de voz"}
        title={listening ? "Parar comando de voz" : "Comando de voz"}
        aria-pressed={listening}
      >
        {listening ? <Square /> : <Mic />}
      </button>
      {message && !command && (
        <div className="voice-command-status" role="status">
          {message}
          <button type="button" aria-label="Fechar mensagem" onClick={() => setMessage("")}>
            ×
          </button>
        </div>
      )}
      <Dialog open={!!command} onOpenChange={(v) => !v && setCommand(null)}>
        <DialogContent className="mise-modal">
          <DialogTitle>Confirmar comando de voz</DialogTitle>
          <DialogDescription>Ouvi: «{command?.transcript}»</DialogDescription>
          {command?.pageAmbiguous && (
            <p className="text-sm text-muted-foreground">Não percebi a página. Escolha onde quer ir.</p>
          )}
          {selected && needsField && !field && (
            <p className="text-sm text-muted-foreground">
              Não percebi o campo. Onde quer inserir o texto?
            </p>
          )}
          <div className="field">
            <label htmlFor="vc-page">Página</label>
            <select
              id="vc-page"
              value={page}
              onChange={(e) => {
                setPage(e.target.value);
                setField("");
              }}
            >
              <option value="">Escolha a página</option>
              {voicePages.map((p) => (
                <option key={p.to} value={p.to}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          {selected && selected.fields.length > 0 && (
            <>
              <div className="field">
                <label htmlFor="vc-field">Campo</label>
                <select id="vc-field" value={field} onChange={(e) => setField(e.target.value)}>
                  <option value="">Escolha o campo</option>
                  {selected.fields.map((f) => (
                    <option key={f.label} value={f.label}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="vc-value">Texto a inserir</label>
                <input id="vc-value" value={value} onChange={(e) => setValue(e.target.value)} />
              </div>
            </>
          )}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setCommand(null)}>
              Cancelar
            </Button>
            <Button disabled={!ready} onClick={() => void run()}>
              Executar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

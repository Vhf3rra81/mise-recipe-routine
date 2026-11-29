import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Mic, Square } from "lucide-react";
import { parseVoiceCommand } from "./voice-command";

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
    r.onresult = (e) => void open(e.results[0]?.[0]?.transcript ?? "");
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

  async function open(transcript: string) {
    const c = parseVoiceCommand(transcript);
    const target = c.pageAmbiguous ? undefined : c.page;
    if (!target) return setMessage(`Não percebi a página em «${transcript}». Tente novamente.`);
    setMessage("");
    await navigate({ to: target.to });
    const value = c.value.trim();
    if (value && target.fields.length) {
      const field = c.field?.label;
      if (!field) return setMessage(`Abri ${target.label}. Não percebi o campo para «${value}».`);
      const ok = await fill(field, value, target.opener);
      if (!ok) setMessage(`Não encontrei o campo «${field}». Escreva o texto manualmente.`);
    }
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
      {message && (
        <div className="voice-command-status" role="status">
          {message}
          <button type="button" aria-label="Fechar mensagem" onClick={() => setMessage("")}>
            ×
          </button>
        </div>
      )}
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

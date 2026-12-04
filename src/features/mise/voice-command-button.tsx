import { useTranslation } from "./use-language";
import { t as translateText, getLanguage } from "./language";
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
    (el) => el.textContent?.trim() === translateText(label) && el.offsetParent !== null,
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
        (b) => b.textContent?.trim() === translateText(opener),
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
  const tr = useTranslation();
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
    if (!C) return setMessage(tr("Este navegador não suporta comandos de voz."));
    const r = new C();
    rec.current = r;
    r.lang = getLanguage();
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) => void open(e.results[0]?.[0]?.transcript ?? "");
    r.onerror = (e) => {
      setListening(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed")
        setMessage(tr("Permissão do microfone recusada."));
      else if (e.error !== "aborted") setMessage(tr("Não foi possível ouvir. Tente novamente."));
    };
    r.onend = () => setListening(false);
    try {
      r.start();
      setListening(true);
      setMessage(tr("A ouvir…"));
    } catch {
      setMessage(tr("Não foi possível iniciar o microfone."));
    }
  }

  async function open(transcript: string) {
    const c = parseVoiceCommand(transcript);
    const target = c.pageAmbiguous ? undefined : c.page;
    if (!target) return setMessage(tr("Não percebi a página em «{0}». Tente novamente.", [transcript]));
    setMessage("");
    await navigate({ to: target.to });
    const value = c.value.trim();
    if (!value && c.create && target.opener) {
      for (let i = 0; i < 120; i++) {
        const b = Array.from(document.querySelectorAll("button")).find(
          (x) => x.textContent?.trim() === tr(target.opener ?? ""),
        );
        if (b) return b.click();
        await frame();
      }
      return;
    }
    if (value && target.fields.length) {
      const field = c.field?.label;
      if (!field) return setMessage(tr("Abri {0}. Não percebi o campo para «{1}».", [target.label, value]));
      const ok = await fill(field, value, target.opener);
      if (!ok) setMessage(tr("Não encontrei o campo «{0}». Escreva o texto manualmente.", [field]));
    }
  }

  return (
    <>
      <button
        type="button"
        className={listening ? "voice-command listening" : "voice-command"}
        onClick={listen}
        aria-label={listening ? tr("Parar comando de voz") : tr("Comando de voz")}
        title={listening ? tr("Parar comando de voz") : tr("Comando de voz")}
        aria-pressed={listening}
      >
        {listening ? <Square /> : <Mic />}
      </button>
      {message && (
        <div className="voice-command-status" role="status">
          {tr(message)}
          <button type="button" aria-label={tr("Fechar mensagem")} onClick={() => setMessage("")}>{tr("×")}</button>
        </div>
      )}
    </>
  );
}

import { useTranslation } from "./use-language";
import { getLanguage } from "./language";
import { useEffect, useRef, useState, type ChangeEvent, type ReactElement } from "react";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { voiceValue } from "./voice-values";

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export type VoiceControlProps = {
  id?: string;
  type?: string;
  inputMode?: string;
  disabled?: boolean;
  readOnly?: boolean;
  onChange?: (event: ChangeEvent<Control>) => void;
};
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((event: {
        results: { [index: number]: { [index: number]: { transcript: string } } };
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
let active: Recognition | null = null;

export function VoiceInput({
  label,
  children,
}: {
  label: string;
  children: ReactElement<VoiceControlProps>;
}) {
  const tr = useTranslation();
  const wrapper = useRef<HTMLDivElement>(null);
  const recognition = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  const messageId = `${children.props.id}-voice`;
  useEffect(
    () => () => {
      const current = recognition.current;
      if (!current) return;
      current.onresult = null;
      current.onerror = null;
      current.onend = null;
      current.abort();
      if (active === current) active = null;
    },
    [],
  );
  function listen() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const browser = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Constructor) {
      setMessage(tr("Este navegador não suporta voz. Pode preencher o campo por escrito."));
      return;
    }
    active?.abort();
    const current = new Constructor();
    recognition.current = current;
    active = current;
    current.lang = getLanguage();
    current.continuous = false;
    current.interimResults = false;
    current.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript ?? "";
      const control = wrapper.current?.querySelector<Control>("input, textarea, select");
      if (!control || control.disabled || ("readOnly" in control && control.readOnly)) return;
      const kind =
        control.tagName === "SELECT"
          ? "select"
          : (children.props.inputMode ?? children.props.type ?? "text");
      const options =
        control instanceof HTMLSelectElement
          ? Array.from(control.options)
              .filter((option) => !option.disabled)
              .map((option) => ({ label: option.text, value: option.value }))
          : [];
      const value = voiceValue(text, kind, options);
      if (value === null) {
        setMessage(tr("Não foi possível interpretar «{0}». Tente novamente ou escreva no campo.", [text]));
        return;
      }
      control.value =
        control instanceof HTMLTextAreaElement && control.value.trim()
          ? `${control.value.trim()}\n${value}`
          : value;
      children.props.onChange?.({
        target: control,
        currentTarget: control,
      } as ChangeEvent<Control>);
      control.focus();
      setMessage(tr("Transcrição recebida. Reveja antes de guardar."));
    };
    current.onerror = (event) => {
      setListening(false);
      setMessage(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Permissão do microfone recusada. Pode preencher o campo por escrito."
          : event.error === "aborted"
            ? ""
            : "Não foi possível ouvir. Tente novamente ou escreva no campo.",
      );
    };
    current.onend = () => {
      setListening(false);
      if (active === current) active = null;
    };
    try {
      current.start();
      setListening(true);
      setMessage(tr("A ouvir…"));
    } catch {
      setListening(false);
      setMessage(tr("Não foi possível iniciar o microfone. Pode preencher o campo por escrito."));
    }
  }
  return (
    <>
      <div ref={wrapper} className="flex min-w-0 items-start gap-2">
        <div className="min-w-0 flex-1">{children}</div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="voice-field-button shrink-0 no-print"
          disabled={children.props.disabled || children.props.readOnly}
          onClick={listen}
          aria-label={listening ? tr("Parar gravação: {0}", [label]) : tr("Introduzir por voz: {0}", [label])}
          title={listening ? tr("Parar gravação") : tr("Introduzir por voz: {0}", [label])}
          aria-pressed={listening}
          aria-describedby={message ? messageId : undefined}
        >
          {listening ? <Square /> : <Mic />}
        </Button>
      </div>
      {message && (
        <p id={messageId} className="text-xs text-muted-foreground break-words" role="status">
          {tr(message)}
        </p>
      )}
    </>
  );
}

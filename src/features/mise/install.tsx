import { useTranslation } from "./use-language";
import { useEffect, useState } from "react";
import { Download, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "./shared";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallButton() {
  const tr = useTranslation();
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [open, setOpen] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setIos(/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    const standalone = window.matchMedia("(display-mode: standalone)");
    const update = () => setInstalled(standalone.matches ||
      ("standalone" in navigator && navigator.standalone === true));
    const available = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const complete = () => {
      setInstalled(true);
      setPrompt(null);
      setOpen(false);
    };
    update();
    standalone.addEventListener("change", update);
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", complete);
    return () => {
      standalone.removeEventListener("change", update);
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);

  async function install() {
    if (!prompt) {
      setOpen(true);
      return;
    }
    setBusy(true);
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      setOpen(true);
    } finally {
      setPrompt(null);
      setBusy(false);
    }
  }

  if (installed) return null;
  const label = ios ? "Adicionar ao ecrã principal" : "Instalar Mise";
  const Icon = ios ? Share : Download;
  return (
    <>
      <Button variant="outline" size="icon" aria-label={tr(label)} title={tr(label)}
        disabled={busy} onClick={() => void install()} className="shrink-0">
        <Icon aria-hidden="true" />
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={tr(label)}
        description={tr("Adicionar a Mise ao ecrã principal do telemóvel.")}>
        <div className="space-y-4 text-sm leading-relaxed">
          {ios ? (
            <p><Share className="mr-2 inline size-4 text-primary" aria-hidden="true" />{tr("No Safari, toque em «Partilhar» e depois em «Adicionar ao ecrã principal».")}</p>
          ) : (
            <p><Smartphone className="mr-2 inline size-4 text-primary" aria-hidden="true" />{tr("No Chrome ou Edge, abra o menu do navegador e escolha «Instalar aplicação» ou «Adicionar ao ecrã principal».")}</p>
          )}
          <p className="text-muted-foreground">{tr("Na pré-visualização do editor não é possível instalar. Abra a aplicação publicada diretamente no navegador do telemóvel.")}</p>
          <Button asChild variant="outline">
            <a href="https://mise-recipe-routine.lovable.app" target="_blank" rel="noopener noreferrer">{tr("Abrir Mise publicada")}</a>
          </Button>
        </div>
      </Modal>
    </>
  );
}
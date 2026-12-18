import { useEffect, useState } from "react";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";
import { useTranslation } from "./use-language";

const steps = [
  { title: "Bem-vindo à Mise", text: "Organize a cozinha passo a passo. Este guia explica a utilização; não cria nem altera fichas, tarefas ou stock. Pode voltar a abri-lo no ícone de ajuda do topo." },
  { title: "1. Fichas técnicas", text: "Comece por Nova ficha: indique o rendimento, os ingredientes, as quantidades e as unidades de utilização. Um PDF ou Excel pode preencher os campos vazios; reveja os dados e escolha as unidades em falta antes de guardar. Nas regras de cada produto, defina a compra, o conteúdo da embalagem, o fornecedor e os alérgenos, sem inventar conversões." },
  { title: "2. Pessoas por dia", text: "No Plano de hoje, use as setas da data entre Próximas tarefas e Ver todas. Edite Número de pessoas no cartão de topo para o dia escolhido. Ao criar uma tarefa com ficha, confirme que pretende assumir esse número; tarefas anteriores mantêm o número que tinham." },
  { title: "3. Tarefas diárias", text: "Crie uma tarefa, escolha a data, o turno, a secção e, quando necessário, a ficha técnica. Sous-Chef gere tarefas e fichas ao seu alcance; Chef de Pâtisserie apenas as da Pastelaria. Entremetier, Saucier, Garde-manger e Staff só consultam o que lhes é destinado." },
  { title: "4. Mise-en-place", text: "Consulte os ingredientes necessários por tarefa e serviço. As quantidades seguem o rendimento da ficha e o número de pessoas confirmado. A Mise-en-place preserva as unidades de utilização e não apresenta alérgenos." },
  { title: "5. Compras e faturas", text: "Compras reúne os ingredientes das tarefas com ficha, sem água, e distingue necessidade real de quantidade a comprar. Imprimir lista permite escolher a lista completa simples ou por fornecedor. Em Inserir fatura, importe um PDF ou imagem, associe os produtos ao catálogo e reveja quantidades, preços e unidades antes de guardar: só então entram no Stock. Reiniciar lista arquiva os totais sem apagar tarefas nem movimentos." },
  { title: "6. Stock", text: "O catálogo vem das fichas técnicas. O stock soma entradas, consumos, desperdícios e ajustes na unidade de compra. Só concluir uma tarefa cria consumo; reabrir cria o movimento inverso. As quantidades A comprar não entram automaticamente no stock. Criar inventário abre uma pré-visualização antes de descarregar o PDF; o histórico de movimentos não é apagado." },
  { title: "7. Equipa e acesso", text: "Só o Admin gera e renova as palavras-passe da equipa, válidas e visíveis durante 7 dias. Sous-Chef entra por nome de utilizador; as restantes secções entram com secção e palavra-passe. Os perfis não têm acesso a Compras nem Stock. Os dados da cozinha sincronizam entre aparelhos; anexos ficam no aparelho. Sem conta, a experiência é apenas de leitura." },
];
export function guideSteps(section: string | null, admin: boolean) {
  return steps.filter((_step, index) => (!section || ![2, 5, 6].includes(index)) && (admin || index !== 7));
}
export function guidePending(metadata: Record<string, unknown> | undefined) {
  return metadata?.["mise_guide_pending"] !== false;
}
export function UsageGuide() {
  const auth = useAuth();
  const tr = useTranslation();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const items = guideSteps(auth.section, auth.admin);
  const step = items[index] ?? items[0];
  const pending = guidePending(auth.user?.user_metadata);
  const key = `mise-guide-dismissed:${auth.user?.id ?? ""}`;
  useEffect(() => {
    if (!auth.user || !pending) return;
    let dismissed = false;
    try { dismissed = sessionStorage.getItem(key) === "yes"; } catch { /* Storage is optional for temporary dismissal. */ }
    if (!dismissed) { setIndex(0); setOpen(true); }
  }, [auth.user?.id, pending, key]);
  function close() {
    try { sessionStorage.setItem(key, "yes"); } catch { /* Does not affect account completion. */ }
    setOpen(false);
  }
  async function finish() {
    if (!auth.user) return close();
    setBusy(true); setError("");
    try {
      const { error } = await supabase.auth.updateUser({ data: { mise_guide_pending: false } });
      if (error) setError(tr("Não foi possível concluir o guia. Tente novamente."));
      else close();
    } catch { setError(tr("Não foi possível concluir o guia. Tente novamente.")); }
    finally { setBusy(false); }
  }
  if (!step || !auth.user) return null;
  return <>
    <Button variant="ghost" size="icon" aria-label={tr("Como utilizar a Mise")} title={tr("Como utilizar a Mise")} onClick={() => { setIndex(0); setError(""); setOpen(true); }}><CircleHelp /></Button>
    <Dialog open={open} onOpenChange={(value) => { if (!value && !busy) close(); }}>
      <DialogContent className="mise-modal" closeLabel={tr("Fechar")}>
        <DialogTitle>{tr("Como utilizar a Mise")}</DialogTitle>
        <DialogDescription>{tr("Um guia passo a passo segundo as regras da sua cozinha.")}</DialogDescription>
        <div className="guide-layout">
          <nav className="guide-menu" aria-label={tr("Etapas do guia")}>
            {items.map((item, position) => <Button key={item.title} variant={position === index ? "secondary" : "ghost"} aria-current={position === index ? "step" : undefined} onClick={() => setIndex(position)}>{tr(item.title)}</Button>)}
          </nav>
          <section className="guide-content" aria-live="polite">
            <div className="guide-progress">{tr("Passo {0} de {1}", [index + 1, items.length])}</div>
            <h3>{tr(step.title)}</h3><p>{tr(step.text)}</p>
          </section>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="guide-actions">
          <Button variant="ghost" disabled={busy} onClick={close}>{tr("Ver mais tarde")}</Button>
          <Button variant="outline" disabled={index === 0 || busy} onClick={() => setIndex(index - 1)}>{tr("Anterior")}</Button>
          {index < items.length - 1 ? <Button onClick={() => setIndex(index + 1)}>{tr("Seguinte")}</Button> : <Button disabled={busy} onClick={() => void finish()}>{tr(busy ? "A guardar…" : "Concluir guia")}</Button>}
        </div>
      </DialogContent>
    </Dialog>
  </>;
}

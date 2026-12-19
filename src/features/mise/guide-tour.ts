import { creatorProfiles } from "./domain";

export type GuidePath = "/plano" | "/tarefas" | "/fichas" | "/mise" | "/compras" | "/inventario";
export type GuideStep = {
  id: string;
  to: GuidePath;
  area: string;
  title: string;
  text: string;
  /** Real controls of the page, tried in order; the first one present is highlighted. */
  targets: string[];
  /** Area that stays bright while the rest of the screen dims: every selector present is joined; defaults to the control. */
  region?: string[];
  /** Opens the real form through the page's own create button. */
  tryIt?: boolean;
  /** Contextual help question that opens this step. */
  question?: string;
  only?: "managers" | "creators" | "readers" | "admin";
};

export const createButton = ".heading-actions button";

const steps: GuideStep[] = [
  { id: "plano", to: "/plano", area: "Plano de hoje", title: "Plano de hoje", targets: [".stats-grid .stat", ".stats-grid"], region: [".stats-grid"],
    text: "O Plano resume o serviço do dia: tarefas, produção, descongelações e número de pessoas. Toque num cartão para abrir a área correspondente e nas próximas tarefas para expandir os detalhes. Enquanto não houver tarefas, o resumo fica vazio: comece por criar uma em Tarefas diárias." },
  { id: "pessoas", to: "/plano", area: "Plano de hoje", title: "Pessoas por dia", targets: [".stats-grid label.stat", ".upcoming-title", ".stats-grid"], region: [".stats-grid", ".upcoming-title"], only: "managers", question: "Como definir o número de pessoas?",
    text: "Use as setas da data entre Próximas tarefas e Ver todas para escolher o dia. Edite Número de pessoas no cartão de topo para esse dia. Ao criar uma tarefa com ficha, confirme que pretende assumir esse número; as tarefas anteriores mantêm o número que tinham." },
  { id: "tarefas", to: "/tarefas", area: "Tarefas diárias", title: "Criar tarefas", targets: [createButton, ".page-heading"], region: [".page-heading", ".toolbar"], tryIt: true, only: "creators", question: "Como criar uma tarefa?",
    text: "Em Nova tarefa, indique o nome, a data, o turno, a secção, o tipo e, quando necessário, a ficha técnica associada. No navegador, o microfone de cada campo permite ditar; na app instalada, use o microfone central das abas. Reveja sempre o texto antes de guardar. Entremetier, Saucier, Garde-manger e Staff só consultam as tarefas que lhes são destinadas." },
  { id: "voz", to: "/tarefas", area: "Tarefas diárias", title: "Inserção por voz", targets: [".installed-app .voice-command", createButton, ".page-heading"], region: ["html:not(.mise-installed) .page-heading"], tryIt: true, only: "creators", question: "Como ditar uma tarefa?",
    text: "Pode ditar em português de Portugal em vez de escrever. No navegador, abra Nova tarefa e toque no microfone ao lado de cada campo. Na app instalada, use o microfone central das abas e diga, por exemplo, «nova tarefa, nome, cortar legumes». A voz depende da permissão do microfone neste aparelho. Reveja sempre a transcrição antes de guardar." },
  { id: "fichas", to: "/fichas", area: "Fichas técnicas", title: "Fichas técnicas", targets: [createButton, ".recipe-grid", ".page-heading"], region: [".page-heading", ".toolbar", ".recipe-grid"], tryIt: true, only: "creators", question: "Como criar uma ficha técnica?",
    text: "Nova ficha é a única forma de criar fichas: indique o rendimento base, os ingredientes, as quantidades, as unidades de utilização e o modo de preparação. Nas regras de cada produto, defina a compra, o conteúdo da embalagem, o fornecedor e os alérgenos, sem inventar conversões. Toque numa ficha existente para expandir os detalhes. Sem fichas, comece por criar a primeira." },
  { id: "tarefas-consulta", to: "/tarefas", area: "Tarefas diárias", title: "Consultar tarefas", targets: [".toolbar", ".page-heading"], region: [".page-heading", ".toolbar"], only: "readers", question: "Como consultar as minhas tarefas?",
    text: "Aqui consulta as tarefas destinadas à sua secção, por data e turno. Toque numa tarefa para ver os detalhes e os ingredientes. Este perfil só consulta: criar e alterar tarefas cabe ao Admin, ao Sous-Chef e ao Chef de Pâtisserie." },
  { id: "fichas-consulta", to: "/fichas", area: "Fichas técnicas", title: "Consultar fichas técnicas", targets: [".recipe-grid", ".page-heading"], only: "readers", question: "Como consultar uma ficha técnica?",
    text: "Aqui consulta as fichas técnicas ligadas às suas tarefas: rendimento, ingredientes, quantidades, modo de preparação e alérgenos. Toque numa ficha para expandir os detalhes e imprimir. Este perfil só consulta; as fichas são criadas e alteradas por quem gere a cozinha." },
  { id: "anexos", to: "/fichas", area: "Fichas técnicas", title: "Preencher a ficha com um ficheiro", targets: [createButton, ".page-heading"], region: [".page-heading"], tryIt: true, only: "creators", question: "Como preencher uma ficha a partir de um ficheiro?",
    text: "Dentro de Nova ficha, em Anexos, junte um PDF ou Excel e escolha Preencher a ficha. A Mise preenche apenas os campos vazios e não repete ingredientes. Reveja os dados e escolha as unidades em falta: nada é guardado antes de carregar em guardar. Os anexos ficam neste aparelho." },
  { id: "mise", to: "/mise", area: "Mise-en-place", title: "Mise-en-place", targets: [".week-days", ".page-heading"], region: [".toolbar", ".week-days"],
    text: "Escolha a semana e o dia: a data de produção acompanha o dia escolhido. Cada tarefa com ficha mostra os ingredientes necessários, calculados pelo rendimento da ficha e pelo número de pessoas confirmado. A ficha associa-se na própria tarefa, em Tarefas diárias. As unidades de utilização mantêm-se e os alérgenos não aparecem aqui." },
  { id: "mise-ficha", to: "/mise", area: "Mise-en-place", title: "Associar uma ficha", targets: [".mise-task", ".week-days", ".page-heading"], only: "creators", question: "Como associar uma ficha ao mise-en-place?",
    text: "A ficha associa-se na própria tarefa: em Tarefas diárias, abra Nova tarefa, escolha o tipo (Produção, Descongelação ou Preparação), a data e o turno, e selecione a ficha técnica. A tarefa passa a aparecer aqui, no seu dia, com os ingredientes e as quantidades da ficha. Se o dia estiver vazio, crie primeiro uma tarefa com ficha." },
  { id: "compras", to: "/compras", area: "Compras", title: "Lista de compras", targets: [".people-strip", ".toolbar"], region: [".toolbar", ".people-strip", ".table-wrap"], only: "managers", question: "Como é calculada a lista de compras?",
    text: "Escolha a semana. A lista junta os ingredientes das tarefas com ficha, sem água, segundo as fichas técnicas e o número de pessoas. A necessidade real aparece separada da quantidade a comprar: cada produto tem unidade, embalagem e arredondamento próprios. Nenhum produto é marcado como comprado." },
  { id: "imprimir", to: "/compras", area: "Compras", title: "Imprimir e inserir faturas", targets: [".heading-actions"], region: [".page-heading"], only: "managers", question: "Como imprimir a lista e inserir uma fatura?",
    text: "Imprimir lista pergunta se quer a lista completa simples ou dividida por fornecedores e abre a janela de impressão, onde também pode guardar em PDF. Em Inserir fatura, importe um PDF ou imagem, associe os produtos ao catálogo e reveja quantidades, preços e unidades: só depois de guardar entram no Stock. Reiniciar lista arquiva os totais sem apagar tarefas nem movimentos." },
  { id: "stock", to: "/inventario", area: "Stock", title: "Stock", targets: [".table-wrap", ".heading-actions"], region: [".page-heading", ".table-wrap"], only: "managers", question: "Como entra e sai o stock?",
    text: "O catálogo vem das fichas técnicas. O stock soma entradas por fatura, consumos, desperdícios e contagens físicas, na unidade de compra. Concluir uma tarefa regista o consumo dos ingredientes da ficha; reabrir cria o movimento inverso. Em cada produto pode registar desperdício, fazer a contagem física e consultar o histórico, que nunca é apagado. Criar inventário mostra uma pré-visualização antes do PDF." },
  { id: "equipa", to: "/plano", area: "Equipa e acesso", title: "Equipa e acesso", targets: [".team-button"], only: "admin",
    text: "Em Equipa, só o Admin gera e renova as palavras-passe da brigada, válidas e visíveis durante 7 dias. O Sous-Chef entra por nome de utilizador; as restantes secções entram com secção e palavra-passe. Os perfis não têm acesso a Compras nem Stock. Os dados da cozinha sincronizam entre aparelhos; sem conta, a experiência é apenas de leitura." },
];

/** Steps the signed-in profile can actually follow: no area it cannot open, no control it does not have. */
export function guideSteps(section: string | null, admin: boolean): GuideStep[] {
  return steps.filter((step) => {
    if (step.only === "managers") return !section;
    if (step.only === "creators") return !section || creatorProfiles.includes(section);
    if (step.only === "admin") return admin;
    if (step.only === "readers") return !!section && !creatorProfiles.includes(section);
    return true;
  });
}
export function guideAreas(items: GuideStep[]): string[] {
  return [...new Set(items.map((step) => step.area))];
}
export function areaStart(items: GuideStep[], area: string): number {
  return Math.max(0, items.findIndex((step) => step.area === area));
}
/** First step of the tab the user opened, or -1 when the guide has nothing for it. */
export function pathStart(items: GuideStep[], pathname: string): number {
  return items.findIndex((step) => step.to === pathname);
}
export function guidePending(metadata: Record<string, unknown> | undefined) {
  return metadata?.["mise_guide_pending"] !== false;
}

export const AUTO_SECONDS = 5;
export const AUTO_CHOICES = [5, 10, 15, 20] as const;

export type Box = { top: number; left: number; width: number; height: number };
/** Smallest box around every visible rectangle, with breathing room; null when nothing is on screen. */
export function unionBox(rects: Box[], pad = 8): Box | null {
  const seen = rects.filter((rect) => rect.width > 0 && rect.height > 0);
  if (!seen.length) return null;
  const top = Math.min(...seen.map((rect) => rect.top));
  const left = Math.min(...seen.map((rect) => rect.left));
  const bottom = Math.max(...seen.map((rect) => rect.top + rect.height));
  const right = Math.max(...seen.map((rect) => rect.left + rect.width));
  return { top: Math.round(top - pad), left: Math.round(left - pad), width: Math.round(right - left + pad * 2), height: Math.round(bottom - top + pad * 2) };
}

export type GuideState = {
  open: boolean;
  mode: "menu" | "tour";
  index: number;
  area: string;
  auto: boolean;
  paused: boolean;
  collapsed: boolean;
  trying: boolean;
  /** Seconds each step stays on screen in the automatic presentation. */
  seconds: number;
  /** Milliseconds left in the current step; frozen while paused. */
  remaining: number;
  /** Route the guide itself asked for; a different route means the user changed tab. */
  pendingPath: string | null;
  /** Account that already got its automatic first opening in this page load. */
  greeted: string | null;
};
export const closedGuide: GuideState = { open: false, mode: "menu", index: 0, area: "", auto: false, paused: false, collapsed: false, trying: false, seconds: AUTO_SECONDS, remaining: AUTO_SECONDS * 1000, pendingPath: null, greeted: null };

// The shell remounts on every tab change, so the guide's progress lives outside React.
// Only browser events write here; the server always renders the closed snapshot.
let state = closedGuide;
const listeners = new Set<() => void>();
export const guideStore = {
  get: () => state,
  server: () => closedGuide,
  set(patch: Partial<GuideState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  reset() { state = closedGuide; listeners.forEach((listener) => listener()); },
};


/** Keeps the tooltip inside the usable viewport and chooses a side without covering its target. */
export function tourPlacement(target: Box, panel: { width: number; height: number }, viewport: Box, mobile: boolean) {
  const gap = 16, margin = 16;
  const minX = viewport.left + margin, minY = viewport.top + margin;
  const maxX = viewport.left + viewport.width - panel.width - margin;
  const maxY = viewport.top + viewport.height - panel.height - margin;
  const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, Math.max(min, max)));
  const candidates = [
    { side: "bottom", left: target.left + (target.width - panel.width) / 2, top: target.top + target.height + gap },
    { side: "top", left: target.left + (target.width - panel.width) / 2, top: target.top - panel.height - gap },
    ...mobile ? [] : [
      { side: "right", left: target.left + target.width + gap, top: target.top + (target.height - panel.height) / 2 },
      { side: "left", left: target.left - panel.width - gap, top: target.top + (target.height - panel.height) / 2 },
    ],
  ];
  const overlap = (c: { left: number; top: number }) => {
    const x = clamp(c.left, minX, maxX), y = clamp(c.top, minY, maxY);
    return Math.max(0, Math.min(x + panel.width, target.left + target.width) - Math.max(x, target.left))
      * Math.max(0, Math.min(y + panel.height, target.top + target.height) - Math.max(y, target.top));
  };
  const chosen = candidates.find(c => c.left >= minX && c.left <= maxX && c.top >= minY && c.top <= maxY)
    ?? candidates.reduce((best, c) => overlap(c) < overlap(best) ? c : best, candidates[0]!);
  const left = clamp(chosen.left, minX, maxX), top = clamp(chosen.top, minY, maxY);
  const vertical = chosen.side === "top" || chosen.side === "bottom";
  return { left, top, side: chosen.side, arrow: vertical
    ? clamp(target.left + target.width / 2 - left, 20, panel.width - 20)
    : clamp(target.top + target.height / 2 - top, 20, panel.height - 20) };
}

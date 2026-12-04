export type VoiceField = { label: string; words: string[] };
export type VoicePage = {
  to: "/plano" | "/tarefas" | "/fichas" | "/mise" | "/compras" | "/inventario";
  label: string;
  words: string[];
  opener?: string;
  fields: VoiceField[];
};

export const voicePages: VoicePage[] = [
  { to: "/plano", label: "Plano de hoje", words: ["plano", "hoje"], fields: [] },
  {
    to: "/tarefas",
    label: "Tarefas diárias",
    words: ["tarefa", "tarefas"],
    opener: "Nova tarefa",
    fields: [
      { label: "Nome da tarefa", words: ["nome", "descricao", "titulo"] },
      { label: "Notas (opcional)", words: ["nota", "notas", "observacao", "observacoes"] },
      { label: "Número de pessoas", words: ["pessoas"] },
    ],
  },
  {
    to: "/fichas",
    label: "Fichas técnicas",
    words: ["ficha", "fichas", "receita", "receitas"],
    opener: "Nova ficha",
    fields: [
      { label: "Nome da ficha", words: ["nome", "titulo"] },
      { label: "Categoria", words: ["categoria"] },
      { label: "Rendimento / base de pessoas", words: ["rendimento", "pessoas"] },
      { label: "Instruções de preparação", words: ["instrucao", "instrucoes", "preparacao", "descricao"] },
      { label: "Notas", words: ["nota", "notas", "observacao", "observacoes"] },
    ],
  },
  { to: "/mise", label: "Mise-en-place", words: ["mise", "mise-en-place", "misenplace"], fields: [] },
  { to: "/compras", label: "Compras", words: ["compra", "compras"], fields: [] },
  { to: "/inventario", label: "Inventário", words: ["inventario", "inventário", "stock"], fields: [] },
];

export type ParsedCommand = {
  transcript: string;
  page: VoicePage | null;
  pageAmbiguous: boolean;
  field: VoiceField | null;
  fieldAmbiguous: boolean;
  value: string;
  create: boolean;
};

const fold = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const words = (s: string) => fold(s).split(/[^a-z0-9-]+/).filter(Boolean);

function matches<T extends { words: string[] }>(text: string, items: T[]) {
  const set = new Set(words(text));
  return items.filter((item) => item.words.some((w) => set.has(w)));
}

export function parseVoiceCommand(transcript: string): ParsedCommand {
  const text = transcript.trim();
  let value = "";
  let target = text;
  let fieldPhrase = "";
  const quoted = text.match(/["“”«»‘’']([^"“”«»‘’']+)["“”«»‘’']/);
  const action = /\b(?:inserir|insere|insira|escrever|escreve|escreva|colocar|coloca|coloque|adicionar|adiciona|adicione|p[oô]r|p[oõ]e)\b/i;
  const split = text.search(action);
  if (split >= 0) {
    target = text.slice(0, split);
    const rest = text.slice(split).replace(action, "").trim();
    if (quoted) {
      value = (quoted[1] ?? "").trim();
      fieldPhrase = rest.slice(rest.indexOf(quoted[0]) + quoted[0].length);
    } else {
      const m = rest.match(/^(.+?)\s+(?:no|na|nos|nas|em)\s+(?:campo\s+(?:de\s+|da\s+|do\s+)?)?(.+)$/i);
      if (m) {
        value = (m[1] ?? "").trim();
        fieldPhrase = m[2] ?? "";
      } else value = rest;
    }
  } else if (quoted) value = (quoted[1] ?? "").trim();
  value = value.replace(/[.,;!?]+$/, "").trim();

  const pageText = target.trim() ? target : text;
  let pages = matches(pageText, voicePages);
  if (pages.length > 1) {
    const mise = pages.find((p) => p.to === "/mise");
    if (mise && /mise/.test(fold(pageText))) pages = [mise];
  }
  const page = pages.length === 1 ? (pages[0] ?? null) : null;
  let fields: VoiceField[] = [];
  if (page && fieldPhrase) fields = matches(fieldPhrase, page.fields);
  return {
    transcript: text,
    page,
    pageAmbiguous: pages.length !== 1,
    field: fields.length === 1 ? (fields[0] ?? null) : null,
    fieldAmbiguous: !!page && page.fields.length > 0 && !!value && fields.length !== 1,
    value,
    create: /\b(nova|novo|criar|cria|crie|abrir nova|adicionar)\b/.test(fold(pageText)),
  };
}

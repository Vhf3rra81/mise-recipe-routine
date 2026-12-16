import { setTaskCompleted } from "./movements";
import { useTranslation } from "./use-language";
import { useEffect, useRef, useState } from "react";
import { Plus, Clock, ChevronDown, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useMise } from "./store";
import { today, formatDate, decimal, sections, taskIngredients, exactQuantity, recipeUnitLabel, withDailyPeople, type Task } from "./domain";
import { Shell, PageHeading, Empty, Modal, Field, Actions, ConfirmDelete } from "./shared";
import type { Snapshot } from "./sync-model";
import { useAuthSection } from "./auth";
const DRAFT_KEY = "mise-task-draft";
function blank(date: string): Task {
  return {
    id: crypto.randomUUID(),
    name: "",
    date,
    shift: "Manhã",
    section: "Garde-manger",
    time: "",
    type: "Produção",
    notes: "",
    recipeId: "",
    people: "",
  };
}
export function Tasks() {
  const tr = useTranslation();
  const { data, save, notify, capture, scope } = useMise();
  // The Chef de Pâtisserie adds tasks only to its own section.
  const ownSection = useAuthSection() === "Patisserie" ? "Patisserie" : null;
  const draftKey = `${DRAFT_KEY}:${scope ?? 'trial'}`;
  const draftBase = useRef<Snapshot | undefined>(undefined);
  const draftScope = useRef(draftKey);
  function startDraft(task: Task) {
    draftScope.current = draftKey;
    draftBase.current = capture?.();
    if (draftBase.current) sessionStorage.setItem(`${draftKey}-base`, JSON.stringify(draftBase.current));
    setDraft(task);
  }
  const [date, setDate] = useState(today);
  const [shift, setShift] = useState("Manhã");
  const [section, setSection] = useState("Todas");
  const [draft, setDraft] = useState<Task | null>(null);
  // O rascunho sobrevive à mudança de aba e volta a abrir ao regressar.
  useEffect(() => {
    setDraft(null);
    draftBase.current = undefined;
    const saved = sessionStorage.getItem(draftKey);
    if (saved) {
      try {
        setDraft(JSON.parse(saved) as Task);
        draftScope.current = draftKey;
        const base = sessionStorage.getItem(`${draftKey}-base`);
        draftBase.current = base ? JSON.parse(base) as Snapshot : capture?.();
      } catch {
        sessionStorage.removeItem(draftKey);
      }
    }
  }, [draftKey]);
  useEffect(() => {
    if (draft && draftScope.current === draftKey) sessionStorage.setItem(draftKey, JSON.stringify(draft));
  }, [draft, draftKey]);
  const [expanded, setExpanded] = useState("");
  const [remove, setRemove] = useState<Task | null>(null);
  const removeBase = useRef<Snapshot | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [peopleError, setPeopleError] = useState("");
  const [assumePeople, setAssumePeople] = useState(true);
  const [savingCompletion, setSavingCompletion] = useState<string | null>(null);
  async function complete(taskId: string, completed: boolean) {
    setSavingCompletion(taskId);
    try {
      const ok = await save((d) => setTaskCompleted(d, taskId, completed));
      if (ok) notify(completed ? "Tarefa concluída." : "Tarefa marcada como pendente.");
    } finally {
      setSavingCompletion(null);
    }
  }
  function close() {
    sessionStorage.removeItem(draftKey);
    sessionStorage.removeItem(`${draftKey}-base`);
    draftBase.current = undefined;
    setDraft(null);
    setPeopleError("");
  }
  const filtered = data.tasks.filter(
    (t) => t.date === date && t.shift === shift &&
      (section === "Todas" || (t.section ?? "Garde-manger") === section),
  );
  return (
    <Shell>
      <PageHeading
        eyebrow={tr("O RITMO DO SERVIÇO")}
        title={tr("Tarefas diárias")}
        description={tr("Da preparação ao serviço. Um turno de cada vez.")}
        art="tasks"
      >
        <Button
          onClick={() =>
            startDraft({ ...blank(date), section: section === "Todas" ? "Garde-manger" : section })
          }
        >
          <Plus />{tr("Nova tarefa")}</Button>
      </PageHeading>
      <div className="toolbar">
        <Field label={tr("Data")}>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={tr("Turno")}>
          <select value={shift} onChange={(e) => setShift(e.target.value)}>
            <option value="Manhã">{tr("Manhã")}</option>
            <option value="Noite">{tr("Noite")}</option>
          </select>
        </Field>
        <Field label={tr("Secção")}>
          <select value={section} onChange={(e) => setSection(e.target.value)}>
            <option value="Todas">{tr("Todas")}</option>
            {sections.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <span className="hint">
          {filtered.length}{tr(" tarefas · ")}{formatDate(date, true)}
        </span>
      </div>
      {["Manhã", "Noite"]
        .filter((s) => shift === s)
        .map((s) => (
          <section className="section-block" key={s}>
            <div className="section-title">
              <h2>
                {s === "Manhã" ? (
                  <Sun className="inline mr-2" size={18} />
                ) : (
                  <Moon className="inline mr-2" size={18} />
                )}{tr("Turno da ")}{tr(s).toLowerCase()}
              </h2>
              <span>{filtered.filter((t) => t.shift === s).length}{tr(" tarefas")}</span>
            </div>
            {!filtered.some((t) => t.shift === s) ? (
              <Empty
                title={tr("Um turno por preparar")}
                text={tr("Adicione a primeira tarefa para organizar este turno.")}
              />
            ) : (
              filtered
                .filter((t) => t.shift === s)
                .sort((a, b) => a.time.localeCompare(b.time))
                .map((t) => (
                  <div className="item" key={t.id}>
                    <div className="item-header">
                      <Button
                        className="item-toggle"
                        variant="ghost"
                        aria-expanded={expanded === t.id}
                        onClick={() => setExpanded(expanded === t.id ? "" : t.id)}
                      >
                        <Clock />
                        <div>
                          <span className="item-name">{t.name}</span>
                          <span className="item-meta">
                            {t.section ? `${t.section} · ` : ""}{tr(t.type)}
                            {t.completed ? tr(" · Concluída") : ""}
                          </span>
                        </div>
                        <ChevronDown />
                      </Button>
                      <Actions edit={() => startDraft({ ...t })} remove={() => { removeBase.current = capture?.(); setRemove(t); }} />
                    </div>
                    {expanded === t.id && (
                      <div className="item-detail">
                        <p>
                          {formatDate(t.date, true)} · {tr(t.shift)}
                          {t.section ? ` · ${t.section}` : ""} · {tr(t.type)}
                        </p>
                        {t.recipeId && (
                          <p>{tr("Ficha:")}{" "}
                            {data.recipes.find((r) => r.id === t.recipeId)?.name ||
                              tr("ficha eliminada")}</p>
                        )}
                        {t.recipeId && <ul className="mise-ingredients">
                          {taskIngredients(data, t)?.rows.map((row, index) => <li key={index}>
                            <span>{row.product}</span>
                            <strong>{row.amount !== null ? `${exactQuantity(row.amount)} ${recipeUnitLabel(row.unit)}` : tr("por definir")}</strong>
                          </li>)}
                        </ul>}
                        <p>{t.notes || tr("Sem notas adicionais.")}</p>
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                          <Checkbox
                            checked={t.completed === true}
                            disabled={savingCompletion !== null}
                            aria-label={tr("Concluída: {0}", [t.name])}
                            title={t.completed ? tr("Marcar como pendente") : tr("Marcar como concluída")}
                            onCheckedChange={(checked) => void complete(t.id, checked === true)}
                          />
                          {t.completed ? tr("Concluída") : tr("Marcar como concluída")}
                        </label>
                      </div>
                    )}
                  </div>
                ))
            )}
          </section>
        ))}
      <Modal
        open={!!draft}
        onClose={close}
        title={data.tasks.some((t) => t.id === draft?.id) ? tr("Editar tarefa") : tr("Nova tarefa")}
        description={tr("Registe a preparação e os horários do turno.")}
        keepTabs
      >
        {draft && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const existing = data.tasks.some((task) => task.id === draft.id);
              const needsPeople = existing && draft.recipeId && !Number.isInteger(decimal(draft.people ?? "") ?? 0.5);
              const savedDraft = (!existing && assumePeople) || needsPeople ? withDailyPeople(data, draft) : draft;
              if (!existing && !assumePeople && draft.recipeId) {
                setPeopleError(tr("Confirme o número de pessoas do plano diário."));
                return;
              }
              if (savedDraft.recipeId && !Number.isInteger(decimal(savedDraft.people ?? "") ?? 0.5)) {
                setPeopleError(tr("Introduza um número inteiro de pessoas superior a zero."));
                return;
              }
              setPeopleError("");
              setBusy(true);
              const ok = await save((d) => ({
                ...d,
                tasks: [...d.tasks.filter((t) => t.id !== draft.id), savedDraft],
              }), [], draftBase.current);
              setBusy(false);
              if (ok) close();
            }}
          >
            <Field label={tr("Ficha técnica (opcional)")}>
              <select
                value={draft.recipeId ?? ""}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    recipeId: e.target.value,
                  });
                }}
              >
                <option value="">{tr("Sem ficha técnica")}</option>
                {data.recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </Field>
            {!data.tasks.some((task) => task.id === draft.id) && <label className="flex min-h-11 items-center gap-2 text-sm">
              <Checkbox checked={assumePeople} onCheckedChange={(checked) => setAssumePeople(checked === true)} />
              {tr("Assumir {0} pessoas do plano diário", [data.people[draft.date] || "—"])}
            </label>}
            {peopleError && (
              <p className="warning" role="alert">
                {peopleError}
              </p>
            )}
            <Field label={tr("Nome da tarefa")}>
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <div className="form-grid">
              <Field label={tr("Data")}>
                <input
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </Field>
              <Field label={tr("Turno")}>
                <select
                  value={draft.shift}
                  onChange={(e) => setDraft({ ...draft, shift: e.target.value })}
                >
                  <option value="Manhã">{tr("Manhã")}</option>
                  <option value="Noite">{tr("Noite")}</option>
                </select>
              </Field>
              <Field label={tr("Secção")}>
                <select
                  value={ownSection ?? draft.section ?? "Garde-manger"}
                  onChange={(e) => setDraft({ ...draft, section: e.target.value })}
                >
                  {(ownSection ? [ownSection] : sections).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label={tr("Tipo")}>
                <select
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value })}
                >
                  <option value="Produção">{tr("Produção")}</option>
                  <option value="Descongelação">{tr("Descongelação")}</option>
                  <option value="Preparação">{tr("Preparação")}</option>
                </select>
              </Field>
            </div>
            <Field label={tr("Notas (opcional)")}>
              <textarea
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </Field>
            <div className="form-actions">
              <Button type="button" variant="outline" onClick={close}>{tr("Cancelar")}</Button>
              <Button disabled={busy}>{busy ? tr("A guardar…") : tr("Guardar tarefa")}</Button>
            </div>
          </form>
        )}
      </Modal>
      <ConfirmDelete
        open={!!remove}
        onClose={() => setRemove(null)}
        text={tr("Eliminar “{0}”? Esta ação não pode ser desfeita.", [remove?.name])}
        onConfirm={() => {
          if (remove)
            void save((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== remove.id) }), [], removeBase.current).then(
              (ok) => {
                if (ok) {
                  setRemove(null);
                  notify("Tarefa eliminada.");
                }
              },
            );
        }}
      />
    </Shell>
  );
}

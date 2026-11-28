import { useState } from "react";
import { Plus, Clock, ChevronDown, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise } from "./store";
import { today, formatDate, type Task } from "./domain";
import { Shell, PageHeading, Empty, Modal, Field, Actions, ConfirmDelete } from "./shared";
function blank(date: string): Task {
  return {
    id: crypto.randomUUID(),
    name: "",
    date,
    shift: "Manhã",
    time: "",
    type: "Produção",
    notes: "",
  };
}
export function Tasks() {
  const { data, save, notify } = useMise();
  const [date, setDate] = useState(today);
  const [shift, setShift] = useState("Todos");
  const [draft, setDraft] = useState<Task | null>(null);
  const [expanded, setExpanded] = useState("");
  const [remove, setRemove] = useState<Task | null>(null);
  const [busy, setBusy] = useState(false);
  function close() {
    setDraft(null);
  }
  const filtered = data.tasks.filter(
    (t) => t.date === date && (shift === "Todos" || t.shift === shift),
  );
  return (
    <Shell>
      <PageHeading
        eyebrow="O RITMO DO SERVIÇO"
        title="Tarefas diárias"
        description="Da preparação ao serviço. Um turno de cada vez."
        art="tasks"
      >
        <Button onClick={() => setDraft(blank(date))}>
          <Plus />
          Nova tarefa
        </Button>
      </PageHeading>
      <div className="toolbar">
        <Field label="Data">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Turno">
          <select value={shift} onChange={(e) => setShift(e.target.value)}>
            <option>Todos</option>
            <option>Manhã</option>
            <option>Noite</option>
          </select>
        </Field>
        <span className="hint">
          {filtered.length} tarefas · {formatDate(date, true)}
        </span>
      </div>
      {["Manhã", "Noite"]
        .filter((s) => shift === "Todos" || shift === s)
        .map((s) => (
          <section className="section-block" key={s}>
            <div className="section-title">
              <h2>
                {s === "Manhã" ? (
                  <Sun className="inline mr-2" size={18} />
                ) : (
                  <Moon className="inline mr-2" size={18} />
                )}
                Turno da {s.toLowerCase()}
              </h2>
              <span>{filtered.filter((t) => t.shift === s).length} tarefas</span>
            </div>
            {!filtered.some((t) => t.shift === s) ? (
              <Empty
                title="Um turno por preparar"
                text="Adicione a primeira tarefa para organizar este turno."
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
                            {t.time || "Hora por definir"} · {t.type}
                          </span>
                        </div>
                        <ChevronDown />
                      </Button>
                      <Actions edit={() => setDraft({ ...t })} remove={() => setRemove(t)} />
                    </div>
                    {expanded === t.id && (
                      <div className="item-detail">
                        <p>
                          {formatDate(t.date, true)} · {t.shift} · {t.type}
                        </p>
                        <p>
                          Hora de {t.type.toLowerCase()}: {t.time || "por definir"}
                        </p>
                        <p>{t.notes || "Sem notas adicionais."}</p>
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
        title={data.tasks.some((t) => t.id === draft?.id) ? "Editar tarefa" : "Nova tarefa"}
        description="Registe a preparação e os horários do turno."
      >
        {draft && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const ok = await save((d) => ({
                ...d,
                tasks: [...d.tasks.filter((t) => t.id !== draft.id), draft],
              }));
              setBusy(false);
              if (ok) close();
            }}
          >
            <Field label="Nome da tarefa">
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <div className="form-grid">
              <Field label="Data">
                <input
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </Field>
              <Field label="Turno">
                <select
                  value={draft.shift}
                  onChange={(e) => setDraft({ ...draft, shift: e.target.value })}
                >
                  <option>Manhã</option>
                  <option>Noite</option>
                </select>
              </Field>
              <Field label="Tipo">
                <select
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value })}
                >
                  <option>Produção</option>
                  <option>Descongelação</option>
                  <option>Preparação</option>
                </select>
              </Field>
              <Field label={`Hora de ${draft.type.toLowerCase()}`}>
                <input
                  required
                  type="time"
                  value={draft.time}
                  onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Notas (opcional)">
              <textarea
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </Field>
            <div className="form-actions">
              <Button type="button" variant="outline" onClick={close}>
                Cancelar
              </Button>
              <Button disabled={busy}>{busy ? "A guardar…" : "Guardar tarefa"}</Button>
            </div>
          </form>
        )}
      </Modal>
      <ConfirmDelete
        open={!!remove}
        onClose={() => setRemove(null)}
        text={`Eliminar “${remove?.name}”? Esta ação não pode ser desfeita.`}
        onConfirm={() => {
          if (remove)
            void save((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== remove.id) })).then(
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

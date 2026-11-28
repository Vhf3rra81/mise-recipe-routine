import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CookingPot,
  Users,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  today,
  monday,
  addDays,
  days,
  formatDate,
  decimal,
  type Production,
  type Recipe,
} from "./domain";
import { useMise } from "./store";
import { Shell, PageHeading, Empty, Modal, Field, Actions, ConfirmDelete } from "./shared";
import { RecipeEditor, RecipeDetails, newRecipe } from "./recipes";
export function WeekNav({ week, setWeek }: { week: string; setWeek: (w: string) => void }) {
  return (
    <div className="week-nav">
      <Button
        variant="outline"
        size="icon"
        aria-label="Semana anterior"
        title="Semana anterior"
        onClick={() => setWeek(addDays(week, -7))}
      >
        <ChevronLeft />
      </Button>
      <span>
        {formatDate(week)} — {formatDate(addDays(week, 6), true)}
      </span>
      <Button
        variant="outline"
        size="icon"
        aria-label="Semana seguinte"
        title="Semana seguinte"
        onClick={() => setWeek(addDays(week, 7))}
      >
        <ChevronRight />
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setWeek(monday(today()))}>
        Esta semana
      </Button>
    </div>
  );
}
function blank(date: string): Production {
  return {
    id: crypto.randomUUID(),
    name: "",
    date,
    type: "Produção",
    time: "",
    thawTime: "",
    notes: "",
    recipeId: "",
  };
}
export function Planning() {
  const { data, save } = useMise();
  const [week, setWeek] = useState(() => monday(today()));
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const date = addDays(week, day);
  const [draft, setDraft] = useState<Production | null>(null);
  const [recipeDraft, setRecipeDraft] = useState<Recipe | null>(null);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState("");
  const [remove, setRemove] = useState<Production | null>(null);
  const [peopleDraft, setPeopleDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const list = data.productions.filter((p) => p.date === date);
  const associated = data.recipes.find((r) => r.id === draft?.recipeId);
  function changeWeek(w: string) {
    setWeek(w);
    setPeopleDraft(null);
    setError("");
  }
  return (
    <Shell>
      <PageHeading
        eyebrow="A SEMANA BEM PREPARADA"
        title="Mise-en-place"
        description="Planeie a produção. Dê a cada dia a sua preparação."
        art="mise"
      >
        <Button onClick={() => setDraft(blank(date))}>
          <Plus />
          Adicionar ao mise-en-place
        </Button>
      </PageHeading>
      <div className="toolbar">
        <WeekNav week={week} setWeek={changeWeek} />
      </div>
      <div className="week-days" aria-label="Dia da semana">
        {days.map((d, i) => (
          <Button
            key={d}
            variant={i === day ? "default" : "outline"}
            onClick={() => {
              setDay(i);
              setPeopleDraft(null);
              setError("");
            }}
            aria-pressed={i === day}
          >
            <span>{d.split("-")[0]}</span>
            <strong>{new Date(`${addDays(week, i)}T12:00:00`).getDate()}</strong>
            <span>
              {data.productions.filter((p) => p.date === addDays(week, i)).length} elementos
            </span>
          </Button>
        ))}
      </div>
      <section className="people-strip">
        <div>
          <h2>
            {days[day]} · {formatDate(date, true)}
          </h2>
          <p className="hint">Data de produção · Pessoas partilhadas com Compras</p>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const value = peopleDraft ?? data.people[date] ?? "";
            if (!decimal(value) || !Number.isInteger(decimal(value))) {
              setError("Introduza um número inteiro de pessoas superior a zero.");
              return;
            }
            setBusy(true);
            const ok = await save((d) => ({ ...d, people: { ...d.people, [date]: value } }));
            setBusy(false);
            if (ok) {
              setPeopleDraft(null);
              setError("");
            }
          }}
          className="heading-actions"
        >
          <Field label="Número de pessoas">
            <input
              required
              inputMode="numeric"
              value={peopleDraft ?? data.people[date] ?? ""}
              placeholder="Por definir"
              onChange={(e) => setPeopleDraft(e.target.value)}
            />
          </Field>
          <Button className="self-end" disabled={busy}>
            {busy ? "A guardar…" : "Guardar pessoas"}
          </Button>
        </form>
      </section>
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      <div className="section-title">
        <h2>Preparação do dia</h2>
        <span>{list.length} elementos</span>
      </div>
      {list.length ? (
        list
          .sort((a, b) => a.time.localeCompare(b.time))
          .map((p) => {
            const recipe = data.recipes.find((r) => r.id === p.recipeId);
            return (
              <div className="item" key={p.id}>
                <div className="item-header">
                  <Button
                    className="item-toggle"
                    variant="ghost"
                    aria-expanded={expanded === p.id}
                    onClick={() => setExpanded(expanded === p.id ? "" : p.id)}
                  >
                    <CookingPot />
                    <div>
                      <span className="item-name">{p.name}</span>
                      <span className="item-meta">
                        {p.type} · {p.time || "Hora por definir"} ·{" "}
                        {recipe?.name || "Ficha por associar"}
                      </span>
                    </div>
                    <ChevronDown />
                  </Button>
                  <Actions edit={() => setDraft(p)} remove={() => setRemove(p)} />
                </div>
                {expanded === p.id && (
                  <div className="item-detail">
                    <p>
                      {formatDate(p.date, true)} · <Users className="inline" size={14} />{" "}
                      {data.people[p.date] || "Número de pessoas por definir"} pessoas
                    </p>
                    <p>
                      Produção: {p.time || "por definir"} · Descongelação:{" "}
                      {p.thawTime || "não indicada"}
                    </p>
                    {recipe ? (
                      <RecipeDetails recipe={recipe} />
                    ) : (
                      <p className="warning">
                        Associe uma ficha técnica para calcular os ingredientes em Compras.
                      </p>
                    )}
                    <p>{p.notes || "Sem notas adicionais."}</p>
                  </div>
                )}
              </div>
            );
          })
      ) : (
        <Empty
          icon={CookingPot}
          title="Há espaço para preparar o dia"
          text="Adicione uma produção, descongelação ou preparação para este dia da semana."
        >
          <Button size="sm" variant="outline" onClick={() => setDraft(blank(date))}>
            <Plus />
            Adicionar elemento
          </Button>
        </Empty>
      )}
      <Modal
        open={!!draft && !recipeDraft}
        onClose={() => setDraft(null)}
        title={
          data.productions.some((p) => p.id === draft?.id)
            ? "Editar mise-en-place"
            : "Adicionar ao mise-en-place"
        }
        description="A data de produção é calculada a partir da semana e do dia selecionados."
      >
        {draft && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const ok = await save((d) => ({
                ...d,
                productions: [...d.productions.filter((p) => p.id !== draft.id), draft],
              }));
              setBusy(false);
              if (ok) setDraft(null);
            }}
          >
            <Field label="Descrição / nome">
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <div className="form-grid">
              <Field label="Dia da semana">
                <select
                  value={(new Date(`${draft.date}T12:00:00`).getDay() + 6) % 7}
                  onChange={(e) =>
                    setDraft({ ...draft, date: addDays(week, Number(e.target.value)) })
                  }
                >
                  {days.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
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
            </div>
            <p className="hint">
              Data de produção: {formatDate(draft.date, true)} ·{" "}
              {data.people[draft.date] || "Pessoas por definir"}
            </p>
            <div className="form-grid">
              <Field label="Hora de produção / preparação">
                <input
                  type="time"
                  value={draft.time}
                  onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                />
              </Field>
              <Field label="Hora de descongelação">
                <input
                  type="time"
                  value={draft.thawTime}
                  onChange={(e) => setDraft({ ...draft, thawTime: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Pesquisar ficha técnica">
              <input
                type="search"
                placeholder="Nome ou categoria"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Field>
            <Field label="Ficha técnica associada">
              <select
                value={draft.recipeId}
                onChange={(e) => setDraft({ ...draft, recipeId: e.target.value })}
              >
                <option value="">Selecionar ficha técnica</option>
                {data.recipes
                  .filter(
                    (r) =>
                      r.id === draft.recipeId ||
                      `${r.name} ${r.category}`.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                      {r.attachments.length ? " · com anexos" : ""}
                    </option>
                  ))}
              </select>
            </Field>
            {!data.recipes.length && (
              <p className="warning">
                Ainda não existem fichas. Crie ou importe uma abaixo para a associar.
              </p>
            )}
            <Button type="button" variant="outline" onClick={() => setRecipeDraft(newRecipe())}>
              <Upload />
              Criar / importar ficha
            </Button>
            {associated && (
              <div className="item-detail">
                <RecipeDetails recipe={associated} />
              </div>
            )}
            <Field label="Notas">
              <textarea
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </Field>
            <div className="form-actions">
              <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                Cancelar
              </Button>
              <Button disabled={busy}>{busy ? "A guardar…" : "Guardar elemento"}</Button>
            </div>
          </form>
        )}
      </Modal>
      {recipeDraft && (
        <RecipeEditor
          initial={recipeDraft}
          onClose={() => setRecipeDraft(null)}
          onSaved={(r) => setDraft((d) => (d ? { ...d, recipeId: r.id } : d))}
        />
      )}
      <ConfirmDelete
        open={!!remove}
        onClose={() => setRemove(null)}
        text={`Eliminar “${remove?.name}”? As compras serão recalculadas.`}
        onConfirm={() => {
          if (remove)
            void save((d) => ({
              ...d,
              productions: d.productions.filter((p) => p.id !== remove.id),
            })).then((ok) => {
              if (ok) setRemove(null);
            });
        }}
      />
      <p className="hint mt-6">
        As necessidades de ingredientes são atualizadas automaticamente em{" "}
        <Link className="text-primary underline" to="/compras">
          Compras
        </Link>
        .
      </p>
    </Shell>
  );
}

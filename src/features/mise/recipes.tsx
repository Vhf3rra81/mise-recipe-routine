import { useRef, useState, type ReactNode } from "react";
import { BookOpen, Plus, Upload, FolderOpen, ChevronDown, Download, File, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise, openFile } from "./store";
import {
  decimal,
  ingredientsFromText,
  ingredientsToText,
  normalizeIngredient,
  standardIngredientUnit,
  type Recipe,
} from "./domain";
import { Shell, PageHeading, Field, Modal, Empty, Actions, ConfirmDelete } from "./shared";
import { IngredientRows, emptyIngredient } from "./ingredient-rows";
import { ProductRules } from "./product-rules";
export const RECIPE_CATEGORIES = [
  "Saladas simples",
  "Saladas compostas",
  "Sopas",
  "Entradas frias",
  "Entradas quentes",
  "Peixe",
  "Carne",
  "Molhos",
  "Condimentos",
];
export function newRecipe(): Recipe {
  return {
    id: crypto.randomUUID(),
    name: "",
    category: "",
    yield: "",
    ingredients: [],
    instructions: "",
    notes: "",
    attachments: [],
  };
}
export function RecipeDetails({ recipe }: { recipe: Recipe }) {
  const { notify } = useMise();
  return (
    <>
      <p>
        <strong>{recipe.name}</strong> · {recipe.category || "Sem categoria"} · Base:{" "}
        {recipe.yield || "por definir"} pessoas
      </p>
      {recipe.ingredients.length > 0 ? (
        <ul>
          {recipe.ingredients.map(normalizeIngredient).map((i) => (
            <li key={i.id}>
              {i.product} —{" "}
              {standardIngredientUnit(i)
                ? `${i.quantity || "quantidade por definir"} ${i.unit}`
                : "peso em kg ou volume em L por definir"}
              {(!decimal(i.quantity) || !standardIngredientUnit(i)) && (
                <span className="text-terracotta"> · não calculável</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>
          Sem ingredientes registados. Os anexos estão disponíveis abaixo; preencha os ingredientes
          para calcular Compras.
        </p>
      )}
      {recipe.instructions && (
        <p>
          <strong>Preparação</strong>
          <br />
          {recipe.instructions}
        </p>
      )}
      {recipe.notes && <p>{recipe.notes}</p>}
      <div className="file-list">
        {recipe.attachments.map((f) => (
          <div className="file-entry" key={f.id}>
            <File size={14} />
            <span>
              {f.name} · {f.type || "formato não identificado"}
            </span>
            <Button
              variant="ghost"
              size="icon"
              title="Abrir ficheiro"
              aria-label={`Abrir ${f.name}`}
              onClick={() => void openFile(f.id, f.name, false).catch((e) => notify(e.message))}
            >
              <BookOpen />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title="Descarregar"
              aria-label={`Descarregar ${f.name}`}
              onClick={() => void openFile(f.id, f.name, true).catch((e) => notify(e.message))}
            >
              <Download />
            </Button>
          </div>
        ))}
      </div>
    </>
  );
}
export function RecipeEditor({
  initial,
  onClose,
  onSaved,
}: {
  initial: Recipe;
  onClose: () => void;
  onSaved?: (r: Recipe) => void;
}) {
  const { save, data } = useMise();
  const [draft, setDraft] = useState(initial);
  const [rules, setRules] = useState(() => data.products ?? {});
  const [text, setText] = useState(() => ingredientsToText(initial.ingredients));
  const isNew = !initial.name;
  const [ingredientRows, setIngredientRows] = useState(() =>
    initial.ingredients.length ? initial.ingredients.map(normalizeIngredient) : [emptyIngredient()],
  );
  const [files, setFiles] = useState<{ id: string; file: File }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  function attach(list: FileList | null) {
    if (!list) return;
    const additions = Array.from(list).map((file) => ({ id: crypto.randomUUID(), file }));
    setFiles((f) => [...f, ...additions]);
    setDraft((d) => ({
      ...d,
      attachments: [
        ...d.attachments,
        ...additions.map((f) => ({
          id: f.id,
          name: f.file.name,
          type: f.file.type || f.file.name.split(".").pop() || "ficheiro",
        })),
      ],
    }));
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={initial.name ? "Editar ficha técnica" : "Nova ficha técnica"}
      description="Guarde o saber da cozinha. A base de pessoas permite calcular as compras."
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const ingredients = isNew
            ? ingredientRows
                .filter((item) => item.product.trim())
                .map((item) => normalizeIngredient({ ...item, product: item.product.trim() }))
            : ingredientsFromText(text);
          if (ingredients.some((i) => !standardIngredientUnit(i))) {
            setError(
              "Use kg para sólidos e L para líquidos. Para ingredientes em unidades, indique o peso ou volume total; não é possível converter uma contagem automaticamente.",
            );
            setBusy(false);
            return;
          }
          if (draft.yield && !decimal(draft.yield)) {
            setError("Introduza uma base de pessoas superior a zero.");
            setBusy(false);
            return;
          }
          const ok = await save(
            (d) => ({
              ...d,
              products: { ...(d.products ?? {}), ...rules },
              recipes: [...d.recipes.filter((r) => r.id !== draft.id), { ...draft, ingredients }],
            }),
            files.filter((f) => draft.attachments.some((a) => a.id === f.id)),
          );
          setBusy(false);
          if (ok) {
            onSaved?.({ ...draft, ingredients });
            onClose();
          }
        }}
      >
        <Field label="Nome da ficha" voice={!isNew}>
          <input
            required
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </Field>
        <div className="form-grid">
          <Field label="Categoria" voice={!isNew}>
            <select
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            >
              <option value="">Sem categoria</option>
              {draft.category && !RECIPE_CATEGORIES.includes(draft.category) && (
                <option value={draft.category}>{draft.category}</option>
              )}
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Rendimento / base de pessoas" voice={!isNew}>
            <input
              inputMode="decimal"
              value={draft.yield}
              placeholder="Ex.: 10"
              onChange={(e) => setDraft({ ...draft, yield: e.target.value })}
            />
          </Field>
        </div>
        {error && (
          <p className="warning" role="alert">
            {error}
          </p>
        )}
        <div className="section-title">
          <h2>Ingredientes</h2>
        </div>
        {isNew ? (
          <IngredientRows ingredients={ingredientRows} onChange={setIngredientRows} />
        ) : (
          <>
            <div className="ingredient-block">
              <Field label="Produtos">
                <textarea
                  value={text.products}
                  placeholder={"Cenoura\nAzeite"}
                  onChange={(e) => setText({ ...text, products: e.target.value })}
                />
              </Field>
              <Field label="Quantidades">
                <textarea
                  value={text.quantities}
                  inputMode="decimal"
                  placeholder={"0,5\n0,03"}
                  onChange={(e) => setText({ ...text, quantities: e.target.value })}
                />
              </Field>
              <Field label="Unidades (kg / L)">
                <textarea
                  value={text.units}
                  placeholder={"kg\nL"}
                  onChange={(e) => setText({ ...text, units: e.target.value })}
                />
              </Field>
            </div>
            <p className="hint">
              Uma linha por ingrediente: a linha 1 de Quantidades e Unidades pertence à linha 1 de
              Produtos. Escreva tudo de seguida, sem adicionar ingrediente a ingrediente.
            </p>
          </>
        )}
        {(isNew
          ? ingredientRows.filter((item) => item.product.trim())
          : ingredientsFromText(text)
        ).some((i) => !decimal(i.quantity)) && (
          <p className="warning">
            As linhas com quantidades não interpretáveis serão preservadas, mas não calculadas em
            Compras.
          </p>
        )}
        <ProductRules
          products={(isNew ? ingredientRows : ingredientsFromText(text)).map((i) => i.product)}
          rules={rules}
          onChange={setRules}
        />
        <Field label="Instruções de preparação" voice={!isNew}>
          <textarea
            value={draft.instructions}
            onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
          />
        </Field>
        <Field label="Notas" voice={!isNew}>
          <textarea
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          />
        </Field>
        <div className="section-title">
          <h2>Anexos</h2>
        </div>
        <div className="heading-actions">
          <Button type="button" variant="outline" onClick={() => input.current?.click()}>
            <Upload />
            Ficheiros
          </Button>
          <Button type="button" variant="outline" onClick={() => folder.current?.click()}>
            <FolderOpen />
            Pasta
          </Button>
        </div>
        <input hidden ref={input} type="file" multiple onChange={(e) => attach(e.target.files)} />
        <input
          hidden
          ref={folder}
          type="file"
          multiple
          {...{ webkitdirectory: "" }}
          onChange={(e) => attach(e.target.files)}
        />
        <p className="hint">
          Todos os formatos. Seleção de pastas disponível nos navegadores compatíveis. O conteúdo
          dos ficheiros não é interpretado automaticamente.
        </p>
        {draft.attachments.map((f) => (
          <div className="file-entry" key={f.id}>
            <File size={14} />
            <span>
              {f.name} · {f.type} ·{" "}
              {files.some((x) => x.id === f.id) ? "Pronto para guardar" : "Guardado"}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remover anexo ${f.name}`}
              onClick={() =>
                setDraft({ ...draft, attachments: draft.attachments.filter((a) => a.id !== f.id) })
              }
            >
              <X />
            </Button>
          </div>
        ))}
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={busy}>{busy ? "A guardar…" : "Guardar ficha"}</Button>
        </div>
      </form>
    </Modal>
  );
}
export function Recipes() {
  const { data, save, notify } = useMise();
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Recipe | null>(null);
  const [expanded, setExpanded] = useState("");
  const [remove, setRemove] = useState<Recipe | null>(null);
  const [tab, setTab] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const recipes = data.recipes.filter(
    (r) =>
      (!tab || r.category === tab) &&
      `${r.name} ${r.category}`
        .toLocaleLowerCase("pt-PT")
        .includes(search.toLocaleLowerCase("pt-PT")),
  );
  return (
    <Shell>
      <PageHeading
        eyebrow="O SABER DA COZINHA"
        title="Fichas técnicas"
        description="As suas receitas, ingredientes e documentos. Sempre à mão."
        art="recipes"
      >
        <Button onClick={() => setDraft(newRecipe())}>
          <Plus />
          Nova ficha
        </Button>
      </PageHeading>
      <div className="recipe-tabs" role="tablist" aria-label="Categorias">
        {["", ...RECIPE_CATEGORIES].map((c) => (
          <button
            key={c || "all"}
            type="button"
            role="tab"
            aria-selected={tab === c}
            className={tab === c ? "recipe-tab active" : "recipe-tab"}
            onClick={() => setTab(c)}
          >
            {c || "Todas"}
          </button>
        ))}
      </div>
      <div className="toolbar">
        <Field label="Pesquisar fichas">
          <input
            type="search"
            placeholder="Nome ou categoria…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Field>
        <span className="hint">{recipes.length} fichas técnicas</span>
      </div>
      {recipes.length ? (
        <div className="recipe-grid">
          {recipes.map((r) => (
            <div className="item" key={r.id}>
              <div className="item-header">
                <Button
                  variant="ghost"
                  className="item-toggle"
                  aria-expanded={expanded === r.id}
                  onClick={() => setExpanded(expanded === r.id ? "" : r.id)}
                >
                  <BookOpen />
                  <div>
                    <span className="item-name">{r.name}</span>
                    <span className="item-meta">
                      {r.category || "Sem categoria"} · {r.ingredients.length} ingredientes ·{" "}
                      {r.attachments.length} anexos
                    </span>
                  </div>
                  <ChevronDown />
                </Button>
                <Actions edit={() => setDraft(r)} remove={() => setRemove(r)} />
              </div>
              {expanded === r.id && (
                <div className="item-detail">
                  <RecipeDetails recipe={r} />
                  <Button variant="outline" size="sm" onClick={() => setDraft(r)}>
                    Editar ficha
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty
          icon={BookOpen}
          title={search ? "Nenhuma ficha encontrada" : "O seu receituário começa aqui"}
          text={
            search
              ? "Experimente outro nome ou categoria."
              : "Crie uma ficha para registar uma receita da sua cozinha."
          }
        />
      )}
      {draft && <RecipeEditor initial={draft} onClose={() => setDraft(null)} />}
      <ConfirmDelete
        open={!!remove}
        onClose={() => setRemove(null)}
        text={`Eliminar “${remove?.name}”? Os anexos serão retirados da ficha.`}
        onConfirm={() => {
          if (remove)
            void save((d) => ({
              ...d,
              recipes: d.recipes.filter((r) => r.id !== remove.id),
              tasks: d.tasks.map((t) => (t.recipeId === remove.id ? { ...t, recipeId: "" } : t)),
              productions: d.productions.map((p) =>
                p.recipeId === remove.id ? { ...p, recipeId: "" } : p,
              ),
            })).then((ok) => {
              if (ok) setRemove(null);
            });
        }}
      />
    </Shell>
  );
}

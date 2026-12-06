import { useTranslation } from "./use-language";
import { useRef, useState, type ReactNode } from "react";
import { BookOpen, Plus, Upload, FolderOpen, ChevronDown, Download, File, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise, openFile } from "./store";
import {
  decimal,
  ingredientsFromText,
  ingredientsToText,
  normalizeIngredient,
  recipeUnitLabel,
  standardIngredientUnit,
  ingredientCost, recipeCost, productKey, money,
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
  const tr = useTranslation();
  const { notify, data } = useMise();
  const cost = recipeCost(recipe, data.products);
  return (
    <>
      <p>
        <strong>{recipe.name}</strong> · {tr(recipe.category || "Sem categoria")}{tr(" · Base:")}{" "}
        {recipe.yield || tr("por definir")}{tr(" pessoas")}</p>
      {recipe.ingredients.length > 0 ? (
        <ul>
          {recipe.ingredients.map(normalizeIngredient).map((i) => (
            <li key={i.id}>
              {i.product} —{" "}
              {standardIngredientUnit(i)
                ? `${i.quantity || tr("quantidade por definir")} ${recipeUnitLabel(i.unit)}`
                : tr("Unidade por definir (Kg / L / Unid)")}
              {(!decimal(i.quantity) || !standardIngredientUnit(i)) && (
                <span className="text-terracotta">{tr(" · não calculável")}</span>
              )}
              {ingredientCost(i, data.products?.[productKey(i.product)]) !== null && <span className="hint"> · {money(ingredientCost(i, data.products?.[productKey(i.product)]) ?? 0)}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p>{tr("Sem ingredientes registados. Os anexos estão disponíveis abaixo; preencha os ingredientes para calcular Compras.")}</p>
      )}
      {recipe.instructions && (
        <p>
          <strong>{tr("Preparação")}</strong>
          <br />
          {recipe.instructions}
        </p>
      )}
      <p><strong>{tr("Custo total da ficha")}: </strong>{cost.total === null ? tr("Preço ou conversão por definir") : money(cost.total)}
        {cost.perPerson !== null && <> · {tr("Custo por pessoa")}: {money(cost.perPerson)}</>}
      </p>
      {recipe.notes && <p>{recipe.notes}</p>}
      <div className="file-list">
        {recipe.attachments.map((f) => (
          <div className="file-entry" key={f.id}>
            <File size={14} />
            <span>
              {f.name} · {f.type || tr("formato não identificado")}
            </span>
            <Button
              variant="ghost"
              size="icon"
              title={tr("Abrir ficheiro")}
              aria-label={tr("Abrir {0}", [f.name])}
              onClick={() => void openFile(f.id, f.name, false).catch((e) => notify(e.message))}
            >
              <BookOpen />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title={tr("Descarregar")}
              aria-label={tr("Descarregar {0}", [f.name])}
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
  const tr = useTranslation();
  const { save, data } = useMise();
  const [draft, setDraft] = useState(initial);
  const [rules, setRules] = useState(() => data.products ?? {});
  const [text, setText] = useState(() => ingredientsToText(initial.ingredients));
  const isNew = !data.recipes.some((recipe) => recipe.id === initial.id);
  const ingredientTextRows = Math.max(4, text.products.split("\n").length, text.quantities.split("\n").length, text.units.split("\n").length);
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
      title={initial.name ? tr("Editar ficha técnica") : tr("Nova ficha técnica")}
      description={tr("Guarde o saber da cozinha. A base de pessoas permite calcular as compras.")}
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
              tr("Use g, Kg, ml, L ou Unid para os ingredientes."),
            );
            setBusy(false);
            return;
          }
          if (draft.yield && !decimal(draft.yield)) {
            setError(tr("Introduza uma base de pessoas superior a zero."));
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
        <Field label={tr("Nome da ficha")} voice={!isNew}>
          <input
            required
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </Field>
        <div className="form-grid">
          <Field label={tr("Categoria")} voice={!isNew}>
            <select
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            >
              <option value="">{tr("Sem categoria")}</option>
              {draft.category && !RECIPE_CATEGORIES.includes(draft.category) && (
                <option value={draft.category}>{draft.category}</option>
              )}
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {tr(c)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("Rendimento / base de pessoas")} voice={!isNew}>
            <input
              inputMode="decimal"
              value={draft.yield}
              placeholder={tr("Ex.: 10")}
              onChange={(e) => setDraft({ ...draft, yield: e.target.value })}
            />
          </Field>
        </div>
        {error && (
          <p className="warning" role="alert">
            {tr(error)}
          </p>
        )}
        <div className="section-title">
          <h2>{tr("Ingredientes")}</h2>
        </div>
        {isNew ? (
          <IngredientRows ingredients={ingredientRows} onChange={setIngredientRows} />
        ) : (
          <>
            <div className="ingredient-block">
              <Field label={tr("Produtos")}>
                <textarea
                  value={text.products}
                  rows={ingredientTextRows}
                  enterKeyHint="enter"
                  placeholder={"Cenoura\nAzeite"}
                  onChange={(e) => setText((current) => ({ ...current, products: e.target.value }))}
                />
              </Field>
              <Field label={tr("Quantidades")}>
                <textarea
                  value={text.quantities}
                  rows={ingredientTextRows}
                  inputMode="text"
                  enterKeyHint="enter"
                  placeholder={"0,5\n0,03"}
                  onChange={(e) => setText((current) => ({ ...current, quantities: e.target.value }))}
                />
              </Field>
              <Field label={`${tr("Unidades")} (g / Kg / ml / L / Unid)`}>
                <textarea
                  value={text.units}
                  rows={ingredientTextRows}
                  enterKeyHint="enter"
                  placeholder={"Kg\nL\nUnid"}
                  onChange={(e) => setText((current) => ({ ...current, units: e.target.value }))}
                />
              </Field>
            </div>
            <p className="hint">{tr("Uma linha por ingrediente: a linha 1 de Quantidades e Unidades pertence à linha 1 de Produtos. Escreva tudo de seguida, sem adicionar ingrediente a ingrediente.")}</p>
          </>
        )}
        {(isNew
          ? ingredientRows.filter((item) => item.product.trim())
          : ingredientsFromText(text)
        ).some((i) => !decimal(i.quantity)) && (
          <p className="warning">{tr("As linhas com quantidades não interpretáveis serão preservadas, mas não calculadas em Compras.")}</p>
        )}
        <ProductRules
          products={(isNew ? ingredientRows : ingredientsFromText(text)).map((i) => i.product)}
          rules={rules}
          onChange={setRules}
        />
        <Field label={tr("Instruções de preparação")} voice={!isNew}>
          <textarea
            value={draft.instructions}
            onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
          />
        </Field>
        <Field label={tr("Notas")} voice={!isNew}>
          <textarea
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          />
        </Field>
        <div className="section-title">
          <h2>{tr("Anexos")}</h2>
        </div>
        <div className="heading-actions">
          <Button type="button" variant="outline" onClick={() => input.current?.click()}>
            <Upload />{tr("Ficheiros")}</Button>
          <Button type="button" variant="outline" onClick={() => folder.current?.click()}>
            <FolderOpen />{tr("Pasta")}</Button>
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
        <p className="hint">{tr("Todos os formatos. Seleção de pastas disponível nos navegadores compatíveis. O conteúdo dos ficheiros não é interpretado automaticamente.")}</p>
        {draft.attachments.map((f) => (
          <div className="file-entry" key={f.id}>
            <File size={14} />
            <span>
              {f.name} · {f.type} ·{" "}
              {files.some((x) => x.id === f.id) ? tr("Pronto para guardar") : tr("Guardado")}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={tr("Remover anexo {0}", [f.name])}
              onClick={() =>
                setDraft({ ...draft, attachments: draft.attachments.filter((a) => a.id !== f.id) })
              }
            >
              <X />
            </Button>
          </div>
        ))}
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>{tr("Cancelar")}</Button>
          <Button disabled={busy}>{busy ? tr("A guardar…") : tr("Guardar ficha")}</Button>
        </div>
      </form>
    </Modal>
  );
}
export function Recipes() {
  const tr = useTranslation();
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
        eyebrow={tr("O SABER DA COZINHA")}
        title={tr("Fichas técnicas")}
        description={tr("As suas receitas, ingredientes e documentos. Sempre à mão.")}
        art="recipes"
      >
        <Button onClick={() => setDraft(newRecipe())}>
          <Plus />{tr("Nova ficha")}</Button>
      </PageHeading>
      <div className="recipe-tabs" role="tablist" aria-label={tr("Categorias")}>
        {["", ...RECIPE_CATEGORIES].map((c) => (
          <button
            key={c || "all"}
            type="button"
            role="tab"
            aria-selected={tab === c}
            className={tab === c ? "recipe-tab active" : "recipe-tab"}
            onClick={() => setTab(c)}
          >
            {tr(c || "Todas")}
          </button>
        ))}
      </div>
      <div className="toolbar">
        <Field label={tr("Pesquisar fichas")}>
          <input
            type="search"
            placeholder={tr("Nome ou categoria…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Field>
        <span className="hint">{recipes.length}{tr(" fichas técnicas")}</span>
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
                      {tr(r.category || "Sem categoria")} · {r.ingredients.length}{tr(" ingredientes ·")}{" "}
                      {r.attachments.length}{tr(" anexos")}</span>
                  </div>
                  <ChevronDown />
                </Button>
                <Actions edit={() => setDraft(r)} remove={() => setRemove(r)} />
              </div>
              {expanded === r.id && (
                <div className="item-detail">
                  <RecipeDetails recipe={r} />
                  <Button variant="outline" size="sm" onClick={() => setDraft(r)}>{tr("Editar ficha")}</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty
          icon={BookOpen}
          title={search ? tr("Nenhuma ficha encontrada") : tr("O seu receituário começa aqui")}
          text={
            search
              ? tr("Experimente outro nome ou categoria.")
              : tr("Crie uma ficha para registar uma receita da sua cozinha.")
          }
        />
      )}
      {draft && <RecipeEditor initial={draft} onClose={() => setDraft(null)} />}
      <ConfirmDelete
        open={!!remove}
        onClose={() => setRemove(null)}
        text={tr("Eliminar “{0}”? Os anexos serão retirados da ficha.", [remove?.name])}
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

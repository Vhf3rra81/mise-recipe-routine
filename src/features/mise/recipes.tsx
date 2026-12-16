import { useTranslation } from "./use-language";
import { useRef, useState, type ReactNode } from "react";
import { Printer, BookOpen, Plus, Upload, FolderOpen, ChevronDown, Download, File, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise, openFile } from "./store";
import { useAuth, useAuthSection } from "./auth";
import {
  creatorProfiles,
  decimal,
  normalizeIngredient,
  recipeUnitLabel,
  standardIngredientUnit,
  ingredientCost, recipeCost, productKey, money, recipeAllergens, allergensConfirmed, allergenSymbol,
  type Recipe,
} from "./domain";
import { Shell, PageHeading, Field, Modal, Empty, Actions, ConfirmDelete } from "./shared";
import { IngredientRows, emptyIngredient } from "./ingredient-rows";
import { RecipeIngredients } from "./recipe-ingredients";
import { ProductRules, AllergenInfo } from "./product-rules";
import { usePrintSheet } from "./print-sheet";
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
export function RecipeDetails({ recipe, printing = false }: { recipe: Recipe; printing?: boolean }) {
  const tr = useTranslation();
  const { notify, data, fullSynced } = useMise();
  // Section logins never receive prices; hide every cost line for them.
  const section = useAuth().section;
  const showCost = !section;
  const cost = recipeCost(recipe, data.products);
  const allergens = recipeAllergens(recipe, data.products);
  return (
    <>
      {printing && <h1 className="font-display text-2xl mb-2">{recipe.name}</h1>}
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
              {showCost && ingredientCost(i, data.products?.[productKey(i.product)]) !== null && <span className="hint"> · {money(ingredientCost(i, data.products?.[productKey(i.product)]) ?? 0)}</span>}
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
      {showCost && <p><strong>{tr("Custo total da ficha")}: </strong>{cost.total === null ? tr("Preço ou conversão por definir") : money(cost.total)}
        {cost.perPerson !== null && <> · {tr("Custo por pessoa")}: {money(cost.perPerson)}</>}
      </p>}
      <p><strong>{tr("Alérgenos")}</strong>{!printing && <AllergenInfo />}<strong>: </strong>{allergens.length ? allergens.map((a) => <img key={a} className="allergen-symbol" src={allergenSymbol(a)} alt={tr(a)} title={tr(a)} width={28} height={28} />) : !section || allergensConfirmed(recipe, data.products, fullSynced) ? tr("Nenhum assinalado nos ingredientes") : tr("Alérgenos por confirmar")}</p>
      {recipe.notes && <p>{recipe.notes}</p>}
      {!printing && <div className="file-list">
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
      </div>}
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
  const { save, data, capture } = useMise();
  const [base] = useState(() => capture?.());
  const [draft, setDraft] = useState(initial);
  const [rules, setRules] = useState(() => data.products ?? {});
  // Purchase rules carry costs and suppliers: profiles never read them, so they do not edit them.
  const profile = useAuthSection();
  const isNew = !data.recipes.some((recipe) => recipe.id === initial.id);
  const [ingredientRows, setIngredientRows] = useState(() =>
    initial.ingredients.length ? initial.ingredients.map(normalizeIngredient) : isNew ? [emptyIngredient()] : [],
  );
  const [pendingIngredient, setPendingIngredient] = useState(emptyIngredient);
  const currentIngredients = !isNew && pendingIngredient.product.trim() ? [...ingredientRows, pendingIngredient] : ingredientRows;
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
          const ingredients = currentIngredients
                .filter((item) => item.product.trim())
                .map((item) => normalizeIngredient({ ...item, product: item.product.trim() }));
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
            base,
          );
          setBusy(false);
          if (ok) {
            onSaved?.({ ...draft, ingredients });
            onClose();
          }
        }}
      >
        <section className={!isNew ? "recipe-editor-part" : undefined}>
        {!isNew && <h2 className="recipe-editor-part-title"><span>1</span>{tr("Nome da ficha")}</h2>}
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
        </section>
        {error && (
          <p className="warning" role="alert">
            {tr(error)}
          </p>
        )}
        <section className={!isNew ? "recipe-editor-part" : undefined} aria-label={tr("Ingredientes")}>
        <div className="section-title">
          <h2 className={!isNew ? "recipe-editor-part-title" : undefined}>{!isNew && <span>2</span>}{tr("Ingredientes")}</h2>
        </div>
        {isNew ? (
          <IngredientRows ingredients={ingredientRows} onChange={setIngredientRows} />
        ) : (
          <RecipeIngredients ingredients={ingredientRows} onChange={setIngredientRows} pending={pendingIngredient} onPendingChange={setPendingIngredient} />
        )}
        {currentIngredients.filter((item) => item.product.trim()).some((i) => !decimal(i.quantity)) && (
          <p className="warning">{tr("As linhas com quantidades não interpretáveis serão preservadas, mas não calculadas em Compras.")}</p>
        )}
        </section>
        {!profile && <section className={!isNew ? "recipe-editor-part" : undefined} aria-label={tr("Regras de compra por produto")}>
        {!isNew && <h2 className="recipe-editor-part-title"><span>3</span>{tr("Regras de compra por produto")}</h2>}
        <ProductRules
          products={currentIngredients.map((i) => i.product)}
          rules={rules}
          onChange={setRules}
        />
        </section>}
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
  const { data, save, notify, capture } = useMise();
  const removeBase = useRef<ReturnType<NonNullable<typeof capture>> | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Recipe | null>(null);
  const [expanded, setExpanded] = useState("");
  const [remove, setRemove] = useState<Recipe | null>(null);
  const [tab, setTab] = useState("");
  const profile = useAuthSection();
  const canEdit = !profile || creatorProfiles.includes(profile);
  const printSheet = usePrintSheet();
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
      {printSheet.sheet}
      <PageHeading
        eyebrow={tr("O SABER DA COZINHA")}
        title={tr("Fichas técnicas")}
        description={tr("As suas receitas, ingredientes e documentos. Sempre à mão.")}
        art="recipes"
      >
        {canEdit && <Button onClick={() => setDraft(newRecipe())}>
          <Plus />{tr("Nova ficha")}</Button>}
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
                {canEdit && <Actions edit={() => setDraft(r)} remove={() => { removeBase.current = capture?.(); setRemove(r); }} />}
              </div>
              {expanded === r.id && (
                <div className="item-detail">
                  <RecipeDetails recipe={r} />
                  <div className="flex flex-wrap gap-2">
                    {canEdit && <Button variant="outline" size="sm" onClick={() => setDraft(r)}>{tr("Editar ficha")}</Button>}
                    <Button variant="outline" size="sm" onClick={() => printSheet.print(<RecipeDetails recipe={r} printing />)}><Printer />{tr("Imprimir / PDF")}</Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty
          icon={BookOpen}
          title={search ? tr("Nenhuma ficha encontrada") : canEdit ? tr("O seu receituário começa aqui") : tr("Nenhuma ficha para consultar")}
          text={
            search
              ? tr("Experimente outro nome ou categoria.")
              : canEdit
                ? tr("Crie uma ficha para registar uma receita da sua cozinha.")
                : tr("As fichas do seu perfil aparecem aqui.")
          }
        />
      )}
      {draft && canEdit && <RecipeEditor initial={draft} onClose={() => setDraft(null)} />}
      <ConfirmDelete
        open={!!remove && canEdit}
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
            }), [], removeBase.current).then((ok) => {
              if (ok) setRemove(null);
            });
        }}
      />
    </Shell>
  );
}

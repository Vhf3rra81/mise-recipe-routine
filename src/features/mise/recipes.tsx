import { useRef, useState, type ReactNode } from "react";
import { BookOpen, Plus, Upload, FolderOpen, ChevronDown, Download, File, X, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMise, openFile } from "./store";
import { decimal, type Recipe, type Ingredient } from "./domain";
import { Shell, PageHeading, Field, Modal, Empty, Actions, ConfirmDelete } from "./shared";
import { downloadRecipeFile } from "./import-file";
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
function ingredient(): Ingredient {
  return { id: crypto.randomUUID(), product: "", quantity: "", unit: "g" };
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
          {recipe.ingredients.map((i) => (
            <li key={i.id}>
              {i.product} — {i.quantity || "quantidade por definir"} {i.unit}
              {!decimal(i.quantity) && <span className="text-terracotta"> · não calculável</span>}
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
  const { save } = useMise();
  const [draft, setDraft] = useState(initial);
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
  function changeIngredient(id: string, key: keyof Ingredient, value: string) {
    setDraft((d) => ({
      ...d,
      ingredients: d.ingredients.map((i) => (i.id === id ? { ...i, [key]: value } : i)),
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
          if (draft.yield && !decimal(draft.yield)) {
            setError("Introduza uma base de pessoas superior a zero.");
            setBusy(false);
            return;
          }
          const ok = await save(
            (d) => ({ ...d, recipes: [...d.recipes.filter((r) => r.id !== draft.id), draft] }),
            files.filter((f) => draft.attachments.some((a) => a.id === f.id)),
          );
          setBusy(false);
          if (ok) {
            onSaved?.(draft);
            onClose();
          }
        }}
      >
        <Field label="Nome da ficha">
          <input
            required
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </Field>
        <div className="form-grid">
          <Field label="Categoria">
            <input
              value={draft.category}
              placeholder="Ex.: Prato principal"
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            />
          </Field>
          <Field label="Rendimento / base de pessoas">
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
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setDraft({ ...draft, ingredients: [...draft.ingredients, ingredient()] })
            }
          >
            <Plus />
            Ingrediente
          </Button>
        </div>
        {draft.ingredients.map((i) => (
          <div className="ingredient-line" key={i.id}>
            <Field label="Produto">
              <input
                required
                value={i.product}
                onChange={(e) => changeIngredient(i.id, "product", e.target.value)}
              />
            </Field>
            <Field label="Quantidade">
              <input
                value={i.quantity}
                inputMode="decimal"
                onChange={(e) => changeIngredient(i.id, "quantity", e.target.value)}
              />
            </Field>
            <Field label="Unidade">
              <input
                value={i.unit}
                list="units"
                onChange={(e) => changeIngredient(i.id, "unit", e.target.value)}
              />
            </Field>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Eliminar ingrediente"
              onClick={() =>
                setDraft({ ...draft, ingredients: draft.ingredients.filter((x) => x.id !== i.id) })
              }
            >
              <X />
            </Button>
          </div>
        ))}
        <datalist id="units">
          {["g", "kg", "ml", "l", "un", "dose", "colher"].map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
        {draft.ingredients.some((i) => !decimal(i.quantity)) && (
          <p className="warning">
            As linhas com quantidades não interpretáveis serão preservadas, mas não calculadas em
            Compras.
          </p>
        )}
        <Field label="Instruções de preparação">
          <textarea
            value={draft.instructions}
            onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
          />
        </Field>
        <Field label="Notas">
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
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [target, setTarget] = useState("new");
  const [importOpen, setImportOpen] = useState(false);
  const [webURL, setWebURL] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  async function importFiles(list: FileList | File[] | null) {
    if (!list?.length) return;
    setImporting(true);
    setImportError("");
    const files = Array.from(list).map((file) => ({ id: crypto.randomUUID(), file }));
    const ok = await save((d) => {
      const recipes = [...d.recipes];
      for (const f of files) {
        const attachment = {
          id: f.id,
          name: f.file.name,
          type: f.file.type || f.file.name.split(".").pop() || "ficheiro",
        };
        if (target === "new") {
          recipes.push({
            ...newRecipe(),
            name: f.file.name.replace(/\.[^.]+$/, ""),
            attachments: [attachment],
          });
        } else {
          const index = recipes.findIndex((r) => r.id === target);
          const r = recipes[index];
          if (r) recipes[index] = { ...r, attachments: [...r.attachments, attachment] };
          else throw new Error("A ficha selecionada já não está disponível.");
        }
      }
      return { ...d, recipes };
    }, files);
    setImporting(false);
    if (ok) {
      setImportOpen(false);
      notify(
        `${files.length} ficheiro(s) importado(s) e guardado(s). Preencha rendimento e ingredientes para calcular as compras.`,
      );
    } else setImportError("Importação não concluída. Verifique o armazenamento e tente novamente.");
  }
  async function importWebFile() {
    setImporting(true);
    setImportError("");
    try {
      const file = await downloadRecipeFile(webURL);
      await importFiles([file]);
    } catch (e) {
      setImportError(e instanceof Error ? e.message : "Não foi possível importar o ficheiro web.");
    } finally {
      setImporting(false);
    }
  }
  const recipes = data.recipes.filter((r) =>
    `${r.name} ${r.category}`
      .toLocaleLowerCase("pt-PT")
      .includes(search.toLocaleLowerCase("pt-PT")),
  );
  const dependencies = data.productions.filter((p) => p.recipeId === remove?.id).length;
  return (
    <Shell>
      <PageHeading
        eyebrow="O SABER DA COZINHA"
        title="Fichas técnicas"
        description="As suas receitas, ingredientes e documentos. Sempre à mão."
        art="recipes"
      >
        <Button variant="outline" onClick={() => setImportOpen(true)}>
          <Upload />
          Importar
        </Button>
        <Button onClick={() => setDraft(newRecipe())}>
          <Plus />
          Nova ficha
        </Button>
      </PageHeading>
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
              : "Crie uma ficha ou importe os documentos da sua cozinha."
          }
        >
          <Button variant="outline" size="sm" onClick={() => setDraft(newRecipe())}>
            <Plus />
            Criar primeira ficha
          </Button>
        </Empty>
      )}
      {draft && <RecipeEditor initial={draft} onClose={() => setDraft(null)} />}
      <Modal
        open={importOpen}
        onClose={() => { if (!importing) setImportOpen(false); }}
        title="Importar fichas e ficheiros"
        description="Importe qualquer formato. Cada ficheiro pode criar uma ficha ou ser associado a uma existente."
      >
        <Field label="Destino dos ficheiros">
          <select disabled={importing} value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="new">Criar uma ficha por ficheiro</option>
            {data.recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="heading-actions">
          <Button disabled={importing} onClick={() => input.current?.click()}>
            <Upload />
            {importing ? "A importar…" : "Escolher ficheiros"}
          </Button>
          <Button disabled={importing} variant="outline" onClick={() => folder.current?.click()}>
            <FolderOpen />
            Escolher pasta
          </Button>
        </div>
        <input
          hidden
          ref={input}
          type="file"
          multiple
          onChange={(e) => void importFiles(e.target.files)}
        />
        <input
          hidden
          ref={folder}
          type="file"
          multiple
          {...{ webkitdirectory: "" }}
          onChange={(e) => void importFiles(e.target.files)}
        />
        <p className="hint">
          A seleção de pastas depende do navegador. Os ficheiros ficam guardados localmente, sem
          interpretação automática dos ingredientes.
        </p>
        <form onSubmit={(e) => { e.preventDefault(); void importWebFile(); }}>
          <Field label="Endereço web do ficheiro">
            <input
              type="url"
              required
              disabled={importing}
              value={webURL}
              placeholder="https://…/ficha.pdf"
              onChange={(e) => setWebURL(e.target.value)}
            />
          </Field>
          <Button disabled={importing || !webURL.trim()} type="submit" variant="outline">
            <Globe />
            {importing ? "A importar…" : "Importar da web"}
          </Button>
          <p className="hint">Endereço direto de um documento público. Se o site bloquear a transferência, descarregue o ficheiro e importe-o do seu dispositivo.</p>
        </form>
        {importError && (
          <p className="warning" role="alert">
            {importError}
          </p>
        )}
      </Modal>
      <ConfirmDelete
        open={!!remove}
        onClose={() => setRemove(null)}
        text={`Eliminar “${remove?.name}”? ${dependencies ? `${dependencies} elemento(s) de Mise-en-place perderão a associação e mostrarão um aviso. ` : ""}Os anexos serão retirados da ficha.`}
        onConfirm={() => {
          if (remove)
            void save((d) => ({
              ...d,
              recipes: d.recipes.filter((r) => r.id !== remove.id),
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

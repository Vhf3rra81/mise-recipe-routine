import { useState } from "react";
import { Info } from "lucide-react";
import { useTranslation } from "./use-language";
import { Modal } from "./shared";
import { productKey, ruleUnits, purchaseUnits, recipeUnitLabel, purchaseContent, exactQuantity, EU_ALLERGENS, allergenSymbol, type ProductRule } from "./domain";

export const emptyRule = (): ProductRule => ({ unit: "kg", minUse: "", pack: "", fraction: true });

/** Info button opening a pop-up that explains each allergen symbol. */
export function AllergenInfo() {
  const tr = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="allergen-info" aria-label={tr("O que significam os símbolos dos alérgenos")} title={tr("O que significam os símbolos dos alérgenos")} onClick={() => setOpen(true)}><Info size={16} /></button>
      <Modal open={open} onClose={() => setOpen(false)} title={tr("Símbolos dos alérgenos")} description={tr("Os 14 alérgenos de declaração obrigatória na UE.")}>
        <ul className="allergen-legend">
          {EU_ALLERGENS.map((a) => <li key={a}><img className="allergen-symbol" src={allergenSymbol(a)} alt="" width={28} height={28} />{tr(a)}</li>)}
        </ul>
      </Modal>
    </>
  );
}

/** Regras de compra por produto, editadas na ficha técnica e guardadas em cada produto. */
export function ProductRules({
  products,
  rules,
  onChange,
}: {
  products: string[];
  rules: Record<string, ProductRule>;
  onChange: (rules: Record<string, ProductRule>) => void;
}) {
  const tr = useTranslation();
  const names = [...new Map(products.filter((p) => p.trim()).map((p) => [productKey(p), p.trim()])).entries()];
  if (!names.length) return null;
  const set = (k: string, patch: Partial<ProductRule>) =>
    onChange({ ...rules, [k]: { ...(rules[k] ?? emptyRule()), ...patch } });
  return (
    <fieldset className="product-rules">
      <legend>{tr("Regras de compra por produto")}</legend>
      <p className="hint">{tr("Cada produto tem as suas regras. Deixe vazio o que não se aplica.")}</p>
      {names.map(([k, name]) => {
        const r = rules[k] ?? emptyRule();
        return (
          <div className="product-rule" key={k}>
            <strong>{name}</strong>
            <label>{tr("Unidade de cálculo")}<select aria-label={tr("Unidade de cálculo")} value={r.unit} onChange={(e) => set(k, { unit: e.target.value as ProductRule["unit"] })}>
                {ruleUnits.map((u) => (
                  <option key={u} value={u}>
                    {u === "un" ? tr("unidade") : u}
                  </option>
                ))}
              </select>
            </label>
            <label>{tr("Unidade de compra")}<select aria-label={tr("Unidade de compra")} value={r.packUnit ?? ""} onChange={(e) => set(k, { packUnit: e.target.value })}>
              <option value="">{tr("Por definir")}</option>
              {purchaseUnits.map((u) => <option key={u} value={u}>{tr(recipeUnitLabel(u))}</option>)}
            </select></label>
            <label>{tr("Preço por unidade de compra (€)")}<input inputMode="decimal" value={r.price ?? ""} onChange={(e) => set(k, { price: e.target.value })} /></label>
            <label>{tr("Mínimo retirável")} ({recipeUnitLabel(r.unit)})<input inputMode="decimal" value={r.minUse} placeholder={tr("ex.: 300")} onChange={(e) => set(k, { minUse: e.target.value })} />
            </label>
            <label>{tr("Embalagem de compra")} ({recipeUnitLabel(r.unit)})<input inputMode="decimal" value={r.packContent ?? (ruleUnits.some((u) => u === r.packUnit) ? (purchaseContent(r) ?? "") : r.pack)} placeholder={tr("ex.: 1")} onChange={(e) => set(k, { pack: e.target.value, packContent: e.target.value })} />
            </label>
            <label>{tr("Equivalência de 1 Unid (opcional)")}<input inputMode="decimal" value={r.perUnit ?? ""} onChange={(e) => set(k, { perUnit: e.target.value })} /></label>
            <label>{tr("Unidade da equivalência")}<select aria-label={tr("Unidade da equivalência")} value={r.perUnitUnit ?? ""} onChange={(e) => set(k, { perUnitUnit: e.target.value as NonNullable<ProductRule["perUnitUnit"]> })}>
              <option value="">—</option>
              {ruleUnits.filter((u) => u !== "un").map((u) => <option value={u} key={u}>{recipeUnitLabel(u)}</option>)}
            </select></label>
            {purchaseContent(r) ? <span className="hint product-conversion">1 {tr(recipeUnitLabel(r.packUnit || "embalagem"))} = {exactQuantity(purchaseContent(r) ?? 0)} {recipeUnitLabel(r.unit)}</span> : null}
            <label>{tr("Rendimento aproveitável (%)")}<input inputMode="decimal" value={r.yieldPct ?? ""} placeholder="100" onChange={(e) => set(k, { yieldPct: e.target.value })} /></label>
            <label>{tr("Fornecedor")}<input value={r.supplier ?? ""} onChange={(e) => set(k, { supplier: e.target.value })} /></label>
            <fieldset className="product-allergens">
              <legend>{tr("Alérgenos")} <AllergenInfo /></legend>
              {EU_ALLERGENS.map((a) => (
                <label key={a} className="product-rule-check" title={tr(a)}>
                  <input type="checkbox" checked={r.allergens?.includes(a) ?? false} onChange={(e) => set(k, { allergens: e.target.checked ? [...(r.allergens ?? []), a] : (r.allergens ?? []).filter((x) => x !== a) })} aria-label={tr(a)} /><img className="allergen-symbol" src={allergenSymbol(a)} alt="" width={28} height={28} />
                </label>
              ))}
            </fieldset>
            <label className="product-rule-check">
              <input type="checkbox" checked={r.fraction} onChange={(e) => set(k, { fraction: e.target.checked })} />{tr("Permite fração da embalagem")}</label>
          </div>
        );
      })}
    </fieldset>
  );
}

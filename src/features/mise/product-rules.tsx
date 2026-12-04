import { useTranslation } from "./use-language";
import { productKey, ruleUnits, type ProductRule } from "./domain";

export const emptyRule = (): ProductRule => ({ unit: "kg", minUse: "", pack: "", fraction: true });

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
            <label>{tr("Unidade de cálculo")}<select value={r.unit} onChange={(e) => set(k, { unit: e.target.value as ProductRule["unit"] })}>
                {ruleUnits.map((u) => (
                  <option key={u} value={u}>
                    {u === "un" ? tr("unidade") : u}
                  </option>
                ))}
              </select>
            </label>
            <label>{tr("Mínimo retirável")}<input inputMode="decimal" value={r.minUse} placeholder={tr("ex.: 300")} onChange={(e) => set(k, { minUse: e.target.value })} />
            </label>
            <label>{tr("Embalagem de compra")}<input inputMode="decimal" value={r.pack} placeholder={tr("ex.: 1")} onChange={(e) => set(k, { pack: e.target.value })} />
            </label>
            <label className="product-rule-check">
              <input type="checkbox" checked={r.fraction} onChange={(e) => set(k, { fraction: e.target.checked })} />{tr("Permite fração da embalagem")}</label>
          </div>
        );
      })}
    </fieldset>
  );
}

import { useTranslation } from "./use-language";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "./shared";
import { ingredientUnitForProduct, recipeUnits, recipeUnitLabel, type Ingredient } from "./domain";

export function emptyIngredient(): Ingredient {
  return { id: crypto.randomUUID(), product: "", quantity: "", unit: "" };
}

export function IngredientRows({
  ingredients,
  onChange,
  showAdd = true,
  showRemove = true,
  inferUnit = true,
}: {
  ingredients: Ingredient[];
  onChange: (ingredients: Ingredient[]) => void;
  showAdd?: boolean;
  showRemove?: boolean;
  inferUnit?: boolean;
}) {
  const tr = useTranslation();
  function update(id: string, patch: Partial<Ingredient>) {
    onChange(ingredients.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }
  return (
    <>
      {ingredients.map((item, index) => (
        <div className="ingredient-row" key={item.id}>
          <Field label={tr("Produtos")} voice={false}>
            <input
              aria-label={tr("Produto {0}", [index + 1])}
              value={item.product}
              placeholder={tr("Ex.: Cenoura")}
              onChange={(event) =>
                update(item.id, {
                  product: event.target.value,
                  unit: inferUnit ? ingredientUnitForProduct(event.target.value) : item.unit,
                })
              }
            />
          </Field>
          <Field label={tr("Quantidades")} voice={false}>
            <input
              aria-label={tr("Quantidade {0}", [index + 1])}
              inputMode="decimal"
              value={item.quantity}
              placeholder={tr("0,5")}
              onChange={(event) => update(item.id, { quantity: event.target.value })}
            />
          </Field>
          <Field label={tr("Unidades")} voice={false}>
            <select
              aria-label={tr("Unidade {0}", [index + 1])}
              value={item.unit}
              onChange={(event) => update(item.id, { unit: event.target.value })}
            >
              <option value="" disabled>
                —
              </option>
              {recipeUnits.map((unit) => (
                <option key={unit} value={unit}>{recipeUnitLabel(unit)}</option>
              ))}
            </select>
          </Field>
          {showRemove && <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={tr("Remover ingrediente {0}", [index + 1])}
            title={tr("Remover ingrediente")}
            onClick={() => onChange(ingredients.filter((row) => row.id !== item.id))}
          >
            <X />
          </Button>}
        </div>
      ))}
      {showAdd && <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange([...ingredients, emptyIngredient()])}
      >
        <Plus />{tr("Adicionar ingrediente")}</Button>}
    </>
  );
}

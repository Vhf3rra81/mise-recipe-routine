import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "./shared";
import { ingredientUnitForProduct, type Ingredient } from "./domain";

export function emptyIngredient(): Ingredient {
  return { id: crypto.randomUUID(), product: "", quantity: "", unit: "" };
}

export function IngredientRows({
  ingredients,
  onChange,
}: {
  ingredients: Ingredient[];
  onChange: (ingredients: Ingredient[]) => void;
}) {
  function update(id: string, patch: Partial<Ingredient>) {
    onChange(ingredients.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }
  return (
    <>
      {ingredients.map((item, index) => (
        <div className="ingredient-row" key={item.id}>
          <Field label="Produtos" voice={false}>
            <input
              aria-label={`Produto ${index + 1}`}
              value={item.product}
              placeholder="Ex.: Cenoura"
              onChange={(event) =>
                update(item.id, {
                  product: event.target.value,
                  unit: ingredientUnitForProduct(event.target.value),
                })
              }
            />
          </Field>
          <Field label="Quantidades" voice={false}>
            <input
              aria-label={`Quantidade ${index + 1}`}
              inputMode="decimal"
              value={item.quantity}
              placeholder="0,5"
              onChange={(event) => update(item.id, { quantity: event.target.value })}
            />
          </Field>
          <Field label="Unidades" voice={false}>
            <select
              aria-label={`Unidade ${index + 1}`}
              value={item.unit}
              onChange={(event) => update(item.id, { unit: event.target.value })}
            >
              <option value="" disabled>
                —
              </option>
              <option value="kg">kg</option>
              <option value="L">L</option>
            </select>
          </Field>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remover ingrediente ${index + 1}`}
            title="Remover ingrediente"
            onClick={() => onChange(ingredients.filter((row) => row.id !== item.id))}
          >
            <X />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange([...ingredients, emptyIngredient()])}
      >
        <Plus />
        Adicionar ingrediente
      </Button>
    </>
  );
}

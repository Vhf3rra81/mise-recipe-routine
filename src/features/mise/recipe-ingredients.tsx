import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IngredientRows, emptyIngredient } from "./ingredient-rows";
import { recipeUnitLabel, standardIngredientUnit, type Ingredient } from "./domain";
import { useTranslation } from "./use-language";

export function RecipeIngredients({ ingredients, onChange, pending, onPendingChange }: {
  ingredients: Ingredient[];
  onChange: (items: Ingredient[]) => void;
  pending: Ingredient;
  onPendingChange: (item: Ingredient) => void;
}) {
  const tr = useTranslation();
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="recipe-ingredients-editor">
      <ul className="ingredient-summary">
        {ingredients.map((item) => (
          <li key={item.id}>
            <div className="ingredient-summary-line">
              <div className="min-w-0 flex-1">
                <strong className="break-words">{item.product}</strong>
                <span className="hint"> · {item.quantity} {recipeUnitLabel(item.unit)}</span>
                {!standardIngredientUnit(item) && <span className="hint block text-(--terracotta)">{tr("Unidade por escolher")}</span>}
              </div>
              <Button type="button" variant="ghost" size="icon" title={tr("Editar")} aria-label={`${tr("Editar")} ${item.product}`} aria-expanded={editing === item.id} onClick={() => setEditing(editing === item.id ? null : item.id)}><Pencil /></Button>
              <Button type="button" variant="ghost" size="icon" title={tr("Remover ingrediente")} aria-label={`${tr("Remover ingrediente")} ${item.product}`} onClick={() => onChange(ingredients.filter((i) => i.id !== item.id))}><Trash2 /></Button>
            </div>
            {(editing === item.id || !standardIngredientUnit(item)) && (
              <IngredientRows ingredients={[item]} showAdd={false} showRemove={false} inferUnit={false} onChange={(items) => {
                const updated = items[0];
                if (updated) onChange(ingredients.map((i) => i.id === item.id ? updated : i));
              }} />
            )}
          </li>
        ))}
      </ul>
      <div className="new-recipe-ingredient">
        <div className="section-title"><h2>{tr("Adicionar ingrediente")}</h2></div>
        <IngredientRows ingredients={[pending]} showAdd={false} showRemove={false} onChange={(items) => {
          const item = items[0];
          if (item) onPendingChange(item);
        }} />
        <Button type="button" variant="outline" size="sm" disabled={!pending.product.trim()} onClick={() => {
          onChange([...ingredients, { ...pending, product: pending.product.trim() }]);
          onPendingChange(emptyIngredient());
        }}><Plus />{tr("Adicionar ingrediente")}</Button>
      </div>
    </div>
  );
}
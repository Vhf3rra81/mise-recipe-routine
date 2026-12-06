import type { ProductRule, Purchase } from "./domain";

/** Presentation only: never mutate the purchase result or round physical quantities. */
export function purchaseDisplay(purchase: Purchase, rule?: ProductRule) {
  const hasPurchaseUnit = Boolean(rule?.packUnit) && purchase.packs !== undefined;
  const unit = hasPurchaseUnit ? rule?.packUnit ?? purchase.unit : purchase.unit;
  const amount = hasPurchaseUnit ? purchase.packs ?? purchase.amount : purchase.amount;
  const isCount = ["un", "unid", "unid.", "unidade", "unidades"].includes(unit.trim().toLowerCase());
  // Show enough whole units to cover the calculated purchase, without changing it.
  return { amount: isCount ? Math.ceil(amount - 1e-9) + 0 : amount, unit, isCount };
}
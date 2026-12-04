import {
  isBudgeted,
  type BudgetItem,
  type BudgetSummary,
} from "../acquisition/model.ts";
import { addCents, type Amount } from "./model.ts";

type PlanEntry = Amount & { itemId: string | null };
export function reconcilePlan(
  entries: readonly PlanEntry[],
  items: readonly (BudgetItem & { id: string })[],
  estimate: BudgetSummary,
  hasOffer: boolean,
  includedIds?: readonly string[],
  offerAdditionalCents = 0,
) {
  let vehiclePaid = 0;
  let realized = 0;
  let paidAdditional = 0;
  const amounts = new Map<string, number>();
  const purchasedEquipmentItems = new Set<string>();
  for (const row of entries) {
    if (row.kind === "vehicle_purchase")
      vehiclePaid = addCents(vehiclePaid, row.cents);
    if (
      row.kind === "vehicle_purchase" ||
      row.kind === "equipment_purchase" ||
      row.kind === "expense"
    )
      realized = addCents(realized, row.cents);
    if (row.kind === "expense" && !row.itemId)
      paidAdditional = addCents(paidAdditional, row.cents);
    if (row.kind === "equipment_purchase" && row.itemId)
      purchasedEquipmentItems.add(row.itemId);
    if (row.itemId)
      amounts.set(
        row.itemId,
        addCents(amounts.get(row.itemId) ?? 0, row.cents),
      );
  }
  let matched = addCents(
    vehiclePaid ? (estimate.vehicleCents ?? 0) : 0,
    hasOffer ? Math.min(offerAdditionalCents, paidAdditional) : 0,
  );
  let incomplete = estimate.vehicleCents === null && !vehiclePaid;
  for (const item of items) {
    if (
      !(includedIds
        ? includedIds.includes(item.id)
        : isBudgeted(item, hasOffer))
    )
      continue;
    if (item.category === "reserve") continue;
    const paid = amounts.get(item.id) ?? 0;
    const purchased =
      Boolean(item.equipmentId) && purchasedEquipmentItems.has(item.id);
    if (item.unitCents === null) {
      if (!purchased && !(item.category === "acquisition" && vehiclePaid))
        incomplete = true;
    } else {
      matched = addCents(
        matched,
        purchased
          ? item.unitCents * item.quantity
          : Math.min(item.unitCents * item.quantity, paid),
      );
    }
  }
  return {
    realized,
    vehiclePaid,
    remaining: incomplete
      ? null
      : Math.max(0, estimate.expensesCents - matched),
  };
}

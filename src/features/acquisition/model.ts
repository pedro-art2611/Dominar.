export const MAX_CENTS = 100_000_000;
export const MAX_QUANTITY = 1_000;

export const planStatuses = ["open", "acquired", "cancelled"] as const;
export const offerStatuses = ["available", "negotiating", "discarded"] as const;
export const conditions = ["new", "used"] as const;
export const sellerTypes = ["store", "private"] as const;
export const priorities = ["high", "normal", "low"] as const;
export const budgetStatuses = ["planned", "confirmed", "excluded"] as const;
export const budgetCategories = [
  "acquisition",
  "documentation",
  "inspection",
  "transport",
  "protection",
  "accessories",
  "customization",
  "reserve",
  "other",
] as const;
export const equipmentCategories = [
  "helmet",
  "jacket",
  "pants",
  "gloves",
  "boots",
  "protection",
  "accessories",
  "tools",
  "other",
] as const;
export const equipmentStatuses = [
  "planned",
  "owned",
  "sold",
  "discarded",
] as const;

export const planLabels = {
  open: "Em planejamento",
  acquired: "Aquisição concluída",
  cancelled: "Cancelado",
};
export const offerLabels = {
  available: "Em análise",
  negotiating: "Em negociação",
  discarded: "Descartada",
};
export const conditionLabels = { new: "Novo", used: "Usado" };
export const sellerLabels = { store: "Loja", private: "Particular" };
export const priorityLabels = { high: "Alta", normal: "Normal", low: "Baixa" };
export const budgetStatusLabels = {
  planned: "Previsto",
  confirmed: "Confirmado",
  excluded: "Fora do orçamento",
};
export const budgetLabels = {
  acquisition: "Aquisição do veículo",
  documentation: "Documentação",
  inspection: "Avaliação mecânica",
  transport: "Transporte",
  protection: "Equipamentos de proteção",
  accessories: "Acessórios",
  customization: "Personalizações",
  reserve: "Reserva",
  other: "Outros",
};
export const equipmentLabels = {
  helmet: "Capacetes",
  jacket: "Jaquetas",
  pants: "Calças",
  gloves: "Luvas",
  boots: "Botas",
  protection: "Proteções",
  accessories: "Acessórios",
  tools: "Ferramentas",
  other: "Outros",
};
export const equipmentStatusLabels = {
  planned: "Planejado",
  owned: "Possuído",
  sold: "Vendido",
  discarded: "Descartado",
};

export type BudgetItem = {
  category: (typeof budgetCategories)[number];
  status: (typeof budgetStatuses)[number];
  quantity: number;
  unitCents: number | null;
  equipmentId: string | null;
  equipmentStatus?: (typeof equipmentStatuses)[number] | null;
};

export type BudgetOffer = {
  priceCents: number;
  negotiatedCents: number | null;
  additionalCents: number;
};

export function parseCents(raw: string): number | null | undefined {
  const value = raw.trim();
  if (!value) return null;
  if (
    value.length > 18 ||
    !/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value)
  )
    return undefined;
  const [whole, fraction = ""] = value.replaceAll(".", "").split(",");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents <= MAX_CENTS ? cents : undefined;
}

const currencyWhole = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function money(cents: number | null | undefined) {
  if (cents == null) return "Não informado";
  const exact = BigInt(Math.abs(cents));
  return (
    (cents < 0 ? "-" : "") +
    currencyWhole.format(exact / BigInt(100)) +
    "," +
    String(exact % BigInt(100)).padStart(2, "0")
  );
}

export function moneyInput(cents: number | null | undefined) {
  return cents == null
    ? ""
    : `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}

export function isBudgeted(item: BudgetItem, hasOffer: boolean) {
  return (
    item.status !== "excluded" &&
    (!item.equipmentId || item.equipmentStatus === "planned") &&
    !(hasOffer && item.category === "acquisition")
  );
}

export function summarizeBudget(
  items: readonly BudgetItem[],
  offer: BudgetOffer | undefined,
  available: number | null,
  sale: number | null,
) {
  let unknownItems = 0;
  let itemsCents = 0;
  let extraCents = 0;
  let reserveCents = 0;
  let vehicleCents = offer ? (offer.negotiatedCents ?? offer.priceCents) : null;
  for (const item of items) {
    if (!isBudgeted(item, Boolean(offer))) continue;
    if (item.unitCents === null) {
      unknownItems++;
      continue;
    }
    const value = item.unitCents * item.quantity;
    if (item.category === "reserve") reserveCents += value;
    else {
      itemsCents += value;
      if (item.category === "acquisition")
        vehicleCents = (vehicleCents ?? 0) + value;
      else extraCents += value;
    }
  }
  const expensesCents =
    (vehicleCents ?? 0) + (offer?.additionalCents ?? 0) + extraCents;
  const capitalCents =
    vehicleCents === null || unknownItems ? null : expensesCents + reserveCents;
  const resourcesCents =
    available === null && sale === null ? null : (available ?? 0) + (sale ?? 0);
  const missingCents =
    capitalCents === null || resourcesCents === null
      ? null
      : Math.max(0, capitalCents - resourcesCents);
  const result = {
    vehicleCents,
    itemsCents,
    expensesCents,
    reserveCents,
    capitalCents,
    resourcesCents,
    missingCents,
    unknownItems,
  };
  if (
    Object.values(result).some(
      (value) => value !== null && !Number.isSafeInteger(value),
    )
  )
    throw new RangeError("Orçamento fora do limite.");
  return result;
}

export type BudgetSummary = ReturnType<typeof summarizeBudget>;

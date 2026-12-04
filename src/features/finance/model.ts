export const financeKinds = [
  "expense",
  "vehicle_purchase",
  "vehicle_sale",
  "equipment_purchase",
  "loan_receipt",
  "loan_principal",
  "loan_interest",
  "reserve_deposit",
  "reserve_withdrawal",
] as const;
export const financeCategories = [
  "fuel",
  "maintenance",
  "insurance",
  "documentation",
  "equipment",
  "accessories",
  "customization",
  "transport",
  "parking",
  "other",
] as const;
export type FinanceKind = (typeof financeKinds)[number];
export type FinanceCategory = (typeof financeCategories)[number];
export const financeLabels: Record<FinanceKind, string> = {
  expense: "Despesa operacional",
  vehicle_purchase: "Compra de veículo",
  vehicle_sale: "Venda de veículo",
  equipment_purchase: "Compra de equipamento",
  loan_receipt: "Recebimento de empréstimo",
  loan_principal: "Amortização do principal",
  loan_interest: "Juros pagos",
  reserve_deposit: "Aporte em reserva",
  reserve_withdrawal: "Retirada de reserva",
};
export const categoryLabels: Record<FinanceCategory, string> = {
  fuel: "Combustível ou energia",
  maintenance: "Manutenção",
  insurance: "Seguro",
  documentation: "Documentação e impostos",
  equipment: "Equipamentos",
  accessories: "Acessórios",
  customization: "Personalizações",
  transport: "Transporte",
  parking: "Estacionamento e pedágio",
  other: "Outros",
};

export type Amount = {
  kind: FinanceKind;
  cents: number;
  occurredOn: string;
  category?: FinanceCategory | null;
};

export function addCents(first: number, second: number) {
  const sum = first + second;
  if (!Number.isSafeInteger(sum))
    throw new RangeError("Total monetário fora do limite.");
  return sum;
}

export function summarizeFinance(rows: readonly Amount[]) {
  const totals = Object.fromEntries(
    financeKinds.map((kind) => [kind, 0]),
  ) as Record<FinanceKind, number>;
  const categories = Object.fromEntries(
    financeCategories.map((category) => [category, 0]),
  ) as Record<FinanceCategory, number>;
  for (const row of rows) {
    totals[row.kind] = addCents(totals[row.kind], row.cents);
    if (
      (row.kind === "expense" || row.kind === "equipment_purchase") &&
      row.category
    )
      categories[row.category] = addCents(categories[row.category], row.cents);
  }
  const operating = addCents(totals.expense, totals.equipment_purchase);
  const inflows = addCents(totals.vehicle_sale, totals.loan_receipt);
  const outflows = [
    operating,
    totals.vehicle_purchase,
    totals.loan_principal,
    totals.loan_interest,
  ].reduce(addCents, 0);
  return {
    totals,
    categories,
    operating,
    inflows,
    outflows,
    net: inflows - outflows,
    debt: totals.loan_receipt - totals.loan_principal,
    reserved: totals.reserve_deposit - totals.reserve_withdrawal,
  };
}

export function staysFunded(
  rows: readonly Amount[],
  credits: FinanceKind,
  debits: FinanceKind,
) {
  const daily = new Map<string, number>();
  for (const row of rows) {
    if (row.kind === credits || row.kind === debits) {
      daily.set(
        row.occurredOn,
        addCents(
          daily.get(row.occurredOn) ?? 0,
          row.kind === credits ? row.cents : -row.cents,
        ),
      );
    }
  }
  let balance = 0;
  return [...daily.keys()]
    .sort()
    .every((day) => (balance = addCents(balance, daily.get(day)!)) >= 0);
}

export function financeToday() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function financePeriod(days: number, to = financeToday()) {
  const from = new Date(to + "T00:00:00Z");
  from.setUTCDate(from.getUTCDate() - days + 1);
  return { from: from.toISOString().slice(0, 10), to };
}

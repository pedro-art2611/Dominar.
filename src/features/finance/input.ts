import { InputError, reader } from "../acquisition/input.ts";
import { financeCategories, financeToday } from "./model.ts";

export function financeInput(form: FormData) {
  const read = reader(form);
  const id = (field: string) => read.id(field, true)!;
  const required = (field: string) => read.text(field, 120, true)!;
  const amount = (field: string) => {
    const money = read.money(field, true)!;
    if (money <= 0) throw new InputError("Informe um valor maior que zero.");
    return money;
  };
  const day = (field: string) => {
    const date = read.date(field);
    if (!date || date > financeToday())
      throw new InputError("Informe uma data válida até hoje.");
    return date;
  };
  const notes = read.text("notes", 1000);
  const vehicleId = read.id("vehicleId");
  const description = () => required("description");
  const entry = () => ({
    description: description(),
    cents: amount("cents"),
    occurredOn: day("occurredOn"),
    notes,
  });
  switch (form.get("action")) {
    case "expense":
      return {
        action: "expense",
        ...entry(),
        vehicleId,
        planId: read.id("planId"),
        itemId: read.id("itemId"),
        category: read.choice("category", financeCategories, true)!,
      } as const;
    case "vehicle_purchase":
      return {
        action: "vehicle_purchase",
        ...entry(),
        vehicleId: id("vehicleId"),
        planId: read.id("planId"),
      } as const;
    case "vehicle_sale":
      return {
        action: "vehicle_sale",
        ...entry(),
        vehicleId: id("vehicleId"),
      } as const;
    case "equipment_purchase":
      return {
        action: "equipment_purchase",
        ...entry(),
        equipmentId: id("equipmentId"),
        planId: read.id("planId"),
      } as const;
    case "loan":
      return {
        action: "loan",
        title: required("title"),
        creditor: read.text("creditor", 120),
        vehicleId,
        contractedCents: amount("contractedCents"),
        contractedOn: day("contractedOn"),
        monthlyCents: read.money("monthlyCents"),
        notes,
        receivedCents: read.money("receivedCents") ?? 0,
        receivedOn: read.date("receivedOn"),
      } as const;
    case "loan_receipt":
      return {
        action: "loan_receipt",
        ...entry(),
        loanId: id("loanId"),
      } as const;
    case "loan_payment": {
      const principal = read.money("principal") ?? 0;
      const interest = read.money("interest") ?? 0;
      if (!principal && !interest)
        throw new InputError("Informe principal, juros ou ambos.");
      return {
        action: "loan_payment",
        principal,
        interest,
        occurredOn: day("occurredOn"),
        description: description(),
        notes,
        loanId: id("loanId"),
      } as const;
    }
    case "reserve": {
      const goalCents = read.money("goalCents");
      if (goalCents === 0)
        throw new InputError(
          "Informe uma meta maior que zero ou deixe o campo vazio.",
        );
      return {
        action: "reserve",
        title: required("title"),
        vehicleId,
        goalCents,
        monthlyCents: read.money("monthlyCents"),
        notes,
      } as const;
    }
    case "reserve_deposit":
      return {
        action: "reserve_deposit",
        ...entry(),
        reserveId: id("reserveId"),
      } as const;
    case "reserve_withdrawal": {
      const paidCents = read.money("paidCents") ?? 0;
      return {
        action: "reserve_withdrawal",
        ...entry(),
        reserveId: id("reserveId"),
        paidCents,
        paidCategory: paidCents
          ? read.choice("category", financeCategories, true)!
          : null,
        paidDescription: paidCents ? required("paidDescription") : null,
      } as const;
    }
    case "correct":
      return {
        action: "correct",
        ...entry(),
        id: id("entryId"),
        revision: read.number("revision", 0, 2147483646, true)!,
        reason: required("reason"),
      } as const;
    default:
      throw new InputError("Escolha uma operação financeira válida.");
  }
}

export type FinanceCommand = ReturnType<typeof financeInput>;

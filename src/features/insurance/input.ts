import { InputError, reader } from "../acquisition/input.ts";
import { financeToday } from "../finance/model.ts";
import {
  claimKinds,
  claimStates,
  documentKinds,
  paymentMethods,
  policyEndings,
} from "./model.ts";

export function insuranceInput(form: FormData) {
  const read = reader(form);
  const action = read.choice(
    "action",
    ["policy", "coverage", "obligation", "payment", "claim"],
    true,
  )!;
  const id = read.id("id");
  const meta = {
    requestId: read.id("requestId", true)!,
    vehicleId: read.id("vehicleId", true)!,
    id,
    revision: id ? read.number("revision", 0, 2147483646, true) : null,
    reason: id ? read.text("reason", 120, true) : null,
  };
  const notes = read.text("notes", 1000),
    today = financeToday();
  const past = (key: string, required = false) => {
    const day = read.date(key);
    if ((required && !day) || (day && day > today))
      throw new InputError("Informe uma data válida sem ultrapassar hoje.");
    return day;
  };
  if (action === "policy") {
    const startsOn = read.date("startsOn"),
      endsOn = read.date("endsOn"),
      endedOn = past("endedOn");
    const ending = read.choice("ending", Object.keys(policyEndings));
    if (
      !startsOn ||
      !endsOn ||
      startsOn > endsOn ||
      Boolean(endedOn) !== Boolean(ending) ||
      (endedOn && (endedOn < startsOn || endedOn > endsOn))
    )
      throw new InputError("Confira a vigência e os dados de encerramento.");
    return {
      ...meta,
      action,
      values: {
        insurer: read.text("insurer", 100, true)!,
        reference: read.text("reference", 100),
        broker: read.text("broker", 100),
        contact: read.text("contact", 160),
        startsOn,
        endsOn,
        endedOn,
        ending,
        premiumCents: read.money("premiumCents"),
        method: read.choice("method", Object.keys(paymentMethods), true)!,
        towKm: read.number("towKm", 0, 99999),
        assistance: read.text("assistance", 100),
        notes,
      },
    };
  }
  if (action === "coverage")
    return {
      ...meta,
      action,
      values: {
        policyId: read.id("policyId", true)!,
        title: read.text("title", 100, true)!,
        limitCents: read.money("limitCents"),
        deductibleCents: read.money("deductibleCents"),
        fipe: read.number("fipe", 0, 1000),
        notes,
      },
    };
  if (action === "obligation")
    return {
      ...meta,
      action,
      values: {
        kind: read.choice("kind", Object.keys(documentKinds), true)!,
        title: read.text("title", 100, true)!,
        year: read.number("year", 1900, 2200),
        dueOn: read.date("dueOn"),
        expectedCents: read.money("expectedCents"),
        completedOn: past("completedOn"),
        notes,
      },
    };
  if (action === "payment") {
    const policyId = read.id("policyId"),
      obligationId = read.id("obligationId");
    const dueOn = read.date("dueOn"),
      expectedCents = read.money("expectedCents"),
      paidOn = past("paidOn"),
      paidCents = read.money("paidCents");
    if (Boolean(policyId) === Boolean(obligationId))
      throw new InputError("Escolha uma apólice ou obrigação.");
    if (policyId && (!dueOn || expectedCents === null))
      throw new InputError(
        "Informe o vencimento e o valor previsto da parcela de seguro.",
      );
    if (paidCents !== null && !paidOn)
      throw new InputError("Informe a data do pagamento efetivo.");
    return {
      ...meta,
      action,
      values: {
        policyId,
        obligationId,
        dueOn,
        expectedCents,
        paidOn,
        paidCents,
        number: read.number("number", 1, 120, true)!,
        notes,
      },
    };
  }
  return {
    ...meta,
    action,
    values: {
      day: past("day", true)!,
      kind: read.choice("kind", Object.keys(claimKinds), true)!,
      state: read.choice("state", Object.keys(claimStates), true)!,
      description: read.text("description", 500, true)!,
      protocol: read.text("protocol", 100),
      policyId: read.id("policyId"),
      serviceId: read.id("serviceId"),
      expenseId: read.id("expenseId"),
      notes,
    },
  };
}

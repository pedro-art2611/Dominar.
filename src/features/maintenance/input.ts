import { InputError, reader } from "../acquisition/input.ts";
import { financeToday } from "../finance/model.ts";
import { componentLabels, serviceLabels } from "./model.ts";

export function maintenanceInput(form: FormData) {
  const r = reader(form);
  const action = r.choice(
    "action",
    ["plan", "service", "component", "replace", "cancel"],
    true,
  )!;
  const id = r.id("id", action === "replace" || action === "cancel");
  const meta = {
    requestId: r.id("requestId", true)!,
    vehicleId: r.id("vehicleId", true)!,
    id,
    revision: id ? r.number("revision", 0, 2147483646, true) : null,
    reason: id ? r.text("reason", 120, true) : null,
  };
  if (action === "cancel") return { ...meta, action };
  const title = r.text("title", 100, true)!;
  const notes = r.text("notes", 1000);
  if (action === "component" || action === "replace") {
    const installedOn = r.date("installedOn");
    if (action === "replace" && !installedOn)
      throw new InputError("Informe a data de substituição.");
    if (installedOn && installedOn > financeToday())
      throw new InputError("A instalação não pode estar no futuro.");
    return {
      ...meta,
      action,
      values: {
        title,
        notes,
        installedOn,
        category: r.choice("category", Object.keys(componentLabels), true)!,
        position: r.text("position", 80),
        brand: r.text("brand", 100),
        model: r.text("model", 100),
        specs: r.text("specs", 500),
        condition: r.text("condition", 120),
        installedKm: r.number("installedKm", 0, 9999999),
        intervalKm: r.number("intervalKm", 1, 9999999),
        intervalMonths: r.number("intervalMonths", 1, 120),
      },
    };
  }
  const description = r.text("description", 500);
  const category = r.choice("category", Object.keys(serviceLabels), true)!;
  if (action === "plan") {
    const dueOn = r.date("dueOn");
    const dueKm = r.number("dueKm", 0, 9999999);
    if (dueOn === null && dueKm === null)
      throw new InputError(
        "Informe a data ou quilometragem do primeiro vencimento.",
      );
    return {
      ...meta,
      action,
      values: {
        title,
        notes,
        description,
        category,
        dueOn,
        dueKm,
        componentId: r.id("componentId"),
        estimatedCents: r.money("estimatedCents"),
        intervalKm: r.number("intervalKm", 1, 9999999),
        intervalMonths: r.number("intervalMonths", 1, 120),
      },
    };
  }
  const day = r.date("day");
  if (!day || day > financeToday())
    throw new InputError("O serviço realizado não pode estar no futuro.");
  const ids = [
    ...new Set(form.getAll("componentId").filter((value) => value !== "")),
  ];
  if (
    ids.length > 100 ||
    ids.some(
      (value) =>
        typeof value !== "string" ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value),
    )
  )
    throw new InputError("Confira os componentes selecionados.");
  return {
    ...meta,
    action,
    km: r.number("km", 0, 9999999),
    componentIds: ids as string[],
    values: {
      title,
      notes,
      description,
      category,
      day,
      planId: r.id("planId"),
      shop: r.text("shop", 120),
      paidCents: r.money("paidCents"),
    },
  };
}

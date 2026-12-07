import { InputError, reader } from "../acquisition/input.ts";
import { financeToday } from "../finance/model.ts";
import { costKinds, fuels, usageKinds } from "./model.ts";

export function parseUsage(form: FormData) {
  const read = reader(form);
  const kind = read.choice("kind", usageKinds, true)!;
  const day = read.date("day");
  const time = read.text("time", 5);
  if (
    !day ||
    day > financeToday() ||
    (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
  )
    throw new InputError("Informe uma data e hora válidas.");
  const km = read.number("km", 0, 9999999, kind === "manual");
  const common = { kind, day, time, km, notes: read.text("notes", 1000) };
  const details = {
    quantity: null,
    cents: null,
    costKind: null,
    fuel: null,
    full: null,
    station: null,
  };
  const quantityText =
    kind === "manual" ? null : read.text("quantity", 10, kind === "fuel");
  let quantity = null;
  if (quantityText) {
    if (!/^\d{1,6}(?:[,.]\d{1,3})?$/.test(quantityText))
      throw new InputError("Informe até três casas decimais.");
    const [units, decimal = ""] = quantityText.replace(",", ".").split(".");
    quantity = Number(units) * 1000 + Number(decimal.padEnd(3, "0"));
    if (quantity === 0)
      throw new InputError("Informe uma quantidade maior que zero.");
  }
  let values;
  if (kind === "fuel") {
    const full = read.choice("full", ["full", "partial"], true) === "full";
    values = {
      ...common,
      quantity,
      cents: read.money("cents", true),
      costKind: "actual" as const,
      fuel: read.choice(
        "fuel",
        Object.keys(fuels) as (keyof typeof fuels)[],
        true,
      ),
      full,
      station: read.text("station", 120),
    };
  } else if (kind === "charge") {
    const cents = read.money("cents");
    const costKind = read.choice("costKind", costKinds);
    if ((cents === null) !== (costKind === null))
      throw new InputError("Preencha o valor e o tipo de custo juntos.");
    values = { ...common, ...details, quantity, cents, costKind };
  } else values = { ...common, ...details };
  const id = read.id("id");
  return {
    requestId: read.id("requestId", true)!,
    vehicleId: read.id("vehicleId", true)!,
    id,
    revision: id ? read.number("revision", 0, 2147483646, true) : null,
    reason: id ? read.text("reason", 120, true) : null,
    values,
  };
}

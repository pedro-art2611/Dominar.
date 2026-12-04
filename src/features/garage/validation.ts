import {
  isOwnershipStatus,
  isVehicleDate,
  powertrains,
  vehicleTypes,
  type OwnershipStatus,
} from "./model.ts";

export function parseVehicle(form: FormData, knownStatus?: OwnershipStatus) {
  const errors: Record<string, string> = {};

  function text(key: string, limit: number) {
    const value = form.get(key);
    if (value !== null && typeof value !== "string")
      errors[key] = "Informe um texto.";
    const clean = typeof value === "string" ? value.trim() : "";
    if (clean.length > limit) errors[key] = `Use até ${limit} caracteres.`;
    return clean || null;
  }

  function whole(key: string, min: number, max: number) {
    const value = text(key, 12);
    if (value === null) return null;
    const number = Number(value);
    if (!/^\d+$/.test(value) || number < min || number > max) {
      errors[key] = `Informe um número inteiro entre ${min} e ${max}.`;
      return null;
    }
    return number;
  }

  function choice<T extends string>(key: string, options: readonly T[]) {
    const value = text(key, 30);
    const item = options.find((option) => option === value);
    if (value !== null && !item) errors[key] = "Selecione uma opção da lista.";
    return item ?? null;
  }

  function date(key: string) {
    const value = text(key, 10);
    if (value !== null && !isVehicleDate(value))
      errors[key] = "Informe uma data válida.";
    return value;
  }

  const candidate = knownStatus ?? form.get("status");
  const status = isOwnershipStatus(candidate) ? candidate : null;
  if (!status) errors.status = "Selecione o status de propriedade.";

  const nickname = text("nickname", 80);
  const model = text("model", 80);
  if (!nickname && !model) errors.model = "Informe um modelo ou um apelido.";

  const acquiredOn = date("acquiredOn");
  const soldOn = date("soldOn");
  if (status === "planned" && acquiredOn)
    errors.acquiredOn = "Informe a aquisição depois de ativar o veículo.";
  if (status !== "sold" && soldOn)
    errors.soldOn = "Informe a venda ao marcar o veículo como vendido.";
  if (acquiredOn && soldOn && soldOn < acquiredOn)
    errors.soldOn = "A venda deve ser igual ou posterior à aquisição.";

  const fields = {
    nickname,
    model,
    make: text("make", 80),
    trim: text("trim", 100),
    type: choice("type", vehicleTypes),
    powertrain: choice("powertrain", powertrains),
    manufactureYear: whole("manufactureYear", 1886, 2100),
    modelYear: whole("modelYear", 1886, 2100),
    initialOdometerKm: whole("initialOdometerKm", 0, 9999999),
    acquiredOn,
    soldOn,
    notes: text("notes", 1000),
  };

  return !status || Object.keys(errors).length
    ? { ok: false as const, errors }
    : { ok: true as const, status, fields };
}

export type VehicleFields = Extract<
  ReturnType<typeof parseVehicle>,
  { ok: true }
>["fields"];

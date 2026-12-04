import { isVehicleDate, isVehicleId } from "../garage/model.ts";
import {
  MAX_QUANTITY,
  budgetCategories,
  budgetStatuses,
  conditions,
  equipmentCategories,
  equipmentStatuses,
  offerStatuses,
  parseCents,
  priorities,
  sellerTypes,
} from "./model.ts";

export class InputError extends Error {}

export function reader(form: FormData) {
  function text(key: string, max: number, required = false) {
    const raw = form.get(key);
    const value = typeof raw === "string" ? raw.trim() : "";
    if (
      (raw !== null && typeof raw !== "string") ||
      value.length > max ||
      (required && !value)
    ) {
      throw new InputError(
        "Confira os campos obrigatórios e os limites de texto.",
      );
    }
    return value || null;
  }
  return {
    text,
    id(key: string, required = false) {
      const value = text(key, 36, required);
      if (value && !isVehicleId(value))
        throw new InputError("Escolha um registro da sua conta.");
      return value;
    },
    choice<T extends string>(
      key: string,
      options: readonly T[],
      required = false,
    ) {
      const value = text(key, 25, required);
      const match = options.find((option) => option === value);
      if (value && !match) throw new InputError("Escolha uma opção válida.");
      return match ?? null;
    },
    number(key: string, min: number, max: number, required = false) {
      const value = text(key, 12, required);
      if (value === null) return null;
      const number = Number(value);
      if (!/^\d+$/.test(value) || number < min || number > max)
        throw new InputError("Confira a quantidade, o ano ou a quilometragem.");
      return number;
    },
    money(key: string, required = false) {
      const raw = text(key, 18, required) ?? "";
      const cents = parseCents(raw);
      if (cents === undefined)
        throw new InputError(
          "Informe valores entre R$ 0,00 e R$ 1.000.000,00 no formato 1.234,56.",
        );
      return cents;
    },
    url(key: string) {
      const value = text(key, 500);
      if (!value) return null;
      const url = URL.parse(value);
      if (
        !url ||
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password
      ) {
        throw new InputError(
          "Use um link HTTP ou HTTPS válido, sem credenciais.",
        );
      }
      return value;
    },
    date(key: string) {
      const value = text(key, 10);
      if (value && !isVehicleDate(value))
        throw new InputError("Informe uma data válida.");
      return value;
    },
  };
}

export function parsePlan(form: FormData) {
  const read = reader(form);
  const vehicleId = read.id("vehicleId", true)!;
  const saleVehicleId = read.id("saleVehicleId");
  const saleCents = read.money("saleCents");
  if (vehicleId === saleVehicleId || (saleCents !== null && !saleVehicleId)) {
    throw new InputError(
      "A venda prevista deve indicar outro veículo da sua garagem.",
    );
  }
  return {
    title: read.text("title", 100, true)!,
    vehicleId,
    saleVehicleId,
    saleCents,
    availableCents: read.money("availableCents"),
    notes: read.text("notes", 1000),
  };
}

export function parseOffer(form: FormData) {
  const read = reader(form);
  return {
    title: read.text("title", 100, true)!,
    priceCents: read.money("priceCents", true)!,
    negotiatedCents: read.money("negotiatedCents"),
    additionalCents: read.money("additionalCents") ?? 0,
    year: read.number("year", 1886, 2100),
    mileage: read.number("mileage", 0, 9999999),
    trim: read.text("trim", 100),
    condition: read.choice("condition", conditions),
    seller: read.choice("seller", sellerTypes),
    location: read.text("location", 120),
    url: read.url("url"),
    notes: read.text("notes", 1000),
    status: read.choice("status", offerStatuses, true)!,
  };
}

export function parseBudgetItem(form: FormData) {
  const read = reader(form);
  return {
    description: read.text("description", 120, true)!,
    category: read.choice("category", budgetCategories, true)!,
    quantity: read.number("quantity", 1, MAX_QUANTITY, true)!,
    unitCents: read.money("unitCents"),
    priority: read.choice("priority", priorities, true)!,
    status: read.choice("status", budgetStatuses, true)!,
    notes: read.text("notes", 1000),
  };
}

export function parseEquipment(form: FormData) {
  const read = reader(form);
  const status = read.choice("status", equipmentStatuses, true)!;
  const acquiredCents = read.money("acquiredCents");
  const acquiredOn = read.date("acquiredOn");
  if (status === "planned" && (acquiredCents !== null || acquiredOn)) {
    throw new InputError("Use a situação adequada ao informar uma aquisição.");
  }
  return {
    name: read.text("name", 100, true)!,
    vehicleId: read.id("vehicleId"),
    make: read.text("make", 80),
    model: read.text("model", 80),
    category: read.choice("category", equipmentCategories, true)!,
    status,
    quantity: read.number("quantity", 1, MAX_QUANTITY, true)!,
    estimatedCents: read.money("estimatedCents"),
    acquiredCents,
    acquiredOn,
    notes: read.text("notes", 1000),
    url: read.url("url"),
  };
}

export function parseStep(form: FormData) {
  return reader(form).text("title", 120, true)!;
}

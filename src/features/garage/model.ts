export const ownershipStatuses = ["planned", "active", "sold"] as const;
export const vehicleTypes = [
  "motorcycle",
  "car",
  "light_truck",
  "other",
] as const;
export const powertrains = [
  "combustion",
  "electric",
  "hybrid",
  "other",
] as const;

export type OwnershipStatus = (typeof ownershipStatuses)[number];
export type VehicleType = (typeof vehicleTypes)[number];
export type Powertrain = (typeof powertrains)[number];

export const statusLabels: Record<OwnershipStatus, string> = {
  planned: "Planejado",
  active: "Ativo",
  sold: "Vendido",
};

export const typeLabels: Record<VehicleType, string> = {
  motorcycle: "Motocicleta",
  car: "Automóvel",
  light_truck: "Utilitário",
  other: "Outro",
};

export const powertrainLabels: Record<Powertrain, string> = {
  combustion: "A combustão",
  electric: "Elétrica",
  hybrid: "Híbrida",
  other: "Outra",
};

export function vehicleTitle(vehicle: {
  nickname: string | null;
  make: string | null;
  model: string | null;
}) {
  return (
    vehicle.nickname ?? [vehicle.make, vehicle.model].filter(Boolean).join(" ")
  );
}

export function isVehicleId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export function isOwnershipStatus(value: unknown): value is OwnershipStatus {
  return ownershipStatuses.some((status) => status === value);
}

export function nextOwnershipStatus(current: OwnershipStatus) {
  if (current === "planned") return "active";
  if (current === "active") return "sold";
  return null;
}

export function isVehicleDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
    return false;
  const date = new Date(value + "T00:00:00Z");
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}

export const serviceLabels = {
  revision: "Revisão",
  preventive: "Preventiva",
  corrective: "Corretiva",
  inspection: "Inspeção",
  replacement: "Substituição",
} as const;
export const componentLabels = {
  transmission: "Transmissão",
  brakes: "Freios",
  tires: "Pneus",
  engine: "Motor",
  electric: "Elétrico",
  suspension: "Suspensão",
  seat: "Assento",
  other: "Outros",
} as const;

export function addMonths(day: string, months: number) {
  const result = new Date(day + "T00:00:00Z");
  const original = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const end = new Date(result);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  result.setUTCDate(Math.min(original, end.getUTCDate()));
  return result.toISOString().slice(0, 10);
}

type Anchor = { day: string; km: number | null };
type Interval = { intervalMonths: number | null; intervalKm: number | null };
const daysRemaining = (day: string, today: string) =>
  (Date.parse(day) - Date.parse(today)) / 86400000;

export function deadline(
  day: string | null,
  km: number | null,
  today: string,
  currentKm: number | null,
) {
  const days = day === null ? null : daysRemaining(day, today);
  const distance = km === null || currentKm === null ? null : km - currentKm;
  const status =
    (days !== null && days <= 0) || (distance !== null && distance <= 0)
      ? "Vencido"
      : (days !== null && days <= 30) || (distance !== null && distance <= 500)
        ? "Próximo"
        : day === null && km === null
          ? "Sem previsão"
          : "Programado";
  return { day, km, days, distance, status };
}

export function planDeadline(
  plan: Interval & {
    dueOn: string | null;
    dueKm: number | null;
    cancelled: boolean;
  },
  last: Anchor | undefined,
  today: string,
  currentKm: number | null,
) {
  const recurring = plan.intervalMonths !== null || plan.intervalKm !== null;
  const next = deadline(
    last
      ? plan.intervalMonths === null
        ? null
        : addMonths(last.day, plan.intervalMonths)
      : plan.dueOn,
    last
      ? plan.intervalKm === null || last.km === null
        ? null
        : last.km + plan.intervalKm
      : plan.dueKm,
    today,
    currentKm,
  );
  return {
    ...next,
    status: plan.cancelled
      ? "Cancelado"
      : last && !recurring
        ? "Realizado"
        : next.status,
  };
}

export function componentProgress(
  record: Interval & { installedOn: string | null; installedKm: number | null },
  today: string,
  currentKm: number | null,
) {
  const distance =
    currentKm === null ||
    record.installedKm === null ||
    currentKm < record.installedKm
      ? null
      : currentKm - record.installedKm;
  const elapsed =
    record.installedOn === null
      ? null
      : -daysRemaining(record.installedOn, today);
  const next = deadline(
    record.installedOn && record.intervalMonths
      ? addMonths(record.installedOn, record.intervalMonths)
      : null,
    record.installedKm !== null && record.intervalKm
      ? record.installedKm + record.intervalKm
      : null,
    today,
    currentKm,
  );
  const shareKm =
    distance === null || !record.intervalKm
      ? null
      : distance / record.intervalKm;
  const shareDate =
    elapsed === null || !next.day || !record.installedOn
      ? null
      : elapsed / daysRemaining(next.day, record.installedOn);
  const known = [shareKm, shareDate].filter((share) => share !== null);
  return {
    next,
    distance,
    elapsed,
    progress: known.length
      ? Math.round(Math.min(1, Math.max(0, ...known)) * 100)
      : null,
  };
}

export function hasNs400zReference(vehicle: {
  make: string | null;
  model: string | null;
  trim: string | null;
  type: string | null;
}) {
  return (
    (vehicle.type === null || vehicle.type === "motorcycle") &&
    vehicle.make?.trim().toLowerCase() === "bajaj" &&
    /^ns\s*400\s*z$/i.test(vehicle.model?.trim() ?? "") &&
    /^pewter\s+(grey|gray)$/i.test(vehicle.trim?.trim() ?? "")
  );
}

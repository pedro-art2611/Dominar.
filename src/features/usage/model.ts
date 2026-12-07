export const usageKinds = ["manual", "fuel", "charge"] as const;
export const costKinds = ["actual", "estimate"] as const;
export const fuels = {
  gasoline: "Gasolina",
  ethanol: "Etanol",
  diesel: "Diesel",
  other: "Outro",
} as const;
export type UsageKind = (typeof usageKinds)[number];
export type UsageRecord = {
  kind: UsageKind;
  day: string;
  time: string | null;
  km: number | null;
  quantity: number | null;
  cents: number | null;
  costKind: (typeof costKinds)[number] | null;
  full: boolean | null;
};
type Baseline = { km: number | null; day: string | null };
type Period = { from: string; to: string };

export function compareUsage(a: UsageRecord, b: UsageRecord) {
  return (
    a.day.localeCompare(b.day) || (a.time ?? "").localeCompare(b.time ?? "")
  );
}

export function validReading(
  record: UsageRecord,
  rows: readonly UsageRecord[],
  initial: Baseline,
) {
  const km = record.km;
  if (km === null) return true;
  if (
    initial.km !== null &&
    (!initial.day || record.day >= initial.day) &&
    km < initial.km
  )
    return false;
  if (
    initial.km !== null &&
    initial.day &&
    record.day < initial.day &&
    km > initial.km
  )
    return false;
  return rows.every((row) => {
    if (row.km === null) return true;
    if (row.day === record.day && (!row.time || !record.time)) return true;
    const order = compareUsage(record, row);
    return order < 0 ? km <= row.km : order > 0 ? km >= row.km : km === row.km;
  });
}

export function usageMetrics(
  rows: readonly UsageRecord[],
  initial: Baseline,
  period: Period,
) {
  const ordered = rows.toSorted(
    (a, b) => compareUsage(a, b) || (a.km ?? -1) - (b.km ?? -1),
  );
  const inPeriod = (day: string) => day >= period.from && day <= period.to;
  const readings = ordered
    .filter((row) => row.km !== null)
    .map((row) => ({ day: row.day, km: row.km! }));
  if (initial.km !== null && initial.day)
    readings.push({ day: initial.day, km: initial.km });
  const values = readings.filter((row) => row.day <= period.to);
  const prior = values.filter((row) => row.day < period.from);
  const inside = values.filter((row) => inPeriod(row.day));
  const maximum = (points: typeof values) =>
    points.reduce<number | null>(
      (n, row) => (n === null ? row.km : Math.max(n, row.km)),
      null,
    );
  const minimum = inside.reduce<number | null>(
    (n, row) => (n === null ? row.km : Math.min(n, row.km)),
    null,
  );
  const start = maximum(prior) ?? (inside.length > 1 ? minimum : null);
  const end = maximum(inside);
  let anchor: UsageRecord | undefined;
  let volume = 0,
    cost = 0,
    km = 0,
    cycleVolume = 0,
    cycleCost = 0;
  const fills = ordered.filter((row) => row.kind === "fuel");
  const ambiguous = new Set<UsageRecord>();
  for (let i = 1; i < fills.length; i++) {
    const a = fills[i - 1],
      b = fills[i];
    if (a.day === b.day && (!a.time || !b.time || a.time === b.time)) {
      ambiguous.add(a);
      ambiguous.add(b);
    }
    // Uma hora ausente também pode tornar ambígua uma leitura não adjacente.
  }
  const daysWithUnknownTime = new Set(
    fills.filter((row) => !row.time).map((row) => row.day),
  );
  const countsByDay = new Map<string, number>();
  for (const row of fills)
    countsByDay.set(row.day, (countsByDay.get(row.day) ?? 0) + 1);
  const cycles: { day: string; distance: number; volume: number }[] = [];
  for (const row of fills) {
    if (
      row.km === null ||
      row.quantity === null ||
      ambiguous.has(row) ||
      (daysWithUnknownTime.has(row.day) && countsByDay.get(row.day)! > 1)
    ) {
      anchor = undefined;
      volume = 0;
      cost = 0;
      continue;
    }
    if (anchor) {
      volume += row.quantity;
      cost += row.cents ?? 0;
    }
    if (!row.full) continue;
    if (anchor && inPeriod(row.day) && row.km > anchor.km!) {
      const distance = row.km - anchor.km!;
      km += distance;
      cycleVolume += volume;
      cycleCost += cost;
      cycles.push({ day: row.day, distance, volume });
    }
    anchor = row;
    volume = 0;
    cost = 0;
  }
  const quantity = ordered.filter(
    (row) =>
      row.kind !== "manual" && inPeriod(row.day) && row.quantity !== null,
  );
  const effective = ordered.filter(
    (row) =>
      inPeriod(row.day) && row.costKind === "actual" && row.cents !== null,
  );
  return {
    paidCents: effective.length
      ? effective.reduce((sum, row) => sum + row.cents!, 0)
      : null,
    currentKm: maximum(readings) ?? initial.km,
    distanceKm: start !== null && end !== null ? end - start : null,
    quantity: quantity.length
      ? quantity.reduce((sum, row) => sum + row.quantity!, 0)
      : null,
    average: cycleVolume ? (km * 1000) / cycleVolume : null,
    costPerKm: km ? cycleCost / km : null,
    cycles,
  };
}

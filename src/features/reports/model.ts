import { isVehicleDate, isVehicleId } from "../garage/model.ts";
import {
  addCents,
  financePeriod,
  financeToday,
  summarizeFinance,
  type Amount,
} from "../finance/model.ts";

export const presets = {
  "30": "Últimos 30 dias",
  "90": "Últimos 90 dias",
  ano: "Ano atual",
  tudo: "Histórico completo",
  personalizado: "Personalizado",
} as const;
export const tabs = {
  geral: "Visão consolidada",
  financeiro: "Financeiro",
  utilizacao: "Utilização",
  manutencoes: "Manutenções",
} as const;
export type ReportTab = keyof typeof tabs;
export type Query = Record<string, string | string[] | undefined>;

export class ReportInputError extends Error {}

export function reportFilters(query: Query, today = financeToday()) {
  const { veiculo, periodo = "90", inicio, fim, aba = "geral" } = query;
  if (
    typeof aba !== "string" ||
    !Object.hasOwn(tabs, aba) ||
    typeof periodo !== "string" ||
    !Object.hasOwn(presets, periodo) ||
    (veiculo !== undefined &&
      veiculo !== "todos" &&
      (typeof veiculo !== "string" || !isVehicleId(veiculo)))
  ) {
    throw new ReportInputError("Confira os filtros informados.");
  }

  let dates: { from?: string; to?: string } = {};
  if (periodo === "30" || periodo === "90") {
    dates = financePeriod(Number(periodo), today);
  } else if (periodo === "ano") {
    dates = { from: today.slice(0, 4) + "-01-01", to: today };
  } else if (periodo === "personalizado") {
    if (
      typeof inicio !== "string" ||
      typeof fim !== "string" ||
      !isVehicleDate(inicio) ||
      !isVehicleDate(fim) ||
      inicio > fim
    ) {
      throw new ReportInputError("Informe um intervalo de datas válido.");
    }
    dates = { from: inicio, to: fim };
  }
  return {
    ...dates,
    vehicleId: veiculo === "todos" ? undefined : veiculo,
    preset: periodo as keyof typeof presets,
    tab: aba as ReportTab,
  };
}

export type ReportFilters = ReturnType<typeof reportFilters>;

export function inReport(
  day: string | null,
  filters: Pick<ReportFilters, "from" | "to">,
) {
  return (
    day !== null &&
    (!filters.from || day >= filters.from) &&
    (!filters.to || day <= filters.to)
  );
}

export function operatingRows<T extends Amount>(rows: readonly T[]) {
  return rows.filter(
    (row) => row.kind === "expense" || row.kind === "equipment_purchase",
  );
}

export function financialReport(rows: readonly Amount[]) {
  const summary = summarizeFinance(rows);
  const monthly = new Map<string, number>();
  for (const row of operatingRows(rows)) {
    const month = row.occurredOn.slice(0, 7);
    monthly.set(month, addCents(monthly.get(month) ?? 0, row.cents));
  }
  return {
    ...summary,
    categories: {
      ...summary.categories,
      other:
        summary.categories.other +
        summary.operating -
        Object.values(summary.categories).reduce(addCents, 0),
    },
    monthly: [...monthly]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, value]) => ({ month, value })),
  };
}

export function monthlyConsumption(
  cycles: readonly { day: string; distance: number; volume: number }[],
) {
  const months = new Map<string, { distance: number; volume: number }>();
  for (const cycle of cycles) {
    const key = cycle.day.slice(0, 7);
    const total = months.get(key) ?? { distance: 0, volume: 0 };
    months.set(key, {
      distance: total.distance + cycle.distance,
      volume: total.volume + cycle.volume,
    });
  }
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, total]) => ({
      month,
      value: (total.distance * 1000) / total.volume,
    }));
}

export type CsvCell = string | number | null | undefined;
export function csv(rows: readonly (readonly CsvCell[])[]) {
  const quote = (value: CsvCell) => {
    let text = value == null ? "" : String(value);
    if (
      typeof value === "string" &&
      (/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(text) ||
        /^[\p{Cc}\p{Cf}]/u.test(text))
    )
      text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return (
    "\uFEFF" + rows.map((row) => row.map(quote).join(";")).join("\r\n") + "\r\n"
  );
}

export function reportCategory(
  labels: Readonly<Record<string, string>>,
  key: string,
) {
  return Object.hasOwn(labels, key) ? labels[key] : "Outros";
}

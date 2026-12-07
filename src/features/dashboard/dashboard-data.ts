import type { Powertrain } from "../garage/model.ts";

export const spendingCategories = [
  { id: "fuel", label: "Combustível", color: "var(--color-chart-fuel)" },
  {
    id: "maintenance",
    label: "Manutenção",
    color: "var(--color-chart-maintenance)",
  },
  {
    id: "equipment",
    label: "Equipamentos",
    color: "var(--color-chart-equipment)",
  },
  { id: "other", label: "Outros", color: "var(--color-muted)" },
] as const;

export type Spending = Record<
  (typeof spendingCategories)[number]["id"],
  number
>;

export type VehicleSummary = {
  make?: string;
  model?: string;
  nickname?: string;
  year?: string;
  trim?: string;
  odometerKm?: number;
  initialOdometerKm?: number;
  powertrain?: Powertrain;
  averageKmPerLiter?: number;
  since?: string;
  image?: string;
  detailsHref?: string;
};

export type DashboardData = {
  spending?: Spending;
  distanceKm?: number;
  vehicle?: VehicleSummary;
  upcoming?: readonly {
    title: string;
    description: string;
    date?: string;
    target?: string;
    href?: string;
    id?: string;
  }[];
  goals?: readonly { title: string; savedCents: number; targetCents: number }[];
};

export function summarizeSpending(spending: Spending) {
  const totalCents = spendingCategories.reduce(
    (total, { id }) => total + spending[id],
    0,
  );
  let cumulative = 0;

  const categories = spendingCategories.map((category) => {
    const cents = spending[category.id];
    const start = cumulative;
    cumulative += cents;
    const from = totalCents ? (start / totalCents) * 100 : 0;
    const to = totalCents ? (cumulative / totalCents) * 100 : 0;
    const percent = (Math.round(to * 10) - Math.round(from * 10)) / 10;

    return { ...category, cents, from, to, percent };
  });

  return { totalCents, categories };
}

export type SpendingSummary = ReturnType<typeof summarizeSpending>;

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const percentage = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});
const shortDate = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export const formatMoney = (cents: number) => currency.format(cents / 100);
export const formatDecimal = (value: number) => decimal.format(value);
export const formatPercent = (value: number) => percentage.format(value / 100);
export const formatDate = (date: string) => shortDate.format(new Date(date));

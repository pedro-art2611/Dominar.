import type { DashboardData } from "./dashboard-data";

export const demoPeriods = ["30", "90"] as const;
export type DemoPeriod = (typeof demoPeriods)[number];

const samples = {
  "30": {
    spending: { fuel: 34600, maintenance: 15200, equipment: 8240, other: 0 },
    distanceKm: 1180,
  },
  "90": {
    spending: { fuel: 86200, maintenance: 32100, equipment: 8240, other: 0 },
    distanceKm: 2820,
  },
} satisfies Record<DemoPeriod, DashboardData>;

export const demoReferenceDate = "2026-11-30";

export function getDemoDashboard(period: DemoPeriod): DashboardData {
  return {
    ...samples[period],
    vehicle: {
      make: "Bajaj",
      model: "NS400Z",
      year: "2026",
      trim: "Pewter Grey",
      odometerKm: 4260,
      averageKmPerLiter: 26.8,
      since: "2026-07-18",
      image: "/demonstracao/ns400z-pewter-grey.webp",
    },
    upcoming: [
      {
        title: "Revisão dos 5.000 km",
        description: "Conferir óleo, transmissão e pneus",
        date: "2026-12-12",
      },
      {
        title: "Calibragem dos pneus",
        description: "Verificar a pressão a frio",
        date: "2026-12-06",
      },
    ],
    goals: [
      {
        title: "Reserva para manutenção",
        savedCents: 64000,
        targetCents: 120000,
      },
    ],
  };
}

import { financeRepository } from "../finance/repository.ts";
import { financeToday } from "../finance/model.ts";
import { garageRepository } from "../garage/repository.ts";
import { insuranceUpcoming } from "../insurance/model.ts";
import { insuranceRepository } from "../insurance/repository.ts";
import { maintenanceRepository } from "../maintenance/repository.ts";
import { planDeadline } from "../maintenance/model.ts";
import { usageMetrics } from "../usage/model.ts";
import { usageRepository } from "../usage/repository.ts";
import {
  financialReport,
  inReport,
  monthlyConsumption,
  ReportInputError,
  type ReportFilters,
} from "./model.ts";

type Database = Parameters<typeof garageRepository>[0];

export async function readReport(
  db: Database,
  ownerId: string,
  filters: ReportFilters,
  today = financeToday(),
) {
  const garage = garageRepository(db, ownerId);
  const financialVehicles = await garage.list();
  const vehicles = financialVehicles.filter(
    (car) => car.status === "active" || car.status === "sold",
  );
  const selected = vehicles.find((car) => car.id === filters.vehicleId);
  if (filters.vehicleId && !selected)
    throw new ReportInputError("Veículo indisponível para este relatório.");

  const scope = selected ? [selected] : vehicles;
  const usageRepo = usageRepository(db, ownerId);
  const maintenanceRepo = maintenanceRepository(db, ownerId);
  const insuranceRepo = insuranceRepository(db, ownerId);
  const [journal, details] = await Promise.all([
    financeRepository(db, ownerId).journal(filters),
    Promise.all(
      scope.map(async (car) => {
        const [records, maintenance, insurance] = await Promise.all([
          usageRepo.list(car.id),
          maintenanceRepo.list(car.id),
          insuranceRepo.list(car.id),
        ]);
        const baseline = { km: car.initialOdometerKm, day: car.acquiredOn };
        const metrics = usageMetrics(records, baseline, {
          from: filters.from ?? "0001-01-01",
          to: filters.to ?? "9999-12-31",
        });
        const current = usageMetrics(records, baseline, {
          from: today,
          to: today,
        }).currentKm;
        const commitments = insuranceUpcoming(insurance, today).map((item) => ({
          id: item.id,
          title: item.title,
          day: item.day,
          detail: item.detail,
        }));
        if (car.status !== "sold") {
          for (const plan of maintenance.plans) {
            const deadline = planDeadline(
              plan,
              maintenance.services.find(
                (service) => service.planId === plan.id,
              ),
              today,
              current,
            );
            if (
              deadline.status === "Realizado" ||
              deadline.status === "Cancelado"
            )
              continue;
            commitments.push({
              id: plan.id,
              title: plan.title,
              day: deadline.day,
              detail: [
                deadline.status,
                deadline.km === null ? null : deadline.km + " km",
              ]
                .filter(Boolean)
                .join(" · "),
            });
          }
        }
        return {
          car,
          metrics,
          records: records.filter((row) => inReport(row.day, filters)),
          services: maintenance.services.filter((row) =>
            inReport(row.day, filters),
          ),
          replacements: maintenance.components.filter((row) =>
            inReport(row.retiredOn, filters),
          ),
          unpricedPayments: insurance.payments.flatMap((row) =>
            row.paidOn &&
            inReport(row.paidOn, filters) &&
            (row.paidCents === null || row.paidCents === 0)
              ? [
                  {
                    id: row.id,
                    day: row.paidOn,
                    vehicleId: car.id,
                    category: row.policyId
                      ? ("insurance" as const)
                      : ("documentation" as const),
                    description: "Parcela " + row.number,
                    cents: row.paidCents,
                  },
                ]
              : [],
          ),
          commitments,
        };
      }),
    ),
  ]);
  const movements = journal;
  const realizedMaintenancePayments = movements.flatMap((row) =>
    row.kind === "expense" &&
    (row.category === "maintenance" ||
      row.category === "insurance" ||
      row.category === "documentation")
      ? [
          {
            id: row.id,
            day: row.occurredOn,
            vehicleId: row.vehicleId,
            category: row.category,
            description: row.description,
            cents: row.cents,
          },
        ]
      : [],
  );
  const maintenancePayments = [
    ...realizedMaintenancePayments,
    ...details.flatMap((item) => item.unpricedPayments),
  ].sort((a, b) => b.day.localeCompare(a.day));
  const financial = financialReport(movements);
  const measured = details.filter((item) => item.metrics.distanceKm !== null);
  const individual = selected ? details[0]?.metrics : undefined;
  const combustion =
    selected?.powertrain === "combustion" || selected?.powertrain === "hybrid";
  return {
    vehicles,
    financialVehicles,
    maintenancePayments,
    selected,
    movements,
    financial,
    details,
    measuredVehicles: measured.length,
    scopeSize: scope.length,
    distance: measured.length
      ? measured.reduce(
          (total, item) => total + (item.metrics.distanceKm ?? 0),
          0,
        )
      : null,
    consumption: combustion ? (individual?.average ?? null) : null,
    costPerKm: combustion ? (individual?.costPerKm ?? null) : null,
    history: combustion ? monthlyConsumption(individual?.cycles ?? []) : [],
    agenda: details
      .flatMap((item) =>
        item.commitments.map((row) => ({ ...row, car: item.car })),
      )
      .sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999")),
  };
}

export type Report = Awaited<ReturnType<typeof readReport>>;
export function vehicleLabel(car: Report["vehicles"][number]) {
  return (
    [car.nickname, [car.make, car.model].filter(Boolean).join(" "), car.trim]
      .filter(Boolean)
      .join(" · ") || "Veículo sem identificação"
  );
}

import { privateInsurance } from "../../../../features/insurance/server";
import { insuranceUpcoming } from "../../../../features/insurance/model";
import { privateMaintenance } from "../../../../features/maintenance/server";
import { planDeadline } from "../../../../features/maintenance/model";
import { privateUsage } from "../../../../features/usage/server";
import { usageMetrics } from "../../../../features/usage/model";
import type { Metadata } from "next";
import { Dashboard } from "../../../../features/dashboard/dashboard";
import {
  summarizeFinance,
  financePeriod,
} from "../../../../features/finance/model";
import { privateFinance } from "../../../../features/finance/server";
import { readGarageSelection } from "../../../../features/garage/server";

export const metadata: Metadata = { title: "Visão geral | Dominar." };

export default async function OverviewPage() {
  const [{ selected }, finance] = await Promise.all([
    readGarageSelection(),
    privateFinance(),
  ]);
  const period = financePeriod(30);
  const records = selected
    ? await (await privateUsage()).list(selected.id)
    : [];
  const usage = selected
    ? usageMetrics(
        records,
        { km: selected.initialOdometerKm, day: selected.acquiredOn },
        period,
      )
    : null;
  const maintenance = selected
    ? await (await privateMaintenance()).list(selected.id)
    : null;
  const upcoming = maintenance?.plans.flatMap((plan) => {
    const due = planDeadline(
      plan,
      maintenance.services.find((row) => row.planId === plan.id),
      period.to,
      usage?.currentKm ?? null,
    );
    if (due.status === "Realizado" || due.status === "Cancelado") return [];
    const target =
      due.km === null
        ? undefined
        : new Intl.NumberFormat("pt-BR").format(due.km) + " km";
    return [
      {
        id: plan.id,
        title: plan.title,
        description: [due.status, target].filter(Boolean).join(" · "),
        date: due.day ?? undefined,
        target,
        href: `/manutencoes?veiculo=${selected!.id}&acao=planejar&registro=${plan.id}#editor`,
      },
    ];
  });
  const insurance = selected
    ? await (await privateInsurance()).list(selected.id)
    : null;
  const obligations =
    insurance && selected
      ? insuranceUpcoming(insurance, period.to)
          .slice(0, 6)
          .map((row) => ({
            id: row.id,
            title: row.title,
            description: row.detail,
            date: row.day ?? undefined,
            target: row.day ? undefined : "Sem data informada",
            href: `/seguro-documentacao?veiculo=${selected.id}&aba=${row.tab}&acao=${row.action}&registro=${row.id}#editor`,
          }))
      : [];
  const rows = await finance.journal({
    ...period,
    vehicleId: selected?.id,
  });
  const { operating, categories } = summarizeFinance(rows);
  const spending =
    operating || usage?.paidCents === 0
      ? {
          fuel: categories.fuel,
          maintenance: categories.maintenance,
          equipment: categories.equipment,
          other:
            operating -
            categories.fuel -
            categories.maintenance -
            categories.equipment,
        }
      : undefined;
  return (
    <Dashboard
      financialScope={
        selected
          ? "Despesas operacionais do veículo selecionado · últimos 30 dias"
          : "Despesas operacionais de toda a garagem · últimos 30 dias"
      }
      data={{
        spending,
        upcoming: [...(upcoming ?? []), ...obligations],
        distanceKm: usage?.distanceKm ?? undefined,
        vehicle: selected
          ? {
              make: selected.make ?? undefined,
              model: selected.model ?? undefined,
              nickname: selected.nickname ?? undefined,
              year: (
                selected.modelYear ?? selected.manufactureYear
              )?.toString(),
              trim: selected.trim ?? undefined,
              odometerKm: records.some((row) => row.km !== null)
                ? (usage?.currentKm ?? undefined)
                : undefined,
              averageKmPerLiter:
                selected.powertrain === "combustion" ||
                selected.powertrain === "hybrid"
                  ? (usage?.average ?? undefined)
                  : undefined,
              initialOdometerKm: selected.initialOdometerKm ?? undefined,
              powertrain: selected.powertrain ?? undefined,
              since: selected.acquiredOn ?? undefined,
              detailsHref: `/garagem/${selected.id}`,
            }
          : undefined,
      }}
    />
  );
}

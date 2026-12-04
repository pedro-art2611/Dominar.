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
  const rows = await finance.journal({
    ...financePeriod(30),
    vehicleId: selected?.id,
  });
  const { operating, categories } = summarizeFinance(rows);
  const spending = operating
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
        vehicle: selected
          ? {
              make: selected.make ?? undefined,
              model: selected.model ?? undefined,
              nickname: selected.nickname ?? undefined,
              year: (
                selected.modelYear ?? selected.manufactureYear
              )?.toString(),
              trim: selected.trim ?? undefined,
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

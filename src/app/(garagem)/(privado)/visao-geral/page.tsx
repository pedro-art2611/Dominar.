import type { Metadata } from "next";
import { Dashboard } from "../../../../features/dashboard/dashboard";
import { readGarageSelection } from "../../../../features/garage/server";

export const metadata: Metadata = { title: "Visão geral | Dominar." };

export default async function OverviewPage() {
  const { selected } = await readGarageSelection();

  return (
    <Dashboard
      data={
        selected
          ? {
              vehicle: {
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
              },
            }
          : {}
      }
    />
  );
}

import type { ReactNode } from "react";
import { GarageShell } from "../../../components/shell/garage-shell";
import { vehicleTitle } from "../../../features/garage/model";
import { readGarageSelection } from "../../../features/garage/server";
import "../../../features/garage/garage.css";
import "../../../features/acquisition/acquisition.css";

export default async function PrivateGarageLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { active, selected } = await readGarageSelection();
  const options = active.map((vehicle) => ({
    id: vehicle.id,
    label: vehicleTitle(vehicle),
  }));

  return (
    <GarageShell
      authenticated
      vehicleOptions={options}
      selectedId={selected?.id}
    >
      {children}
    </GarageShell>
  );
}

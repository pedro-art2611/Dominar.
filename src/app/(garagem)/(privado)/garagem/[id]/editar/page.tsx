import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeading } from "../../../../../../components/ui";
import { privateGarage } from "../../../../../../features/garage/server";
import {
  VehicleForm,
  type FormValues,
} from "../../../../../../features/garage/vehicle-form";
import { vehicleTitle } from "../../../../../../features/garage/model";

export const metadata: Metadata = { title: "Editar veículo | Dominar." };

export default async function EditVehiclePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [garage, { id }] = await Promise.all([privateGarage(), params]);
  const vehicle = await garage.find(id);
  if (!vehicle) notFound();

  const initial: FormValues = {
    nickname: vehicle.nickname ?? "",
    make: vehicle.make ?? "",
    model: vehicle.model ?? "",
    trim: vehicle.trim ?? "",
    manufactureYear: vehicle.manufactureYear?.toString() ?? "",
    modelYear: vehicle.modelYear?.toString() ?? "",
    initialOdometerKm: vehicle.initialOdometerKm?.toString() ?? "",
    type: vehicle.type ?? "",
    powertrain: vehicle.powertrain ?? "",
    status: vehicle.status,
    acquiredOn: vehicle.acquiredOn ?? "",
    soldOn: vehicle.soldOn ?? "",
    notes: vehicle.notes ?? "",
  };

  return (
    <>
      <PageHeading title="Editar veículo" description={vehicleTitle(vehicle)} />
      <VehicleForm id={vehicle.id} initial={initial} />
    </>
  );
}

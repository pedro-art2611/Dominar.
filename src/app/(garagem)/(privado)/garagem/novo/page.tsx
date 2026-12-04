import type { Metadata } from "next";
import { PageHeading } from "../../../../../components/ui";
import { requireSession } from "../../../../../lib/auth/server";
import { VehicleForm } from "../../../../../features/garage/vehicle-form";

export const metadata: Metadata = { title: "Adicionar veículo | Dominar." };

export default async function NewVehiclePage() {
  await requireSession();
  return (
    <>
      <PageHeading
        title="Adicionar veículo"
        description="Cadastre um veículo ou adicione um modelo ao planejamento."
      />
      <VehicleForm />
    </>
  );
}

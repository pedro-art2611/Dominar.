import type { Metadata } from "next";
import { ArrowLeft, Pencil } from "lucide-react";
import { notFound } from "next/navigation";
import { ButtonLink, Card, PageHeading } from "../../../../../components/ui";
import {
  formatDate,
  formatDecimal,
} from "../../../../../features/dashboard/dashboard-data";
import {
  nextOwnershipStatus,
  powertrainLabels,
  typeLabels,
  vehicleTitle,
} from "../../../../../features/garage/model";
import { privateGarage } from "../../../../../features/garage/server";
import { StatusForm } from "../../../../../features/garage/status-form";
import {
  VehicleArtwork,
  VehicleStatus,
} from "../../../../../features/garage/vehicle-card";

export const metadata: Metadata = { title: "Veículo | Dominar." };

export default async function VehiclePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ resultado?: string }>;
}) {
  const [garage, { id }, { resultado }] = await Promise.all([
    privateGarage(),
    params,
    searchParams,
  ]);
  const vehicle = await garage.find(id);
  if (!vehicle) notFound();

  const target = nextOwnershipStatus(vehicle.status);
  const feedback =
    resultado === "cadastrado"
      ? "Veículo cadastrado."
      : resultado === "editado"
        ? "Informações atualizadas."
        : resultado === "status"
          ? "Status de propriedade atualizado."
          : null;
  const facts = [
    ["Fabricante", vehicle.make],
    ["Modelo", vehicle.model],
    ["Cor ou versão", vehicle.trim],
    ["Tipo de veículo", vehicle.type && typeLabels[vehicle.type]],
    ["Motorização", vehicle.powertrain && powertrainLabels[vehicle.powertrain]],
    ["Ano de fabricação", vehicle.manufactureYear],
    ["Ano-modelo", vehicle.modelYear],
    [
      "Odômetro inicial",
      vehicle.initialOdometerKm === null
        ? null
        : `${formatDecimal(vehicle.initialOdometerKm)} km`,
    ],
    ["Aquisição", vehicle.acquiredOn && formatDate(vehicle.acquiredOn)],
    ["Venda", vehicle.soldOn && formatDate(vehicle.soldOn)],
  ].filter(([, value]) => value !== null);

  return (
    <>
      <div className="garage-heading">
        <PageHeading
          title={vehicleTitle(vehicle)}
          description="Informações do veículo e situação de propriedade."
        />
        <div className="garage-buttons">
          <ButtonLink href="/garagem">
            <ArrowLeft size={16} aria-hidden="true" /> Voltar à garagem
          </ButtonLink>
          <ButtonLink href={`/garagem/${id}/editar`} variant="primary">
            <Pencil size={16} aria-hidden="true" /> Editar veículo
          </ButtonLink>
        </div>
      </div>
      {feedback && (
        <p className="garage-feedback" role="status">
          {feedback}
        </p>
      )}
      <Card className="garage-detail">
        <VehicleArtwork />
        <div className="garage-detail-content">
          <div className="garage-card-title">
            <h2>Dados do veículo</h2>
            <VehicleStatus status={vehicle.status} />
          </div>
          {facts.length ? (
            <dl className="garage-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted">
              Os detalhes podem ser preenchidos na edição.
            </p>
          )}
          {vehicle.notes && (
            <div className="garage-notes">
              <h3>Observações</h3>
              <p>{vehicle.notes}</p>
            </div>
          )}
          {target && (
            <StatusForm key={vehicle.status} id={id} target={target} />
          )}
        </div>
      </Card>
    </>
  );
}

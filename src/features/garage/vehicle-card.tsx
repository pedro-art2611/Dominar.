import { ArrowRight, Gauge, Warehouse } from "lucide-react";
import { Badge, ButtonLink, Card } from "../../components/ui";
import { formatDecimal } from "../dashboard/dashboard-data";
import {
  powertrainLabels,
  statusLabels,
  typeLabels,
  vehicleTitle,
  type OwnershipStatus,
} from "./model";
import type { Vehicle } from "./repository";

export function VehicleStatus({ status }: { status: OwnershipStatus }) {
  return (
    <Badge
      tone={
        status === "active"
          ? "success"
          : status === "planned"
            ? "info"
            : "neutral"
      }
    >
      {statusLabels[status]}
    </Badge>
  );
}

export function VehicleArtwork() {
  return (
    <div className="garage-artwork" aria-hidden="true">
      <Warehouse size={34} strokeWidth={1.35} />
    </div>
  );
}

export function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const {
    id,
    status,
    initialOdometerKm,
    type,
    powertrain,
    make,
    model,
    modelYear,
    manufactureYear,
  } = vehicle;
  const title = vehicleTitle(vehicle);
  const subtitle = [
    vehicle.nickname && [make, model].filter(Boolean).join(" "),
    modelYear ?? manufactureYear,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Card className="garage-card">
      <VehicleArtwork />
      <div className="garage-card-content">
        <div className="garage-card-title">
          <h2>{title}</h2>
          <VehicleStatus status={status} />
        </div>
        {subtitle && <p className="garage-card-subtitle">{subtitle}</p>}
        <div className="garage-card-facts">
          {type && <span>{typeLabels[type]}</span>}
          {powertrain && <span>{powertrainLabels[powertrain]}</span>}
          {initialOdometerKm !== null && (
            <span>
              <Gauge size={15} aria-hidden="true" />{" "}
              {formatDecimal(initialOdometerKm)} km iniciais
            </span>
          )}
        </div>
        <ButtonLink href={`/garagem/${id}`}>
          Ver detalhes <ArrowRight size={16} aria-hidden="true" />
        </ButtonLink>
      </div>
    </Card>
  );
}

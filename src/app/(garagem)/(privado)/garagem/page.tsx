import type { Metadata } from "next";
import { Plus, Warehouse } from "lucide-react";
import Link from "next/link";
import {
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "../../../../components/ui";
import {
  isOwnershipStatus,
  ownershipStatuses,
  statusLabels,
} from "../../../../features/garage/model";
import { privateGarage } from "../../../../features/garage/server";
import { VehicleCard } from "../../../../features/garage/vehicle-card";

export const metadata: Metadata = { title: "Garagem | Dominar." };

export default async function GaragePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const [garage, query] = await Promise.all([privateGarage(), searchParams]);
  const filter = isOwnershipStatus(query.status) ? query.status : undefined;
  const all = await garage.list();
  const vehicles = filter ? all.filter((item) => item.status === filter) : all;

  return (
    <>
      <div className="garage-heading">
        <PageHeading
          title="Garagem"
          description="Seus veículos e o histórico de propriedade."
        />
        {all.length > 0 && (
          <ButtonLink href="/garagem/novo" variant="primary">
            <Plus size={18} aria-hidden="true" /> Adicionar veículo
          </ButtonLink>
        )}
      </div>
      {all.length > 0 && (
        <nav
          aria-label="Filtrar veículos por status"
          className="garage-filters"
        >
          <Link href="/garagem" aria-current={!filter ? "page" : undefined}>
            Todos <span>{all.length}</span>
          </Link>
          {ownershipStatuses.map((status) => (
            <Link
              key={status}
              href={`/garagem?status=${status}`}
              aria-current={filter === status ? "page" : undefined}
            >
              {statusLabels[status]}{" "}
              <span>{all.filter((item) => item.status === status).length}</span>
            </Link>
          ))}
        </nav>
      )}
      {vehicles.length ? (
        <div className="garage-grid">
          {vehicles.map((vehicle) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} />
          ))}
        </div>
      ) : (
        <Card className="vehicle-panel" aria-labelledby="garage-title">
          <div className="panel-heading">
            <h2 id="garage-title">Veículos</h2>
          </div>
          <EmptyState
            icon={Warehouse}
            title={
              filter
                ? "Nenhum veículo neste status"
                : "Nenhum veículo na garagem"
            }
            description={
              filter
                ? "Escolha outro filtro para ver os demais veículos."
                : "Cadastre um veículo adquirido ou inclua um que você planeja ter."
            }
          >
            {filter ? (
              <ButtonLink href="/garagem">Ver todos</ButtonLink>
            ) : (
              <ButtonLink href="/garagem/novo" variant="primary">
                <Plus size={18} aria-hidden="true" /> Adicionar veículo
              </ButtonLink>
            )}
          </EmptyState>
        </Card>
      )}
    </>
  );
}

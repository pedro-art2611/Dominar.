import type { Metadata } from "next";
import { ArrowRight, ClipboardList } from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "../../../../components/ui";
import { saveAcquisition } from "../../../../features/acquisition/actions";
import { planFields } from "../../../../features/acquisition/fields";
import { money, planLabels } from "../../../../features/acquisition/model";
import { RecordForm } from "../../../../features/acquisition/record-form";
import { privateAcquisition } from "../../../../features/acquisition/server";

export const metadata: Metadata = { title: "Planejamento | Dominar." };

export default async function PlanningPage() {
  const repo = await privateAcquisition();
  const [plans, vehicles] = await Promise.all([
    repo.listPlans(),
    repo.vehicles(),
  ]);
  const desired = vehicles
    .filter(({ status }) => status === "planned")
    .map(({ id, label }) => ({ value: id, label }));
  const sale = vehicles
    .filter(({ status }) => status === "active")
    .map(({ id, label }) => ({ value: id, label }));

  return (
    <>
      <PageHeading
        title="Planejamento"
        description="Compare ofertas e prepare o orçamento da próxima aquisição."
      />
      <Card className="purchase-panel">
        <details open={!plans.length}>
          <summary>Novo planejamento</summary>
          {desired.length ? (
            <RecordForm
              fields={planFields(desired, sale)}
              label="Criar planejamento"
              action={saveAcquisition.bind(null, { kind: "plan", id: null })}
            />
          ) : (
            <div className="purchase-block">
              <p className="text-muted">
                Cadastre um veículo com status Planejado para montar o
                orçamento.
              </p>
              <ButtonLink href="/garagem/novo">Adicionar veículo</ButtonLink>
            </div>
          )}
        </details>
      </Card>
      {plans.length ? (
        <div className="garage-grid">
          {plans.map((plan) => (
            <Card key={plan.id} className="purchase-panel purchase-entry">
              <div className="garage-card-title">
                <h2>{plan.title}</h2>
                <Badge
                  tone={
                    plan.status === "open"
                      ? "info"
                      : plan.status === "acquired"
                        ? "success"
                        : "neutral"
                  }
                >
                  {planLabels[plan.status]}
                </Badge>
              </div>
              <p>{vehicles.find(({ id }) => id === plan.vehicleId)?.label}</p>
              <p>Orçamento disponível: {money(plan.availableCents)}</p>
              <ButtonLink href={`/planejamento/${plan.id}`}>
                Ver planejamento <ArrowRight size={17} aria-hidden="true" />
              </ButtonLink>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="Nenhum planejamento"
            description="Crie um planejamento para organizar ofertas, itens, reservas e etapas."
          />
        </Card>
      )}
    </>
  );
}

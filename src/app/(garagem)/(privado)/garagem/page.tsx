import { requireSession } from "../../../../lib/auth/server";
import type { Metadata } from "next";
import { ArrowLeft, Warehouse } from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "../../../../components/ui";

export const metadata: Metadata = { title: "Garagem | Dominar." };

export default async function GaragePage() {
  await requireSession();
  return (
    <>
      <PageHeading
        title="Garagem"
        description="Seus veículos e o histórico de propriedade."
      />
      <Card className="vehicle-panel" aria-labelledby="garage-title">
        <div className="panel-heading">
          <h2 id="garage-title">Veículos</h2>
          <Badge tone="info">Garagem vazia</Badge>
        </div>
        <EmptyState
          icon={Warehouse}
          title="Nenhum veículo na garagem"
          description="Seus veículos cadastrados aparecerão aqui."
        >
          <ButtonLink href="/visao-geral">
            <ArrowLeft size={17} aria-hidden="true" /> Voltar à visão geral
          </ButtonLink>
        </EmptyState>
      </Card>
    </>
  );
}

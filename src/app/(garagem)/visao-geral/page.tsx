import type { Metadata } from "next";
import {
  ArrowRight,
  CalendarDays,
  Fuel,
  Gauge,
  Layers,
  Warehouse,
  Wrench,
} from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  Indicator,
  PageHeading,
} from "../../../components/ui";

export const metadata: Metadata = { title: "Visão geral | Dominar." };

export default function OverviewPage() {
  return (
    <>
      <PageHeading
        title="Visão geral"
        description="Indicadores e próximas ações da sua garagem."
      />
      <dl className="indicators" aria-label="Indicadores da garagem">
        <Indicator icon={Layers} label="Gastos totais" />
        <Indicator icon={Fuel} label="Combustível" />
        <Indicator icon={Wrench} label="Manutenção" />
        <Indicator icon={Gauge} label="Quilometragem" />
      </dl>
      <div className="overview-panels">
        <Card className="vehicle-panel" aria-labelledby="vehicle-title">
          <div className="panel-heading">
            <h2 id="vehicle-title">Veículo ativo</h2>
            <Badge tone="info">Garagem vazia</Badge>
          </div>
          <EmptyState
            icon={Warehouse}
            title="Nenhum veículo na garagem"
            description="Seu veículo ativo e o histórico dele aparecem aqui quando houver registros."
          >
            <ButtonLink href="/garagem" variant="primary">
              Abrir garagem <ArrowRight size={17} aria-hidden="true" />
            </ButtonLink>
          </EmptyState>
        </Card>
        <Card className="spending-panel" aria-labelledby="spending-title">
          <div className="panel-heading">
            <h2 id="spending-title">Distribuição de gastos</h2>
          </div>
          <div className="spending-empty">
            <div className="spending-ring" aria-hidden="true">
              <Layers size={28} />
            </div>
            <div>
              <h3>Sem dados de gastos</h3>
              <p>Os gastos por categoria aparecem quando houver lançamentos.</p>
            </div>
          </div>
        </Card>
      </div>
      <Card aria-labelledby="actions-title">
        <div className="panel-heading">
          <h2 id="actions-title">Próximas ações</h2>
        </div>
        <div className="action-empty">
          <span className="empty-icon">
            <CalendarDays size={22} aria-hidden="true" />
          </span>
          <div>
            <h3>Nenhuma ação programada</h3>
            <p>Revisões e outros compromissos dos veículos aparecem aqui.</p>
          </div>
        </div>
      </Card>
    </>
  );
}

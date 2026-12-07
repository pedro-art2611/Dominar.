import { powertrainLabels } from "../garage/model";
import Image from "next/image";
import {
  ImageOff,
  ArrowRight,
  CalendarDays,
  FlaskConical,
  Fuel,
  Gauge,
  Layers,
  Target,
  Warehouse,
  Wrench,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  Indicator,
  PageHeading,
} from "../../components/ui";
import {
  formatDate,
  formatDecimal,
  formatMoney,
  summarizeSpending,
  type DashboardData,
  type VehicleSummary,
} from "./dashboard-data";
import { SpendingChart } from "./spending-chart";
import "./dashboard.css";

export function Dashboard({
  data,
  demoControls,
  financialScope,
}: {
  data: DashboardData;
  demoControls?: ReactNode;
  financialScope?: string;
}) {
  const demo = Boolean(demoControls);
  const { spending, distanceKm, vehicle, upcoming, goals } = data;
  const spendingSummary = spending && summarizeSpending(spending);

  return (
    <div className={demo ? "dashboard dashboard--demo" : "dashboard"}>
      <div className="dashboard-header">
        <PageHeading
          title="Visão geral"
          description={
            demo
              ? "Indicadores e planejamento com dados sintéticos."
              : (financialScope ??
                "Indicadores e próximas ações da sua garagem.")
          }
        />
        <div className="dashboard-controls">
          {demo ? (
            <>
              <ButtonLink href="/garagem">
                Garagem real <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
              {demoControls}
            </>
          ) : (
            <ButtonLink href="/demonstracao">
              <FlaskConical size={17} aria-hidden="true" /> Ver demonstração
            </ButtonLink>
          )}
        </div>
      </div>
      <dl className="indicators" aria-label="Indicadores da garagem">
        <Indicator
          icon={Layers}
          label={demo ? "Gastos totais" : "Despesas operacionais"}
          value={spendingSummary && formatMoney(spendingSummary.totalCents)}
        />
        <Indicator
          icon={Fuel}
          label={demo ? "Combustível" : "Combustível ou energia"}
          value={spending && formatMoney(spending.fuel)}
        />
        <Indicator
          icon={Wrench}
          label="Manutenção"
          value={spending && formatMoney(spending.maintenance)}
        />
        <Indicator
          icon={Gauge}
          label="Quilometragem"
          value={
            distanceKm === undefined
              ? undefined
              : `${formatDecimal(distanceKm)} km`
          }
        />
      </dl>

      <div className="overview-panels">
        <Card
          id="veiculo"
          className={
            vehicle
              ? `vehicle-panel dashboard-vehicle${vehicle.image ? "" : " dashboard-vehicle--no-image"}`
              : "vehicle-panel"
          }
          aria-labelledby="vehicle-title"
        >
          {vehicle ? (
            <VehicleStage vehicle={vehicle} />
          ) : (
            <>
              <div className="panel-heading">
                <h2 id="vehicle-title">Veículo ativo</h2>
                <Badge tone="info">Sem seleção</Badge>
              </div>
              <EmptyState
                icon={Warehouse}
                title="Nenhum veículo ativo"
                description="Cadastre ou ative um veículo na garagem para acompanhar seus dados aqui."
              >
                <ButtonLink href="/garagem" variant="primary">
                  Abrir garagem <ArrowRight size={17} aria-hidden="true" />
                </ButtonLink>
              </EmptyState>
            </>
          )}
        </Card>
        <Card className="spending-panel" aria-labelledby="spending-title">
          <div className="panel-heading">
            <h2 id="spending-title">Distribuição de gastos</h2>
          </div>
          {spendingSummary ? (
            <SpendingChart summary={spendingSummary} />
          ) : (
            <div className="spending-empty">
              <div className="spending-ring" aria-hidden="true">
                <Layers size={28} />
              </div>
              <div>
                <h3>Sem dados de gastos</h3>
                <p>
                  Os gastos por categoria aparecem quando houver lançamentos.
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="dashboard-bottom">
        <Card aria-labelledby="actions-title">
          <div className="panel-heading">
            <h2 id="actions-title">Próximas ações</h2>
          </div>
          {upcoming?.length ? (
            <ul className="dashboard-actions">
              {upcoming
                .toSorted((first, second) =>
                  (first.date ?? "9999").localeCompare(second.date ?? "9999"),
                )
                .map(({ id, title, description, date, target, href }) => (
                  <li className="action-empty dashboard-row" key={id ?? title}>
                    <span className="empty-icon">
                      <CalendarDays size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <h3>{href ? <a href={href}>{title}</a> : title}</h3>
                      <p>{description}</p>
                    </div>
                    {date ? (
                      <time dateTime={date}>{formatDate(date)}</time>
                    ) : (
                      <span>{target}</span>
                    )}
                  </li>
                ))}
            </ul>
          ) : (
            <div className="action-empty">
              <span className="empty-icon">
                <CalendarDays size={22} aria-hidden="true" />
              </span>
              <div>
                <h3>Nenhuma ação programada</h3>
                <p>
                  Revisões e outros compromissos dos veículos aparecem aqui.
                </p>
              </div>
            </div>
          )}
        </Card>
        <Card aria-labelledby="goals-title">
          <div className="panel-heading">
            <h2 id="goals-title">Metas e planejamento</h2>
          </div>
          {goals?.length ? (
            <ul className="dashboard-actions">
              {goals.map(({ title, savedCents, targetCents }) => (
                <li className="action-empty dashboard-row goal" key={title}>
                  <span className="empty-icon">
                    <Target size={21} aria-hidden="true" />
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <p>
                      {formatMoney(savedCents)} de {formatMoney(targetCents)}
                    </p>
                    <progress
                      max={targetCents}
                      value={savedCents}
                      aria-label={title}
                    />
                  </div>
                  <span className="goal-percent">
                    {Math.round((savedCents / targetCents) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="action-empty">
              <span className="empty-icon">
                <Target size={22} aria-hidden="true" />
              </span>
              <div>
                <h3>Nenhuma meta cadastrada</h3>
                <p>O acompanhamento das metas aparece aqui.</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function VehicleStage({ vehicle }: { vehicle: VehicleSummary }) {
  const {
    make,
    model,
    nickname,
    year,
    trim,
    odometerKm,
    initialOdometerKm,
    powertrain,
    averageKmPerLiter,
    since,
    image,
    detailsHref,
  } = vehicle;
  const summary = [
    make,
    nickname && model,
    year,
    powertrain && powertrainLabels[powertrain],
  ]
    .filter(Boolean)
    .join(" · ");
  const distance = odometerKm ?? initialOdometerKm;
  const showConsumption =
    averageKmPerLiter !== undefined && powertrain !== "electric";

  return (
    <>
      <div className="vehicle-details">
        <h2 id="vehicle-title">{nickname ?? model ?? "Veículo selecionado"}</h2>
        {(summary || trim) && (
          <p>
            {summary}
            {summary && trim && " · "}
            {trim && (
              <span className={image ? "whitespace-nowrap" : undefined}>
                {trim}
              </span>
            )}
          </p>
        )}
        <Badge tone="success">Veículo ativo</Badge>
        {(distance !== undefined || showConsumption || since) && (
          <dl className="vehicle-facts">
            {distance !== undefined && (
              <div>
                <dt>
                  <Gauge size={17} aria-hidden="true" />
                  {odometerKm === undefined ? "Odômetro inicial" : "Odômetro"}
                </dt>
                <dd>{formatDecimal(distance)} km</dd>
              </div>
            )}
            {showConsumption && (
              <div>
                <dt>
                  <Fuel size={17} aria-hidden="true" />
                  Consumo médio
                </dt>
                <dd>{formatDecimal(averageKmPerLiter)} km/l</dd>
              </div>
            )}
            {since && (
              <div>
                <dt>
                  <CalendarDays size={17} aria-hidden="true" />
                  Na garagem desde
                </dt>
                <dd>
                  <time dateTime={since}>{formatDate(since)}</time>
                </dd>
              </div>
            )}
          </dl>
        )}
        {detailsHref && (
          <ButtonLink className="mt-4" href={detailsHref}>
            Ver detalhes <ArrowRight size={16} aria-hidden="true" />
          </ButtonLink>
        )}
      </div>
      {image ? (
        <figure className="vehicle-figure">
          <Image
            src={image}
            alt={`Ilustração de uma ${make} ${model} em cinza grafite sobre plataforma escura`}
            width={1200}
            height={800}
            sizes="(max-width: 767px) 94vw, (max-width: 1279px) 55vw, 38vw"
            loading="eager"
          />
          <figcaption>Ilustração original · modelo estático</figcaption>
        </figure>
      ) : (
        <div className="vehicle-art-fallback">
          <ImageOff size={24} aria-hidden="true" />
          <p>Veículo sem imagem</p>
        </div>
      )}
    </>
  );
}

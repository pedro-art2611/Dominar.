import type { Metadata } from "next";
import { Gauge, Fuel, Zap, Plus } from "lucide-react";
import Link from "next/link";
import {
  Card,
  PageHeading,
  EmptyState,
  ButtonLink,
} from "../../../../components/ui";
import { money } from "../../../../features/acquisition/model";
import { financePeriod } from "../../../../features/finance/model";
import {
  isVehicleId,
  vehicleTitle,
  powertrainLabels,
} from "../../../../features/garage/model";
import {
  privateGarage,
  readGarageSelection,
} from "../../../../features/garage/server";
import { usageMetrics } from "../../../../features/usage/model";
import {
  MileageChart,
  UsageForm,
  UsageHistory,
  quantity,
  rate,
  showKm,
} from "../../../../features/usage/presentation";
import { privateUsage } from "../../../../features/usage/server";
import "../../../../features/usage/usage.css";

export const metadata: Metadata = { title: "Utilização | Dominar." };

export default async function UsagePage({
  searchParams,
}: {
  searchParams: Promise<{
    veiculo?: string;
    periodo?: string;
    aba?: string;
    registro?: string;
  }>;
}) {
  const [garage, usage, { selected }, query] = await Promise.all([
    privateGarage(),
    privateUsage(),
    readGarageSelection(),
    searchParams,
  ]);
  const vehicles = (await garage.list()).filter(
    (row) => row.status !== "planned",
  );
  const current =
    (isVehicleId(query.veiculo)
      ? vehicles.find((row) => row.id === query.veiculo)
      : undefined) ??
    selected ??
    vehicles[0];
  const days = query.periodo === "90" ? 90 : 30;
  const readings = query.aba === "leituras";
  const period = financePeriod(days);
  if (!current)
    return (
      <>
        <PageHeading
          title="Utilização"
          description="Odômetro, abastecimentos e recargas da sua garagem."
        />
        <Card>
          <EmptyState
            icon={Gauge}
            title="Nenhum veículo cadastrado para uso"
            description="Cadastre ou ative um veículo para acompanhar sua utilização."
          >
            <ButtonLink href="/garagem">Abrir garagem</ButtonLink>
          </EmptyState>
        </Card>
      </>
    );
  const data = await usage.list(current.id);
  const metrics = usageMetrics(
    data,
    { km: current.initialOdometerKm, day: current.acquiredOn },
    period,
  );
  const within = data.filter(
    (row) => row.day >= period.from && row.day <= period.to,
  );
  const history = within
    .filter((row) => (readings ? row.km !== null : row.kind !== "manual"))
    .toReversed();
  const motor = current.powertrain;
  const supportsFuel = motor === "combustion" || motor === "hybrid";
  const supportsCharge = motor === "electric" || motor === "hybrid";
  const energy = within.filter(
    (row) => row.kind === "charge" && row.quantity !== null,
  );
  const volumes = within.filter((row) => row.kind === "fuel");
  const spending = metrics.paidCents;
  const edit = data.find(
    (row) => row.id === query.registro && !row.maintenanceId,
  );
  const filters = "/utilizacao?veiculo=" + current.id + "&periodo=" + days;
  const location = filters + "&aba=" + (readings ? "leituras" : "eventos");
  return (
    <div className="usage-page">
      <PageHeading
        title="Utilização"
        description="Odômetro, abastecimentos e consumo do veículo."
      />
      <div className="usage-toolbar">
        <form className="usage-filters" action="/utilizacao">
          {readings && <input type="hidden" name="aba" value="leituras" />}
          <label className="garage-field">
            Veículo
            <select name="veiculo" defaultValue={current.id}>
              {vehicles.map((row) => (
                <option key={row.id} value={row.id}>
                  {vehicleTitle(row)}
                  {row.status === "sold" ? " · Vendido" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="garage-field">
            Período
            <select name="periodo" defaultValue={days}>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
            </select>
          </label>
          <button className="button button--secondary">Aplicar</button>
        </form>
        {current.status !== "sold" && (
          <div className="usage-actions">
            <a className="button button--secondary" href="#registrar-odometro">
              <Gauge size={18} aria-hidden="true" /> Registrar odômetro
            </a>
            {(supportsFuel || supportsCharge) && (
              <a
                className="button button--primary usage-primary"
                href="#registrar-energia"
              >
                <Plus size={18} aria-hidden="true" /> Registrar{" "}
                {supportsFuel ? "abastecimento" : "recarga"}
              </a>
            )}
          </div>
        )}
      </div>
      <Card className="usage-hero">
        <div className="usage-vehicle">
          {supportsFuel ? (
            <Fuel size={31} aria-hidden="true" />
          ) : supportsCharge ? (
            <Zap size={31} aria-hidden="true" />
          ) : (
            <Gauge size={31} aria-hidden="true" />
          )}
          <h2>{vehicleTitle(current)}</h2>
          <p>
            {[
              current.trim,
              motor && powertrainLabels[motor],
              current.status === "sold" && "Vendido",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <dl className="usage-metrics">
          <div>
            <dt>Odômetro atual</dt>
            <dd>{showKm(metrics.currentKm)}</dd>
          </div>
          <div>
            <dt>Distância observada</dt>
            <dd>{showKm(metrics.distanceKm)}</dd>
          </div>
          {supportsFuel && (
            <div>
              <dt>Consumo médio por ciclo</dt>
              <dd>
                {metrics.average === null
                  ? "Indisponível"
                  : quantity(metrics.average) + " km/L"}
              </dd>
            </div>
          )}
          <div>
            <dt>Gasto efetivo</dt>
            <dd>{spending === null ? "Indisponível" : money(spending)}</dd>
          </div>
          {supportsFuel && (
            <div>
              <dt>Custo por km no ciclo</dt>
              <dd>
                {metrics.costPerKm === null
                  ? "Indisponível"
                  : rate(metrics.costPerKm) + "/km"}
              </dd>
            </div>
          )}
        </dl>
      </Card>
      <div className="usage-panels">
        <Card className="usage-panel">
          <div className="usage-panel-heading">
            <h2>Quilometragem{supportsFuel ? " e consumo por ciclo" : ""}</h2>
            <nav aria-label="Período do gráfico" className="usage-tabs">
              {[30, 90].map((value) => (
                <Link
                  key={value}
                  href={`/utilizacao?veiculo=${current.id}&periodo=${value}&aba=${readings ? "leituras" : "eventos"}`}
                  aria-current={days === value ? "page" : undefined}
                >
                  {value} dias
                </Link>
              ))}
            </nav>
          </div>
          <MileageChart
            rows={within}
            cycles={supportsFuel ? metrics.cycles : []}
          />
        </Card>
        <Card className="usage-panel">
          <h2>Utilização no período</h2>
          <dl className="usage-period-details">
            {supportsFuel && (
              <div>
                <dt>Volume abastecido</dt>
                <dd>
                  {volumes.length
                    ? quantity(
                        volumes.reduce((sum, row) => sum + row.quantity!, 0) /
                          1000,
                      ) + " L"
                    : "Indisponível"}
                </dd>
              </div>
            )}
            {supportsCharge && (
              <div>
                <dt>Energia medida</dt>
                <dd>
                  {energy.length
                    ? quantity(
                        energy.reduce((sum, row) => sum + row.quantity!, 0) /
                          1000,
                      ) + " kWh"
                    : "Indisponível"}
                </dd>
              </div>
            )}
            <div>
              <dt>Leituras no período</dt>
              <dd>{within.filter((row) => row.km !== null).length}</dd>
            </div>
          </dl>
          <p className="text-sm text-muted">
            {supportsFuel
              ? "Ciclos exigem dois tanques completos com odômetro. O abastecimento inicial fica fora do volume e do custo do ciclo."
              : "A distância usa as leituras disponíveis. Recargas estimadas ficam fora do financeiro."}
          </p>
        </Card>
      </div>
      {current.status !== "sold" && (
        <div className="usage-panels">
          {(supportsFuel || supportsCharge) && (
            <Card id="registrar-energia" className="usage-panel">
              {supportsFuel && <UsageForm kind="fuel" vehicleId={current.id} />}
              {supportsCharge && (
                <UsageForm kind="charge" vehicleId={current.id} />
              )}
            </Card>
          )}
          <Card id="registrar-odometro" className="usage-panel">
            <UsageForm kind="manual" vehicleId={current.id} />
          </Card>
        </div>
      )}
      {edit && (
        <Card className="usage-panel">
          <UsageForm
            key={edit.id}
            kind={edit.kind}
            vehicleId={current.id}
            record={edit}
          />
          <a className="purchase-link" href={location}>
            Voltar ao histórico
          </a>
        </Card>
      )}
      <Card className="usage-panel">
        <nav aria-label="Histórico de utilização" className="usage-tabs">
          <Link
            href={filters + "&aba=eventos"}
            aria-current={!readings ? "page" : undefined}
          >
            {supportsCharge && !supportsFuel
              ? "Recargas"
              : supportsCharge
                ? "Abastecimentos e recargas"
                : "Abastecimentos"}
          </Link>
          <Link
            href={filters + "&aba=leituras"}
            aria-current={readings ? "page" : undefined}
          >
            Leituras do odômetro
          </Link>
        </nav>
        <UsageHistory rows={history} readings={readings} href={location} />
      </Card>
    </div>
  );
}

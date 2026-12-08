import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  BarChart3,
  CalendarDays,
  ChartPie,
  Coins,
  Download,
  FileText,
  Fuel,
  Gauge,
  Info,
  Route,
  TrendingUp,
  Wallet,
  Wrench,
} from "lucide-react";
import { money } from "../acquisition/model";
import { categoryLabels, financeLabels } from "../finance/model";
import {
  hasNs400zReference,
  serviceLabels,
  componentLabels,
} from "../maintenance/model";
import {
  reportCategory,
  operatingRows,
  tabs,
  type ReportFilters,
  type ReportTab,
} from "./model";
import { vehicleLabel, type Report } from "./repository";
import { Filters } from "./filters";
import "./reports.css";

type Points = { month: string; value: number }[];
const integer = new Intl.NumberFormat("pt-BR");
const one = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const month = new Intl.DateTimeFormat("pt-BR", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
const date = (day: string | null) =>
  day ? day.split("-").reverse().join("/") : "—";
const moneyOrUnknown = (cents: number | null) =>
  cents === null ? "—" : money(cents);
const km = (value: number | null) =>
  value === null ? "—" : integer.format(value) + " km";
const monthLabel = (value: string) =>
  month
    .format(new Date(value + "-01T00:00:00Z"))
    .replace(". de ", "/")
    .replace(". ", "/");
const tabIcons = {
  geral: BarChart3,
  financeiro: Wallet,
  utilizacao: TrendingUp,
  manutencoes: Wrench,
};
const colors = [
  "#ff1638",
  "#c32a48",
  "#a7a4af",
  "#777784",
  "#d54765",
  "#a65d78",
  "#d4c2cc",
  "#89696d",
  "#9e3c59",
  "#60545c",
];
const usageLabels = {
  manual: "Leitura do odômetro",
  fuel: "Abastecimento",
  charge: "Recarga",
};

function Panel({
  title,
  icon: Icon,
  subtitle,
  children,
}: {
  title: string;
  icon: typeof Gauge;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="report-panel">
      <h2>
        <Icon size={22} aria-hidden="true" />
        {title}
      </h2>
      {subtitle && <p className="report-subtitle">{subtitle}</p>}
      {children}
    </section>
  );
}
const Empty = ({ children }: { children: ReactNode }) => (
  <p className="report-empty">{children}</p>
);

function Bars({ points }: { points: Points }) {
  if (!points.length)
    return <Empty>Nenhuma despesa operacional no período.</Empty>;
  const max = Math.max(1, ...points.map((point) => point.value));
  return (
    <div className="report-scroll">
      <ol className="report-bars">
        {points.map((point) => (
          <li key={point.month}>
            <div className="report-bar-track">
              <div
                className="report-bar"
                style={{ height: Math.max(1, (point.value / max) * 78) + "%" }}
              >
                <span>{money(point.value)}</span>
              </div>
            </div>
            <small>{monthLabel(point.month)}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Trend({
  points,
  unit = "km/L",
  daily = false,
}: {
  points: Points;
  unit?: string;
  daily?: boolean;
}) {
  if (!points.length)
    return <Empty>Sem medições suficientes para este gráfico.</Empty>;
  const max = Math.max(...points.map((p) => p.value));
  const min = Math.min(...points.map((p) => p.value));
  const coordinates = points.map((p, i) => ({
    x: points.length === 1 ? 300 : 48 + (504 * i) / (points.length - 1),
    y: max === min ? 92 : 132 - ((p.value - min) / (max - min)) * 88,
  }));
  return (
    <>
      <svg className="report-trend" viewBox="0 0 600 155" aria-hidden="true">
        {[42, 72, 102, 132].map((y) => (
          <line
            key={y}
            x1="18"
            x2="582"
            y1={y}
            y2={y}
            className="report-gridline"
          />
        ))}
        {coordinates.length > 1 && (
          <polygon
            className="report-trend-area"
            points={[
              coordinates[0].x + ",132",
              ...coordinates.map((p) => p.x + "," + p.y),
              coordinates.at(-1)!.x + ",132",
            ].join(" ")}
          />
        )}
        {coordinates.length > 1 && (
          <polyline
            points={coordinates.map((p) => p.x + "," + p.y).join(" ")}
          />
        )}
        {coordinates.map((p, i) => (
          <circle key={points[i].month} cx={p.x} cy={p.y} r="4" />
        ))}
      </svg>
      <ul className="report-points">
        {points.map((point) => (
          <li key={point.month}>
            <small>{daily ? date(point.month) : monthLabel(point.month)}</small>
            <strong>
              {(daily ? integer : one).format(point.value)} {unit}
            </strong>
          </li>
        ))}
      </ul>
    </>
  );
}

const table = (
  headers: string[],
  rows: { id: string; cells: ReactNode[] }[],
  empty: string,
) =>
  rows.length ? (
    <div
      className="report-scroll"
      tabIndex={0}
      role="region"
      aria-label={headers.join(", ")}
    >
      <table className="report-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            {headers.map((header) => (
              <th scope="col" key={header}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr role="row" key={row.id}>
              {row.cells.map((cell, index) => (
                <td key={index} role="cell">
                  <span aria-hidden="true" className="report-cell-label">
                    {headers[index]}
                  </span>
                  <span>{cell}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty>{empty}</Empty>
  );

function Distribution({ report }: { report: Report }) {
  const { operating, categories } = report.financial;
  const entries = Object.entries(categories)
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!entries.length) return <Empty>Nenhuma despesa para distribuir.</Empty>;
  let offset = 0;
  const stops = [];
  for (const [i, [, value]] of entries.entries()) {
    const start = offset;
    offset += (value / operating) * 100;
    stops.push(colors[i] + " " + start + "% " + offset + "%");
  }
  return (
    <div className="report-distribution">
      <div
        className="report-donut"
        style={{ background: "conic-gradient(" + stops.join(", ") + ")" }}
        aria-hidden="true"
      >
        <div>
          <strong>{money(operating)}</strong>
          <small>Total</small>
        </div>
      </div>
      <ul>
        {entries.map(([key, value], i) => (
          <li key={key}>
            <i style={{ background: colors[i] }} />
            <span>{categoryLabels[key as keyof typeof categoryLabels]}</span>
            <strong>{money(value)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function href(filters: ReportFilters, tab: ReportTab, path = "/relatorios") {
  const params = new URLSearchParams({ aba: tab, periodo: filters.preset });
  if (filters.vehicleId) params.set("veiculo", filters.vehicleId);
  if (filters.preset === "personalizado" && filters.from && filters.to) {
    params.set("inicio", filters.from);
    params.set("fim", filters.to);
  }
  return path + "?" + params.toString();
}

export function ReportPage({
  report,
  filters,
  error,
}: {
  report?: Report;
  filters: ReportFilters;
  error?: string;
}) {
  const selected = report?.selected;
  const scope = selected ? vehicleLabel(selected) : "Todos os veículos";
  const distanceHint =
    report && report.scopeSize > 1
      ? report.measuredVehicles +
        " de " +
        report.scopeSize +
        " com distância disponível"
      : undefined;
  const metrics = [
    {
      label: "Despesas operacionais",
      icon: Coins,
      value:
        report && operatingRows(report.movements).length
          ? money(report.financial.operating)
          : "—",
    },
    {
      label: "Distância observada",
      icon: Route,
      value: km(report?.distance ?? null),
      hint: distanceHint,
    },
    {
      label: "Consumo médio",
      icon: Fuel,
      value:
        report?.consumption == null
          ? "—"
          : one.format(report.consumption) + " km/L",
    },
    {
      label: "Combustível por km",
      icon: Gauge,
      value: moneyOrUnknown(
        report?.costPerKm == null ? null : Math.round(report.costPerKm),
      ),
    },
  ];
  const expenses = report ? operatingRows(report.movements) : [];
  const historic = report?.movements ?? [];
  const financial = report?.financial;
  const vehicleLabels = new Map(
    report?.financialVehicles.map((car) => [car.id, vehicleLabel(car)]),
  );
  const servicePayments = new Map(
    report?.movements
      .filter((row) => row.maintenanceId !== null)
      .map((row) => [row.maintenanceId, row.cents]),
  );
  const dayEnd = new Map<string, number>();
  if (selected)
    for (const row of report?.details[0]?.records ?? []) {
      if (row.km !== null)
        dayEnd.set(row.day, Math.max(dayEnd.get(row.day) ?? 0, row.km));
    }
  const odometer = [...dayEnd]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, value]) => ({ month, value }));
  const showFinance = filters.tab === "geral" || filters.tab === "financeiro";
  return (
    <div className="report-page">
      <header className="report-heading">
        <div className="report-title">
          <span aria-hidden="true" />
          <div>
            <h1>Relatórios</h1>
            <p>Entenda o custo real da sua garagem.</p>
          </div>
        </div>
        <div className="report-toolbar">
          <Filters
            key={JSON.stringify(filters)}
            filters={filters}
            vehicles={
              report?.vehicles.map((car) => ({
                id: car.id,
                label:
                  vehicleLabel(car) +
                  (car.status === "sold" ? " · Vendido" : ""),
              })) ?? []
            }
          />
          {report && !error && (
            <a
              className="report-export"
              href={href(filters, filters.tab, "/relatorios/exportar")}
            >
              <Download size={20} aria-hidden="true" /> Exportar CSV
            </a>
          )}
        </div>
      </header>
      {error && (
        <p className="report-error" role="alert">
          {error}
        </p>
      )}
      {report && (
        <>
          <section
            className="report-hero"
            aria-label="Indicadores do relatório"
          >
            <div className="report-scene">
              {selected && hasNs400zReference(selected) && (
                <Image
                  src="/demonstracao/ns400z-pewter-grey.webp"
                  width={670}
                  height={300}
                  alt="Ilustração de referência da NS400Z Pewter Grey"
                />
              )}
              <strong>{scope}</strong>
            </div>
            <dl>
              {metrics.map(({ label, icon: Icon, value, hint }) => (
                <div key={label}>
                  <Icon size={27} aria-hidden="true" />
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                  {hint && <small>{hint}</small>}
                </div>
              ))}
            </dl>
          </section>
          <nav className="report-tabs" aria-label="Seções de Relatórios">
            {(Object.keys(tabs) as ReportTab[]).map((tab) => {
              const Icon = tabIcons[tab];
              return (
                <Link
                  key={tab}
                  href={href(filters, tab)}
                  aria-current={filters.tab === tab ? "page" : undefined}
                >
                  <Icon size={20} aria-hidden="true" />
                  {tabs[tab]}
                </Link>
              );
            })}
          </nav>
          <div className="report-layout">
            {showFinance && (
              <>
                <Panel
                  title="Despesas operacionais por mês"
                  icon={BarChart3}
                  subtitle={
                    expenses.length
                      ? "Total no período: " + money(financial!.operating)
                      : undefined
                  }
                >
                  <Bars points={financial!.monthly} />
                </Panel>
                <Panel title="Despesas por categoria" icon={ChartPie}>
                  <Distribution report={report} />
                </Panel>
              </>
            )}
            {filters.tab === "geral" && (
              <>
                <Panel
                  title="Consumo médio por mês"
                  icon={TrendingUp}
                  subtitle="Ciclos completos, agrupados pelo mês de fechamento"
                >
                  {selected ? (
                    <Trend points={report.history} />
                  ) : (
                    <Empty>
                      Selecione um veículo a combustão ou híbrido para consultar
                      o consumo.
                    </Empty>
                  )}
                </Panel>
                <Panel title="Despesas recentes" icon={FileText}>
                  {table(
                    ["Data", "Categoria", "Descrição", "Valor"],
                    expenses.slice(0, 4).map((row) => ({
                      id: row.id,
                      cells: [
                        date(row.occurredOn),
                        row.category ? categoryLabels[row.category] : "Outros",
                        row.description,
                        money(row.cents),
                      ],
                    })),
                    "Nenhuma despesa operacional registrada no período.",
                  )}
                </Panel>
              </>
            )}
            {filters.tab === "financeiro" && (
              <>
                <Panel
                  title="Histórico patrimonial"
                  icon={Wallet}
                  subtitle="Valores efetivos registrados no Financeiro"
                >
                  <dl className="report-totals">
                    {(
                      [
                        "vehicle_purchase",
                        "vehicle_sale",
                        "equipment_purchase",
                        "loan_interest",
                      ] as const
                    ).map((kind) => (
                      <div key={kind}>
                        <dt>{financeLabels[kind]}</dt>
                        <dd>
                          {historic.some((row) => row.kind === kind)
                            ? money(financial!.totals[kind])
                            : "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {table(
                    ["Data", "Veículo", "Movimento", "Valor"],
                    historic
                      .filter((row) =>
                        [
                          "vehicle_purchase",
                          "vehicle_sale",
                          "equipment_purchase",
                          "loan_interest",
                        ].includes(row.kind),
                      )
                      .map((row) => ({
                        id: row.id,
                        cells: [
                          date(row.occurredOn),
                          vehicleLabels.get(row.vehicleId ?? "") ??
                            "Geral da garagem",
                          financeLabels[row.kind],
                          money(row.cents),
                        ],
                      })),
                    "Nenhuma aquisição, venda ou juros registrados no período.",
                  )}
                </Panel>
                <Panel title="Lançamentos do período" icon={FileText}>
                  {table(
                    ["Data", "Movimento", "Descrição", "Valor"],
                    historic.map((row) => ({
                      id: row.id,
                      cells: [
                        date(row.occurredOn),
                        financeLabels[row.kind],
                        row.description,
                        money(row.cents),
                      ],
                    })),
                    "Nenhum lançamento no período.",
                  )}
                </Panel>
              </>
            )}
            {filters.tab === "utilizacao" && (
              <>
                <Panel
                  title="Consumo médio por mês"
                  icon={TrendingUp}
                  subtitle="Ciclos completos, agrupados pelo mês de fechamento"
                >
                  <Trend points={report.history} />
                </Panel>
                <Panel
                  title="Evolução do odômetro"
                  icon={Gauge}
                  subtitle="Leituras registradas no período"
                >
                  {selected && odometer.length > 0 && (
                    <Trend points={odometer} unit="km" daily />
                  )}
                  {table(
                    ["Data", "Veículo", "Odômetro"],
                    report.details.flatMap((detail) =>
                      detail.records
                        .filter((row) => row.km !== null)
                        .map((row) => ({
                          id: row.id,
                          cells: [
                            date(row.day),
                            vehicleLabel(detail.car),
                            km(row.km),
                          ],
                        })),
                    ),
                    "Nenhuma leitura de odômetro no período.",
                  )}
                </Panel>
                <Panel title="Abastecimentos e recargas" icon={Fuel}>
                  {table(
                    ["Data", "Veículo", "Registro", "Quantidade", "Custo"],
                    report.details.flatMap((detail) =>
                      detail.records
                        .filter((row) => row.kind !== "manual")
                        .map((row) => ({
                          id: row.id,
                          cells: [
                            date(row.day),
                            vehicleLabel(detail.car),
                            usageLabels[row.kind],
                            row.quantity === null
                              ? "—"
                              : new Intl.NumberFormat("pt-BR", {
                                  maximumFractionDigits: 3,
                                }).format(row.quantity / 1000) +
                                (row.kind === "fuel" ? " L" : " kWh"),
                            row.cents === null
                              ? "—"
                              : money(row.cents) +
                                (row.costKind === "estimate"
                                  ? " · estimado"
                                  : " · efetivo"),
                          ],
                        })),
                    ),
                    "Nenhum abastecimento ou recarga no período.",
                  )}
                </Panel>
              </>
            )}
            {filters.tab === "manutencoes" && (
              <>
                <Panel title="Serviços por tipo" icon={Wrench}>
                  {table(
                    ["Tipo", "Quantidade"],
                    Object.entries(serviceLabels).flatMap(([key, label]) => {
                      const count = report.details
                        .flatMap((item) => item.services)
                        .filter((row) => row.category === key).length;
                      return count ? [{ id: key, cells: [label, count] }] : [];
                    }),
                    "Nenhum serviço realizado no período.",
                  )}
                </Panel>
                <Panel
                  title="Agenda de compromissos"
                  icon={CalendarDays}
                  subtitle="Pendências atuais, independentemente do período histórico"
                >
                  {table(
                    ["Vencimento", "Veículo", "Compromisso", "Situação"],
                    report.agenda.map((row) => ({
                      id: row.id,
                      cells: [
                        date(row.day),
                        vehicleLabel(row.car),
                        row.title,
                        row.detail,
                      ],
                    })),
                    "Nenhum compromisso pendente para este escopo.",
                  )}
                </Panel>
                <Panel title="Histórico de serviços" icon={Wrench}>
                  {table(
                    ["Data", "Veículo", "Serviço", "Odômetro", "Valor"],
                    report.details.flatMap((detail) =>
                      detail.services.map((row) => ({
                        id: row.id,
                        cells: [
                          date(row.day),
                          vehicleLabel(detail.car),
                          row.title,
                          km(row.km),
                          moneyOrUnknown(
                            servicePayments.get(row.id) ??
                              (row.paidCents === 0 ? 0 : null),
                          ),
                        ],
                      })),
                    ),
                    "Nenhum serviço realizado no período.",
                  )}
                </Panel>
                <Panel title="Substituições de componentes" icon={FileText}>
                  {table(
                    ["Data", "Veículo", "Componente", "Categoria"],
                    report.details.flatMap((detail) =>
                      detail.replacements.map((row) => ({
                        id: row.id,
                        cells: [
                          date(row.retiredOn),
                          vehicleLabel(detail.car),
                          row.title,
                          reportCategory(componentLabels, row.category),
                        ],
                      })),
                    ),
                    "Nenhuma substituição no período.",
                  )}
                </Panel>
                <Panel
                  title="Manutenção, seguro e documentação pagos"
                  icon={Coins}
                  subtitle="Valores positivos vêm do Financeiro. Traços indicam valores desconhecidos."
                >
                  {table(
                    ["Data", "Categoria", "Descrição", "Valor"],
                    report.maintenancePayments.map((row) => ({
                      id: row.id,
                      cells: [
                        date(row.day),
                        categoryLabels[row.category],
                        row.description,
                        moneyOrUnknown(row.cents),
                      ],
                    })),
                    "Nenhum pagamento registrado no período.",
                  )}
                </Panel>
              </>
            )}
          </div>
          <p className="report-footnote">
            <Info size={17} aria-hidden="true" /> Despesas seguem o Financeiro.
            Consumo e custo por km exigem ciclos válidos de um único veículo. A
            distância observada depende das leituras disponíveis.
          </p>
        </>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeading } from "../../../../components/ui";
import { money } from "../../../../features/acquisition/model";
import {
  EntryDetails,
  EntryHistory,
  LoanPanels,
  Metrics,
  MovementForms,
  ReservePanels,
  vehiclesAsOptions,
} from "../../../../features/finance/panels";
import {
  categoryLabels,
  financeKinds,
  financeLabels,
  financePeriod,
  summarizeFinance,
} from "../../../../features/finance/model";
import { privateFinance } from "../../../../features/finance/server";
import { isVehicleDate, isVehicleId } from "../../../../features/garage/model";
import "../../../../features/finance/finance.css";

export const metadata: Metadata = { title: "Financeiro | Dominar." };
const sections = [
  ["visao", "Visão financeira"],
  ["movimentacoes", "Movimentações"],
  ["emprestimos", "Empréstimos"],
  ["reservas", "Reservas"],
] as const;

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [repo, params] = await Promise.all([privateFinance(), searchParams]);
  const read = (key: string) =>
    typeof params[key] === "string" ? params[key] : undefined;
  const section =
    sections.find(([key]) => key === read("secao"))?.[0] ?? "visao";
  const configuration = await repo.configuration();
  const recordId = read("registro");
  const scoped = section === "visao" || section === "movimentacoes";
  const defaults = financePeriod(30);
  const rawFrom = read("inicio"),
    rawTo = read("fim");
  const from = rawFrom && isVehicleDate(rawFrom) ? rawFrom : defaults.from;
  const to = rawTo && isVehicleDate(rawTo) ? rawTo : defaults.to;
  const vehicleId = read("veiculo");
  const kind = financeKinds.find((key) => key === read("natureza"));
  const [rows, record] = await Promise.all([
    repo.journal(
      scoped
        ? {
            from,
            to,
            vehicleId: isVehicleId(vehicleId) ? vehicleId : undefined,
            kind,
          }
        : {},
    ),
    recordId ? repo.byId(recordId) : undefined,
  ]);
  if (recordId && !record) notFound();
  const summary = summarizeFinance(rows);
  return (
    <>
      <PageHeading
        title="Financeiro"
        description="Acompanhe os valores realizados, as dívidas e o dinheiro reservado para a garagem."
      />
      <nav className="finance-tabs" aria-label="Seções do financeiro">
        {sections.map(([id, label]) => (
          <Link
            key={id}
            className="button button--secondary"
            href={id === "visao" ? "/financeiro" : "/financeiro?secao=" + id}
            aria-current={section === id ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {record ? (
        <EntryDetails row={record} configuration={configuration} />
      ) : (
        <>
          {scoped && (
            <Card className="finance-panel">
              <h2>Filtrar lançamentos</h2>
              <form action="/financeiro" className="purchase-filters">
                <input type="hidden" name="secao" value={section} />
                <label className="garage-field">
                  <span>Início</span>
                  <input
                    type="date"
                    name="inicio"
                    defaultValue={from}
                    required
                  />
                </label>
                <label className="garage-field">
                  <span>Fim</span>
                  <input type="date" name="fim" defaultValue={to} required />
                </label>
                <label className="garage-field">
                  <span>Veículo</span>
                  <select name="veiculo" defaultValue={vehicleId ?? ""}>
                    <option value="">Toda a garagem</option>
                    {vehiclesAsOptions(configuration).map(
                      ({ value, label }) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="garage-field">
                  <span>Natureza</span>
                  <select name="natureza" defaultValue={kind ?? ""}>
                    <option value="">Todas</option>
                    {financeKinds.map((key) => (
                      <option key={key} value={key}>
                        {financeLabels[key]}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button button--primary" type="submit">
                  Aplicar filtros
                </button>
              </form>
              {from > to && (
                <p role="alert">
                  Informe uma data final igual ou posterior à inicial.
                </p>
              )}
            </Card>
          )}
          {section === "visao" && (
            <>
              <Card className="finance-panel">
                <h2>Resumo do período</h2>
                {rows.length ? (
                  <Metrics
                    values={[
                      ["Despesas operacionais", money(summary.operating)],
                      [
                        "Aquisição de veículos",
                        money(summary.totals.vehicle_purchase),
                      ],
                      [
                        "Vendas de veículos",
                        money(summary.totals.vehicle_sale),
                      ],
                      ["Entradas efetivas", money(summary.inflows)],
                      ["Saídas efetivas", money(summary.outflows)],
                      ["Fluxo de caixa líquido", money(summary.net)],
                    ]}
                  />
                ) : (
                  <p className="text-muted">
                    Nenhuma movimentação para este período e escopo.
                  </p>
                )}
                <p className="text-muted">
                  O fluxo líquido é a diferença entre entradas e saídas
                  registradas no período. Reservas são alocações internas.
                </p>
              </Card>
              <Card className="finance-panel">
                <h2>Distribuição de despesas operacionais</h2>
                {summary.operating ? (
                  <ul className="finance-distribution">
                    {Object.entries(categoryLabels)
                      .filter(
                        ([key]) =>
                          summary.categories[
                            key as keyof typeof categoryLabels
                          ] > 0,
                      )
                      .map(([key, label]) => {
                        const cents =
                          summary.categories[
                            key as keyof typeof categoryLabels
                          ];
                        return (
                          <li key={key}>
                            <span>{label}</span>
                            <strong>{money(cents)}</strong>
                            <progress
                              className="purchase-progress"
                              max={summary.operating}
                              value={cents}
                              aria-label={label}
                            />
                          </li>
                        );
                      })}
                  </ul>
                ) : (
                  <p className="text-muted">
                    Nenhuma despesa operacional para os filtros aplicados.
                  </p>
                )}
              </Card>
            </>
          )}
          {section === "movimentacoes" && (
            <>
              <MovementForms
                configuration={configuration}
                suggestedPlan={read("plano")}
                suggestedItem={read("item")}
                createKind={financeKinds.find((key) => key === read("novo"))}
              />
              <Card className="finance-panel">
                <h2>Movimentações do período</h2>
                <EntryHistory rows={rows} configuration={configuration} link />
              </Card>
            </>
          )}
          {section === "emprestimos" && (
            <LoanPanels rows={rows} configuration={configuration} />
          )}
          {section === "reservas" && (
            <ReservePanels rows={rows} configuration={configuration} />
          )}
        </>
      )}
    </>
  );
}

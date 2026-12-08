import Link from "next/link";
import { Badge, Card } from "../../components/ui";
import { money } from "../acquisition/model";
import { formatDate } from "../dashboard/dashboard-data";
import { vehicleTitle } from "../garage/model";
import {
  CorrectionForm,
  FinanceForm,
  amount,
  category,
  day,
  movement,
  note,
  select,
  textField,
  type Option,
} from "./forms";
import {
  categoryLabels,
  financeLabels,
  summarizeFinance,
  type FinanceKind,
} from "./model";
import type { FinanceEntry, financeRepository } from "./repository";

type Configuration = Awaited<
  ReturnType<ReturnType<typeof financeRepository>["configuration"]>
>;
export const vehiclesAsOptions = (configuration: Configuration): Option[] =>
  configuration.vehicles.map((row) => ({
    value: row.id,
    label: vehicleTitle(row),
  }));
export function Metrics({ values }: { values: [string, string][] }) {
  return (
    <dl className="finance-metrics">
      {values.map(([title, value]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EntryHistory({
  rows,
  configuration,
  link = false,
}: {
  rows: FinanceEntry[];
  configuration: Configuration;
  link?: boolean;
}) {
  const vehicleNames = new Map(
    vehiclesAsOptions(configuration).map(({ value, label }) => [value, label]),
  );
  if (!rows.length)
    return <p className="text-muted">Nenhum lançamento encontrado.</p>;
  return (
    <ul className="finance-history">
      {rows.map((row) => (
        <li key={row.id} className="finance-entry">
          <div className="finance-record-header">
            <div>
              <strong>{row.description}</strong>
              <p>
                {financeLabels[row.kind]}
                {row.category && " · " + categoryLabels[row.category]}
              </p>
            </div>
            <strong className="tabular-nums">{money(row.cents)}</strong>
          </div>
          <p>
            <time dateTime={row.occurredOn}>{formatDate(row.occurredOn)}</time>
            {" · "}
            {row.vehicleId
              ? (vehicleNames.get(row.vehicleId) ?? "Veículo vinculado")
              : "Geral da garagem"}
          </p>
          {link ? (
            <Link
              className="purchase-link"
              href={"/financeiro?secao=movimentacoes&registro=" + row.id}
            >
              Consultar lançamento
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function EntryDetails({
  row,
  configuration,
}: {
  row: FinanceEntry;
  configuration: Configuration;
}) {
  const plan = configuration.plans.find((item) => item.id === row.planId);
  const equipment = configuration.inventory.find(
    (item) => item.id === row.equipmentId,
  );
  return (
    <Card className="finance-panel">
      <Link className="purchase-link" href="/financeiro?secao=movimentacoes">
        Voltar às movimentações
      </Link>
      <h2>{row.description}</h2>
      <EntryHistory rows={[row]} configuration={configuration} />
      {row.notes && <p className="finance-notes">{row.notes}</p>}
      {plan && (
        <p>
          Planejamento{" "}
          <Link className="purchase-link" href={"/planejamento/" + plan.id}>
            {plan.title}
          </Link>
        </p>
      )}
      {equipment && (
        <p>
          Equipamento{" "}
          <Link className="purchase-link" href="/inventario">
            {equipment.name}
          </Link>
        </p>
      )}
      {row.revision > 0 && (
        <p className="text-muted">Correções registradas: {row.revision}</p>
      )}
      {row.compliancePaymentId ? (
        <Link
          className="purchase-link"
          href={`/seguro-documentacao?veiculo=${row.vehicleId}&aba=${row.category === "documentation" ? "documentacao" : "seguro"}&acao=payment&registro=${row.compliancePaymentId}#editor`}
        >
          Corrigir em Seguro e documentação
        </Link>
      ) : row.maintenanceId ? (
        <Link
          className="purchase-link"
          href={`/manutencoes?veiculo=${row.vehicleId}&acao=servico&registro=${row.maintenanceId}#editor`}
        >
          Corrigir em Manutenções
        </Link>
      ) : row.usageId ? (
        <Link
          className="purchase-link"
          href={
            "/utilizacao?veiculo=" + row.vehicleId + "&registro=" + row.usageId
          }
        >
          Corrigir em Utilização
        </Link>
      ) : (
        <CorrectionForm entry={row} />
      )}
    </Card>
  );
}

export function MovementForms({
  configuration,
  suggestedPlan,
  suggestedItem,
  createKind,
}: {
  configuration: Configuration;
  suggestedPlan?: string;
  suggestedItem?: string;
  createKind?: FinanceKind;
}) {
  const allVehicles = vehiclesAsOptions(configuration);
  const planOptions = configuration.plans
    .filter((row) => row.status !== "cancelled")
    .map(({ id, title }) => ({ value: id, label: title }));
  const plan = configuration.plans.find(
    (row) => row.id === suggestedPlan && row.status !== "cancelled",
  );
  const selectedItem = configuration.budgetItems.find(
    (row) => row.id === suggestedItem && row.planId === plan?.id,
  );
  const planField = {
    ...select("planId", "Planejamento de origem", planOptions),
    value: plan?.id,
  };
  const vehicleField = {
    ...select("vehicleId", "Veículo", allVehicles),
    value: plan?.vehicleId,
  };
  const itemOptions = configuration.budgetItems
    .filter(
      (item) =>
        !item.equipmentId &&
        !["acquisition", "reserve"].includes(item.category) &&
        item.status !== "excluded",
    )
    .map((item) => ({
      value: item.id,
      label:
        (configuration.plans.find((row) => row.id === item.planId)?.title ??
          "") +
        " · " +
        item.description,
    }));
  return (
    <Card className="finance-panel">
      <h2>Registrar movimentação</h2>
      <p className="text-muted">
        Use os valores pagos ou recebidos e a data em que a movimentação
        ocorreu.
      </p>
      {createKind && (
        <p className="text-muted">
          {financeLabels[createKind]} {plan ? "· " + plan.title : ""}
        </p>
      )}
      <div className="finance-form-list">
        <FinanceForm
          action="expense"
          title="Nova despesa operacional"
          open={createKind === "expense"}
          fields={[
            ...movement(),
            category,
            vehicleField,
            planField,
            {
              ...select(
                "itemId",
                "Item previsto (em branco para adicionais da oferta)",
                itemOptions,
              ),
              value: selectedItem?.id,
            },
          ]}
        />
        {allVehicles.length > 0 && (
          <>
            <FinanceForm
              action="vehicle_purchase"
              title="Registrar compra de veículo"
              open={createKind === "vehicle_purchase"}
              fields={[
                ...movement(),
                { ...vehicleField, required: true },
                planField,
              ]}
            />
            <FinanceForm
              action="vehicle_sale"
              title="Registrar venda de veículo"
              fields={[
                ...movement(),
                select(
                  "vehicleId",
                  "Veículo vendido",
                  allVehicles.filter(({ value }) =>
                    configuration.vehicles.some(
                      (row) => row.id === value && row.status !== "planned",
                    ),
                  ),
                  true,
                ),
              ]}
            />
          </>
        )}
        {configuration.inventory.length > 0 && (
          <FinanceForm
            action="equipment_purchase"
            title="Registrar compra de equipamento"
            open={createKind === "equipment_purchase"}
            fields={[
              ...movement(),
              {
                ...select(
                  "equipmentId",
                  "Equipamento",
                  configuration.inventory.map(({ id, name }) => ({
                    value: id,
                    label: name,
                  })),
                  true,
                ),
                value: selectedItem?.equipmentId ?? undefined,
              },
              planField,
            ]}
          />
        )}
      </div>
    </Card>
  );
}

export function LoanPanels({
  rows,
  configuration,
}: {
  rows: FinanceEntry[];
  configuration: Configuration;
}) {
  const vehicle = select(
    "vehicleId",
    "Veículo associado",
    vehiclesAsOptions(configuration),
  );
  const debt = summarizeFinance(rows).debt;
  return (
    <>
      <Card className="finance-panel">
        <h2>Dívidas em aberto</h2>
        <Metrics values={[["Saldo devedor da garagem", money(debt)]]} />
        <FinanceForm
          action="loan"
          title="Cadastrar empréstimo"
          fields={[
            textField("title", "Nome do empréstimo"),
            textField("creditor", "Credor", false),
            vehicle,
            amount("contractedCents", "Principal contratado (R$)", true),
            day("contractedOn", "Data do contrato"),
            amount("monthlyCents", "Parcela mensal planejada (R$)"),
            amount("receivedCents", "Valor recebido inicialmente (R$)"),
            day("receivedOn", "Data de recebimento inicial", false),
            note,
          ]}
        />
      </Card>
      {!configuration.loans.length && (
        <Card className="finance-panel">
          <p className="text-muted">Nenhum empréstimo cadastrado.</p>
        </Card>
      )}
      {configuration.loans.map((loan) => {
        const history = rows.filter((row) => row.loanId === loan.id);
        const { totals, debt } = summarizeFinance(history);
        const paid = totals.loan_receipt
          ? Math.round((totals.loan_principal / totals.loan_receipt) * 1000) /
            10
          : 0;
        const status =
          debt > 0
            ? "Em aberto"
            : totals.loan_receipt
              ? "Principal quitado"
              : "Aguardando recebimento";
        return (
          <Card key={loan.id} className="finance-panel">
            <div className="finance-record-header">
              <h2>{loan.title}</h2>
              <Badge tone={debt ? "info" : "neutral"}>{status}</Badge>
            </div>
            <p className="text-muted">
              {loan.creditor ? loan.creditor + " · " : ""}
              {formatDate(loan.contractedOn)}
            </p>
            {loan.notes && <p className="finance-notes">{loan.notes}</p>}
            <Metrics
              values={[
                ["Contratado", money(loan.contractedCents)],
                ["Recebido", money(totals.loan_receipt)],
                ["Principal amortizado", money(totals.loan_principal)],
                ["Saldo devedor", money(debt)],
                ["Juros pagos", money(totals.loan_interest)],
                [
                  "Principal amortizado (%)",
                  paid.toLocaleString("pt-BR") + "%",
                ],
                ["Parcela mensal planejada", money(loan.monthlyCents)],
              ]}
            />
            <div className="finance-form-list">
              {totals.loan_receipt < loan.contractedCents && (
                <FinanceForm
                  action="loan_receipt"
                  title="Registrar recebimento"
                  values={{ loanId: loan.id }}
                  fields={movement()}
                />
              )}
              <FinanceForm
                action="loan_payment"
                title="Registrar pagamento"
                values={{ loanId: loan.id }}
                fields={[
                  textField("description", "Descrição"),
                  amount(
                    "principal",
                    "Principal amortizado (R$)",
                    false,
                    debt > 0 ? undefined : 0,
                  ),
                  amount("interest", "Juros pagos (R$)"),
                  day("occurredOn", "Data efetiva"),
                  note,
                ]}
              />
            </div>
            <h3>Histórico do empréstimo</h3>
            <EntryHistory rows={history} configuration={configuration} link />
          </Card>
        );
      })}
    </>
  );
}

export function ReservePanels({
  rows,
  configuration,
}: {
  rows: FinanceEntry[];
  configuration: Configuration;
}) {
  return (
    <>
      <Card className="finance-panel">
        <h2>Reservas da garagem</h2>
        <p className="text-muted">
          Aportes e retiradas movem dinheiro dentro da garagem. Registre a
          despesa efetiva quando houver pagamento.
        </p>
        <FinanceForm
          action="reserve"
          title="Criar reserva"
          fields={[
            textField("title", "Nome da reserva"),
            select(
              "vehicleId",
              "Veículo associado",
              vehiclesAsOptions(configuration),
            ),
            amount("goalCents", "Meta (R$)"),
            amount("monthlyCents", "Aporte mensal planejado (R$)"),
            note,
          ]}
        />
      </Card>
      {!configuration.reserves.length && (
        <Card className="finance-panel">
          <p className="text-muted">Nenhuma reserva cadastrada.</p>
        </Card>
      )}
      {configuration.reserves.map((reserve) => {
        const history = rows.filter((row) => row.reserveId === reserve.id);
        const { reserved, totals } = summarizeFinance(history);
        return (
          <Card className="finance-panel" key={reserve.id}>
            <div className="finance-record-header">
              <h2>{reserve.title}</h2>
              <Badge tone="info">Saldo {money(reserved)}</Badge>
            </div>
            {reserve.notes && <p className="finance-notes">{reserve.notes}</p>}
            <Metrics
              values={[
                ["Saldo da reserva", money(reserved)],
                ["Meta", money(reserve.goalCents)],
                ["Aportes", money(totals.reserve_deposit)],
                ["Retiradas", money(totals.reserve_withdrawal)],
                ["Aporte mensal planejado", money(reserve.monthlyCents)],
              ]}
            />
            {reserve.goalCents && (
              <progress
                className="purchase-progress"
                value={Math.min(reserved, reserve.goalCents)}
                max={reserve.goalCents}
                aria-label={"Progresso da reserva " + reserve.title}
              />
            )}
            <div className="finance-form-list">
              <FinanceForm
                action="reserve_deposit"
                title="Registrar aporte"
                values={{ reserveId: reserve.id }}
                fields={movement()}
              />
              <FinanceForm
                action="reserve_withdrawal"
                title="Registrar retirada"
                values={{ reserveId: reserve.id }}
                fields={[
                  ...movement(),
                  amount("paidCents", "Despesa paga com a retirada (R$)"),
                  textField("paidDescription", "Descrição da despesa", false),
                  { ...category, required: false },
                ]}
              />
            </div>
            <h3>Histórico da reserva</h3>
            <EntryHistory rows={history} configuration={configuration} link />
          </Card>
        );
      })}
    </>
  );
}

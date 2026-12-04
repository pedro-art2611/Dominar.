import type { Metadata } from "next";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  ListChecks,
  ShoppingBag,
} from "lucide-react";
import { notFound } from "next/navigation";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "../../../../../components/ui";
import { saveAcquisition } from "../../../../../features/acquisition/actions";
import {
  itemFields,
  offerFields,
  planFields,
} from "../../../../../features/acquisition/fields";
import {
  budgetLabels,
  budgetStatusLabels,
  conditionLabels,
  isBudgeted,
  money,
  offerLabels,
  planLabels,
  priorityLabels,
  sellerLabels,
} from "../../../../../features/acquisition/model";
import { RecordForm } from "../../../../../features/acquisition/record-form";
import { privateAcquisition } from "../../../../../features/acquisition/server";
import {
  formatDate,
  formatDecimal,
} from "../../../../../features/dashboard/dashboard-data";

import { privateFinance } from "../../../../../features/finance/server";
import { reconcilePlan } from "../../../../../features/finance/reconciliation";

export const metadata: Metadata = {
  title: "Planejamento de aquisição | Dominar.",
};

export default async function AcquisitionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [repo, { id }] = await Promise.all([privateAcquisition(), params]);
  const detail = await repo.detail(id);
  if (!detail) notFound();
  const { plan, offers, items, selected, steps, summary } = detail;
  const finance = await privateFinance();
  const [vehicles, inventory, realizedEntries] = await Promise.all([
    repo.vehicles(),
    repo.listEquipment(),
    finance.planEntries(id),
  ]);
  const open = plan.status === "open";
  const desired = vehicles.filter(
    (option) => option.status === "planned" || option.id === plan.vehicleId,
  );
  const sale = vehicles.filter(
    (option) =>
      (option.status === "active" && option.id !== plan.vehicleId) ||
      option.id === plan.saleVehicleId,
  );
  const availableEquipment = inventory.filter(
    (item) =>
      item.status === "planned" &&
      !items.some((line) => line.equipmentId === item.id),
  );
  const done = steps.filter((step) => step.done).length;
  const labelFor = (key: string | null) =>
    vehicles.find((row) => row.id === key)?.label;
  const realized = reconcilePlan(
    realizedEntries,
    items,
    summary,
    Boolean(selected),
    plan.closedBudget?.includedItemIds,
    selected?.additionalCents,
  );
  const financialHref = "/financeiro?secao=movimentacoes&plano=" + plan.id;
  const budgetLines = [
    ["Estimativa do veículo", summary.vehicleCents],
    ["Itens previstos (sem reservas)", summary.itemsCents],
    ["Total das despesas previstas", summary.expensesCents],
    ["Reservas planejadas", summary.reserveCents],
    ["Recursos estimados", summary.resourcesCents],
    ["Capital total necessário", summary.capitalCents],
    ["Valor ainda necessário", summary.missingCents],
  ] as const;

  return (
    <>
      <div className="garage-heading">
        <PageHeading
          title={plan.title}
          description={labelFor(plan.vehicleId) ?? "Veículo associado"}
        />
        <ButtonLink href="/planejamento">
          <ArrowLeft size={16} aria-hidden="true" /> Voltar aos planejamentos
        </ButtonLink>
      </div>

      <Card
        className="purchase-panel purchase-summary"
        aria-labelledby="budget-title"
      >
        <div className="garage-card-title">
          <h2 id="budget-title">Resumo do orçamento</h2>
          <Badge tone={open ? "info" : "neutral"}>
            {planLabels[plan.status]}
          </Badge>
        </div>
        <p className="purchase-subtitle">
          {plan.closedAt
            ? `Orçamento preservado em ${formatDate(plan.closedAt.toISOString())}.`
            : selected
              ? `Oferta de referência: ${selected.title}`
              : "Inclua uma estimativa de aquisição ou selecione uma oferta de referência."}
        </p>
        <dl className="purchase-budget">
          {budgetLines.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{money(value)}</dd>
            </div>
          ))}
        </dl>
        {summary.unknownItems > 0 && (
          <p className="purchase-subtitle">
            Itens sem estimativa: {summary.unknownItems}. Os subtotais mostram
            os valores conhecidos.
          </p>
        )}
        {plan.saleVehicleId && (
          <p className="purchase-subtitle">
            Venda prevista: {labelFor(plan.saleVehicleId)} ·{" "}
            {money(plan.saleCents)}.
          </p>
        )}
        <p className="purchase-subtitle">
          Orçamento disponível informado: {money(plan.availableCents)}. A venda
          prevista complementa a estimativa de recursos. O fluxo financeiro
          registra valores recebidos separadamente.
        </p>
        {plan.notes && <p className="purchase-notes">{plan.notes}</p>}
        {open && (
          <details>
            <summary>Editar planejamento</summary>
            <RecordForm
              fields={planFields(
                desired.map(({ id, label }) => ({ value: id, label })),
                sale.map(({ id, label }) => ({ value: id, label })),
                plan,
              )}
              action={saveAcquisition.bind(null, { kind: "plan", id })}
              label="Salvar planejamento"
            />
          </details>
        )}
      </Card>

      <Card
        className="purchase-panel purchase-summary"
        aria-labelledby="realized-title"
      >
        <h2 id="realized-title">Aquisição realizada</h2>
        <dl className="purchase-budget">
          <div>
            <dt>Desembolso registrado</dt>
            <dd>{money(realized.realized)}</dd>
          </div>
          <div>
            <dt>Custo previsto restante (sem reservas)</dt>
            <dd>
              {plan.status === "cancelled"
                ? "Plano cancelado"
                : money(realized.remaining)}
            </dd>
          </div>
        </dl>
        {plan.status !== "cancelled" && !realized.vehiclePaid && (
          <ButtonLink
            className="justify-self-start"
            href={financialHref + "&novo=vehicle_purchase"}
          >
            Registrar compra efetiva
          </ButtonLink>
        )}
        {plan.status !== "cancelled" && Boolean(selected?.additionalCents) && (
          <a className="purchase-link" href={financialHref + "&novo=expense"}>
            Registrar pagamento de adicionais da oferta
          </a>
        )}
        {realizedEntries.map((entry) => (
          <a
            key={entry.id}
            className="purchase-link"
            href={"/financeiro?secao=movimentacoes&registro=" + entry.id}
          >
            {entry.description} · {money(entry.cents)}
          </a>
        ))}
      </Card>

      <div className="purchase-columns">
        <Card className="purchase-panel" aria-labelledby="offers-title">
          <div className="garage-card-title">
            <h2 id="offers-title">Ofertas alternativas</h2>
            <Badge tone="neutral">{offers.length}</Badge>
          </div>
          {offers.length ? (
            <ul className="purchase-list">
              {offers.map((offer) => (
                <li key={offer.id} className="purchase-entry">
                  <div className="garage-card-title">
                    <h3>{offer.title}</h3>
                    <Badge tone={offer.reference ? "success" : "neutral"}>
                      {offer.reference
                        ? "Referência"
                        : offerLabels[offer.status]}
                    </Badge>
                  </div>
                  <dl className="purchase-offer-prices">
                    <div>
                      <dt>Anunciado</dt>
                      <dd>{money(offer.priceCents)}</dd>
                    </div>
                    <div>
                      <dt>Negociado</dt>
                      <dd>{money(offer.negotiatedCents)}</dd>
                    </div>
                    <div>
                      <dt>Adicionais</dt>
                      <dd>{money(offer.additionalCents)}</dd>
                    </div>
                  </dl>
                  <p>
                    {[
                      offer.year,
                      offer.mileage === null
                        ? null
                        : `${formatDecimal(offer.mileage)} km`,
                      offer.trim,
                      offer.condition && conditionLabels[offer.condition],
                      offer.seller && sellerLabels[offer.seller],
                      offer.location,
                    ]
                      .filter((item) => item != null)
                      .join(" · ")}
                  </p>
                  {offer.url && (
                    <a
                      className="purchase-link"
                      href={offer.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir anúncio
                    </a>
                  )}
                  {offer.notes && (
                    <p className="purchase-notes">{offer.notes}</p>
                  )}
                  {open && !offer.reference && offer.status !== "discarded" && (
                    <RecordForm
                      concise
                      action={saveAcquisition.bind(null, {
                        kind: "reference",
                        plan: id,
                        id: offer.id,
                      })}
                      label="Usar como referência"
                    />
                  )}
                  {open && (
                    <details>
                      <summary>Editar oferta</summary>
                      <RecordForm
                        action={saveAcquisition.bind(null, {
                          kind: "offer",
                          plan: id,
                          id: offer.id,
                        })}
                        fields={offerFields(offer)}
                        label="Salvar oferta"
                      />
                    </details>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Nenhuma oferta"
              description="Adicione alternativas para o mesmo veículo e escolha uma como referência."
            />
          )}
          {open && (
            <details>
              <summary>Adicionar oferta</summary>
              <RecordForm
                action={saveAcquisition.bind(null, {
                  kind: "offer",
                  plan: id,
                  id: null,
                })}
                fields={offerFields()}
                label="Cadastrar oferta"
              />
            </details>
          )}
        </Card>

        <Card className="purchase-panel" aria-labelledby="items-title">
          <div className="garage-card-title">
            <h2 id="items-title">Composição de custos</h2>
            <Badge tone="neutral">{items.length}</Badge>
          </div>
          {items.length ? (
            <ul className="purchase-list">
              {items.map((item) => {
                const included = plan.closedBudget
                  ? plan.closedBudget.includedItemIds.includes(item.id)
                  : isBudgeted(item, Boolean(selected));
                return (
                  <li key={item.id} className="purchase-entry">
                    <div className="garage-card-title">
                      <h3>{item.description}</h3>
                      <Badge
                        tone={item.priority === "high" ? "info" : "neutral"}
                      >
                        Prioridade {priorityLabels[item.priority].toLowerCase()}
                      </Badge>
                    </div>
                    <p>
                      {budgetLabels[item.category]} ·{" "}
                      {budgetStatusLabels[item.status]}
                      {item.equipmentId && " · Equipamento vinculado"}
                    </p>
                    <p className="tabular-nums">
                      {item.quantity} × {money(item.unitCents)}
                      {item.unitCents !== null &&
                        ` = ${money(item.unitCents * item.quantity)}`}
                    </p>
                    {!included && (
                      <p className="purchase-subtitle">
                        {item.status === "excluded"
                          ? "Fora do orçamento."
                          : item.category === "acquisition" && selected
                            ? "Custo coberto pela oferta de referência."
                            : "Equipamento fora do custo previsto."}
                      </p>
                    )}
                    {included &&
                      plan.status !== "cancelled" &&
                      !["acquisition", "reserve"].includes(item.category) &&
                      (!item.equipmentId ||
                        !realizedEntries.some(
                          (row) => row.equipmentId === item.equipmentId,
                        )) && (
                        <a
                          className="purchase-link"
                          href={
                            financialHref +
                            "&novo=" +
                            (item.equipmentId
                              ? "equipment_purchase"
                              : "expense") +
                            "&item=" +
                            item.id
                          }
                        >
                          Registrar pagamento
                        </a>
                      )}
                    {item.notes && (
                      <p className="purchase-notes">{item.notes}</p>
                    )}
                    {open && (
                      <details>
                        <summary>Editar item</summary>
                        <RecordForm
                          action={saveAcquisition.bind(null, {
                            kind: "item",
                            plan: id,
                            id: item.id,
                          })}
                          fields={itemFields(item)}
                          label="Salvar item"
                        />
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={ShoppingBag}
              title="Nenhum item previsto"
              description="Inclua despesas, reservas ou equipamentos planejados."
            />
          )}
          {open && (
            <>
              <details>
                <summary>Adicionar item previsto</summary>
                <RecordForm
                  action={saveAcquisition.bind(null, {
                    kind: "item",
                    plan: id,
                    id: null,
                  })}
                  fields={itemFields()}
                  label="Cadastrar item"
                />
              </details>
              <details>
                <summary>Vincular equipamento</summary>
                {availableEquipment.length ? (
                  <RecordForm
                    action={saveAcquisition.bind(null, {
                      kind: "attach",
                      plan: id,
                      id: "",
                    })}
                    fields={[
                      {
                        name: "equipmentId",
                        label: "Equipamento planejado",
                        required: true,
                        options: availableEquipment.map(({ id, name }) => ({
                          value: id,
                          label: name,
                        })),
                      },
                    ]}
                    label="Vincular ao planejamento"
                  />
                ) : (
                  <div className="purchase-block">
                    <p className="text-muted">
                      Nenhum equipamento planejado disponível para vincular.
                    </p>
                    <ButtonLink href="/inventario">Abrir inventário</ButtonLink>
                  </div>
                )}
              </details>
            </>
          )}
        </Card>
      </div>

      <Card className="purchase-panel" aria-labelledby="checklist-title">
        <div className="garage-card-title">
          <h2 id="checklist-title">Checklist de aquisição</h2>
          <Badge tone="info">
            {done} de {steps.length} etapas
          </Badge>
        </div>
        {steps.length > 0 ? (
          <>
            <progress
              className="purchase-progress"
              aria-label="Progresso de aquisição"
              value={done}
              max={steps.length}
            />
            <ul className="purchase-list">
              {steps.map((step) => (
                <li className="purchase-entry" key={step.id}>
                  <div className="garage-card-title">
                    <h3>
                      {step.done && <Check size={16} aria-hidden="true" />}{" "}
                      {step.title}
                    </h3>
                    <Badge tone={step.done ? "success" : "neutral"}>
                      {step.done ? "Concluída" : "Pendente"}
                    </Badge>
                  </div>
                  {open && (
                    <>
                      <RecordForm
                        concise
                        action={saveAcquisition.bind(null, {
                          kind: "toggle",
                          plan: id,
                          id: step.id,
                        })}
                        hidden={{ done: String(!step.done) }}
                        label={
                          step.done ? "Desmarcar conclusão" : "Marcar conclusão"
                        }
                      />
                      <details>
                        <summary>Editar ou remover etapa</summary>
                        <RecordForm
                          action={saveAcquisition.bind(null, {
                            kind: "step",
                            plan: id,
                            id: step.id,
                          })}
                          fields={[
                            {
                              name: "title",
                              label: "Nome da etapa",
                              value: step.title,
                              required: true,
                              maxLength: 120,
                            },
                          ]}
                          label="Salvar etapa"
                        />
                        <RecordForm
                          concise
                          action={saveAcquisition.bind(null, {
                            kind: "remove",
                            plan: id,
                            id: step.id,
                          })}
                          label="Remover etapa"
                        />
                      </details>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyState
            icon={ListChecks}
            title="Nenhuma etapa cadastrada"
            description="Adicione os próximos passos, como a avaliação do veículo e a organização do transporte."
          />
        )}
        {open && (
          <details>
            <summary>Adicionar etapa</summary>
            <RecordForm
              action={saveAcquisition.bind(null, {
                kind: "step",
                plan: id,
                id: null,
              })}
              fields={[
                {
                  name: "title",
                  label: "Nome da etapa",
                  required: true,
                  maxLength: 120,
                },
              ]}
              label="Cadastrar etapa"
            />
          </details>
        )}
      </Card>

      {open && (
        <Card className="purchase-panel">
          <details>
            <summary>Encerrar planejamento</summary>
            <div className="purchase-block">
              <p className="text-muted">
                Ao concluir, o veículo planejado passa a ativo. Cancelar mantém
                o veículo como está. Em ambos os casos, o orçamento e as etapas
                ficam no histórico.
              </p>
              <div className="garage-buttons">
                <RecordForm
                  concise
                  action={saveAcquisition.bind(null, {
                    kind: "close",
                    plan: id,
                    status: "acquired",
                  })}
                  label="Confirmar aquisição"
                />
                <RecordForm
                  concise
                  action={saveAcquisition.bind(null, {
                    kind: "close",
                    plan: id,
                    status: "cancelled",
                  })}
                  label="Confirmar cancelamento"
                />
              </div>
            </div>
          </details>
        </Card>
      )}
    </>
  );
}

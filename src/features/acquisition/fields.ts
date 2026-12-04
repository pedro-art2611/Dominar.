import type {
  acquisitionItem,
  acquisitionOffer,
  acquisitionPlan,
  equipment,
} from "../../lib/db/schema";
import {
  budgetLabels,
  budgetStatusLabels,
  conditionLabels,
  equipmentLabels,
  equipmentStatusLabels,
  moneyInput,
  offerLabels,
  priorityLabels,
  sellerLabels,
} from "./model";
import type { Field } from "./record-form";

export const choices = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

type Option = { value: string; label: string };

export function planFields(
  desired: Option[],
  sale: Option[],
  record?: typeof acquisitionPlan.$inferSelect,
): Field[] {
  return [
    {
      name: "title",
      label: "Nome do planejamento",
      required: true,
      maxLength: 100,
      value: record?.title,
    },
    {
      name: "vehicleId",
      label: "Veículo desejado",
      required: true,
      options: desired,
      value: record?.vehicleId,
    },
    {
      name: "availableCents",
      label: "Orçamento disponível (R$)",
      type: "money",
      value: moneyInput(record?.availableCents),
    },
    {
      name: "saleVehicleId",
      label: "Outro veículo para venda prevista",
      options: sale,
      value: record?.saleVehicleId,
    },
    {
      name: "saleCents",
      label: "Valor estimado da venda (R$)",
      type: "money",
      value: moneyInput(record?.saleCents),
    },
    {
      name: "notes",
      label: "Observações do planejamento",
      type: "notes",
      value: record?.notes,
    },
  ];
}

export function offerFields(
  record?: typeof acquisitionOffer.$inferSelect,
): Field[] {
  return [
    {
      name: "title",
      label: "Título da oferta",
      required: true,
      maxLength: 100,
      value: record?.title,
    },
    {
      name: "priceCents",
      label: "Preço anunciado (R$)",
      type: "money",
      required: true,
      value: moneyInput(record?.priceCents),
    },
    {
      name: "negotiatedCents",
      label: "Preço negociado (R$)",
      type: "money",
      value: moneyInput(record?.negotiatedCents),
    },
    {
      name: "additionalCents",
      label: "Custos adicionais (R$)",
      type: "money",
      value: moneyInput(record?.additionalCents),
    },
    {
      name: "condition",
      label: "Condição",
      options: choices(conditionLabels),
      value: record?.condition,
    },
    {
      name: "seller",
      label: "Tipo de vendedor",
      options: choices(sellerLabels),
      value: record?.seller,
    },
    {
      name: "year",
      label: "Ano da oferta",
      type: "number",
      value: record?.year,
    },
    {
      name: "mileage",
      label: "Quilometragem da oferta",
      type: "number",
      value: record?.mileage,
    },
    {
      name: "trim",
      label: "Cor ou versão",
      maxLength: 100,
      value: record?.trim,
    },
    {
      name: "location",
      label: "Localização",
      maxLength: 120,
      value: record?.location,
    },
    {
      name: "url",
      label: "Link do anúncio",
      type: "url",
      maxLength: 500,
      value: record?.url,
    },
    {
      name: "status",
      label: "Situação da oferta",
      options: choices(offerLabels),
      required: true,
      value: record?.status ?? "available",
    },
    {
      name: "notes",
      label: "Observações da oferta",
      type: "notes",
      value: record?.notes,
    },
  ];
}

export function itemFields(
  record?: typeof acquisitionItem.$inferSelect,
): Field[] {
  const categories = choices(budgetLabels).filter(
    ({ value }) =>
      !record?.equipmentId || value === "protection" || value === "accessories",
  );
  return [
    {
      name: "description",
      label: "Descrição do item",
      required: true,
      maxLength: 120,
      value: record?.description,
    },
    {
      name: "category",
      label: "Categoria do item",
      options: categories,
      required: true,
      value: record?.category,
    },
    {
      name: "quantity",
      label: "Quantidade do item",
      type: "number",
      required: true,
      value: record?.quantity ?? 1,
    },
    {
      name: "unitCents",
      label: "Valor unitário estimado (R$)",
      type: "money",
      value: moneyInput(record?.unitCents),
    },
    {
      name: "priority",
      label: "Prioridade",
      options: choices(priorityLabels),
      required: true,
      value: record?.priority ?? "normal",
    },
    {
      name: "status",
      label: "Situação do item",
      options: choices(budgetStatusLabels),
      required: true,
      value: record?.status ?? "planned",
    },
    {
      name: "notes",
      label: "Observações do item",
      type: "notes",
      value: record?.notes,
    },
  ];
}

export function equipmentFields(
  vehicles: Option[],
  record?: typeof equipment.$inferSelect,
): Field[] {
  return [
    {
      name: "name",
      label: "Nome do equipamento",
      required: true,
      maxLength: 100,
      value: record?.name,
    },
    {
      name: "category",
      label: "Categoria do equipamento",
      options: choices(equipmentLabels),
      required: true,
      value: record?.category,
    },
    { name: "make", label: "Marca", value: record?.make, maxLength: 80 },
    { name: "model", label: "Modelo", value: record?.model, maxLength: 80 },
    {
      name: "status",
      label: "Situação do equipamento",
      options: choices(equipmentStatusLabels),
      required: true,
      value: record?.status ?? "planned",
    },
    {
      name: "quantity",
      label: "Quantidade",
      type: "number",
      required: true,
      value: record?.quantity ?? 1,
    },
    {
      name: "estimatedCents",
      label: "Estimativa unitária (R$)",
      type: "money",
      value: moneyInput(record?.estimatedCents),
    },
    {
      name: "acquiredCents",
      label: "Aquisição unitária (R$)",
      type: "money",
      value: moneyInput(record?.acquiredCents),
    },
    {
      name: "acquiredOn",
      label: "Data de aquisição",
      type: "date",
      value: record?.acquiredOn,
    },
    {
      name: "vehicleId",
      label: "Veículo associado (opcional)",
      options: vehicles,
      value: record?.vehicleId,
    },
    {
      name: "url",
      label: "Link de referência",
      type: "url",
      maxLength: 500,
      value: record?.url,
    },
    {
      name: "notes",
      label: "Observações",
      type: "notes",
      value: record?.notes,
    },
  ];
}

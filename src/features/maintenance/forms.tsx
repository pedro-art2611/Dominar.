import type { ComponentProps } from "react";
import { randomUUID } from "node:crypto";
import { choices } from "../acquisition/fields";
import { moneyInput } from "../acquisition/model";
import { RecordForm, type Field } from "../acquisition/record-form";
import { financeToday } from "../finance/model";
import { saveMaintenance } from "./actions";
import { componentLabels, serviceLabels } from "./model";
import type { maintenanceRepository } from "./repository";

export type Workshop = Awaited<
  ReturnType<ReturnType<typeof maintenanceRepository>["list"]>
>;
type Mode = "plan" | "service" | "component" | "replace" | "cancel";

function Editor({
  mode,
  vehicleId,
  record,
  fields,
  label,
}: {
  mode: Mode;
  vehicleId: string;
  record?: { id: string; revision: number };
  fields: Field[];
  label: string;
}) {
  const hidden: NonNullable<ComponentProps<typeof RecordForm>["hidden"]> = {
    action: mode,
    vehicleId,
    requestId: randomUUID(),
  };
  if (record)
    Object.assign(hidden, { id: record.id, revision: String(record.revision) });
  return (
    <RecordForm
      hidden={hidden}
      action={saveMaintenance}
      label={label}
      fields={[
        ...fields,
        ...(record
          ? [
              {
                name: "reason",
                label: "Motivo da alteração",
                required: true,
                maxLength: 120,
              },
            ]
          : []),
      ]}
    />
  );
}

export function PlanEditor({
  vehicleId,
  data,
  id,
  cancel = false,
}: {
  vehicleId: string;
  data: Workshop;
  id?: string;
  cancel?: boolean;
}) {
  const plan = data.plans.find((row) => row.id === id);
  if (cancel && !plan) return null;
  return (
    <Editor
      vehicleId={vehicleId}
      mode={cancel ? "cancel" : "plan"}
      record={plan}
      label={cancel ? "Confirmar cancelamento" : "Salvar manutenção"}
      fields={
        cancel
          ? []
          : [
              {
                name: "title",
                label: "Nome da manutenção",
                value: plan?.title,
                required: true,
                maxLength: 100,
              },
              {
                name: "category",
                label: "Categoria",
                value: plan?.category,
                required: true,
                options: choices(serviceLabels),
              },
              {
                name: "description",
                label: "Descrição",
                type: "notes",
                maxLength: 500,
                value: plan?.description,
              },
              {
                name: "componentId",
                label: "Componente relacionado",
                value: plan?.componentId,
                options: data.components
                  .filter(
                    (row) => !row.retiredOn || row.id === plan?.componentId,
                  )
                  .map((row) => ({ value: row.id, label: row.title })),
              },
              {
                name: "dueOn",
                label: "Primeiro vencimento por data",
                type: "date",
                value: plan?.dueOn,
              },
              {
                name: "dueKm",
                label: "Primeiro vencimento (km)",
                type: "number",
                value: plan?.dueKm,
              },
              {
                name: "intervalMonths",
                label: "Repetir a cada (meses)",
                type: "number",
                value: plan?.intervalMonths,
              },
              {
                name: "intervalKm",
                label: "Repetir a cada (km)",
                type: "number",
                value: plan?.intervalKm,
              },
              {
                name: "estimatedCents",
                label: "Custo estimado (R$)",
                type: "money",
                value: moneyInput(plan?.estimatedCents),
              },
              {
                name: "notes",
                label: "Observações",
                type: "notes",
                value: plan?.notes,
              },
            ]
      }
    />
  );
}

export function ServiceEditor({
  vehicleId,
  data,
  id,
  planId,
}: {
  vehicleId: string;
  data: Workshop;
  id?: string;
  planId?: string;
}) {
  const service = data.services.find((row) => row.id === id);
  const plan = data.plans.find((row) => row.id === planId && !row.cancelled);
  return (
    <Editor
      vehicleId={vehicleId}
      mode="service"
      record={service}
      label={service ? "Salvar correção" : "Registrar serviço"}
      fields={[
        {
          name: "title",
          label: "Nome do serviço",
          value: service?.title ?? plan?.title,
          required: true,
          maxLength: 100,
        },
        {
          name: "category",
          label: "Categoria",
          value: service?.category ?? plan?.category,
          required: true,
          options: choices(serviceLabels),
        },
        {
          name: "description",
          label: "Descrição",
          type: "notes",
          maxLength: 500,
          value: service?.description ?? plan?.description,
        },
        {
          name: "shop",
          label: "Oficina ou responsável",
          value: service?.shop,
          maxLength: 120,
        },
        {
          name: "day",
          label: "Data do serviço",
          type: "date",
          required: true,
          value: service?.day ?? financeToday(),
        },
        {
          name: "km",
          label: "Odômetro (km)",
          type: "number",
          value: service?.km,
        },
        {
          name: "paidCents",
          label: "Valor pago (R$), deixe vazio se desconhecido",
          type: "money",
          value: moneyInput(service?.paidCents),
        },
        {
          name: "planId",
          label: "Manutenção programada",
          value: service?.planId ?? plan?.id,
          options: data.plans
            .filter((row) => !row.cancelled || row.id === service?.planId)
            .map((row) => ({ value: row.id, label: row.title })),
        },
        {
          name: "componentId",
          label: "Componentes atendidos ou substituídos",
          selected:
            service?.componentIds ??
            (plan?.componentId ? [plan.componentId] : []),
          options: data.components.map((row) => ({
            value: row.id,
            label: row.title + (row.retiredOn ? " · Substituído" : ""),
          })),
        },
        {
          name: "notes",
          label: "Observações",
          type: "notes",
          value: service?.notes,
        },
      ]}
    />
  );
}

export function ComponentEditor({
  vehicleId,
  data,
  id,
  replace = false,
}: {
  vehicleId: string;
  data: Workshop;
  id?: string;
  replace?: boolean;
}) {
  const row = data.components.find((row) => row.id === id);
  if (replace && !row) return null;
  return (
    <Editor
      vehicleId={vehicleId}
      mode={replace ? "replace" : "component"}
      record={row}
      label={replace ? "Confirmar substituição" : "Salvar componente"}
      fields={[
        {
          name: "title",
          label: "Nome do componente",
          required: true,
          maxLength: 100,
          value: row?.title,
        },
        {
          name: "category",
          label: "Categoria",
          required: true,
          options: choices(componentLabels),
          value: row?.category,
        },
        {
          name: "position",
          label: "Posição",
          maxLength: 80,
          value: row?.position,
        },
        {
          name: "brand",
          label: "Marca",
          maxLength: 100,
          value: replace ? null : row?.brand,
        },
        {
          name: "model",
          label: "Modelo",
          maxLength: 100,
          value: replace ? null : row?.model,
        },
        {
          name: "specs",
          label: "Especificações",
          type: "notes",
          maxLength: 500,
          value: replace ? null : row?.specs,
        },
        {
          name: "installedOn",
          label: "Data da instalação",
          type: "date",
          required: replace,
          value: replace ? financeToday() : row?.installedOn,
        },
        {
          name: "installedKm",
          label: "Odômetro na instalação (km)",
          type: "number",
          value: replace ? null : row?.installedKm,
        },
        {
          name: "intervalKm",
          label: "Intervalo configurado (km)",
          type: "number",
          value: row?.intervalKm,
        },
        {
          name: "intervalMonths",
          label: "Intervalo configurado (meses)",
          type: "number",
          value: row?.intervalMonths,
        },
        {
          name: "condition",
          label: "Condição observada",
          maxLength: 120,
          value: replace ? null : row?.condition,
        },
        {
          name: "notes",
          label: "Observações",
          type: "notes",
          value: replace ? null : row?.notes,
        },
      ]}
    />
  );
}

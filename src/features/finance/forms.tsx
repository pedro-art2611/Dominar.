import { randomUUID } from "node:crypto";
import { RecordForm, type Field } from "../acquisition/record-form";
import { moneyInput } from "../acquisition/model";
import { choices } from "../acquisition/fields";
import { saveFinance } from "./actions";
import { categoryLabels, financeToday } from "./model";
import type { FinanceEntry } from "./repository";

export type Option = { value: string; label: string };
export const note: Field = {
  name: "notes",
  label: "Observações",
  type: "notes",
};
export const category: Field = {
  name: "category",
  label: "Categoria",
  options: choices(categoryLabels),
  required: true,
};
export const textField = (
  name: string,
  label: string,
  required = true,
): Field => ({ name, label, required, maxLength: 120 });
export const amount = (
  name: string,
  label: string,
  required = false,
  value?: number,
): Field => ({
  name,
  label,
  type: "money",
  required,
  value: moneyInput(value),
});
export const day = (name: string, label: string, required = true): Field => ({
  name,
  label,
  type: "date",
  required,
  value: required ? financeToday() : undefined,
});
export const select = (
  name: string,
  label: string,
  options: Option[],
  required = false,
): Field => ({ name, label, options, required });

export const movement = (): Field[] => [
  textField("description", "Descrição"),
  amount("cents", "Valor efetivo (R$)", true),
  day("occurredOn", "Data efetiva"),
  note,
];

export function FinanceForm({
  action,
  title,
  fields,
  values,
  open,
  label = "Registrar",
}: {
  action: string;
  title: string;
  fields: Field[];
  values?: Record<string, string>;
  label?: string;
  open?: boolean;
}) {
  return (
    <details className="finance-form" open={open}>
      <summary>{title}</summary>
      <RecordForm
        action={saveFinance}
        fields={fields}
        hidden={{ ...values, action, requestId: randomUUID() }}
        label={label}
      />
    </details>
  );
}

export function CorrectionForm({ entry }: { entry: FinanceEntry }) {
  return (
    <FinanceForm
      action="correct"
      title="Corrigir lançamento"
      label="Confirmar correção"
      values={{ entryId: entry.id, revision: String(entry.revision) }}
      fields={[
        { ...textField("description", "Descrição"), value: entry.description },
        amount("cents", "Valor efetivo (R$)", true, entry.cents),
        { ...day("occurredOn", "Data efetiva"), value: entry.occurredOn },
        { ...note, value: entry.notes },
        textField("reason", "Motivo da correção"),
      ]}
    />
  );
}

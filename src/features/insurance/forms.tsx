import { randomUUID } from "node:crypto";
import { choices } from "../acquisition/fields";
import { RecordForm, type Field } from "../acquisition/record-form";
import { moneyInput } from "../acquisition/model";
import { financeToday } from "../finance/model";
import { saveInsurance } from "./actions";
import {
  claimKinds,
  claimStates,
  documentKinds,
  paymentMethods,
  policyEndings,
} from "./model";
import type { insuranceRepository } from "./repository";

export type Dossier = Awaited<
  ReturnType<ReturnType<typeof insuranceRepository>["list"]>
>;
export type EditorKind =
  "policy" | "coverage" | "obligation" | "payment" | "claim";

const text = (
  name: string,
  label: string,
  value?: Field["value"],
  required = false,
  maxLength = 100,
): Field => ({ name, label, value, required, maxLength });
const date = (
  name: string,
  label: string,
  value?: Field["value"],
  required = false,
): Field => ({ name, label, value, required, type: "date" });
const number = (
  name: string,
  label: string,
  value?: Field["value"],
  required = false,
): Field => ({ name, label, value, required, type: "number" });
const money = (
  name: string,
  label: string,
  value?: number | null,
  required = false,
): Field => ({
  name,
  label,
  value: moneyInput(value),
  required,
  type: "money",
});
const notes = (
  name: string,
  label: string,
  value?: Field["value"],
  maxLength = 1000,
): Field => ({ name, label, value, maxLength, type: "notes" });
const select = (
  name: string,
  label: string,
  options: NonNullable<Field["options"]>,
  value?: Field["value"],
  required = false,
): Field => ({ name, label, options, value, required });
const policyOptions = (data: Dossier) =>
  data.policies.map((row) => ({
    value: row.id,
    label: row.insurer + " · " + row.startsOn.split("-").reverse().join("/"),
  }));
const documentOptions = (data: Dossier) =>
  data.obligations.map((row) => ({
    value: row.id,
    label: row.title + (row.year ? " · " + row.year : ""),
  }));

export function InsuranceEditor({
  kind,
  data,
  vehicleId,
  id,
  source,
  documents,
  recordNow,
}: {
  kind: EditorKind;
  data: Dossier;
  vehicleId: string;
  id?: string;
  source?: string;
  documents: boolean;
  recordNow: boolean;
}) {
  const table = {
    policy: data.policies,
    coverage: data.coverages,
    obligation: data.obligations,
    payment: data.payments,
    claim: data.claims,
  };
  const row = table[kind].find((item) => item.id === id);
  if (id && !row)
    return <p role="status">Registro indisponível para edição.</p>;
  let fields: Field[];
  if (kind === "policy") {
    const item = data.policies.find((row) => row.id === id);
    fields = [
      text("insurer", "Seguradora", item?.insurer, true),
      text("reference", "Referência da apólice", item?.reference),
      text("broker", "Corretora", item?.broker),
      text("contact", "Contato da corretora", item?.contact, false, 160),
      date("startsOn", "Início da vigência", item?.startsOn, true),
      date("endsOn", "Fim da vigência", item?.endsOn, true),
      money("premiumCents", "Prêmio contratado (R$)", item?.premiumCents),
      select(
        "method",
        "Modalidade de pagamento",
        choices(paymentMethods),
        item?.method,
        true,
      ),
      number("towKm", "Limite de guincho (km)", item?.towKm),
      text("assistance", "Telefone da assistência", item?.assistance),
      select(
        "ending",
        "Encerramento antecipado",
        choices(policyEndings),
        item?.ending,
      ),
      date("endedOn", "Data do encerramento", item?.endedOn),
    ];
  } else if (kind === "coverage") {
    const item = data.coverages.find((row) => row.id === id);
    fields = [
      select(
        "policyId",
        "Apólice",
        policyOptions(data),
        item?.policyId ?? source,
        true,
      ),
      text("title", "Nome da cobertura", item?.title, true),
      money("limitCents", "Limite de indenização (R$)", item?.limitCents),
      number("fipe", "Referência FIPE (%)", item?.fipe),
      money("deductibleCents", "Franquia (R$)", item?.deductibleCents),
    ];
  } else if (kind === "obligation") {
    const item = data.obligations.find((row) => row.id === id);
    fields = [
      select(
        "kind",
        "Tipo de obrigação",
        choices(documentKinds),
        item?.kind,
        true,
      ),
      text("title", "Descrição da obrigação", item?.title, true),
      number("year", "Exercício", item?.year),
      date("dueOn", "Vencimento", item?.dueOn),
      money("expectedCents", "Valor previsto (R$)", item?.expectedCents),
      date("completedOn", "Data de regularização", item?.completedOn),
    ];
  } else if (kind === "payment") {
    const item = data.payments.find((row) => row.id === id);
    const document = item ? Boolean(item.obligationId) : documents;
    const estimatedRequired = !document;
    fields = [
      document
        ? select(
            "obligationId",
            "Obrigação",
            documentOptions(data),
            item?.obligationId ?? source,
            true,
          )
        : select(
            "policyId",
            "Apólice",
            policyOptions(data),
            item?.policyId ?? source,
            true,
          ),
      number("number", "Número do pagamento", item?.number, true),
      date("dueOn", "Vencimento", item?.dueOn, estimatedRequired),
      money(
        "expectedCents",
        "Valor previsto (R$)",
        item?.expectedCents,
        estimatedRequired,
      ),
      date(
        "paidOn",
        "Data do pagamento",
        item?.paidOn ?? (recordNow ? financeToday() : undefined),
      ),
      money("paidCents", "Valor pago (R$)", item?.paidCents),
    ];
  } else {
    const item = data.claims.find((row) => row.id === id);
    fields = [
      date("day", "Data da ocorrência", item?.day ?? financeToday(), true),
      select(
        "kind",
        "Tipo de ocorrência",
        choices(claimKinds),
        item?.kind,
        true,
      ),
      select(
        "state",
        "Situação",
        choices(claimStates),
        item?.state ?? "registered",
        true,
      ),
      {
        ...notes("description", "Descrição", item?.description, 500),
        required: true,
      },
      text("protocol", "Protocolo", item?.protocol),
      select(
        "policyId",
        "Apólice associada",
        policyOptions(data),
        item?.policyId,
      ),
      select(
        "serviceId",
        "Serviço associado",
        data.services.map((row) => ({
          value: row.id,
          label: row.title + " · " + row.day.split("-").reverse().join("/"),
        })),
        item?.serviceId,
      ),
      select(
        "expenseId",
        "Despesa associada",
        data.expenses.map((row) => ({
          value: row.id,
          label: row.title + " · " + row.day.split("-").reverse().join("/"),
        })),
        item?.expenseId,
      ),
    ];
  }
  const hidden: Record<string, string> = {
    requestId: randomUUID(),
    vehicleId,
    action: kind,
  };
  if (row)
    Object.assign(hidden, { id: row.id, revision: String(row.revision) });
  return (
    <RecordForm
      action={saveInsurance}
      label={row ? "Salvar alterações" : "Salvar registro"}
      hidden={hidden}
      fields={[
        ...fields,
        notes("notes", "Observações", row?.notes),
        ...(row
          ? [text("reason", "Motivo da correção", undefined, true, 120)]
          : []),
      ]}
    />
  );
}

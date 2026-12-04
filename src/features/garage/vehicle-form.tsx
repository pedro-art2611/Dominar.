"use client";

import { useActionState, useState } from "react";
import { ButtonLink, Card } from "../../components/ui";
import { saveVehicle } from "./actions";
import {
  powertrainLabels,
  powertrains,
  statusLabels,
  typeLabels,
  vehicleTypes,
  ownershipStatuses,
} from "./model";

const fields = [
  ["nickname", "Apelido", "text", 80],
  ["make", "Fabricante", "text", 80],
  ["model", "Modelo", "text", 80],
  ["trim", "Cor ou versão", "text", 100],
  ["manufactureYear", "Ano de fabricação", "number"],
  ["modelYear", "Ano-modelo", "number"],
  ["initialOdometerKm", "Odômetro inicial (km)", "number"],
] as const;

export type FormValues = Partial<
  Record<
    | (typeof fields)[number][0]
    | "status"
    | "type"
    | "powertrain"
    | "notes"
    | "acquiredOn"
    | "soldOn",
    string
  >
>;

export function VehicleForm({
  id,
  initial = {},
}: {
  id?: string;
  initial?: FormValues;
}) {
  const [state, action, pending] = useActionState(
    saveVehicle.bind(null, id ?? null),
    {},
  );
  const [values, setValues] = useState<FormValues>({
    status: "active",
    ...initial,
  });
  const status = values.status;

  function change(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.currentTarget;
    setValues((previous) => ({ ...previous, [name]: value }));
  }

  function input(
    name: keyof FormValues,
    label: string,
    type: "text" | "number" | "date",
    maxLength?: number,
  ) {
    const error = state.fields?.[name];
    return (
      <label className="garage-field" key={name}>
        <span>{label}</span>
        <input
          name={name}
          type={type}
          value={values[name] ?? ""}
          onChange={change}
          maxLength={maxLength}
          min={
            type === "number"
              ? name === "initialOdometerKm"
                ? 0
                : 1886
              : undefined
          }
          max={
            type === "number"
              ? name === "initialOdometerKm"
                ? 9999999
                : 2100
              : undefined
          }
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `error-${name}` : undefined}
        />
        {error && <small id={`error-${name}`}>{error}</small>}
      </label>
    );
  }

  function select(
    name: keyof FormValues,
    label: string,
    options: readonly { value: string; label: string }[],
  ) {
    const error = state.fields?.[name];
    return (
      <label className="garage-field">
        <span>{label}</span>
        <select
          name={name}
          onChange={change}
          value={values[name] ?? ""}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `error-${name}` : undefined}
        >
          {name !== "status" && <option value="">Não informado</option>}
          {options.map((option) => (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {error && <small id={`error-${name}`}>{error}</small>}
      </label>
    );
  }

  return (
    <Card className="garage-form-card">
      <form action={action} className="garage-form" aria-busy={pending}>
        <p className="text-sm text-muted">
          Informe um modelo ou um apelido. Preencha os outros dados conforme
          estiverem disponíveis.
        </p>
        <div className="garage-field-grid">
          {fields
            .slice(0, 4)
            .map(([name, label, type, maxLength]) =>
              input(name, label, type, maxLength),
            )}
          {select(
            "type",
            "Tipo de veículo",
            vehicleTypes.map((value) => ({ value, label: typeLabels[value] })),
          )}
          {select(
            "powertrain",
            "Motorização",
            powertrains.map((value) => ({
              value,
              label: powertrainLabels[value],
            })),
          )}
          {!id &&
            select(
              "status",
              "Status de propriedade",
              ownershipStatuses.map((value) => ({
                value,
                label: statusLabels[value],
              })),
            )}
          {fields
            .slice(4)
            .map(([name, label, type]) => input(name, label, type))}
          {status !== "planned" &&
            input("acquiredOn", "Data de aquisição", "date")}
          {status === "sold" && input("soldOn", "Data de venda", "date")}
        </div>
        <label className="garage-field">
          <span>Observações</span>
          <textarea
            name="notes"
            rows={3}
            value={values.notes ?? ""}
            onChange={change}
            maxLength={1000}
            aria-invalid={Boolean(state.fields?.notes)}
            aria-describedby={state.fields?.notes ? "error-notes" : undefined}
          />
          {state.fields?.notes && (
            <small id="error-notes">{state.fields.notes}</small>
          )}
        </label>
        {state.error && (
          <p role="alert" className="garage-feedback garage-feedback--error">
            {state.error}
          </p>
        )}
        <div className="garage-buttons">
          <button
            type="submit"
            className="button button--primary"
            disabled={pending}
          >
            {pending
              ? "Salvando…"
              : id
                ? "Salvar alterações"
                : "Cadastrar veículo"}
          </button>
          <ButtonLink href={id ? `/garagem/${id}` : "/garagem"}>
            Cancelar
          </ButtonLink>
        </div>
      </form>
    </Card>
  );
}

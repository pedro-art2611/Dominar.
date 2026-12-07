"use client";

import { useActionState } from "react";

export type Field = {
  name: string;
  label: string;
  value?: string | number | null;
  type?:
    "text" | "number" | "date" | "time" | "decimal" | "url" | "money" | "notes";
  options?: readonly { value: string; label: string }[];
  selected?: readonly string[];
  required?: boolean;
  maxLength?: number;
};

type Result = {
  error?: string;
  message?: string;
  attempted?: Record<string, string | string[]>;
  revision: number;
};

export function RecordForm({
  fields = [],
  action,
  label,
  concise = false,
  hidden,
}: {
  fields?: readonly Field[];
  action: (form: FormData) => Promise<{ error?: string; message?: string }>;
  label: string;
  concise?: boolean;
  hidden?: Record<string, string>;
}) {
  const [state, submit, busy] = useActionState(
    async (previous: Result, form: FormData): Promise<Result> => {
      const result = await action(form);
      const attempted = result.error
        ? Object.fromEntries(
            fields.map(({ name, selected }) => [
              name,
              selected
                ? form.getAll(name).map(String)
                : String(form.get(name) ?? ""),
            ]),
          )
        : undefined;
      return { ...result, attempted, revision: previous.revision + 1 };
    },
    { revision: 0 },
  );

  return (
    <form
      action={submit}
      className={concise ? "purchase-inline-form" : "garage-form"}
      aria-busy={busy}
    >
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {fields.length > 0 && (
        <div className="garage-field-grid" key={state.revision}>
          {fields.map((field) => {
            const attempted = state.attempted?.[field.name];
            if (field.selected) {
              const selected = Array.isArray(attempted)
                ? attempted
                : field.selected;
              return (
                <fieldset className="garage-field" key={field.name}>
                  <legend>{field.label}</legend>
                  {field.options?.length ? (
                    field.options.map((option) => (
                      <label className="maintenance-check" key={option.value}>
                        <input
                          name={field.name}
                          type="checkbox"
                          value={option.value}
                          defaultChecked={selected.includes(option.value)}
                        />
                        {option.label}
                      </label>
                    ))
                  ) : (
                    <span>Nenhum componente cadastrado.</span>
                  )}
                </fieldset>
              );
            }
            const value =
              typeof attempted === "string" ? attempted : (field.value ?? "");
            return (
              <label className="garage-field" key={field.name}>
                <span>{field.label}</span>
                {field.options ? (
                  <select
                    name={field.name}
                    required={field.required}
                    defaultValue={value}
                  >
                    <option value="" disabled={field.required}>
                      Selecione
                    </option>
                    {field.options.map((option) => (
                      <option value={option.value} key={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === "notes" ? (
                  <textarea
                    name={field.name}
                    defaultValue={value}
                    rows={2}
                    maxLength={field.maxLength ?? 1000}
                  />
                ) : (
                  <input
                    name={field.name}
                    defaultValue={value}
                    required={field.required}
                    type={
                      field.type === "money" || field.type === "decimal"
                        ? "text"
                        : (field.type ?? "text")
                    }
                    inputMode={
                      field.type === "money" || field.type === "decimal"
                        ? "decimal"
                        : undefined
                    }
                    placeholder={field.type === "money" ? "0,00" : undefined}
                    min={field.type === "number" ? 0 : undefined}
                    maxLength={
                      field.maxLength ??
                      (field.type === "money" ? 18 : undefined)
                    }
                  />
                )}
              </label>
            );
          })}
        </div>
      )}
      <button
        type="submit"
        className={`button ${concise ? "button--secondary" : "button--primary"}`}
        disabled={busy}
      >
        {busy ? "Salvando…" : label}
      </button>
      {state.error && (
        <p className="garage-feedback garage-feedback--error" role="alert">
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="purchase-feedback" role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}

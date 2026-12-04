"use client";

import { useActionState } from "react";
import { changeVehicleStatus } from "./actions";

export function StatusForm({
  id,
  target,
}: {
  id: string;
  target: "active" | "sold";
}) {
  const [state, action, pending] = useActionState(
    changeVehicleStatus.bind(null, id),
    {},
  );
  const selling = target === "sold";

  return (
    <details className="garage-confirmation">
      <summary className="button button--secondary">
        {selling ? "Marcar como vendido" : "Confirmar aquisição"}
      </summary>
      <form action={action} className="garage-form" aria-busy={pending}>
        <input name="target" type="hidden" value={target} />
        <p>
          {selling
            ? "O veículo ficará no histórico e sairá da seleção de ativos. A venda encerra seu ciclo de propriedade."
            : "O veículo passará a integrar seu patrimônio e poderá ser selecionado no painel."}
        </p>
        <label className="garage-field">
          <span>
            {selling
              ? "Data da venda (opcional)"
              : "Data da aquisição (opcional)"}
          </span>
          <input name="date" type="date" />
        </label>
        {state.error && (
          <p role="alert" className="garage-feedback garage-feedback--error">
            {state.error}
          </p>
        )}
        <div>
          <button
            type="submit"
            className="button button--primary"
            disabled={pending}
          >
            {pending
              ? "Salvando…"
              : selling
                ? "Confirmar venda"
                : "Ativar veículo"}
          </button>
        </div>
      </form>
    </details>
  );
}

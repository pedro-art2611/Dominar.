"use client";

import { ArrowRight, ChevronDown, FlaskConical, Warehouse } from "lucide-react";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { selectGarageVehicle } from "../../features/garage/actions";
import { ButtonLink } from "../ui";

export type VehicleOption = { id: string; label: string };

export function VehicleMenu({
  options = [],
  selectedId,
}: {
  options?: readonly VehicleOption[];
  selectedId?: string;
}) {
  const popover = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [state, action, pending] = useActionState(selectGarageVehicle, {});

  useEffect(() => {
    popover.current?.hidePopover();
  }, [pathname, selectedId]);

  if (pathname === "/demonstracao") {
    return (
      <span className="demo-status">
        <FlaskConical size={16} aria-hidden="true" /> Modo demonstração
      </span>
    );
  }

  const selected = options.find(({ id }) => id === selectedId);

  return (
    <>
      <button
        type="button"
        className="button button--secondary vehicle-trigger"
        popoverTarget="vehicle-popover"
        aria-label="Veículo selecionado"
      >
        <Warehouse size={17} aria-hidden="true" />
        <span className="vehicle-picker-label">
          {selected?.label ?? "Selecionar veículo"}
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <div
        ref={popover}
        id="vehicle-popover"
        popover="auto"
        role="region"
        aria-labelledby="vehicle-popover-title"
        className="panel vehicle-popover"
      >
        <p id="vehicle-popover-title">
          {options.length ? "Veículo selecionado" : "Nenhum veículo ativo"}
        </p>
        {options.length ? (
          <form
            key={selectedId}
            action={action}
            className="vehicle-picker"
            aria-busy={pending}
          >
            <label className="sr-only" htmlFor="selected-vehicle">
              Veículo ativo
            </label>
            <select
              id="selected-vehicle"
              name="vehicleId"
              defaultValue={selectedId}
            >
              {options.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            {state.error && (
              <p role="alert" className="text-error">
                {state.error}
              </p>
            )}
            <button
              type="submit"
              className="button button--primary"
              disabled={pending}
            >
              {pending ? "Selecionando…" : "Selecionar veículo"}
            </button>
          </form>
        ) : (
          <p>Cadastre ou ative um veículo na garagem para selecioná-lo.</p>
        )}
        <ButtonLink
          href="/garagem"
          onNavigate={() => popover.current?.hidePopover()}
        >
          Abrir garagem <ArrowRight size={16} aria-hidden="true" />
        </ButtonLink>
      </div>
    </>
  );
}

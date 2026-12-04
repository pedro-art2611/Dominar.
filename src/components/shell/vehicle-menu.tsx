"use client";

import { ArrowRight, ChevronDown, Warehouse } from "lucide-react";
import { useRef } from "react";
import { ButtonLink } from "../ui";

export function VehicleMenu() {
  const popover = useRef<HTMLDivElement>(null);

  return (
    <>
      <button
        type="button"
        className="button button--secondary vehicle-trigger"
        popoverTarget="vehicle-popover"
      >
        <Warehouse size={17} aria-hidden="true" />
        <span>Veículo ativo</span>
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
        <p id="vehicle-popover-title">Nenhum veículo ativo</p>
        <p>Ainda não há veículos na sua garagem.</p>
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

"use client";

import { useState } from "react";
import { CalendarDays, SlidersHorizontal } from "lucide-react";
import { presets, type ReportFilters, type ReportTab } from "./model";

export function Filters({
  filters,
  vehicles,
}: {
  filters: Partial<ReportFilters> & { tab: ReportTab };
  vehicles: { id: string; label: string }[];
}) {
  const [range, setRange] = useState<string>(filters.preset ?? "90");
  return (
    <form className="report-filters" action="/relatorios">
      <input type="hidden" name="aba" value={filters.tab} />
      <label>
        Veículo
        <select name="veiculo" defaultValue={filters.vehicleId ?? "todos"}>
          <option value="todos">Todos os veículos</option>
          {vehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicle.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>
          <CalendarDays size={15} aria-hidden="true" /> Período
        </span>
        <select
          name="periodo"
          value={range}
          onChange={(event) => setRange(event.target.value)}
        >
          {Object.entries(presets).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {range === "personalizado" && (
        <>
          <label>
            De{" "}
            <input
              type="date"
              name="inicio"
              defaultValue={filters.from}
              required
            />
          </label>
          <label>
            Até{" "}
            <input type="date" name="fim" defaultValue={filters.to} required />
          </label>
        </>
      )}
      <button type="submit" className="report-button">
        <SlidersHorizontal size={16} aria-hidden="true" /> Aplicar filtros
      </button>
    </form>
  );
}

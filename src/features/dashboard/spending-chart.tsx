"use client";

import { useState } from "react";
import {
  formatMoney,
  formatPercent,
  type SpendingSummary,
} from "./dashboard-data";

export function SpendingChart({ summary }: { summary: SpendingSummary }) {
  const { totalCents, categories } = summary;
  const [selectedId, setSelectedId] =
    useState<SpendingSummary["categories"][number]["id"]>();
  const selected = categories.find(({ id }) => id === selectedId);
  const slices = categories
    .filter(({ cents }) => cents > 0)
    .map(({ color, from, to }) => `${color} ${from}% ${to}%`)
    .join(", ");

  return (
    <figure className="spending-chart" aria-label="Gastos por categoria">
      <div
        className="donut"
        style={{ background: slices ? `conic-gradient(${slices})` : undefined }}
      >
        <div className="donut-center" aria-live="polite">
          <strong>{formatMoney(selected?.cents ?? totalCents)}</strong>
          <span>{selected?.label ?? "Total"}</span>
        </div>
      </div>
      <ul className="spending-legend" aria-label="Categorias e percentuais">
        {categories.map(({ id, label, cents, color, percent }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={id === selected?.id}
              onClick={() => setSelectedId(id === selectedId ? undefined : id)}
            >
              <span
                className="legend-dot"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              <span className="legend-label">
                {label}
                <small>{formatMoney(cents)}</small>
              </span>
              <span className="legend-percent">{formatPercent(percent)}</span>
            </button>
          </li>
        ))}
      </ul>
      {totalCents === 0 && <figcaption>Sem gastos no período.</figcaption>}
    </figure>
  );
}

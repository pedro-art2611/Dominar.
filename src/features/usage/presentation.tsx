import { randomUUID } from "node:crypto";
import { Gauge, Fuel, Zap } from "lucide-react";
import { money, moneyInput } from "../acquisition/model";
import { RecordForm, type Field } from "../acquisition/record-form";
import { formatDate } from "../dashboard/dashboard-data";
import { financeToday } from "../finance/model";
import { saveUsage } from "./actions";
import { fuels, type UsageKind } from "./model";
import type { StoredUsage } from "./repository";

export const usageLabels = {
  manual: "Leitura manual",
  fuel: "Abastecimento",
  charge: "Recarga elétrica",
};
const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
export const quantity = (value: number) => number.format(value);
export const showKm = (value: number | null) =>
  value === null ? "Indisponível" : quantity(value) + " km";
export const rate = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 3,
    minimumFractionDigits: 3,
  });

export function UsageForm({
  kind,
  vehicleId,
  record,
}: {
  kind: UsageKind;
  vehicleId: string;
  record?: StoredUsage;
}) {
  const fields: Field[] = [
    {
      name: "day",
      label: "Data",
      type: "date",
      required: true,
      value: record?.day ?? financeToday(),
    },
    {
      name: "time",
      label: "Hora da leitura (opcional)",
      type: "time",
      value: record?.time,
    },
    {
      name: "km",
      label: "Odômetro (km)",
      type: "number",
      required: kind === "manual",
      value: record?.km,
    },
  ];
  if (kind !== "manual")
    fields.push(
      {
        name: "quantity",
        label: kind === "fuel" ? "Volume (L)" : "Energia (kWh)",
        type: "decimal",
        required: kind === "fuel",
        value:
          record?.quantity != null
            ? quantity(record.quantity / 1000).replaceAll(".", "")
            : undefined,
      },
      {
        name: "cents",
        label: kind === "fuel" ? "Total pago (R$)" : "Custo (R$)",
        type: "money",
        required: kind === "fuel",
        value: moneyInput(record?.cents),
      },
    );
  if (kind === "fuel")
    fields.push(
      {
        name: "fuel",
        label: "Combustível",
        required: true,
        options: Object.entries(fuels).map(([value, label]) => ({
          value,
          label,
        })),
        value: record?.fuel,
      },
      {
        name: "full",
        label: "Tanque",
        required: true,
        options: [
          { value: "full", label: "Completo" },
          { value: "partial", label: "Parcial" },
        ],
        value: record ? (record.full ? "full" : "partial") : undefined,
      },
      {
        name: "station",
        label: "Posto (opcional)",
        maxLength: 120,
        value: record?.station,
      },
    );
  if (kind === "charge")
    fields.push({
      name: "costKind",
      label: "Tipo de custo",
      options: [
        { value: "actual", label: "Efetivo" },
        { value: "estimate", label: "Estimado" },
      ],
      value: record?.costKind,
    });
  fields.push({
    name: "notes",
    label: "Observações",
    type: "notes",
    value: record?.notes,
  });
  if (record)
    fields.push({
      name: "reason",
      label: "Motivo da correção",
      required: true,
      maxLength: 120,
    });
  const icon = kind === "manual" ? Gauge : kind === "fuel" ? Fuel : Zap;
  const Icon = icon;
  return (
    <details className="usage-form" open={record ? true : undefined}>
      <summary>
        <Icon size={18} aria-hidden="true" />
        {record
          ? "Corrigir " + usageLabels[kind].toLowerCase()
          : kind === "manual"
            ? "Registrar odômetro"
            : "Registrar " + (kind === "fuel" ? "abastecimento" : "recarga")}
      </summary>
      <RecordForm
        fields={fields}
        action={saveUsage}
        label={record ? "Salvar correção" : "Salvar registro"}
        hidden={{
          requestId: randomUUID(),
          kind,
          vehicleId,
          ...(record
            ? { id: record.id, revision: String(record.revision) }
            : {}),
        }}
      />
    </details>
  );
}

export function UsageHistory({
  rows,
  readings,
  href,
}: {
  rows: StoredUsage[];
  readings: boolean;
  href: string;
}) {
  if (!rows.length)
    return (
      <p className="text-muted">
        {readings
          ? "Nenhuma leitura no período."
          : "Nenhum abastecimento ou recarga no período."}
      </p>
    );
  const headings = readings
    ? ["Data", "Odômetro", "Origem", "Observações", "Ação"]
    : [
        "Data",
        "Odômetro",
        "Volume ou energia",
        "Valor unitário",
        "Total",
        "Tipo",
        "Observações",
        "Ação",
      ];
  return (
    <div className="usage-table-scroll">
      <table className="usage-table">
        <thead>
          <tr>
            {headings.map((label) => (
              <th scope="col" key={label}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const cells = readings
              ? [showKm(row.km), usageLabels[row.kind], row.notes ?? "—"]
              : [
                  showKm(row.km),
                  row.quantity === null
                    ? "Indisponível"
                    : quantity(row.quantity / 1000) +
                      (row.kind === "fuel" ? " L" : " kWh"),
                  row.kind === "fuel" && row.quantity && row.cents !== null
                    ? rate((row.cents * 1000) / row.quantity) + "/L"
                    : "—",
                  money(row.cents),
                  row.kind === "fuel"
                    ? [
                        row.fuel ? fuels[row.fuel] : "",
                        row.full ? "Completo" : "Parcial",
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : row.costKind === "estimate"
                      ? "Estimado"
                      : row.costKind === "actual"
                        ? "Efetivo"
                        : "Custo desconhecido",
                  [row.station, row.notes].filter(Boolean).join(" · ") || "—",
                ];
            return (
              <tr key={row.id}>
                <th scope="row" data-label="Data">
                  <time dateTime={row.day}>
                    {formatDate(row.day)}
                    {row.time ? " · " + row.time : ""}
                  </time>
                </th>
                {cells.map((cell, index) => (
                  <td
                    key={headings[index + 1]}
                    data-label={headings[index + 1]}
                  >
                    {cell}
                  </td>
                ))}
                <td data-label="Ação">
                  <a
                    className="purchase-link"
                    href={
                      row.maintenanceId
                        ? `/manutencoes?veiculo=${row.vehicleId}&acao=servico&registro=${row.maintenanceId}#editor`
                        : href + "&registro=" + row.id
                    }
                  >
                    {row.maintenanceId ? "Serviço de manutenção" : "Corrigir"}
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function MileageChart({
  rows,
  cycles,
}: {
  rows: StoredUsage[];
  cycles: { day: string; distance: number; volume: number }[];
}) {
  const latest = new Map<string, number>();
  for (const row of rows)
    if (row.km !== null)
      latest.set(row.day, Math.max(row.km, latest.get(row.day) ?? 0));
  const readings = [...latest].sort(([a], [b]) => a.localeCompare(b));
  if (!readings.length)
    return (
      <p className="text-muted">
        Registre uma leitura para acompanhar a quilometragem.
      </p>
    );
  const km = readings.map(([, value]) => value);
  const min = Math.min(...km),
    max = Math.max(...km);
  const x = (i: number) =>
    readings.length === 1 ? 300 : 25 + (i * 550) / (readings.length - 1);
  const y = (value: number) =>
    145 - (max === min ? 50 : ((value - min) * 105) / (max - min));
  return (
    <>
      <svg viewBox="0 0 600 174" className="usage-chart" aria-hidden="true">
        {[40, 75, 110, 145].map((pos) => (
          <path key={pos} d={`M25 ${pos}H575`} className="usage-gridline" />
        ))}
        <polyline
          points={km.map((value, i) => `${x(i)},${y(value)}`).join(" ")}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="3"
        />
        {km.map((value, i) => (
          <circle
            key={readings[i][0]}
            cx={x(i)}
            cy={y(value)}
            r="5"
            fill="var(--color-primary)"
          />
        ))}
        <text x="25" y="168">
          {readings[0][0].slice(5).split("-").reverse().join("/")}
        </text>
        {readings.length > 1 && (
          <text x="575" y="168" textAnchor="end">
            {readings.at(-1)![0].slice(5).split("-").reverse().join("/")}
          </text>
        )}
      </svg>
      <p className="text-sm text-muted">
        {showKm(km[0])} {km.length > 1 ? "→ " + showKm(km.at(-1)!) : ""}
      </p>
      {cycles.length > 0 && (
        <details>
          <summary>Ciclos completos no período ({cycles.length})</summary>
          <ul className="usage-cycle">
            {cycles.map((cycle, i) => (
              <li key={cycle.day + i}>
                {formatDate(cycle.day)} · {quantity(cycle.distance)} km ·{" "}
                {quantity(cycle.volume / 1000)} L ·{" "}
                {quantity((cycle.distance * 1000) / cycle.volume)} km/L
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

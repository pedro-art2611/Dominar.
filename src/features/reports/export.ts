import { categoryLabels, financeLabels } from "../finance/model.ts";
import { serviceLabels, componentLabels } from "../maintenance/model.ts";
import { reportCategory, csv, type CsvCell, type ReportTab } from "./model.ts";
import { vehicleLabel, type Report } from "./repository.ts";

const usageLabels = {
  manual: "Odômetro",
  fuel: "Abastecimento",
  charge: "Recarga",
};
const decimal = (value: number | null, places: number) =>
  value === null ? null : value.toFixed(places).replace(".", ",");

export function exportReport(report: Report, tab: ReportTab) {
  const rows: CsvCell[][] = [
    [
      "Data",
      "Veículo",
      "Registro",
      "Categoria",
      "Descrição",
      "Valor (BRL)",
      "Natureza do valor",
      "Odômetro (km)",
      "Quantidade",
      "Unidade",
    ],
  ];
  const vehicles = new Map(
    report.financialVehicles.map((car) => [car.id, vehicleLabel(car)]),
  );
  if (tab === "geral" || tab === "financeiro") {
    for (const row of report.movements) {
      rows.push([
        row.occurredOn,
        row.vehicleId ? vehicles.get(row.vehicleId) : "Geral da garagem",
        financeLabels[row.kind],
        row.category ? categoryLabels[row.category] : null,
        row.description,
        decimal(row.cents / 100, 2),
        "Realizado",
      ]);
    }
  }
  if (tab === "geral" || tab === "manutencoes") {
    for (const row of report.maintenancePayments) {
      if (tab === "geral" && row.cents !== null && row.cents > 0) continue;
      rows.push([
        row.day,
        row.vehicleId ? vehicles.get(row.vehicleId) : "Geral da garagem",
        "Pagamento",
        categoryLabels[row.category],
        row.description,
        decimal(row.cents === null ? null : row.cents / 100, 2),
        "Realizado",
      ]);
    }
  }
  for (const detail of report.details) {
    const car = vehicleLabel(detail.car);
    if (tab === "geral" || tab === "utilizacao") {
      for (const row of detail.records) {
        rows.push([
          row.day,
          car,
          usageLabels[row.kind],
          null,
          row.notes,
          (tab === "utilizacao" ||
            row.costKind === "estimate" ||
            row.cents === 0) &&
          row.cents !== null
            ? decimal(row.cents / 100, 2)
            : null,
          row.costKind === "estimate"
            ? "Estimado"
            : row.costKind === "actual"
              ? tab === "utilizacao" || row.cents === 0
                ? "Realizado"
                : "Realizado no Financeiro"
              : null,
          row.km,
          decimal(row.quantity === null ? null : row.quantity / 1000, 3),
          row.kind === "charge" ? "kWh" : row.kind === "fuel" ? "L" : null,
        ]);
      }
    }
    if (tab === "geral" || tab === "manutencoes") {
      for (const row of detail.services)
        rows.push([
          row.day,
          car,
          "Serviço",
          reportCategory(serviceLabels, row.category),
          row.title,
          row.paidCents === 0 ? "0,00" : null,
          row.paidCents === 0 ? "Realizado" : null,
          row.km,
        ]);
      for (const row of detail.replacements)
        rows.push([
          row.retiredOn,
          car,
          "Substituição de componente",
          reportCategory(componentLabels, row.category),
          row.title,
        ]);
    }
  }
  const header = rows.shift()!;
  rows.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  return csv([
    header,
    ...rows.map((row) =>
      Array.from({ length: header.length }, (_, i) => row[i]),
    ),
  ]);
}

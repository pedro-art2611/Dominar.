import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { connectDatabase } from "../src/lib/db/connection.ts";
import {
  reportFilters,
  financialReport,
  monthlyConsumption,
  csv,
} from "../src/features/reports/model.ts";
import { readReport } from "../src/features/reports/repository.ts";
import { exportReport } from "../src/features/reports/export.ts";
import { day, seedReports } from "../scripts/fixtures/reports.mjs";

import { financeInput } from "../src/features/finance/input.ts";
import { financeRepository } from "../src/features/finance/repository.ts";
import { summarizeFinance } from "../src/features/finance/model.ts";
import { insuranceInput } from "../src/features/insurance/input.ts";
import { insuranceRepository } from "../src/features/insurance/repository.ts";
import { paymentSummary } from "../src/features/insurance/model.ts";
import { maintenanceInput } from "../src/features/maintenance/input.ts";
import { maintenanceRepository } from "../src/features/maintenance/repository.ts";
import { usageMetrics } from "../src/features/usage/model.ts";
import { usageRepository } from "../src/features/usage/repository.ts";
const input = (fields) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields))
    form.set(key, String(value));
  return form;
};

test("Relatórios preservam datas civis, rejeitam filtros inválidos e usam intervalos inclusivos", () => {
  assert.deepEqual(reportFilters({ periodo: "30" }, "2026-03-01"), {
    from: "2026-01-31",
    to: "2026-03-01",
    vehicleId: undefined,
    preset: "30",
    tab: "geral",
  });
  assert.equal(
    reportFilters({ periodo: "ano" }, "2026-03-01").from,
    "2026-01-01",
  );
  assert.equal(reportFilters({ periodo: "tudo" }).to, undefined);
  assert.throws(
    () =>
      reportFilters({
        periodo: "personalizado",
        inicio: "2026-02-30",
        fim: "2026-03-01",
      }),
    /intervalo/,
  );
  assert.throws(
    () =>
      reportFilters({
        periodo: "personalizado",
        inicio: "2026-03-01",
        fim: "2026-02-01",
      }),
    /intervalo/,
  );
  assert.throws(() => reportFilters({ veiculo: ["x", "y"] }), /filtros/);
  assert.throws(() => reportFilters({ aba: "__proto__" }), /filtros/);
});

test("Relatórios somam cada gasto uma vez, respeitam naturezas e ponderam consumo", () => {
  const rows = [
    ["expense", 168, "maintenance"],
    ["equipment_purchase", 321, "equipment"],
    ["reserve_deposit", 999, "other"],
    ["loan_principal", 468, null],
    ["loan_interest", 36, null],
  ].map(([kind, cents, category]) => ({
    kind,
    cents,
    category,
    occurredOn: "2026-03-01",
  }));
  const financial = financialReport(rows);
  assert.equal(financial.operating, 489);
  assert.equal(financial.totals.loan_interest, 36);
  assert.deepEqual(financial.monthly, [{ month: "2026-03", value: 489 }]);
  assert.equal(
    Object.values(financial.categories).reduce((a, b) => a + b, 0),
    489,
  );
  assert.deepEqual(
    monthlyConsumption([
      { day: "2026-03-02", distance: 50, volume: 2000 },
      { day: "2026-03-22", distance: 90, volume: 6000 },
    ]),
    [{ month: "2026-03", value: 17.5 }],
  );
});

test("CSV protege fórmulas, preserva UTF-8, aspas, quebras e zero distinto de desconhecido", () => {
  assert.equal(
    csv([
      ["=1+1", " \t+1", "-8", "@teste", 'Nota; com "aspas"\nlinha', 0, null],
    ]),
    '\uFEFF"\'=1+1";"\' \t+1";"\'-8";"\'@teste";"Nota; com ""aspas""\nlinha";"0";""\r\n',
  );
});

test("CSV neutraliza controles e prefixos Unicode em texto e mantém negativos numéricos", () => {
  const rows = csv([
    ["\u0001=1", "\u200B＋1", " ＝1", "\u0000@t", "\vtexto", -8, 0, null],
  ]);
  assert.equal(
    rows,
    '\uFEFF"\'\u0001=1";"\'\u200B＋1";"\' ＝1";"\'\u0000@t";"\'\vtexto";"-8";"0";""\r\n',
  );
});

const url = process.env.DOMINAR_REPORTS_TEST_DATABASE_URL;
test(
  "PostgreSQL projeta histórico vendido, vínculos, medidas parciais e exportação por proprietário",
  { skip: !url },
  async (t) => {
    assert.equal(new URL(url).hostname, "127.0.0.1");
    assert.match(new URL(url).pathname, /^\/dominar_reports_test_[a-z0-9]+$/);
    const connection = connectDatabase(url);
    const { db, pool } = connection;
    try {
      const owner = randomUUID(),
        outside = randomUUID();
      await pool.query(
        'insert into "user"(id,name,email) values($1,$1,$2),($3,$3,$4)',
        [owner, "relatorio@dominar.invalid", outside, "fora@dominar.invalid"],
      );
      const vehicles = await seedReports(connection, url, owner, outside);
      const all = await readReport(
        db,
        owner,
        reportFilters({ periodo: "tudo" }),
      );
      assert.equal(all.vehicles.length, 3);
      assert.equal(all.consumption, null);
      assert.equal(all.costPerKm, null);
      assert.equal(
        all.financial.operating,
        (65 + 68 + 56 + 70 + 74 + 73 + 200 + 300 + 100 + 20 + 5 + 36 + 75) *
          100,
      );
      assert.equal(all.financial.totals.vehicle_sale, 500000);
      assert.equal(all.financial.totals.loan_interest, 1000);
      assert.equal(all.movements.filter((row) => row.maintenanceId).length, 1);
      assert.equal(
        all.movements.filter((row) => row.compliancePaymentId).length,
        2,
      );
      const onlySold = await readReport(
        db,
        owner,
        reportFilters({
          periodo: "personalizado",
          inicio: day(-39),
          fim: day(-38),
          veiculo: vehicles.sold,
        }),
      );
      assert.equal(onlySold.selected.status, "sold");
      assert.equal(onlySold.financial.operating, 2000);
      assert.equal(onlySold.distance, null);
      assert.equal(onlySold.financial.totals.vehicle_sale, 500000);
      assert.doesNotMatch(exportReport(onlySold, "geral"), /NS400Z|Segredo/);
      const electric = await readReport(
        db,
        owner,
        reportFilters({ veiculo: vehicles.electric }),
      );
      assert.equal(electric.consumption, null);
      assert.equal(electric.costPerKm, null);
      assert.match(
        exportReport(electric, "utilizacao"),
        /"15,00";"Estimado";"90";"8,500";"kWh"/,
      );
      const single = await readReport(
        db,
        owner,
        reportFilters({ veiculo: vehicles.car }),
      );
      assert.ok(single.consumption > 20);
      assert.match(exportReport(single, "geral"), /'=Texto sintético/);
      assert.doesNotMatch(exportReport(single, "geral"), /Segredo/);
      await assert.rejects(
        readReport(db, owner, reportFilters({ veiculo: vehicles.foreign })),
        /indisponível/,
      );
      await assert.rejects(
        readReport(db, owner, reportFilters({ veiculo: vehicles.planned })),
        /indisponível/,
      );

      await t.test(
        "Todos os veículos mantém gastos gerais e gastos realizados de planejados no Financeiro e no CSV",
        async () => {
          const finance = financeRepository(db, owner);
          await finance.execute(
            randomUUID(),
            financeInput(
              input({
                action: "expense",
                vehicleId: vehicles.planned,
                category: "transport",
                description: "Transporte antes da aquisição",
                cents: "42",
                occurredOn: day(-5),
              }),
            ),
          );
          const filters = reportFilters({ periodo: "tudo" });
          const projection = await readReport(db, owner, filters);
          const journal = await finance.journal(filters);
          assert.equal(
            projection.financial.operating,
            summarizeFinance(journal).operating,
          );
          assert.deepEqual(
            projection.movements.map((row) => row.id),
            journal.map((row) => row.id),
          );
          const exported = exportReport(projection, "financeiro");
          assert.match(exported, /Geral da garagem/);
          assert.match(
            exported,
            /Planejada Teste.*Transporte antes da aquisição/,
          );
        },
      );

      await t.test(
        "Exportação preserva serviço gratuito e pagamentos sem valor efetivo conhecido sem duplicar lançamentos",
        async () => {
          const vehicleId = vehicles.car;
          const maintenance = maintenanceRepository(db, owner);
          const insurance = insuranceRepository(db, owner);
          await maintenance.save(
            maintenanceInput(
              input({
                action: "service",
                category: "inspection",
                title: "Inspeção gratuita",
                day: day(-3),
                paidCents: "0",
                vehicleId,
                requestId: randomUUID(),
              }),
            ),
          );
          await maintenance.save(
            maintenanceInput(
              input({
                action: "service",
                category: "inspection",
                title: "Inspeção sem valor",
                day: day(-2),
                vehicleId,
                requestId: randomUUID(),
              }),
            ),
          );
          const {
            policies: [policy],
          } = await insurance.list(vehicleId);
          await insurance.save(
            insuranceInput(
              input({
                action: "payment",
                policyId: policy.id,
                number: 3,
                dueOn: day(-2),
                expectedCents: "30",
                paidOn: day(-2),
                paidCents: "0",
                vehicleId,
                requestId: randomUUID(),
              }),
            ),
          );
          await insurance.save(
            insuranceInput(
              input({
                action: "payment",
                policyId: policy.id,
                number: 4,
                dueOn: day(-1),
                expectedCents: "30",
                paidOn: day(-1),
                vehicleId,
                requestId: randomUUID(),
              }),
            ),
          );
          const filters = reportFilters({ periodo: "90", veiculo: vehicleId });
          const projection = await readReport(db, owner, filters);
          const source = await insurance.list(vehicleId);
          const summary = paymentSummary(
            source.payments.filter((row) => row.policyId === policy.id),
            day(0),
          );
          assert.equal(summary.paid, 30000);
          assert.equal(summary.unknownPaid, 1);
          assert.deepEqual(
            projection.details[0].services
              .filter((row) => row.title.startsWith("Inspeção"))
              .map((row) => row.paidCents),
            [null, 0],
          );
          const exported = exportReport(projection, "manutencoes");
          assert.match(exported, /"Inspeção gratuita";"0,00";"Realizado"/);
          assert.match(exported, /"Inspeção sem valor";"";""/);
          assert.match(exported, /"Parcela 3";"0,00";"Realizado"/);
          assert.match(exported, /"Parcela 4";"";"Realizado"/);
          assert.equal(
            (exported.match(/;"300,00";"Realizado"/g) ?? []).length,
            1,
          );
          assert.doesNotMatch(exported, /Parcela 2/);
        },
      );

      await t.test(
        "Distância e ciclos usam leitura anterior e os extremos do período sem incluir agenda no CSV",
        async () => {
          const vehicleId = vehicles.car;
          const filters = reportFilters({
            periodo: "personalizado",
            inicio: day(-64),
            fim: day(-43),
            veiculo: vehicleId,
          });
          const projection = await readReport(db, owner, filters);
          const records = await usageRepository(db, owner).list(vehicleId);
          const car = projection.selected;
          const metrics = usageMetrics(
            records,
            { km: car.initialOdometerKm, day: car.acquiredOn },
            filters,
          );
          assert.equal(projection.distance, metrics.distanceKm);
          assert.equal(projection.distance, 400);
          assert.equal(projection.consumption, metrics.average);
          assert.equal(projection.consumption, 400 / 18);
          assert.equal(projection.costPerKm, 31);
          assert.equal(projection.details[0].metrics.paidCents, 12400);
          assert.equal(projection.financial.operating, 12400);
          assert.deepEqual(
            projection.details[0].records.map((row) => row.day),
            [day(-64), day(-43)],
          );
          assert.ok(
            projection.agenda.some((row) => row.day && row.day > day(0)),
          );
          assert.doesNotMatch(
            exportReport(projection, "geral"),
            /Próxima revisão|Renovação do seguro|Parcela 2/,
          );
        },
      );
    } finally {
      await pool.end();
    }
  },
);

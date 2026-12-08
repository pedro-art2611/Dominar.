import { usageRepository } from "../src/features/usage/repository.ts";
import { parseUsage } from "../src/features/usage/input.ts";
import { maintenanceInput } from "../src/features/maintenance/input.ts";
import { maintenanceRepository } from "../src/features/maintenance/repository.ts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { connectDatabase } from "../src/lib/db/connection.ts";
import { financeRepository } from "../src/features/finance/repository.ts";
import { garageRepository } from "../src/features/garage/repository.ts";
import { insuranceRepository } from "../src/features/insurance/repository.ts";
import { insuranceInput } from "../src/features/insurance/input.ts";
import {
  insuranceUpcoming,
  obligationStatus,
  paymentSummary,
  policyStatus,
} from "../src/features/insurance/model.ts";

test("Vigência usa datas contratuais sem depender das parcelas", () => {
  const policy = {
    startsOn: "2026-01-01",
    endsOn: "2026-12-31",
    endedOn: null,
    ending: null,
  };
  assert.equal(policyStatus(policy, "2025-12-31"), "Futura");
  assert.equal(policyStatus(policy, "2026-03-01"), "Vigente");
  assert.equal(policyStatus(policy, "2026-12-31"), "Próxima do término");
  assert.equal(policyStatus(policy, "2027-01-01"), "Encerrada");
  assert.equal(
    policyStatus(
      { ...policy, endedOn: "2026-06-10", ending: "cancelled" },
      "2026-06-10",
    ),
    "Cancelada",
  );
  assert.equal(
    policyStatus(
      { ...policy, endedOn: "2026-06-10", ending: "ended" },
      "2026-06-10",
    ),
    "Encerrada",
  );
});
test("Resumo financeiro distingue parcelas vencidas, valores ausentes e regularização", () => {
  const today = "2026-07-10";
  const rows = [
    { dueOn: "2026-07-01", expectedCents: 2001, paidOn: null, paidCents: null },
    {
      dueOn: "2026-07-01",
      expectedCents: 3000,
      paidOn: "2026-07-02",
      paidCents: 2500,
    },
    { dueOn: null, expectedCents: 0, paidOn: "2026-07-03", paidCents: 0 },
    { dueOn: null, expectedCents: null, paidOn: "2026-07-04", paidCents: null },
  ];
  const summary = paymentSummary(rows, today);
  assert.equal(summary.expected, null);
  assert.equal(summary.paid, 2500);
  assert.equal(summary.balance, 2001);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.unknownPaid, 1);
  const doc = { dueOn: "2026-07-01", expectedCents: 8000, completedOn: null };
  assert.equal(obligationStatus(doc, summary, today), "Pagamento parcial");
  assert.equal(
    obligationStatus({ ...doc, completedOn: "2026-07-02" }, summary, today),
    "Regularizada",
  );
  assert.equal(
    obligationStatus(doc, paymentSummary([], today), today),
    "Vencida",
  );
  assert.deepEqual(
    insuranceUpcoming(
      {
        policies: [],
        payments: [],
        obligations: [
          {
            id: "unknown",
            title: "Sem data",
            dueOn: null,
            expectedCents: null,
            completedOn: null,
          },
          {
            id: "urgent",
            title: "Em atraso",
            dueOn: "2026-01-01",
            expectedCents: 30,
            completedOn: null,
          },
        ],
      },
      today,
    ).map((row) => row.id),
    ["urgent", "unknown"],
  );
});

test("Regularização e cancelamento preservam na agenda parcelas ainda pendentes", () => {
  const today = "2026-07-10";
  const policy = {
    id: "policy",
    insurer: "Sintética",
    startsOn: "2026-01-01",
    endsOn: "2026-12-31",
    endedOn: "2026-06-10",
    ending: "cancelled",
  };
  const obligation = {
    id: "document",
    title: "IPVA",
    dueOn: "2026-07-01",
    expectedCents: 5000,
    completedOn: "2026-07-01",
  };
  const payment = {
    number: 1,
    expectedCents: 5000,
    paidOn: null,
    paidCents: null,
  };
  const pending = [
    {
      ...payment,
      id: "tax",
      policyId: null,
      obligationId: obligation.id,
      dueOn: "2026-07-02",
    },
    {
      ...payment,
      id: "premium",
      policyId: policy.id,
      obligationId: null,
      dueOn: "2026-07-03",
    },
  ];
  assert.deepEqual(
    insuranceUpcoming(
      { policies: [policy], obligations: [obligation], payments: pending },
      today,
    ).map((row) => row.id),
    ["tax", "premium"],
  );
});

const url = process.env.DOMINAR_INSURANCE_TEST_DATABASE_URL;
test(
  "PostgreSQL mantém histórico de apólices, obrigações, sinistros e projeções financeiras atômicas",
  { skip: !url },
  async (t) => {
    const addr = new URL(url);
    assert.equal(addr.hostname, "127.0.0.1");
    assert.match(addr.pathname, /^\/dominar_insurance_test_[a-z0-9_]+$/);
    const { pool, db } = connectDatabase(url);
    const [owner, other] = [randomUUID(), randomUUID()];
    const repo = insuranceRepository(db, owner),
      finance = financeRepository(db, owner);
    const save = (vehicleId, values, id = randomUUID(), ownerId = owner) => {
      const form = new FormData();
      for (const [key, value] of Object.entries({
        vehicleId,
        requestId: id,
        ...values,
      }))
        if (value != null) form.set(key, String(value));
      return insuranceRepository(db, ownerId)
        .save(insuranceInput(form))
        .then((result) => ({ id, result }));
    };
    try {
      for (const user of [owner, other])
        await pool.query('insert into "user"(id,name,email) values($1,$2,$3)', [
          user,
          "Conta sintética",
          user + "@dominar.invalid",
        ]);
      const create = async (ownerId) =>
        (
          await pool.query(
            "insert into vehicle(owner_id,model,status,acquired_on) values ($1,'Moto de teste','active','2026-01-01') returning id",
            [ownerId],
          )
        ).rows[0].id;
      const vehicle = await create(owner),
        second = await create(owner),
        external = await create(other);
      const policyFields = {
        action: "policy",
        insurer: "Seguradora sintética",
        startsOn: "2026-01-01",
        endsOn: "2026-12-31",
        premiumCents: "3000",
        method: "installments",
      };
      const { id: policy } = await save(vehicle, policyFields);
      await save(vehicle, {
        ...policyFields,
        startsOn: "2027-01-01",
        endsOn: "2027-12-31",
      });
      await save(vehicle, {
        action: "coverage",
        policyId: policy,
        title: "Colisão",
        deductibleCents: "0",
        fipe: 100,
      });
      await assert.rejects(
        save(second, {
          action: "coverage",
          policyId: policy,
          title: "Vínculo cruzado",
        }),
        /indisponível/,
      );
      await assert.rejects(
        save(
          external,
          { action: "coverage", policyId: policy, title: "Vínculo cruzado" },
          randomUUID(),
          other,
        ),
        /indisponível/,
      );
      const installment = {
        action: "payment",
        policyId: policy,
        number: 1,
        dueOn: "2026-02-01",
        expectedCents: "299,90",
      };
      const request = randomUUID();
      const results = await Promise.all([
        save(vehicle, installment, request),
        save(vehicle, installment, request),
      ]);
      assert.deepEqual(results.map((result) => result.result).sort(), [
        "created",
        "replayed",
      ]);
      await assert.rejects(save(vehicle, installment), /esse número/);
      const { id: otherInstallment } = await save(vehicle, {
        ...installment,
        number: 2,
        dueOn: "2026-03-01",
        expectedCents: "320,05",
        paidOn: "2026-03-01",
      });
      assert.deepEqual(await finance.journal(), []);
      assert.equal(
        (await repo.list(vehicle)).payments.find(
          (row) => row.id === otherInstallment,
        ).paidCents,
        null,
      );

      const correction = {
        ...installment,
        id: request,
        revision: 0,
        reason: "Pagamento confirmado",
        paidOn: "2026-02-02",
        paidCents: "300,01",
      };
      await save(vehicle, correction);
      const entry = await finance.byId(request);
      assert.equal(entry.cents, 30001);
      assert.equal(entry.compliancePaymentId, request);
      assert.equal((await finance.journal()).length, 1);
      await assert.rejects(
        finance.execute(randomUUID(), {
          action: "correct",
          id: entry.id,
          revision: 0,
          occurredOn: entry.occurredOn,
          cents: 25000,
          description: "Correção externa",
          reason: "Teste",
        }),
        /Seguro e documentação/,
      );
      const standalone = {
        action: "expense",
        category: "insurance",
        vehicleId: vehicle,
        cents: 30001,
        occurredOn: "2026-02-02",
        description: "Despesa avulsa",
      };
      await assert.rejects(
        finance.execute(randomUUID(), standalone),
        /duplicidade/,
      );
      const avulsaId = randomUUID();
      await finance.execute(avulsaId, {
        ...standalone,
        occurredOn: "2026-02-08",
      });
      const failed = randomUUID();
      const before = await repo.list(vehicle);
      await assert.rejects(
        save(
          vehicle,
          { ...correction, revision: 1, paidOn: "2026-02-08" },
          failed,
        ),
        /duplicidade/,
      );
      assert.deepEqual(await repo.list(vehicle), before);
      assert.deepEqual(await finance.byId(request), entry);
      assert.equal(
        (
          await pool.query(
            "select count(*)::int n from finance_operation where id=$1",
            [failed],
          )
        ).rows[0].n,
        0,
      );

      await finance.execute(randomUUID(), {
        action: "reserve",
        title: "Reserva sintética",
        vehicleId: vehicle,
      });
      const reserve = (await finance.configuration()).reserves[0];
      const movement = {
        reserveId: reserve.id,
        description: "Reserva",
        occurredOn: "2026-01-01",
        cents: 60000,
      };
      await finance.execute(randomUUID(), {
        ...movement,
        action: "reserve_deposit",
      });
      const withdrawalId = randomUUID();
      await finance.execute(withdrawalId, {
        ...movement,
        action: "reserve_withdrawal",
        occurredOn: "2026-02-10",
        cents: 30001,
        paidCents: 30001,
        paidCategory: "insurance",
        paidDescription: "Despesa associada",
      });
      const journal = await finance.journal();
      const withdrawal = journal.find(
        (row) =>
          row.operationId === withdrawalId && row.kind === "reserve_withdrawal",
      );
      await assert.rejects(
        finance.execute(randomUUID(), {
          ...movement,
          action: "correct",
          id: withdrawal.id,
          revision: withdrawal.revision,
          occurredOn: "2026-02-02",
          cents: 30001,
          reason: "Teste",
        }),
        /duplicidade/,
      );
      const sorted = (rows) =>
        rows.toSorted((a, b) => a.id.localeCompare(b.id));
      assert.deepEqual(sorted(await finance.journal()), sorted(journal));

      const { id: tax } = await save(vehicle, {
        action: "obligation",
        kind: "ipva",
        title: "IPVA",
        year: 2026,
        expectedCents: "100",
        dueOn: "2026-03-01",
      });
      await save(vehicle, {
        action: "obligation",
        kind: "ipva",
        title: "IPVA",
        year: 2025,
      });
      assert.equal((await repo.list(vehicle)).obligations.length, 2);
      const { id: serviceId } = await pool
        .query(
          "insert into maintenance_service (id,owner_id,vehicle_id,category,title,day) values ($1,$2,$3,'corrective','Reparo existente','2026-02-05') returning id",
          [randomUUID(), owner, vehicle],
        )
        .then(({ rows }) => rows[0]);
      const size = (await finance.journal()).length;
      const { id: claim } = await save(vehicle, {
        action: "claim",
        kind: "collision",
        state: "registered",
        description: "Sinistro sintético",
        day: "2026-02-01",
        policyId: policy,
        serviceId,
      });
      assert.equal((await repo.list(vehicle)).claims[0].serviceId, serviceId);
      assert.equal((await finance.journal()).length, size);
      await save(vehicle, {
        ...policyFields,
        id: policy,
        revision: 0,
        reason: "Encerramento",
        endedOn: "2026-03-01",
        ending: "cancelled",
      });
      await assert.rejects(
        save(vehicle, {
          action: "claim",
          id: claim,
          revision: 0,
          reason: "Alterar dia",
          kind: "collision",
          state: "review",
          description: "Sinistro sintético",
          day: "2026-03-02",
          policyId: policy,
          serviceId,
        }),
        /período/,
      );
      const garage = garageRepository(db, owner);
      assert.equal(
        await garage.changeStatus(vehicle, "sold", "2026-03-10"),
        "updated",
      );
      const { id: paidTax } = await save(vehicle, {
        action: "payment",
        obligationId: tax,
        number: 1,
        paidOn: "2026-03-11",
        paidCents: "0",
      });
      assert.equal(await finance.byId(paidTax), undefined);
      const final = await repo.list(vehicle);
      assert.equal(final.policies.length, 2);
      assert.equal(final.claims[0].id, claim);
      assert.equal(
        final.obligations.find((row) => row.id === tax).completedOn,
        null,
      );
      const changed = {
        ...correction,
        revision: 1,
        paidOn: "2026-02-04",
        paidCents: "315,20",
      };
      await save(vehicle, changed);
      assert.equal((await finance.byId(request)).cents, 31520);
      assert.equal((await finance.byId(request)).revision, 1);

      await t.test(
        "Valida mudanças de vigência após a venda e preserva contratos existentes",
        async () => {
          const soldVehicle = await create(owner);
          const future = {
            ...policyFields,
            startsOn: "2026-04-01",
          };
          const { id: futurePolicy } = await save(soldVehicle, future);
          assert.equal(
            await garage.changeStatus(soldVehicle, "sold", "2026-03-10"),
            "updated",
          );

          const before = await repo.list(soldVehicle);
          const journal = await finance.journal({ vehicleId: soldVehicle });
          const edit = {
            ...future,
            id: futurePolicy,
            revision: 0,
            reason: "Correção contratual",
          };
          await assert.rejects(
            save(soldVehicle, { ...edit, startsOn: "2026-04-02" }),
            /vigência começa após a venda/,
          );
          assert.deepEqual(await repo.list(soldVehicle), before);
          assert.deepEqual(
            await finance.journal({ vehicleId: soldVehicle }),
            journal,
          );
          await assert.rejects(
            save(soldVehicle, future),
            /vigência começa após a venda/,
          );

          await save(soldVehicle, { ...edit, insurer: "Seguradora corrigida" });
          await save(soldVehicle, {
            ...edit,
            insurer: "Seguradora corrigida",
            revision: 1,
            startsOn: "2026-03-10",
          });
          const { id: payment } = await save(soldVehicle, {
            ...installment,
            policyId: futurePolicy,
            dueOn: "2026-04-01",
            paidOn: "2026-04-01",
            paidCents: "299,90",
          });
          const [corrected] = (await repo.list(soldVehicle)).policies;
          assert.equal(corrected.startsOn, "2026-03-10");
          assert.equal(corrected.insurer, "Seguradora corrigida");
          assert.equal(corrected.revision, 2);
          assert.equal((await finance.byId(payment)).occurredOn, "2026-04-01");
        },
      );

      await t.test(
        "Bloqueia datas de propriedade incompatíveis com sinistros",
        async () => {
          const event = {
            action: "claim",
            kind: "collision",
            state: "registered",
            description: "Ocorrência sintética",
            day: "2026-02-07",
          };
          await save(second, event);
          const previous = await garage.find(second);
          const sale = {
            action: "vehicle_sale",
            vehicleId: second,
            description: "Venda sintética",
            cents: 1000,
            occurredOn: "2026-02-06",
          };
          const outcomes = [
            await garage.changeStatus(second, "sold", sale.occurredOn),
            await finance.execute(randomUUID(), sale).then(
              () => null,
              (error) => error.message,
            ),
          ];
          assert.deepEqual(outcomes, [
            "invalid-date",
            "A venda conflita com o histórico de sinistros.",
          ]);
          assert.deepEqual(await garage.find(second), previous);
          assert.deepEqual(await finance.journal({ vehicleId: second }), []);
          assert.equal(
            await garage.update(second, "active", {
              ...previous,
              acquiredOn: "2026-02-08",
            }),
            false,
          );
          await assert.rejects(
            finance.execute(randomUUID(), {
              ...sale,
              action: "vehicle_purchase",
              occurredOn: "2026-02-08",
            }),
            /histórico de sinistros/,
          );
          await assert.rejects(
            save(second, { ...event, day: "2025-12-31" }),
            /anterior à aquisição/,
          );
          await finance.execute(randomUUID(), {
            ...sale,
            occurredOn: event.day,
          });
          const [entry] = await finance.journal({ vehicleId: second });
          await assert.rejects(
            finance.execute(randomUUID(), {
              action: "correct",
              id: entry.id,
              revision: 0,
              reason: "Teste de data",
              description: sale.description,
              cents: 1000,
              occurredOn: sale.occurredOn,
            }),
            /histórico de sinistros/,
          );
        },
      );
      await t.test(
        "A correção de um serviço avisa quando o sinistro referencia sua despesa",
        async () => {
          const service = randomUUID();
          const form = new FormData();
          const repoMaintenance = maintenanceRepository(db, owner);
          const fields = {
            action: "service",
            title: "Reparo de teste",
            category: "corrective",
            day: "2026-02-08",
            paidCents: "100",
            vehicleId: vehicle,
            requestId: service,
          };
          for (const [name, value] of Object.entries(fields))
            form.set(name, value);
          await repoMaintenance.save(maintenanceInput(form));
          const event = {
            action: "claim",
            kind: "collision",
            state: "review",
            description: "Reparo sintético",
            day: "2026-02-08",
            serviceId: service,
            expenseId: service,
          };
          const { id: linkedClaim } = await save(vehicle, event);
          const expense = await finance.byId(service);
          assert.equal(expense.cents, 10000);
          assert.equal(
            (await finance.journal({ vehicleId: vehicle })).filter(
              (row) => row.maintenanceId === service,
            ).length,
            1,
          );
          form.set("id", service);
          form.set("requestId", randomUUID());
          form.set("revision", "0");
          form.set("reason", "Corrigir valor do serviço");
          form.set("paidCents", "0");
          await assert.rejects(
            repoMaintenance.save(maintenanceInput(form)),
            /Remova o vínculo no sinistro/,
          );
          assert.deepEqual(await finance.byId(service), expense);
          const saved = (await repo.list(vehicle)).claims.find(
            (row) => row.id === linkedClaim,
          );
          assert.equal(saved.expenseId, service);
          assert.equal(saved.serviceId, service);
          await save(vehicle, {
            ...event,
            id: linkedClaim,
            revision: 0,
            reason: "Desvincular despesa incorreta",
            expenseId: null,
          });
          await repoMaintenance.save(maintenanceInput(form));
          assert.equal(await finance.byId(service), undefined);
          assert.equal(
            (await repo.list(vehicle)).claims.find(
              (row) => row.id === linkedClaim,
            ).serviceId,
            service,
          );
        },
      );

      await t.test(
        "Estorno, reenvio e correções concorrentes preservam o histórico do pagamento",
        async () => {
          const source = (await repo.list(vehicle)).payments.find(
            (row) => row.id === request,
          );
          const actual = await finance.byId(request);
          const event = {
            action: "claim",
            kind: "other",
            state: "registered",
            description: "Referência financeira sintética",
            day: "2026-02-04",
            expenseId: request,
          };
          const { id: linked } = await save(vehicle, event);
          const rollbackId = randomUUID();
          const undo = {
            ...changed,
            revision: source.revision,
            paidOn: null,
            paidCents: null,
            reason: "Pagamento desfeito",
          };
          await assert.rejects(
            save(vehicle, undo, rollbackId),
            /Remova o vínculo no sinistro/,
          );
          assert.deepEqual(await finance.byId(request), actual);
          assert.deepEqual(
            (await repo.list(vehicle)).payments.find(
              (row) => row.id === request,
            ),
            source,
          );
          await save(vehicle, {
            ...event,
            id: linked,
            revision: 0,
            reason: "Desvincular para corrigir",
            expenseId: null,
          });
          assert.equal(
            (await save(vehicle, undo, rollbackId)).result,
            "created",
          );
          assert.equal(
            (await save(vehicle, undo, rollbackId)).result,
            "replayed",
          );
          assert.equal(await finance.byId(request), undefined);
          const previous = (
            await pool.query(
              "select previous from finance_operation where id=$1",
              [rollbackId],
            )
          ).rows[0].previous;
          assert.equal(previous.finance.cents, 31520);
          assert.equal(previous.payment.paidOn, "2026-02-04");
          const pending = (await repo.list(vehicle)).payments.find(
            (row) => row.id === request,
          );
          assert.equal(pending.paidOn, null);
          assert.equal(pending.paidCents, null);
          const date = "2026-02-06";
          const pair = await Promise.allSettled([
            save(vehicle, {
              ...undo,
              revision: pending.revision,
              paidOn: date,
              paidCents: "0",
            }),
            save(vehicle, {
              ...undo,
              revision: pending.revision,
              paidOn: date,
              paidCents: "0",
            }),
          ]);
          assert.equal(
            pair.filter((row) => row.status === "fulfilled").length,
            1,
          );
          assert.match(
            pair.find((row) => row.status === "rejected").reason.message,
            /alterado/,
          );
          assert.equal(await finance.byId(request), undefined);
          assert.equal(
            (await repo.list(vehicle)).payments.find(
              (row) => row.id === request,
            ).paidCents,
            0,
          );
        },
      );
      await t.test(
        "A correção de abastecimento mantém o vínculo do sinistro até a remoção explícita",
        async () => {
          const active = await create(owner);
          await pool.query(
            "update vehicle set powertrain='combustion' where id=$1",
            [active],
          );
          const id = randomUUID(),
            usage = usageRepository(db, owner),
            form = new FormData();
          const base = {
            requestId: id,
            vehicleId: active,
            kind: "fuel",
            day: "2026-02-05",
            quantity: "6,1",
            cents: "30",
            fuel: "gasoline",
            full: "full",
          };
          for (const [name, value] of Object.entries(base))
            form.set(name, value);
          await usage.save(parseUsage(form));
          await save(active, {
            action: "claim",
            kind: "other",
            state: "registered",
            description: "Referência de teste",
            day: base.day,
            expenseId: id,
          });
          for (const [name, value] of Object.entries({
            requestId: randomUUID(),
            id,
            revision: "0",
            reason: "Acertar custo",
            cents: "0",
          }))
            form.set(name, value);
          await assert.rejects(
            usage.save(parseUsage(form)),
            /Remova o vínculo no sinistro/,
          );
          assert.equal((await usage.list(active))[0].cents, 3000);
          assert.equal((await finance.byId(id)).cents, 3000);
        },
      );
    } finally {
      await pool.query("delete from insurance_claim where owner_id=any($1)", [
        [owner, other],
      ]);
      await pool.query("delete from finance_entry where owner_id=any($1)", [
        [owner, other],
      ]);
      await pool.query('delete from "user" where id=any($1)', [[owner, other]]);
      await pool.end();
    }
  },
);

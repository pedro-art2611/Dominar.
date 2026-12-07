import { garageRepository } from "../src/features/garage/repository.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { connectDatabase } from "../src/lib/db/connection.ts";
import { financeRepository } from "../src/features/finance/repository.ts";
import { usageRepository } from "../src/features/usage/repository.ts";
import { maintenanceInput } from "../src/features/maintenance/input.ts";
import { maintenanceRepository } from "../src/features/maintenance/repository.ts";
import {
  componentProgress,
  deadline,
  hasNs400zReference,
  planDeadline,
} from "../src/features/maintenance/model.ts";

test("vencimentos priorizam o primeiro critério, com recorrência e lacunas no odômetro", () => {
  const today = "2026-03-01";
  assert.equal(deadline("2026-04-30", 5000, today, 5000).status, "Vencido");
  assert.equal(deadline("2026-02-28", 9000, today, 1).status, "Vencido");
  assert.equal(deadline(null, 500, today, null).distance, null);
  const plan = {
    dueOn: "2026-03-01",
    dueKm: 1000,
    intervalMonths: 1,
    intervalKm: 500,
    cancelled: false,
  };
  const due = planDeadline(plan, { day: "2026-01-31", km: 0 }, today, 300);
  assert.equal(due.day, "2026-02-28");
  assert.equal(due.km, 500);
  assert.equal(
    planDeadline(plan, { day: today, km: null }, today, 300).km,
    null,
  );
  assert.equal(
    planDeadline(
      { ...plan, intervalMonths: null, intervalKm: null },
      { day: today, km: null },
      today,
      300,
    ).status,
    "Realizado",
  );
  assert.equal(
    planDeadline({ ...plan, cancelled: true }, undefined, today, 300).status,
    "Cancelado",
  );
  assert.equal(
    componentProgress(
      {
        installedOn: null,
        installedKm: null,
        intervalMonths: 12,
        intervalKm: 1000,
      },
      today,
      5000,
    ).progress,
    null,
  );
  assert.equal(
    componentProgress(
      {
        installedOn: null,
        installedKm: 0,
        intervalMonths: null,
        intervalKm: 1000,
      },
      today,
      500,
    ).progress,
    50,
  );
});

const url = process.env.DOMINAR_MAINTENANCE_TEST_DATABASE_URL;
test(
  "PostgreSQL integra revisão, múltiplos componentes, odômetro e uma única despesa com rollback",
  { skip: !url },
  async () => {
    const address = new URL(url);
    assert.equal(address.hostname, "127.0.0.1");
    assert.match(address.pathname, /^\/dominar_maintenance_test_[a-z0-9_]+$/);
    const { db, pool } = connectDatabase(url);
    const owner = randomUUID(),
      outsider = randomUUID();
    const repo = maintenanceRepository(db, owner);
    const finance = financeRepository(db, owner);
    const usage = usageRepository(db, owner);
    const records = async () =>
      (
        await pool.query(
          "select count(*)::int as n from finance_operation where owner_id=$1",
          [owner],
        )
      ).rows[0].n;
    const save = (
      vehicleId,
      fields,
      requestId = randomUUID(),
      userId = owner,
    ) => {
      const form = new FormData();
      for (const [key, value] of Object.entries({
        vehicleId,
        requestId,
        ...fields,
      }))
        for (const part of [value].flat()) form.append(key, String(part));
      return maintenanceRepository(db, userId).save(maintenanceInput(form));
    };
    try {
      for (const id of [owner, outsider])
        await pool.query(
          'insert into "user"(id,name,email) values ($1,$2,$3)',
          [id, "Conta sintética", id + "@dominar.invalid"],
        );
      const insert = async (id) =>
        (
          await pool.query(
            "insert into vehicle(owner_id,model,status,initial_odometer_km) values ($1,'Moto teste','active',0) returning id",
            [id],
          )
        ).rows[0].id;
      const vehicle = await insert(owner),
        foreign = await insert(outsider);
      const oil = randomUUID(),
        tire = randomUUID(),
        other = randomUUID(),
        plan = randomUUID(),
        service = randomUUID();
      await save(
        vehicle,
        {
          action: "component",
          title: "Óleo",
          category: "engine",
          installedKm: 0,
          intervalKm: 5000,
        },
        oil,
      );
      await save(
        vehicle,
        { action: "component", title: "Pneu", category: "tires" },
        tire,
      );
      await save(
        foreign,
        { action: "component", title: "Bateria", category: "electric" },
        other,
        outsider,
      );
      await save(
        vehicle,
        {
          action: "plan",
          title: "Revisão",
          category: "revision",
          dueKm: 1000,
          intervalKm: 5000,
          estimatedCents: "340",
          componentId: oil,
        },
        plan,
      );
      assert.equal((await finance.journal()).length, 0);
      const serviceData = {
        action: "service",
        title: "Revisão",
        category: "revision",
        day: "2026-01-10",
        km: 1000,
        paidCents: "260",
        componentId: [oil, tire],
        planId: plan,
      };
      const [first, second] = await Promise.all([
        save(vehicle, serviceData, service),
        save(vehicle, serviceData, service),
      ]);
      assert.deepEqual([first, second].sort(), ["created", "replayed"]);
      assert.equal((await finance.journal()).length, 1);
      assert.equal((await finance.byId(service)).cents, 26000);
      assert.equal((await usage.list(vehicle))[0].maintenanceId, service);
      assert.equal(
        (await repo.list(vehicle)).services[0].componentIds.length,
        2,
      );
      assert.deepEqual(
        await maintenanceRepository(db, outsider).list(vehicle),
        { plans: [], services: [], components: [] },
      );
      await assert.rejects(
        save(vehicle, { ...serviceData, componentId: other }),
        /indisponível/,
      );
      await assert.rejects(
        save(vehicle, serviceData, randomUUID(), outsider),
        /indisponível/,
      );
      await assert.rejects(
        usage.save({
          requestId: randomUUID(),
          vehicleId: vehicle,
          id: service,
          revision: 0,
          reason: "Teste",
          values: { kind: "manual", day: "2026-01-10", km: 900 },
        }),
        /manutenção/,
      );
      await assert.rejects(
        finance.execute(randomUUID(), {
          action: "correct",
          id: service,
          revision: 0,
          cents: 25000,
          occurredOn: "2026-01-10",
          reason: "Teste",
        }),
        /manutenção/,
      );

      const avulsa = {
        action: "expense",
        vehicleId: vehicle,
        category: "maintenance",
        description: "Serviço avulso",
        occurredOn: "2026-01-09",
        cents: 30000,
      };
      await finance.execute(randomUUID(), avulsa);
      const before = await records();
      const correct = {
        ...serviceData,
        id: service,
        reason: "Corrigir serviço",
        revision: 0,
        paidCents: "300",
        day: "2026-01-09",
        km: 900,
      };
      await assert.rejects(save(vehicle, correct), /duplicidade/);
      assert.equal(await records(), before);
      assert.equal((await repo.list(vehicle)).services[0].day, "2026-01-10");
      assert.equal((await usage.list(vehicle))[0].km, 1000);
      assert.equal((await finance.byId(service)).cents, 26000);
      await assert.rejects(
        finance.execute(randomUUID(), {
          ...avulsa,
          occurredOn: serviceData.day,
          cents: 26000,
        }),
        /duplicidade/,
      );

      const reserveId = randomUUID();
      await finance.execute(reserveId, {
        action: "reserve",
        vehicleId: vehicle,
        title: "Reserva de teste",
      });
      const reserve = (await finance.configuration()).reserves[0];
      const base = {
        reserveId: reserve.id,
        occurredOn: "2026-01-01",
        cents: 100000,
        description: "Reserva",
      };
      await finance.execute(randomUUID(), {
        ...base,
        action: "reserve_deposit",
      });
      const withdrawalId = randomUUID();
      await finance.execute(withdrawalId, {
        ...base,
        occurredOn: "2026-01-12",
        cents: 26000,
        action: "reserve_withdrawal",
        paidCents: 26000,
        paidCategory: "maintenance",
        paidDescription: "Despesa vinculada",
      });
      const withdrawal = (await finance.journal()).find(
        (row) =>
          row.operationId === withdrawalId && row.kind === "reserve_withdrawal",
      );
      await assert.rejects(
        finance.execute(randomUUID(), {
          ...base,
          cents: 26000,
          action: "correct",
          occurredOn: "2026-01-10",
          revision: withdrawal.revision,
          id: withdrawal.id,
          reason: "Teste",
        }),
        /duplicidade/,
      );
      assert.equal(
        (await finance.byId(withdrawal.id)).occurredOn,
        "2026-01-12",
      );

      await assert.rejects(
        save(vehicle, {
          ...serviceData,
          km: 900,
          day: "2026-01-11",
          paidCents: "",
        }),
        /sequência/,
      );
      const correction = randomUUID();
      await save(
        vehicle,
        { ...correct, day: "2026-01-08", paidCents: "0" },
        correction,
      );
      assert.equal((await usage.list(vehicle))[0].km, 900);
      assert.equal(await finance.byId(service), undefined);
      assert.equal((await repo.list(vehicle)).services[0].paidCents, 0);
      assert.equal(
        (
          await pool.query(
            "select previous from finance_operation where id=$1",
            [correction],
          )
        ).rows[0].previous.finance.cents,
        26000,
      );
      await save(vehicle, {
        action: "service",
        title: "Inspeção sem custo conhecido",
        category: "inspection",
        day: "2026-01-09",
      });
      assert.equal((await repo.list(vehicle)).services[0].paidCents, null);
      await save(vehicle, {
        action: "replace",
        id: oil,
        revision: 0,
        reason: "Troca",
        title: "Óleo novo",
        category: "engine",
        installedOn: "2026-01-10",
        installedKm: 1000,
      });
      const items = (await repo.list(vehicle)).components;
      assert.equal(items.find((row) => row.id === oil).retiredOn, "2026-01-10");
      assert.equal(
        items.find((row) => row.previousId === oil).title,
        "Óleo novo",
      );

      const successor = items.find((row) => row.previousId === oil);
      const followup = await save(vehicle, {
        ...serviceData,
        day: "2026-01-12",
        km: 1100,
        componentId: [],
        paidCents: "",
      });
      assert.equal(followup, "created");
      await assert.rejects(
        save(vehicle, {
          action: "plan",
          id: plan,
          revision: 0,
          reason: "Alterar frequência",
          title: "Revisão única",
          category: "revision",
          dueKm: 1000,
        }),
        /mais de um serviço/,
      );
      const recurring = await repo.list(vehicle);
      assert.equal(
        planDeadline(
          recurring.plans[0],
          recurring.services.find((row) => row.planId === plan),
          "2026-01-12",
          1100,
        ).km,
        6100,
      );

      const stable = await repo.list(vehicle);
      const operationCount = await records();
      const edit = {
        ...correct,
        day: "2026-01-11",
        km: 1000,
        revision: 1,
        paidCents: "0",
      };
      const results = await Promise.allSettled([
        save(vehicle, edit),
        save(vehicle, {
          action: "component",
          id: successor.id,
          revision: successor.revision,
          title: successor.title,
          category: successor.category,
          reason: "Corrigir leitura da instalação",
          installedOn: successor.installedOn,
          installedKm: 850,
        }),
      ]);
      assert.deepEqual(
        results.map((result) => result.status),
        ["rejected", "rejected"],
        "Um serviço após a retirada da peça e um marco de troca abaixo da leitura do serviço devem ser rejeitados",
      );
      for (const result of results)
        assert.match(
          result.reason.message,
          /histórico do componente|instalação do componente/,
        );
      assert.deepEqual(await repo.list(vehicle), stable);
      assert.equal(await records(), operationCount);

      await pool.query(
        "update vehicle set status='sold', acquired_on='2026-01-01', sold_on='2026-01-20' where id=$1",
        [vehicle],
      );
      assert.ok((await repo.list(vehicle)).services.length);
      await assert.rejects(
        save(vehicle, {
          action: "service",
          title: "Após a venda",
          category: "inspection",
          day: "2026-01-21",
        }),
        /posterior à venda/,
      );
    } finally {
      await pool.query("delete from finance_entry where owner_id=any($1)", [
        [owner, outsider],
      ]);
      await pool.query('delete from "user" where id=any($1)', [
        [owner, outsider],
      ]);
      await pool.end();
    }
  },
);

test("a referência da NS400Z exige fabricante, modelo e versão compatíveis", () => {
  const match = {
    make: "Bajaj",
    model: "NS400Z",
    trim: "Pewter Grey",
    type: "motorcycle",
  };
  assert.equal(hasNs400zReference(match), true);
  assert.equal(hasNs400zReference({ ...match, type: null }), true);
  assert.equal(hasNs400zReference({ ...match, type: "car" }), false);
  assert.equal(
    hasNs400zReference({ ...match, make: "Outro fabricante" }),
    false,
  );
  assert.equal(hasNs400zReference({ ...match, model: "NS400Z Custom" }), false);
  assert.equal(hasNs400zReference({ ...match, trim: null }), false);
  assert.equal(hasNs400zReference({ ...match, trim: "Brooklyn Black" }), false);
});

test(
  "PostgreSQL preserva a cronologia da venda nos quatro fluxos",
  { skip: !url },
  async (t) => {
    const address = new URL(url);
    assert.equal(address.hostname, "127.0.0.1");
    assert.match(address.pathname, /^\/dominar_maintenance_test_[a-z0-9_]+$/);
    const { db, pool } = connectDatabase(url);
    const owner = randomUUID();
    const garage = garageRepository(db, owner);
    const finance = financeRepository(db, owner);
    const maintenance = maintenanceRepository(db, owner);
    const countOperations = async () =>
      (
        await pool.query(
          "select count(*)::int as n from finance_operation where owner_id=$1",
          [owner],
        )
      ).rows[0].n;
    const sell = "2026-01-15",
      early = "2026-01-10",
      history = "2026-01-12";
    const register = (vehicleId, fields) => {
      const id = randomUUID(),
        form = new FormData();
      for (const [key, value] of Object.entries({
        vehicleId,
        requestId: id,
        ...fields,
      }))
        form.set(key, String(value));
      return maintenance.save(maintenanceInput(form)).then(() => id);
    };
    const create = async (event) => {
      const {
        rows: [{ id }],
      } = await pool.query(
        "insert into vehicle(owner_id,model,status,acquired_on) values ($1,'Veículo de teste','active','2026-01-01') returning id",
        [owner],
      );
      if (event === "serviço sem odômetro") {
        await register(id, {
          action: "service",
          title: "Revisão",
          category: "revision",
          day: history,
        });
      } else {
        const part = { title: "Pneu", category: "tires", action: "component" };
        if (event === "substituição") {
          const old = await register(id, part);
          await register(id, {
            ...part,
            action: "replace",
            id: old,
            revision: 0,
            reason: "Troca",
            installedOn: history,
          });
        } else
          await register(
            id,
            event === "instalação" ? { ...part, installedOn: history } : part,
          );
      }
      return id;
    };
    const sale = (vehicleId, occurredOn) => ({
      action: "vehicle_sale",
      vehicleId,
      occurredOn,
      cents: 12000,
      description: "Venda de teste",
      notes: null,
    });
    try {
      await pool.query('insert into "user"(id,name,email) values ($1,$2,$3)', [
        owner,
        "Conta sintética",
        owner + "@dominar.invalid",
      ]);
      for (const event of [
        "serviço sem odômetro",
        "instalação",
        "substituição",
      ]) {
        await t.test("Edição de vendido com " + event, async () => {
          const id = await create(event);
          assert.equal(await garage.changeStatus(id, "sold", sell), "updated");
          const previous = await garage.find(id);
          assert.equal(
            await garage.update(id, "sold", { ...previous, soldOn: early }),
            false,
          );
          assert.deepEqual(await garage.find(id), previous);
          assert.equal(
            await garage.update(id, "sold", { ...previous, soldOn: history }),
            true,
          );
          assert.equal((await garage.find(id)).soldOn, history);
        });
        await t.test("Venda pela Garagem com " + event, async () => {
          const id = await create(event);
          await garage.select(id);
          const before = await garage.find(id);
          assert.equal(
            await garage.changeStatus(id, "sold", early),
            "invalid-date",
          );
          assert.deepEqual(await garage.find(id), before);
          assert.equal((await garage.selection()).selected.id, id);
          assert.equal(
            await garage.changeStatus(id, "sold", history),
            "updated",
          );
          assert.equal((await garage.find(id)).soldOn, history);
        });
        await t.test("Venda no Financeiro com " + event, async () => {
          const id = await create(event);
          await garage.select(id);
          const before = await garage.find(id),
            operations = await countOperations();
          const requestId = randomUUID();
          await assert.rejects(
            finance.execute(requestId, sale(id, early)),
            /histórico/,
          );
          assert.deepEqual(await garage.find(id), before);
          assert.equal((await garage.selection()).selected.id, id);
          assert.equal((await finance.journal({ vehicleId: id })).length, 0);
          assert.equal(await countOperations(), operations);
          await finance.execute(requestId, sale(id, history));
          assert.equal((await garage.find(id)).soldOn, history);
        });
        await t.test("Correção no Financeiro com " + event, async () => {
          const id = await create(event);
          await finance.execute(randomUUID(), sale(id, sell));
          const [entry] = await finance.journal({ vehicleId: id });
          const before = await garage.find(id),
            operations = await countOperations();
          const correctionId = randomUUID();
          const correction = {
            ...sale(id, early),
            action: "correct",
            id: entry.id,
            revision: entry.revision,
            reason: "Corrigir data",
          };
          await assert.rejects(
            finance.execute(correctionId, correction),
            /histórico/,
          );
          assert.deepEqual(await garage.find(id), before);
          assert.deepEqual(await finance.byId(entry.id), entry);
          assert.equal(await countOperations(), operations);
          await finance.execute(correctionId, {
            ...correction,
            occurredOn: history,
          });
          assert.equal((await garage.find(id)).soldOn, history);
          assert.equal((await finance.byId(entry.id)).occurredOn, history);
        });
      }
      await t.test("Datas desconhecidas permanecem desconhecidas", async () => {
        const id = await create("desconhecida");
        assert.equal(await garage.changeStatus(id, "sold", null), "updated");
        const previous = await garage.find(id);
        assert.equal(previous.soldOn, null);
        assert.equal(
          await garage.update(id, "sold", { ...previous, soldOn: early }),
          true,
        );
        assert.equal(
          (await maintenance.list(id)).components[0].installedOn,
          null,
        );
        assert.equal(
          (await maintenance.list(id)).components[0].retiredOn,
          null,
        );
      });
    } finally {
      await pool.query("delete from finance_entry where owner_id=$1", [owner]);
      await pool.query('delete from "user" where id=$1', [owner]);
      await pool.end();
    }
  },
);

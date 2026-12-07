import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { connectDatabase } from "../src/lib/db/connection.ts";
import { usageRepository } from "../src/features/usage/repository.ts";
import { financeRepository } from "../src/features/finance/repository.ts";
import { garageRepository } from "../src/features/garage/repository.ts";
import { parseUsage } from "../src/features/usage/input.ts";
import { usageMetrics, validReading } from "../src/features/usage/model.ts";

const period = { from: "2026-01-01", to: "2026-01-31" };
const initial = { km: null, day: null };
const fuel = (day, km, quantity, full, cents = 6600, time = null) => ({
  kind: "fuel",
  day,
  time,
  km,
  quantity,
  full,
  cents,
});
const rows = [
  fuel("2026-01-01", 1000, 10000, true),
  fuel("2026-01-02", 1100, 4000, false, 2640),
  fuel("2026-01-03", 1240, 6000, true, 3960),
];
function input(fields) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields))
    form.set(name, String(value));
  return parseUsage(form);
}

test("odômetro distingue zero e vazio e valida o antes e o depois", () => {
  assert.equal(usageMetrics([], initial, period).currentKm, null);
  assert.equal(usageMetrics([], { km: 0, day: null }, period).currentKm, 0);
  assert.equal(usageMetrics(rows, initial, period).distanceKm, 240);
  assert.equal(
    validReading(fuel("2026-01-02", 1241, 1, false), rows, initial),
    false,
  );
  assert.equal(
    validReading(fuel("2026-01-02", 1240, 1, false), rows, initial),
    true,
  );
  assert.equal(
    validReading(fuel("2026-01-01", 0, 1, false), [], { km: 1, day: null }),
    false,
  );
  assert.equal(
    validReading(
      fuel("2026-01-01", 10, 1, false, 0, "12:00"),
      [fuel("2026-01-01", 9, 1, false, 0, "12:00")],
      initial,
    ),
    false,
  );
});

test("ciclo ponderado ignora tanque de abertura e descarta lacunas ou ordem ambígua", () => {
  const metrics = usageMetrics(rows, initial, period);
  assert.equal(metrics.average, 24);
  assert.equal(metrics.costPerKm, 27.5);
  assert.equal(metrics.quantity, 20000);
  const extended = [...rows, fuel("2026-01-04", 1340, 20000, true)];
  assert.equal(usageMetrics(extended, initial, period).average, 340 / 30);
  assert.equal(usageMetrics(rows.slice(0, 2), initial, period).average, null);
  assert.equal(
    usageMetrics([rows[0], { ...rows[1], km: null }, rows[2]], initial, period)
      .average,
    null,
  );
  assert.equal(
    usageMetrics(
      [rows[0], { ...rows[1], day: rows[2].day }, rows[2]],
      initial,
      period,
    ).average,
    null,
  );
  assert.equal(
    usageMetrics(rows, initial, { ...period, from: "2026-01-03" }).average,
    24,
  );
});

test("Milésimos e centavos são exatos e recarga aceita custo e energia desconhecidos", () => {
  const common = {
    requestId: randomUUID(),
    vehicleId: randomUUID(),
    day: "2026-01-01",
    kind: "charge",
  };
  assert.equal(input(common).values.cents, null);
  assert.equal(
    input({
      ...common,
      cents: "0,00",
      costKind: "actual",
      quantity: "1,001",
      km: "0",
    }).values.quantity,
    1001,
  );
  assert.equal(
    input({ ...common, cents: "0,01", costKind: "estimate" }).values.cents,
    1,
  );
  assert.throws(() => input({ ...common, cents: "12,00" }), /juntos/);
  assert.throws(() => input({ ...common, quantity: "1.0001" }), /três casas/);
});

const url = process.env.DOMINAR_USAGE_TEST_DATABASE_URL;
test(
  "PostgreSQL protege origem financeira, sequência, concorrência e correções",
  { skip: !url },
  async () => {
    const address = new URL(url);
    assert.equal(address.hostname, "127.0.0.1");
    assert.match(address.pathname, /^\/dominar_usage_test_[a-z0-9_]+$/);
    const { db, pool } = connectDatabase(url);
    const owners = [randomUUID(), randomUUID()];
    const [owner, other] = owners;
    const repo = usageRepository(db, owner);
    const finances = financeRepository(db, owner);
    const garage = garageRepository(db, owner);
    try {
      for (const id of owners)
        await pool.query(
          'insert into "user" (id,name,email) values ($1,$2,$3)',
          [id, "Conta sintética", id + "@dominar.invalid"],
        );
      const add = async (ownerId, powertrain) =>
        (
          await pool.query(
            "insert into vehicle(owner_id,model,status,powertrain,initial_odometer_km) values ($1,'Veículo de teste','active',$2,0) returning id",
            [ownerId, powertrain],
          )
        ).rows[0].id;
      const [vehicle, ev, foreign] = await Promise.all([
        add(owner, "combustion"),
        add(owner, "electric"),
        add(other, "electric"),
      ]);
      const f = {
        requestId: randomUUID(),
        vehicleId: vehicle,
        day: "2026-01-02",
        kind: "fuel",
        km: 100,
        quantity: "6,099",
        cents: "39,60",
        fuel: "gasoline",
        full: "full",
      };
      const [first, second] = await Promise.all([
        repo.save(input(f)),
        repo.save(input(f)),
      ]);
      assert.deepEqual([first, second].sort(), ["created", "replayed"]);
      await assert.rejects(
        repo.save(input({ ...f, cents: "39,61" })),
        /processado/,
      );
      assert.equal((await finances.journal()).length, 1);
      assert.equal((await finances.byId(f.requestId)).cents, 3960);
      await assert.rejects(
        usageRepository(db, other).save(
          input({ ...f, requestId: randomUUID() }),
        ),
        /indisponível/,
      );
      assert.deepEqual(await usageRepository(db, other).list(vehicle), []);
      await assert.rejects(
        repo.save(input({ ...f, vehicleId: foreign, requestId: randomUUID() })),
        /indisponível/,
      );
      await assert.rejects(
        repo.save(input({ ...f, vehicleId: ev, requestId: randomUUID() })),
        /motorização/,
      );
      const invalid = randomUUID();
      await assert.rejects(
        repo.save(
          input({ ...f, day: "2026-01-01", km: 101, requestId: invalid }),
        ),
        /sequência/,
      );
      assert.equal(
        (
          await pool.query(
            "select count(*) from finance_operation where owner_id=$1 and id=$2",
            [owner, invalid],
          )
        ).rows[0].count,
        "0",
      );
      assert.equal((await finances.journal()).length, 1);
      const manual = {
        requestId: randomUUID(),
        vehicleId: vehicle,
        day: "2026-01-03",
        kind: "manual",
        km: 120,
      };
      await repo.save(input(manual));
      const current = await garage.find(vehicle);
      assert.equal(
        await garage.update(vehicle, "active", {
          ...current,
          initialOdometerKm: 101,
        }),
        false,
      );
      const candidate = { ...manual, day: "2026-01-04", km: 130 };
      const concurrent = await Promise.allSettled([
        repo.save(input({ ...candidate, requestId: randomUUID() })),
        repo.save(
          input({
            ...candidate,
            requestId: randomUUID(),
            day: "2026-01-05",
            km: 125,
          }),
        ),
      ]);
      assert.deepEqual(concurrent.map((result) => result.status).sort(), [
        "fulfilled",
        "rejected",
      ]);
      await assert.rejects(
        finances.execute(randomUUID(), {
          action: "correct",
          id: f.requestId,
          revision: 0,
          reason: "Teste",
          description: "Desvincular",
          cents: 560,
          occurredOn: f.day,
          notes: null,
        }),
        /utilização/,
      );
      const fix = {
        ...f,
        requestId: randomUUID(),
        id: f.requestId,
        revision: 0,
        reason: "Comprovante corrigido",
        cents: "42,01",
      };
      assert.equal(await repo.save(input(fix)), "created");
      assert.equal(await repo.save(input(fix)), "replayed");
      assert.equal((await finances.byId(f.requestId)).cents, 4201);
      await assert.rejects(
        repo.save(input({ ...fix, requestId: randomUUID() })),
        /alterado/,
      );
      const avulsa = {
        action: "expense",
        category: "fuel",
        vehicleId: vehicle,
        planId: null,
        itemId: null,
        description: "Gasto de teste já cadastrado",
        cents: 1100,
        occurredOn: "2026-01-09",
        notes: null,
      };
      await finances.execute(randomUUID(), avulsa);
      const existing = (await finances.journal()).find(
        (row) => row.description === avulsa.description,
      );
      await assert.rejects(
        repo.save(
          input({
            ...f,
            requestId: randomUUID(),
            day: avulsa.occurredOn,
            km: 200,
            cents: "11",
          }),
        ),
        /possível duplicidade/i,
      );
      await assert.rejects(
        finances.execute(randomUUID(), {
          ...avulsa,
          cents: 4201,
          occurredOn: f.day,
        }),
        /possível duplicidade/i,
      );
      await assert.rejects(
        finances.execute(randomUUID(), {
          action: "correct",
          id: existing.id,
          revision: 0,
          reason: "Teste",
          description: existing.description,
          cents: 4201,
          occurredOn: f.day,
          notes: null,
        }),
        /possível duplicidade/i,
      );
      await assert.rejects(
        repo.save(
          input({
            ...fix,
            requestId: randomUUID(),
            revision: 1,
            day: avulsa.occurredOn,
            km: 200,
            cents: "11",
          }),
        ),
        /possível duplicidade/i,
      );
      assert.equal((await finances.byId(f.requestId)).cents, 4201);
      assert.equal((await finances.byId(existing.id)).cents, 1100);
      await pool.query(
        "delete from finance_entry where owner_id=$1 and id=$2",
        [owner, existing.id],
      );
      const blockedId = randomUUID();
      const conflicting = await finances.byId(f.requestId);
      await pool.query("update finance_entry set id=$1 where id=$2", [
        blockedId,
        conflicting.id,
      ]);
      await assert.rejects(
        repo.save(
          input({ ...f, requestId: blockedId, day: "2026-01-08", km: 200 }),
        ),
      );
      assert.ok(
        !(await repo.list(vehicle)).some((row) => row.id === blockedId),
      );
      assert.equal(
        (
          await pool.query(
            "select count(*) from finance_operation where owner_id=$1 and id=$2",
            [owner, blockedId],
          )
        ).rows[0].count,
        "0",
      );
      await pool.query("update finance_entry set id=$1 where id=$2", [
        conflicting.id,
        blockedId,
      ]);
      const charge = {
        requestId: randomUUID(),
        vehicleId: ev,
        day: "2026-01-10",
        kind: "charge",
      };
      await repo.save(input(charge));
      assert.equal((await finances.journal()).length, 1);
      const update = {
        ...charge,
        id: charge.requestId,
        requestId: randomUUID(),
        revision: 0,
        reason: "Conta disponível",
        cents: "20,01",
        costKind: "actual",
      };
      await repo.save(input(update));
      assert.equal((await finances.byId(charge.requestId)).cents, 2001);
      await repo.save(
        input({
          ...update,
          requestId: randomUUID(),
          revision: 1,
          costKind: "estimate",
        }),
      );
      assert.equal(await finances.byId(charge.requestId), undefined);
      assert.equal((await repo.list(ev))[0].cents, 2001);
      const {
        rows: [audited],
      } = await pool.query(
        "select count(*)::int as count from finance_operation where owner_id=$1 and previous is not null",
        [owner],
      );
      assert.equal(audited.count, 3);
      assert.equal(
        await garage.changeStatus(vehicle, "sold", "2026-01-20"),
        "updated",
      );
      const before = await repo.list(vehicle);
      await assert.rejects(
        repo.save(input({ ...manual, requestId: randomUUID() })),
        /vendido/,
      );
      await repo.save(
        input({ ...fix, requestId: randomUUID(), revision: 1, cents: "42,02" }),
      );
      assert.equal((await repo.list(vehicle)).length, before.length);
    } finally {
      await pool.query('delete from "user" where id=any($1)', [owners]);
      await pool.end();
    }
  },
);

test(
  "PostgreSQL bloqueia duplicidade ao mover retirada de reserva e despesa vinculada",
  { skip: !url },
  async () => {
    const address = new URL(url);
    assert.equal(address.hostname, "127.0.0.1");
    assert.match(address.pathname, /^\/dominar_usage_test_[a-z0-9_]+$/);
    const { db, pool } = connectDatabase(url);
    const owner = randomUUID();
    const finances = financeRepository(db, owner);
    const description = "Retirada de teste";
    const notes = null;
    const occurredOn = "2026-01-02";
    const fuelDay = "2026-01-03";
    try {
      await pool.query('insert into "user" (id,name,email) values ($1,$2,$3)', [
        owner,
        "Conta sintética",
        owner + "@dominar.invalid",
      ]);
      const {
        rows: [{ id: vehicleId }],
      } = await pool.query(
        "insert into vehicle(owner_id,model,status,powertrain) values ($1,'Moto de teste','active','combustion') returning id",
        [owner],
      );
      await finances.execute(randomUUID(), {
        action: "reserve",
        vehicleId,
        title: "Reserva de teste",
        goalCents: null,
        monthlyCents: null,
        notes,
      });
      const [{ id: reserveId }] = (await finances.configuration()).reserves;
      await finances.execute(randomUUID(), {
        action: "reserve_deposit",
        reserveId,
        cents: 10000,
        occurredOn: "2026-01-01",
        description,
        notes,
      });
      const withdrawalId = randomUUID();
      await finances.execute(withdrawalId, {
        action: "reserve_withdrawal",
        reserveId,
        cents: 5000,
        occurredOn,
        description,
        notes,
        paidCents: 3960,
        paidCategory: "fuel",
        paidDescription: "Despesa vinculada de teste",
      });
      const usageId = randomUUID();
      await usageRepository(db, owner).save(
        input({
          requestId: usageId,
          vehicleId,
          day: fuelDay,
          kind: "fuel",
          quantity: "6",
          cents: "39,60",
          fuel: "gasoline",
          full: "full",
        }),
      );
      const journal = await finances.journal();
      const withdrawal = journal.find(
        (row) =>
          row.operationId === withdrawalId && row.kind === "reserve_withdrawal",
      );
      const expense = journal.find(
        (row) => row.operationId === withdrawalId && row.kind === "expense",
      );
      assert.equal(withdrawal.occurredOn, occurredOn);
      assert.equal(expense.occurredOn, occurredOn);
      assert.equal((await finances.byId(usageId)).occurredOn, fuelDay);
      const operations = async () =>
        (
          await pool.query(
            "select * from finance_operation where owner_id=$1 order by id",
            [owner],
          )
        ).rows;
      const before = await operations();
      const correctionId = randomUUID();
      const correction = {
        action: "correct",
        id: withdrawal.id,
        revision: withdrawal.revision,
        reason: "Corrigir a data",
        description,
        cents: withdrawal.cents,
        occurredOn: fuelDay,
        notes,
      };
      await assert.rejects(
        finances.execute(correctionId, correction),
        /possível duplicidade/i,
      );
      assert.deepEqual(
        (await finances.journal()).sort((a, b) => a.id.localeCompare(b.id)),
        journal.sort((a, b) => a.id.localeCompare(b.id)),
      );
      assert.deepEqual(await operations(), before);

      const newDay = "2026-01-04";
      assert.equal(
        await finances.execute(correctionId, {
          ...correction,
          occurredOn: newDay,
        }),
        "created",
      );
      assert.deepEqual(await finances.byId(withdrawal.id), {
        ...withdrawal,
        occurredOn: newDay,
        revision: withdrawal.revision + 1,
      });
      assert.deepEqual(await finances.byId(expense.id), {
        ...expense,
        occurredOn: newDay,
        revision: expense.revision + 1,
      });
      const audited = (await operations()).find(
        (row) => row.id === correctionId,
      );
      assert.equal(audited.previous.occurredOn, occurredOn);
      assert.equal(audited.previous.linked.id, expense.id);
      assert.equal(audited.previous.linked.occurredOn, occurredOn);
    } finally {
      await pool.query('delete from "user" where id=$1', [owner]);
      await pool.end();
    }
  },
);
test("corrigir uma âncora recalcula os dois ciclos adjacentes", () => {
  const third = fuel("2026-01-04", 1440, 8000, true, 5000);
  const before = usageMetrics([...rows, third], initial, period);
  assert.deepEqual(
    before.cycles.map((cycle) => cycle.distance),
    [240, 200],
  );
  const corrected = { ...rows[2], km: 1200 };
  assert.equal(
    validReading(corrected, [...rows.slice(0, 2), third], initial),
    true,
  );
  const after = usageMetrics(
    [...rows.slice(0, 2), corrected, third],
    initial,
    period,
  );
  assert.deepEqual(
    after.cycles.map((cycle) => cycle.distance),
    [200, 240],
  );
  assert.equal(after.average, before.average);
  assert.equal(
    usageMetrics(
      [...rows.slice(0, 2), { ...corrected, full: false }, third],
      initial,
      period,
    ).cycles.length,
    1,
  );
});
test("gasto efetivo zero fica distinto de estimativa e custo desconhecido", () => {
  const charge = {
    kind: "charge",
    day: "2026-01-02",
    time: null,
    km: 0,
    quantity: null,
    full: null,
    cents: null,
    costKind: null,
  };
  assert.equal(usageMetrics([charge], initial, period).paidCents, null);
  assert.equal(
    usageMetrics(
      [{ ...charge, cents: 3000, costKind: "estimate" }],
      initial,
      period,
    ).paidCents,
    null,
  );
  assert.equal(
    usageMetrics([{ ...charge, cents: 0, costKind: "actual" }], initial, period)
      .paidCents,
    0,
  );
  assert.equal(
    usageMetrics(
      [{ ...charge, cents: 3000, costKind: "actual" }],
      initial,
      period,
    ).paidCents,
    3000,
  );
});

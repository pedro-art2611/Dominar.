import { reconcilePlan } from "../src/features/finance/reconciliation.ts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { money, parseCents } from "../src/features/acquisition/model.ts";
import { connectDatabase } from "../src/lib/db/connection.ts";
import { financeInput } from "../src/features/finance/input.ts";
import {
  summarizeFinance,
  staysFunded,
} from "../src/features/finance/model.ts";
import { financeRepository } from "../src/features/finance/repository.ts";

const url = process.env.DOMINAR_FINANCE_TEST_DATABASE_URL;
function command(input) {
  const form = new FormData();
  for (const [name, value] of Object.entries(input))
    form.set(name, String(value));
  return financeInput(form);
}

test("centavos, sinais e saldos por dia preservam a precisão", () => {
  assert.equal(parseCents("1.234,56"), 123456);
  assert.equal(parseCents("1.000.000,00"), 100000000);
  assert.equal(parseCents("1.000.000,01"), undefined);
  assert.equal(parseCents("-1,00"), undefined);
  assert.equal(money(-1).replace(/\s/g, ""), "-R$0,01");
  assert.throws(() =>
    command({
      action: "expense",
      occurredOn: "2026-01-10",
      cents: "0",
      description: "Zero",
      category: "other",
    }),
  );
  assert.equal(
    staysFunded(
      [
        { kind: "reserve_withdrawal", cents: 1, occurredOn: "2026-01-09" },
        { kind: "reserve_deposit", cents: 2, occurredOn: "2026-01-10" },
      ],
      "reserve_deposit",
      "reserve_withdrawal",
    ),
    false,
  );
});

test(
  "PostgreSQL registra o cenário de referência, mantém vínculos e corrige saldos sob concorrência",
  { skip: !url },
  async () => {
    const dbUrl = new URL(url);
    assert.equal(dbUrl.hostname, "127.0.0.1");
    assert.match(dbUrl.pathname, /^\/dominar_finance_test_[a-z0-9_]+$/);
    const { db, pool } = connectDatabase(url);
    const [owner, other] = [randomUUID(), randomUUID()];
    const own = financeRepository(db, owner);
    const foreign = financeRepository(db, other);
    const on = "2026-01-10";
    const base = { occurredOn: on, description: "Operação sintética" };
    const run = (action, fields, key = randomUUID()) =>
      own.execute(key, command({ ...base, action, ...fields }));
    const addVehicle = async (id, status) =>
      (
        await pool.query(
          "insert into vehicle(owner_id,model,status) values ($1,'Moto sintética',$2) returning id",
          [id, status],
        )
      ).rows[0].id;
    try {
      for (const id of [owner, other])
        await pool.query(
          'insert into "user" (id,name,email) values ($1,$2,$3)',
          [id, "Conta sintética", id + "@dominar.invalid"],
        );
      const bought = await addVehicle(owner, "planned");
      const sold = await addVehicle(owner, "active");
      const outsider = await addVehicle(other, "active");
      const {
        rows: [plan],
      } = await pool.query(
        "insert into acquisition_plan(owner_id,vehicle_id,title,sale_vehicle_id,sale_cents) values ($1,$2,'Plano sintético',$3,500000) returning id",
        [owner, bought, sold],
      );
      assert.deepEqual(await own.journal(), []);
      await assert.rejects(
        run("vehicle_sale", { vehicleId: outsider, cents: "1" }),
        /indisponível/,
      );
      await foreign.execute(
        randomUUID(),
        command({ ...base, action: "reserve", title: "Reserva externa" }),
      );
      const externalReserve = (await foreign.configuration()).reserves[0];
      await assert.rejects(
        run("reserve_deposit", { reserveId: externalReserve.id, cents: "1" }),
        /indisponível/,
      );
      await run("loan", {
        title: "Empréstimo sem juros",
        vehicleId: bought,
        contractedCents: "20000",
        contractedOn: on,
        receivedCents: "20000",
      });
      const loan = (await own.configuration()).loans[0];
      const id = randomUUID();
      const purchase = { vehicleId: bought, planId: plan.id, cents: "16000" };
      assert.equal(await run("vehicle_purchase", purchase, id), "created");
      assert.equal(await run("vehicle_purchase", purchase, id), "replayed");
      await assert.rejects(
        run("vehicle_purchase", { ...purchase, cents: "17000" }, id),
        /já foi processado/,
      );
      await assert.rejects(run("vehicle_purchase", purchase));
      await run("vehicle_sale", { vehicleId: sold, cents: "5000" });
      await run("loan_payment", { loanId: loan.id, principal: "2000" });
      await run("expense", {
        vehicleId: bought,
        category: "maintenance",
        cents: "1000",
      });
      await run("reserve", {
        vehicleId: bought,
        title: "Reserva sintética",
        goalCents: "3000",
      });
      const reserve = (await own.configuration()).reserves[0];
      await run("reserve_deposit", { reserveId: reserve.id, cents: "1000" });
      let entries = await own.journal();
      const totals = summarizeFinance(entries);
      assert.equal(totals.debt, 1800000);
      assert.equal(totals.totals.vehicle_purchase, 1600000);
      assert.equal(totals.totals.vehicle_sale, 500000);
      assert.equal(totals.operating, 100000);
      assert.equal(totals.reserved, 100000);
      assert.equal(totals.net, 600000);
      assert.equal(totals.totals.loan_interest, 0);
      assert.equal((await own.planEntries(plan.id)).length, 1);
      assert.equal(
        (
          await pool.query(
            "select status,sold_on::text from vehicle where id=$1",
            [sold],
          )
        ).rows[0].sold_on,
        on,
      );
      assert.equal(
        (await pool.query("select status from vehicle where id=$1", [bought]))
          .rows[0].status,
        "active",
      );
      assert.equal(await foreign.byId(entries[0].id), undefined);
      assert.deepEqual(await foreign.planEntries(plan.id), []);
      const deposit = entries.find(({ kind }) => kind === "reserve_deposit");
      const receipt = entries.find(({ kind }) => kind === "loan_receipt");
      await assert.rejects(
        run("correct", {
          entryId: receipt.id,
          revision: 0,
          reason: "Teste",
          cents: "1999",
        }),
        /amortização/,
      );
      assert.equal((await own.byId(receipt.id)).cents, 2000000);
      const outcomes = await Promise.allSettled([
        run("loan_payment", { loanId: loan.id, principal: "10000" }),
        run("loan_payment", { loanId: loan.id, principal: "10000" }),
        run("reserve_withdrawal", {
          reserveId: reserve.id,
          cents: "700",
          paidCents: "600",
          category: "maintenance",
          paidDescription: "Manutenção sintética",
        }),
        run("reserve_withdrawal", {
          reserveId: reserve.id,
          cents: "700",
          paidCents: "600",
          category: "maintenance",
          paidDescription: "Manutenção sintética",
        }),
      ]);
      assert.deepEqual(outcomes.map((x) => x.status).sort(), [
        "fulfilled",
        "fulfilled",
        "rejected",
        "rejected",
      ]);
      await assert.rejects(
        run("correct", {
          entryId: deposit.id,
          revision: 0,
          reason: "Teste",
          cents: "699",
        }),
        /retirada/,
      );
      const withdrawal = (await own.journal()).find(
        ({ kind }) => kind === "reserve_withdrawal",
      );
      await assert.rejects(
        run("correct", {
          entryId: withdrawal.id,
          revision: 0,
          reason: "Teste",
          cents: "500",
        }),
        /vinculada/,
      );
      await run("correct", {
        entryId: deposit.id,
        revision: 0,
        reason: "Correção sintética",
        cents: "1200",
      });
      await assert.rejects(
        run("correct", {
          entryId: deposit.id,
          revision: 0,
          reason: "Teste",
          cents: "1201",
        }),
        /já mudou/,
      );
      await run("loan_payment", {
        loanId: loan.id,
        principal: "8000",
        interest: "123,41",
      });
      entries = await own.journal();
      const closed = summarizeFinance(entries);
      assert.equal(closed.debt, 0);
      assert.equal(closed.totals.loan_interest, 12341);
      assert.equal(closed.operating, 160000);
      assert.equal(closed.reserved, 50000);
      const {
        rows: [item],
      } = await pool.query(
        "insert into equipment(owner_id,name,category,status,quantity) values ($1,'Capacete sintético','helmet','planned',2) returning id",
        [owner],
      );
      const equipArgs = { equipmentId: item.id, cents: "150,01" };
      await run("equipment_purchase", equipArgs);
      await assert.rejects(run("equipment_purchase", equipArgs));
      const asset = (await own.configuration()).inventory.find(
        ({ id }) => id === item.id,
      );
      assert.equal(asset.status, "owned");
      assert.equal(asset.acquiredCents, null);
      assert.equal(
        (await own.journal({ kind: "equipment_purchase" }))[0].cents,
        15001,
      );
      assert.equal(
        (
          await pool.query(
            "select (previous->>'cents')::int AS cents from finance_operation where owner_id=$1 and previous is not null",
            [owner],
          )
        ).rows[0].cents,
        100000,
      );
    } finally {
      await pool.query('delete from "user" where id = any($1)', [
        [owner, other],
      ]);
      await pool.end();
    }
  },
);

test("orçamento restante concilia linhas conhecidas e mantém reservas separadas", () => {
  const items = [
    {
      id: "inspection",
      category: "inspection",
      status: "planned",
      equipmentId: null,
      quantity: 1,
      unitCents: 10000,
    },
    {
      id: "reserve",
      category: "reserve",
      status: "planned",
      equipmentId: null,
      quantity: 1,
      unitCents: 5000,
    },
  ];
  const original = {
    vehicleCents: 1600000,
    expensesCents: 1610000,
    reserveCents: 5000,
  };
  const result = reconcilePlan(
    [
      { kind: "vehicle_purchase", cents: 1700000, itemId: null },
      { kind: "expense", cents: 4000, itemId: "inspection" },
    ],
    items,
    original,
    false,
    ["inspection", "reserve"],
  );
  assert.deepEqual(result, {
    realized: 1704000,
    vehiclePaid: 1700000,
    remaining: 6000,
  });
  assert.equal(original.expensesCents, 1610000);
  assert.equal(
    reconcilePlan(
      [],
      [...items, { ...items[0], id: "unknown", unitCents: null }],
      original,
      false,
    ).remaining,
    null,
  );
});

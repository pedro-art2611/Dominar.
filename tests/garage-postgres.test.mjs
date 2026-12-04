import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { connectDatabase } from "../src/lib/db/connection.ts";
import { garageRepository } from "../src/features/garage/repository.ts";

const connection = process.env.DOMINAR_GARAGE_TEST_DATABASE_URL;

test(
  "PostgreSQL mantém veículos, seleção e transições isolados por proprietário",
  { skip: !connection },
  async () => {
    const url = new URL(connection);
    assert.equal(url.hostname, "127.0.0.1");
    assert.match(url.pathname, /^\/dominar_garage_test_[a-z0-9_]+$/);

    const { db, pool } = connectDatabase(connection);
    const owners = [randomUUID(), randomUUID()];
    const [one, two] = owners.map((owner) => garageRepository(db, owner));
    const fields = {
      nickname: null,
      make: "Marca sintética",
      model: "Modelo sintético",
      trim: null,
      type: "motorcycle",
      powertrain: "electric",
      manufactureYear: null,
      modelYear: null,
      initialOdometerKm: 0,
      acquiredOn: null,
      soldOn: null,
      notes: null,
    };
    try {
      for (const id of owners) {
        await pool.query(
          'insert into "user" (id, name, email) values ($1, $2, $3)',
          [id, "Conta sintética", id + "@dominar.invalid"],
        );
      }
      const planned = await one.create(fields, "planned");
      const active = await one.create(
        { ...fields, model: "Segunda referência" },
        "active",
      );
      const foreign = await two.create(fields, "active");

      assert.equal(await one.find(foreign), undefined);
      assert.equal(await one.find("id-inválido"), undefined);
      assert.equal(await one.update(foreign, "active", fields), false);
      assert.equal(await one.select(foreign), false);
      assert.equal(await one.select(planned), false);
      assert.equal(await two.changeStatus(active, "sold", null), "missing");
      await assert.rejects(
        pool.query(
          "insert into garage_selection (owner_id, vehicle_id) values ($1, $2)",
          [owners[0], foreign],
        ),
        { code: "23503" },
      );
      await assert.rejects(
        pool.query(
          "update vehicle set initial_odometer_km = -1 where id = $1",
          [active],
        ),
        { code: "23514" },
      );
      assert.equal(await one.changeStatus(planned, "sold", null), "transition");
      assert.equal(
        await one.changeStatus(planned, "active", "2026-03-01"),
        "updated",
      );
      assert.equal((await one.list("active")).length, 2);
      assert.equal(await one.select(planned), true);
      assert.equal((await one.selection()).selected.id, planned);
      assert.equal(
        await one.update(planned, "active", {
          ...fields,
          acquiredOn: "2026-03-01",
          trim: "Acabamento de teste",
        }),
        true,
      );
      assert.equal(
        await one.changeStatus(planned, "sold", "2026-02-28"),
        "invalid-date",
      );
      assert.equal(
        await one.changeStatus(planned, "sold", "2026-03-04"),
        "updated",
      );
      assert.equal((await one.selection()).selected.id, active);
      assert.equal((await one.list("sold"))[0].trim, "Acabamento de teste");
      assert.equal((await one.find(planned)).initialOdometerKm, 0);
      assert.equal(
        await one.changeStatus(planned, "active", null),
        "transition",
      );
      assert.equal((await two.selection()).selected.id, foreign);
    } finally {
      await pool.query('delete from "user" where id = any($1::text[])', [
        owners,
      ]);
      await pool.end();
    }
  },
);

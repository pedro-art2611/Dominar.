import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { connectDatabase } from "../src/lib/db/connection.ts";
import { acquisitionRepository } from "../src/features/acquisition/repository.ts";

const connection = process.env.DOMINAR_ACQUISITION_TEST_DATABASE_URL;

test(
  "PostgreSQL isola vínculos e mantém ofertas, checklist e histórico da aquisição",
  { skip: !connection },
  async () => {
    const url = new URL(connection);
    assert.equal(url.hostname, "127.0.0.1");
    assert.match(url.pathname, /^\/dominar_acquisition_test_[a-z0-9_]+$/);
    const { db, pool } = connectDatabase(connection);
    const ids = [randomUUID(), randomUUID()];
    const [a, b] = ids.map((id) => acquisitionRepository(db, id));
    const equip = {
      name: "Capacete sintético",
      vehicleId: null,
      make: null,
      model: null,
      category: "helmet",
      status: "planned",
      quantity: 2,
      estimatedCents: 35000,
      acquiredCents: null,
      acquiredOn: null,
      notes: null,
      url: null,
    };
    const sample = {
      title: "Oferta de teste",
      priceCents: 1700000,
      negotiatedCents: 1600000,
      additionalCents: 9000,
      year: null,
      mileage: null,
      trim: null,
      condition: null,
      seller: null,
      location: null,
      url: null,
      notes: null,
      status: "available",
    };

    try {
      for (const id of ids)
        await pool.query(
          'insert into "user" (id,name,email) values ($1,$2,$3)',
          [id, "Conta sintética", id + "@dominar.invalid"],
        );
      const [va, vb] = await Promise.all(
        ids.map(
          async (owner) =>
            (
              await pool.query(
                "insert into vehicle (owner_id,model,status) values ($1,$2,'planned') returning id",
                [owner, "Moto sintética"],
              )
            ).rows[0].id,
        ),
      );
      const options = {
        title: "Plano de teste",
        vehicleId: va,
        saleVehicleId: null,
        saleCents: null,
        availableCents: 500000,
        notes: null,
      };
      const pa = await a.savePlan(null, options);
      const pb = await b.savePlan(null, { ...options, vehicleId: vb });
      await assert.rejects(a.savePlan(null, { ...options, vehicleId: vb }));
      await assert.rejects(a.saveEquipment(null, { ...equip, vehicleId: vb }));
      assert.equal(await b.detail(pa), undefined);
      await assert.rejects(b.saveStep(pa, null, "Tentativa externa"));
      await a.saveOffer(pa, null, sample);
      await a.saveOffer(pa, null, {
        ...sample,
        title: "Segunda oferta",
        priceCents: 1400000,
        negotiatedCents: null,
        additionalCents: 0,
      });
      await b.saveOffer(pb, null, sample);
      const [first, second] = (await a.detail(pa)).offers;
      const [outside] = (await b.detail(pb)).offers;
      await assert.rejects(a.selectOffer(pa, outside.id));
      await assert.rejects(a.saveOffer(pa, outside.id, sample));
      await assert.rejects(
        pool.query(
          "insert into acquisition_offer (owner_id,plan_id,title,price_cents,status) values ($1,$2,$3,100,'available')",
          [ids[0], pb, "Fora do escopo"],
        ),
        { code: "23503" },
      );
      await a.saveEquipment(null, equip);
      await b.saveEquipment(null, equip);
      const [item] = await a.listEquipment();
      const [external] = await b.listEquipment();
      await assert.rejects(a.attachEquipment(pa, external.id));
      await assert.rejects(a.attachEquipment(pb, item.id));
      await a.attachEquipment(pa, item.id);
      await assert.rejects(a.attachEquipment(pa, item.id));
      await a.saveItem(pa, null, {
        description: "Reserva",
        category: "reserve",
        quantity: 1,
        unitCents: 12000,
        priority: "high",
        status: "planned",
        notes: null,
      });
      await a.selectOffer(pa, first.id);
      assert.equal((await a.detail(pa)).summary.capitalCents, 1691000);
      await a.selectOffer(pa, second.id);
      assert.equal((await a.detail(pa)).summary.capitalCents, 1482000);
      await a.saveStep(pa, null, "Conferir documentação");
      const [step] = (await a.detail(pa)).steps;
      await a.saveStep(pa, step.id, "Conferir documentação na loja");
      await a.setStep(pa, step.id, true);
      const readAgain = acquisitionRepository(db, ids[0]);
      assert.equal((await readAgain.detail(pa)).steps[0].done, true);
      await a.setStep(pa, step.id, false);
      await a.saveStep(pa, null, "Etapa removível");
      const removable = (await a.detail(pa)).steps.find(
        (x) => x.title === "Etapa removível",
      );
      await a.setStep(pa, removable.id, null);
      await a.closePlan(pa, "acquired");
      await a.saveEquipment(item.id, {
        ...equip,
        status: "owned",
        acquiredCents: 33000,
        acquiredOn: "2026-12-04",
      });
      const history = await a.detail(pa);
      assert.equal(history.plan.status, "acquired");
      assert.equal(history.summary.capitalCents, 1482000);
      assert.equal(history.steps.length, 1);
      assert.equal((await a.listEquipment())[0].estimatedCents, 35000);
      assert.equal((await a.listEquipment())[0].acquiredCents, 33000);
      assert.equal(
        (await a.vehicles()).find((x) => x.id === va).status,
        "active",
      );
      await assert.rejects(a.selectOffer(pa, first.id));
      await b.closePlan(pb, "cancelled");
      assert.equal((await b.detail(pb)).plan.status, "cancelled");
      assert.equal(
        (await b.vehicles()).find((x) => x.id === vb).status,
        "planned",
      );
    } finally {
      await pool.query('delete from "user" where id = any($1::text[])', [ids]);
      await pool.end();
    }
  },
);

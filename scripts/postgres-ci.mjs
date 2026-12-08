import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  rmdir,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const admin = URL.parse(process.env.DOMINAR_TEST_ADMIN_URL ?? "");
if (
  !admin ||
  !["postgres:", "postgresql:"].includes(admin.protocol) ||
  admin.hostname !== "127.0.0.1" ||
  admin.pathname !== "/postgres" ||
  admin.search ||
  admin.hash
) {
  throw new Error(
    "Informe DOMINAR_TEST_ADMIN_URL para a database postgres do servidor de teste em 127.0.0.1.",
  );
}
const journal = JSON.parse(
  await readFile("drizzle/meta/_journal.json", "utf8"),
);
const manager = new Pool({ connectionString: admin.href });
const scratch = await mkdtemp(join(tmpdir(), "dominar-migrations-"));
const databases = [];
const env = { ...process.env };

async function ledger(pool) {
  const { rows } = await pool.query(
    "select count(*)::int as count from drizzle.__drizzle_migrations",
  );
  return rows[0].count;
}

async function incremental(db, pool) {
  const meta = join(scratch, "meta");
  await mkdir(meta);
  const [auth, garage, acquisition, financeMigration] = journal.entries;
  for (const [index, stage] of [
    auth,
    garage,
    acquisition,
    financeMigration,
  ].entries()) {
    const filename = stage.tag + ".sql";
    await copyFile(join("drizzle", filename), join(scratch, filename));
    await writeFile(
      join(meta, "_journal.json"),
      JSON.stringify({
        ...journal,
        entries: journal.entries.slice(0, index + 1),
      }),
    );
    await migrate(db, { migrationsFolder: scratch });
    assert.equal(await ledger(pool), index + 1);
    if (index === 0)
      await pool.query(
        "insert into \"user\" (id,name,email) values ('mvp-legacy','Conta sintética','mvp-legacy@dominar.invalid')",
      );
    if (index === 1)
      await pool.query(
        "insert into vehicle (owner_id, model, status) values ('mvp-legacy','Moto sintética','planned')",
      );
    if (index === 2)
      await pool.query(
        "insert into acquisition_plan (owner_id, vehicle_id, title, available_cents) select 'mvp-legacy', id, 'Plano legado', 12345 from vehicle where owner_id='mvp-legacy'",
      );
  }
  await pool.query(
    "insert into finance_operation (owner_id,id,fingerprint) values ('mvp-legacy','28a7a38a-5242-49c4-b250-909b46a9cd55',repeat('0',64))",
  );
  await pool.query(
    "insert into finance_entry (owner_id,operation_id,vehicle_id,kind,category,description,cents,occurred_on) select owner_id,'28a7a38a-5242-49c4-b250-909b46a9cd55',id,'expense','fuel','Gasto legado',1234,'2026-01-10' from vehicle where owner_id='mvp-legacy'",
  );
  const usage = journal.entries[4];
  await copyFile(
    join("drizzle", usage.tag + ".sql"),
    join(scratch, usage.tag + ".sql"),
  );
  await writeFile(
    join(meta, "_journal.json"),
    JSON.stringify({ ...journal, entries: journal.entries.slice(0, 5) }),
  );
  await migrate(db, { migrationsFolder: scratch });
  assert.equal(await ledger(pool), 5);
  await pool.query(
    "insert into vehicle_usage (id,owner_id,vehicle_id,kind,day,km) select '8a72741a-a0df-43f9-a13c-07bcbb904762','mvp-legacy',id,'manual','2026-01-10',0 from vehicle where owner_id='mvp-legacy'",
  );
  const maintenance = journal.entries[5];
  await copyFile(
    join("drizzle", maintenance.tag + ".sql"),
    join(scratch, maintenance.tag + ".sql"),
  );
  await writeFile(
    join(meta, "_journal.json"),
    JSON.stringify({ ...journal, entries: journal.entries.slice(0, 6) }),
  );
  await migrate(db, { migrationsFolder: scratch });
  assert.equal(await ledger(pool), 6);
  await pool.query(
    "insert into maintenance_service(id,owner_id,vehicle_id,category,title,day) select 'ced48e3a-cced-486f-ac9b-267a4a53fa88','mvp-legacy',id,'revision','Revisão legada','2026-01-10' from vehicle where owner_id='mvp-legacy'",
  );
  await migrate(db, { migrationsFolder: "drizzle" });
  await migrate(db, { migrationsFolder: "drizzle" });
  assert.equal(
    (
      await pool.query(
        "select count(*)::int n from maintenance_service where owner_id='mvp-legacy'",
      )
    ).rows[0].n,
    1,
  );
  const {
    rows: [reading],
  } = await pool.query(
    "select km,maintenance_id from vehicle_usage where id='8a72741a-a0df-43f9-a13c-07bcbb904762'",
  );
  assert.deepEqual(reading, { km: 0, maintenance_id: null });
  assert.equal(await ledger(pool), journal.entries.length);
  const {
    rows: [saved],
  } = await pool.query(
    "select u.name,v.model,p.available_cents from \"user\" u join vehicle v on v.owner_id=u.id join acquisition_plan p on p.vehicle_id=v.id where u.id='mvp-legacy'",
  );
  assert.deepEqual(saved, {
    name: "Conta sintética",
    model: "Moto sintética",
    available_cents: 12345,
  });
  const {
    rows: [finance],
  } = await pool.query(
    "select count(*)::int as count, sum(cents)::int as cents, count(usage_id)::int as links from finance_entry",
  );
  assert.deepEqual(finance, { count: 1, cents: 1234, links: 0 });
  console.log(
    "Upgrade 0000 → 0001 → 0002 → 0003 → 0004 → 0005 → 0006 e reaplicação preservaram a conta, o veículo e o planejamento.",
  );
}

try {
  for (const domain of [
    "garage",
    "acquisition",
    "finance",
    "usage",
    "maintenance",
    "insurance",
    "reports",
  ]) {
    const database =
      "dominar_" + domain + "_test_" + randomUUID().replaceAll("-", "");
    await manager.query("create database " + database);
    databases.push(database);
    const url = new URL(admin);
    url.pathname = "/" + database;
    const pool = new Pool({ connectionString: url.href });
    try {
      const db = drizzle({ client: pool });
      if (domain === "finance") {
        await incremental(db, pool);
      } else {
        await migrate(db, { migrationsFolder: "drizzle" });
        assert.equal(await ledger(pool), journal.entries.length);
        console.log("Instalação em banco vazio concluída para " + domain + ".");
      }
    } finally {
      await pool.end();
    }
    env["DOMINAR_" + domain.toUpperCase() + "_TEST_DATABASE_URL"] = url.href;
  }
  const result = spawnSync(
    process.execPath,
    ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--test"],
    { env, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  try {
    for (const database of databases)
      await manager.query("drop database " + database);
  } finally {
    await manager.end();
    for (const entry of journal.entries.slice(0, 6))
      await rm(join(scratch, entry.tag + ".sql"), { force: true });
    const meta = join(scratch, "meta");
    await rm(join(meta, "_journal.json"), { force: true });
    if (existsSync(meta)) await rmdir(meta);
    await rmdir(scratch);
  }
}

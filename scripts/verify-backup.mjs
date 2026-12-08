import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { join } from "node:path";
import { Pool } from "pg";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connectDatabase } from "../src/lib/db/connection.ts";
import { seedReports } from "./fixtures/reports.mjs";
import { createAuth } from "../src/lib/auth/instance.ts";
import { financeRepository } from "../src/features/finance/repository.ts";
import { maintenanceInput } from "../src/features/maintenance/input.ts";
import { maintenanceRepository } from "../src/features/maintenance/repository.ts";
import { insuranceInput } from "../src/features/insurance/input.ts";
import { insuranceRepository } from "../src/features/insurance/repository.ts";
import { reportFilters } from "../src/features/reports/model.ts";
import { readReport } from "../src/features/reports/repository.ts";
import { exportReport } from "../src/features/reports/export.ts";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const email = "backup-app@dominar.invalid";
const password = randomBytes(24).toString("base64url");
const secret = randomBytes(32).toString("base64url");
const appPort = process.env.DOMINAR_BACKUP_SMOKE_PORT;
assert.ok(
  !appPort || appPort === "3266",
  "O ensaio HTTP usa exclusivamente 127.0.0.1:3266.",
);
const origin = "http://127.0.0.1:3266";
const form = (values) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values))
    if (value != null) data.set(key, String(value));
  return data;
};

async function correctedRecords(source, owner, vehicleId) {
  const maintenance = maintenanceRepository(source.db, owner);
  const insurance = insuranceRepository(source.db, owner);
  const [service] = (await maintenance.list(vehicleId)).services;
  const payment = (await insurance.list(vehicleId)).payments.find(
    (row) => row.policyId && row.paidCents === 30000,
  );
  const serviceCorrection = randomUUID(),
    paymentCorrection = randomUUID();
  await maintenance.save(
    maintenanceInput(
      form({
        action: "service",
        requestId: serviceCorrection,
        vehicleId,
        id: service.id,
        revision: service.revision,
        title: service.title,
        category: service.category,
        day: service.day,
        km: service.km,
        paidCents: "203,45",
        reason: "Conferência sintética do serviço",
      }),
    ),
  );
  await insurance.save(
    insuranceInput(
      form({
        action: "payment",
        requestId: paymentCorrection,
        vehicleId,
        id: payment.id,
        revision: payment.revision,
        policyId: payment.policyId,
        number: payment.number,
        dueOn: payment.dueOn,
        paidOn: payment.paidOn,
        expectedCents: "300",
        paidCents: "301,25",
        reason: "Conferência sintética da parcela",
      }),
    ),
  );
  return {
    service: service.id,
    payment: payment.id,
    serviceCorrection,
    paymentCorrection,
  };
}

async function representative(connection, owner, vehicles, ids) {
  const { db, pool } = connection;
  const finance = await financeRepository(db, owner).journal({
    vehicleId: vehicles.car,
  });
  const dossier = await insuranceRepository(db, owner).list(vehicles.car);
  const maintenance = await maintenanceRepository(db, owner).list(vehicles.car);
  const { rows: audit } = await pool.query(
    "select id,previous from finance_operation where owner_id=$1 and id=any($2::uuid[]) order by id",
    [owner, [ids.serviceCorrection, ids.paymentCorrection]],
  );
  const { rows: readings } = await pool.query(
    "select id,km,maintenance_id from vehicle_usage where owner_id=$1 and maintenance_id=$2",
    [owner, ids.service],
  );
  const invoice = dossier.payments.find((row) => row.id === ids.payment);
  const claim = dossier.claims.find((row) => row.serviceId === ids.service);
  const service = maintenance.services.find((row) => row.id === ids.service);
  const [work] = finance.filter((row) => row.maintenanceId === ids.service);
  const [charge] = finance.filter(
    (row) => row.compliancePaymentId === ids.payment,
  );
  assert.equal(work.cents, 20345);
  assert.equal(charge.cents, 30125);
  assert.equal(service.paidCents, work.cents);
  assert.equal(invoice.paidCents, charge.cents);
  assert.equal(claim.expenseId, work.id);
  assert.equal(claim.policyId, invoice.policyId);
  assert.equal(readings[0].maintenance_id, service.id);
  assert.equal(readings[0].km, 1950);
  assert.equal(audit.length, 2);
  assert.equal(
    audit.find((row) => row.id === ids.serviceCorrection).previous.service
      .paidCents,
    20000,
  );
  assert.equal(
    audit.find((row) => row.id === ids.paymentCorrection).previous.payment
      .paidCents,
    30000,
  );
  const filters = reportFilters({ periodo: "tudo", veiculo: vehicles.car });
  const report = await readReport(db, owner, filters);
  return {
    work,
    charge,
    service,
    claim,
    invoice,
    readings,
    audit,
    financial: report.financial,
    csv: exportReport(report, "geral"),
  };
}

async function testRestoredApp(target, vehicles, expected) {
  const health = await fetch(origin + "/login", {
    signal: AbortSignal.timeout(1000),
  }).catch(() => null);
  assert.equal(health, null, "Porta de ensaio já ocupada.");
  const server = spawn(
    process.execPath,
    [
      "./node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      appPort,
    ],
    {
      env: {
        ...env,
        DATABASE_URL: target.url,
        BETTER_AUTH_SECRET: secret,
        BETTER_AUTH_URL: origin,
      },
      stdio: "ignore",
      windowsHide: true,
    },
  );
  try {
    await once(server, "spawn");
    let ready = false;
    for (let attempt = 0; attempt < 50; attempt++) {
      assert.equal(server.exitCode, null);
      const response = await fetch(origin + "/login", {
        signal: AbortSignal.timeout(1000),
      }).catch(() => null);
      if (response?.ok) {
        ready = true;
        break;
      }
      await delay(400);
    }
    assert.ok(ready, "Build da aplicação restaurada indisponível.");
    const signIn = await fetch(origin + "/api/auth/sign-in/email", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(signIn.status, 204);
    const cookie = signIn.headers
      .getSetCookie()
      .map((row) => row.split(";")[0])
      .join("; ");
    assert.ok(cookie);
    const params = "?periodo=tudo&veiculo=" + vehicles.car;
    const page = await fetch(origin + "/relatorios" + params, {
      headers: { cookie },
      redirect: "manual",
    });
    assert.equal(page.status, 200);
    assert.match(page.headers.get("cache-control"), /private.*no-store/);
    assert.match(await page.text(), /Despesas operacionais por mês/);
    const report = await fetch(origin + "/relatorios/exportar" + params, {
      headers: { cookie },
    });
    assert.equal(report.status, 200);
    assert.match(report.headers.get("cache-control"), /no-store/);
    assert.equal(
      Buffer.from(await report.arrayBuffer()).toString("utf8"),
      expected.csv,
    );
    assert.equal(
      (await fetch(origin + "/relatorios/exportar" + params)).status,
      401,
    );
    console.log(
      "Aplicação restaurada: login real, relatório e CSV com valores e vínculos conferidos.",
    );
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const stopped = once(server, "exit");
      if (server.kill()) await stopped;
    }
  }
}

const admin = URL.parse(process.env.DOMINAR_TEST_ADMIN_URL ?? "");
assert.ok(
  admin?.hostname === "127.0.0.1" &&
    admin.pathname === "/postgres" &&
    ["postgresql:", "postgres:"].includes(admin.protocol) &&
    !admin.search &&
    !admin.hash,
  "Use a database postgres de um PostgreSQL descartável em 127.0.0.1.",
);
const manager = new Pool({ connectionString: admin.href });
const created = [];
const nonce = randomUUID().replaceAll("-", "");
const binaries = process.env.DOMINAR_PGTOOLS;
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !/^PG|DATABASE_URL|BETTER_AUTH/i.test(key),
  ),
);
const pg = {
  ...env,
  PGHOST: "127.0.0.1",
  PGPORT: admin.port || "5432",
  PGUSER: decodeURIComponent(admin.username),
  PGPASSWORD: decodeURIComponent(admin.password),
  PGSSLMODE: "disable",
  PGCONNECT_TIMEOUT: "5",
};
function call(program, args, input) {
  const exe = binaries
    ? join(binaries, program + (process.platform === "win32" ? ".exe" : ""))
    : program;
  const run = spawnSync(exe, args, {
    env: pg,
    input,
    maxBuffer: 32 * 1024 * 1024,
    timeout: 45000,
    windowsHide: true,
  });
  assert.ok(
    !run.error && run.status === 0,
    program + " falhou. Confira os binários PostgreSQL e o banco descartável.",
  );
  return run.stdout;
}
async function create(suffix) {
  const name = "dominar_s11_backup_" + suffix + nonce;
  await manager.query("create database " + name);
  created.push(name);
  const url = new URL(admin);
  url.pathname = "/" + name;
  return { name, url: url.href, ...connectDatabase(url.href) };
}
const quote = (name) => '"' + name.replaceAll('"', '""') + '"';
async function fingerprint(pool) {
  const c = await pool.connect();
  try {
    await c.query("set timezone='UTC'");
    const { rows: tables } = await c.query(
      "select schemaname,tablename from pg_tables where schemaname in ('public','drizzle') order by 1,2",
    );
    const result = {};
    for (const { schemaname, tablename } of tables) {
      const ref = quote(schemaname) + "." + quote(tablename);
      result[tablename] = (
        await c.query(
          "select count(*)::int as n, md5(coalesce(string_agg(h,'' order by h),'')) as hash from (select md5(to_jsonb(t)::text) as h from " +
            ref +
            " t) x",
        )
      ).rows[0];
    }
    return result;
  } finally {
    c.release();
  }
}
let source, target, archive;
try {
  source = await create("source");
  target = await create("target");
  await migrate(source.db, { migrationsFolder: "drizzle" });
  const auth = createAuth(
    source.db,
    {
      baseURL: origin,
      secret,
      secureCookies: false,
      connectionString: source.url,
    },
    true,
  );
  const { user } = await auth.api.signUpEmail({
    body: { name: "Backup sintético", email, password },
  });
  const owner = user.id,
    other = randomUUID();
  await source.pool.query(
    'insert into "user"(id,name,email) values($1,$1,$2)',
    [other, "outra-conta@dominar.invalid"],
  );
  const vehicles = await seedReports(source, source.url, owner, other);
  const ids = await correctedRecords(source, owner, vehicles.car);
  const expected = await representative(source, owner, vehicles, ids);
  const before = await fingerprint(source.pool);
  for (const table of [
    "user",
    "account",
    "garage_selection",
    "acquisition_plan",
    "acquisition_offer",
    "equipment",
    "finance_loan",
    "finance_reserve",
    "vehicle_usage",
    "maintenance_plan",
    "maintenance_service",
    "vehicle_component",
    "insurance_policy",
    "insurance_coverage",
    "document_obligation",
    "compliance_payment",
    "insurance_claim",
    "finance_entry",
  ])
    assert.ok(before[table].n > 0, table);
  assert.equal(before.__drizzle_migrations.n, 7);
  archive = call("pg_dump", [
    "--format=custom",
    "--no-owner",
    "--no-acl",
    "--dbname=" + source.name,
  ]);
  assert.equal(archive.subarray(0, 5).toString(), "PGDMP");
  assert.match(
    call("pg_restore", ["--list"], archive).toString(),
    /TABLE DATA.*insurance_claim/,
  );
  call(
    "pg_restore",
    [
      "--exit-on-error",
      "--no-owner",
      "--no-acl",
      "--single-transaction",
      "--dbname=" + target.name,
    ],
    archive,
  );
  assert.deepEqual(await fingerprint(target.pool), before);
  await migrate(target.db, { migrationsFolder: "drizzle" });
  assert.deepEqual(await fingerprint(target.pool), before);
  assert.deepEqual(
    await representative(target, owner, vehicles, ids),
    expected,
  );
  if (appPort) await testRestoredApp(target, vehicles, expected);
  console.log(
    "Backup sintético restaurado e comparado em " +
      Object.keys(before).length +
      " tabelas, com sete migrations e dados de todos os domínios preservados.",
  );
} finally {
  archive?.fill(0);
  await Promise.all([source?.pool.end(), target?.pool.end()]);
  try {
    for (const name of created.toReversed())
      await manager.query("drop database " + name);
  } finally {
    await manager.end();
  }
}

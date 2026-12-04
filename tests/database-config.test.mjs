import assert from "node:assert/strict";
import test from "node:test";
import { databaseUrl } from "../src/lib/db/config.ts";

test("rejeita configurações sem indicar valores de entrada", () => {
  for (const value of [
    "",
    "https://invalid.example/db",
    "postgresql://127.0.0.1/db",
    "postgresql://user@127.0.0.1/",
    "postgresql://user@127.0.0.1/db?host=db.invalid",
  ]) {
    assert.throws(() => databaseUrl(value), {
      message: "Configure DATABASE_URL com a conexão PostgreSQL do Dominar.",
    });
  }
});

test("exige TLS com verificação de identidade em PostgreSQL fora do loopback", () => {
  const remote = new URL(
    databaseUrl(
      "postgresql://tester@db.invalid/dominar?sslmode=disable&uselibpqcompat=true",
    ),
  );
  assert.equal(remote.searchParams.get("sslmode"), "verify-full");
  assert.equal(remote.searchParams.has("uselibpqcompat"), false);

  const local = new URL(databaseUrl("postgresql://tester@127.0.0.1/dominar"));
  assert.equal(local.searchParams.has("sslmode"), false);
});

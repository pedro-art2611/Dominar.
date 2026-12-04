import assert from "node:assert/strict";
import test from "node:test";
import { authConfig } from "../src/lib/auth/config.ts";

const env = {
  DATABASE_URL: "postgresql://tester@127.0.0.1/dominar",
  BETTER_AUTH_SECRET: "a".repeat(48),
  BETTER_AUTH_URL: "http://127.0.0.1:3000",
};

test("permite HTTP somente em loopback e marca cookies seguros para HTTPS", () => {
  assert.equal(authConfig(env).secureCookies, false);
  assert.equal(
    authConfig({ ...env, BETTER_AUTH_URL: "https://dominar.example" })
      .secureCookies,
    true,
  );
  for (const origin of [
    "http://dominar.example",
    "https://dominar.example/login",
    "https://dominar.example/?token=placeholder",
  ]) {
    assert.throws(
      () => authConfig({ ...env, BETTER_AUTH_URL: origin }),
      /BETTER_AUTH_URL/,
    );
  }
});

test("nega uma configuração incompleta sem revelar os valores", () => {
  assert.throws(
    () => authConfig({ ...env, BETTER_AUTH_SECRET: "curto" }),
    /BETTER_AUTH_SECRET/,
  );
  assert.throws(
    () => authConfig({ ...env, DATABASE_URL: undefined }),
    /DATABASE_URL/,
  );
});

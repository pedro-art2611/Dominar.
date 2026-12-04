import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { authConfig } from "../src/lib/auth/config.ts";
import { createAuth } from "../src/lib/auth/instance.ts";
import { connectDatabase } from "../src/lib/db/connection.ts";
import { user } from "../src/lib/db/schema.ts";

async function main() {
  if (process.stdin.isTTY) {
    console.error(
      "Forneça o JSON da conta pelo stdin. Consulte o procedimento no README.",
    );
    return 1;
  }

  let config;
  try {
    config = authConfig();
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : "Configuração de autenticação inválida.",
    );
    return 1;
  }

  let input: { name?: unknown; email?: unknown; password?: unknown } | null;
  try {
    input = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    console.error(
      "Entrada da conta inválida. Forneça name, email e password no JSON.",
    );
    return 1;
  }

  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const email =
    typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = input?.password;
  if (
    !name ||
    name.length > 128 ||
    !email ||
    email.length > 254 ||
    typeof password !== "string" ||
    password.length < 14 ||
    password.length > 128
  ) {
    console.error("Informe nome, e-mail e uma senha de 14 a 128 caracteres.");
    return 1;
  }

  const { db, pool } = connectDatabase(config.connectionString);
  try {
    const created = await db.transaction(async (tx) => {
      // A trava transacional impede duas inicializações concorrentes.
      await tx.execute(sql`select pg_advisory_xact_lock(1720056014)`);
      if ((await tx.select({ id: user.id }).from(user).limit(1)).length > 0)
        return false;

      const provisioning = createAuth(tx, config, true);
      await provisioning.api.signUpEmail({ body: { name, email, password } });
      return true;
    });

    if (!created) {
      console.error(
        "A criação inicial foi bloqueada porque já existe uma conta.",
      );
      return 1;
    }

    console.log("Conta inicial criada. Entre pela página de login.");
    return 0;
  } catch {
    console.error(
      "Não foi possível criar a conta. Confira a configuração, as migrations e os campos fornecidos.",
    );
    return 1;
  } finally {
    await pool.end();
  }
}

main()
  .then((status) => {
    process.exitCode = status;
  })
  .catch(() => {
    console.error("Falha na criação da conta inicial.");
    process.exitCode = 1;
  });

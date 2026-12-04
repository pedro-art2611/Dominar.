import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { databaseUrl } from "./config.ts";
import * as schema from "./schema.ts";

export function connectDatabase(connectionString = databaseUrl()) {
  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5000,
  });

  pool.on("error", () => {
    console.error("Uma conexão ociosa do banco do Dominar foi interrompida.");
  });

  return { db: drizzle({ client: pool, schema }), pool };
}

let database: ReturnType<typeof connectDatabase>["db"] | undefined;

export function getDatabase(connectionString?: string) {
  database ??= connectDatabase(connectionString).db;
  return database;
}

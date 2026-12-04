import { defineConfig } from "drizzle-kit";
import { databaseUrl } from "./src/lib/db/config.ts";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  ...(process.env.DATABASE_URL
    ? { dbCredentials: { url: databaseUrl() } }
    : {}),
});

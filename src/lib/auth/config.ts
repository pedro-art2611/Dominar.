import { databaseUrl, isLoopback } from "../db/config.ts";

export function authConfig(env: NodeJS.ProcessEnv = process.env) {
  const base = URL.parse(env.BETTER_AUTH_URL ?? "");
  if (
    !base ||
    (base.protocol !== "https:" &&
      !(base.protocol === "http:" && isLoopback(base.hostname))) ||
    base.username ||
    base.password ||
    base.pathname !== "/" ||
    base.search ||
    base.hash
  ) {
    throw new Error(
      "Configure BETTER_AUTH_URL com a origem HTTPS do Dominar ou um endereço local de loopback.",
    );
  }

  const secret = env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32 || /\s/.test(secret)) {
    throw new Error(
      "Configure BETTER_AUTH_SECRET com um segredo aleatório de ao menos 32 caracteres sem espaços.",
    );
  }

  return {
    baseURL: base.origin,
    secureCookies: base.protocol === "https:",
    secret,
    connectionString: databaseUrl(env.DATABASE_URL ?? ""),
  };
}
